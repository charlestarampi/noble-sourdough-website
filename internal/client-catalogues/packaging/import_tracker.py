"""Build an idempotent PostgreSQL seed from the November packaging workbook."""

import argparse
import hashlib
from io import BytesIO
import json
import posixpath
import re
import uuid
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from openpyxl import load_workbook
from openpyxl.utils import get_column_letter
from PIL import Image, ImageOps


SOURCE = "NOV0426 Noble Brands Packaging Tracker.xlsx"
SHEET = "B2B Clients"
REL_ID = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
COLUMNS = {
    "sku": "SKU",
    "brand": "Brand",
    "image": "Item Image",
    "raw_name": "Internal Name (Raw Materials)",
    "name": "Packaging Name",
    "used_by": "Used by",
    "status": "Status",
    "kind": "Category",
    "dimensions": "Dimensions",
    "supplier": "Supplier",
}
TYPES = {
    "sticker": "Stickers", "sleeve": "Sleeves", "pouch": "Pouches",
    "box": "Boxes", "container": "Containers", "mold": "Molds", "bag": "Bags",
}

def xml(archive, part):
    return ET.fromstring(archive.read(part))


def cell_images(archive, column):
    """Resolve Excel's in-cell pictures through the worksheet's rich-value references."""
    sheet = next(entry for entry in xml(archive, "xl/workbook.xml").find("{*}sheets")
                 if entry.get("name") == SHEET)
    workbook_links = xml(archive, "xl/_rels/workbook.xml.rels")
    target = next(link.get("Target") for link in workbook_links if link.get("Id") == sheet.get(REL_ID))
    worksheet = xml(archive, posixpath.normpath(posixpath.join("xl", target)).lstrip("/"))
    metadata = xml(archive, "xl/metadata.xml")
    future = metadata.find("{*}futureMetadata[@name='XLRICHVALUE']")
    values = metadata.find("{*}valueMetadata")
    rich = xml(archive, "xl/richData/rdrichvalue.xml")
    structures = xml(archive, "xl/richData/rdrichvaluestructure.xml")
    relations = xml(archive, "xl/richData/richValueRel.xml")
    media = {
        link.get("Id"): posixpath.normpath(posixpath.join("xl/richData", link.get("Target")))
        for link in xml(archive, "xl/richData/_rels/richValueRel.xml.rels")
        if link.get("Type", "").endswith("/image") and link.get("TargetMode") != "External"
    }
    images = {}
    for cell in worksheet.findall(".//{*}c[@vm]"):
        address = cell.get("r")
        if not re.fullmatch(rf"{column}\d+", address):
            continue
        metadata_ref, = values[int(cell.get("vm")) - 1]
        rich_index = int(future[int(metadata_ref.get("v"))].find(".//{*}rvb").get("i"))
        value = rich[rich_index]
        structure = structures[int(value.get("s"))]
        if structure.get("t") != "_localImage":
            raise ValueError(f"{address} does not reference an embedded image")
        position = next(i for i, key in enumerate(structure) if key.get("n") == "_rvRel:LocalImageIdentifier")
        image = media[relations[int(value[position].text)].get(REL_ID)]
        if not image.startswith("xl/media/"):
            raise ValueError(f"Unexpected embedded image path for {address}")
        images[address] = image
    return images


def web_image(data):
    with Image.open(BytesIO(data)) as original:
        image = ImageOps.exif_transpose(original)
        image.thumbnail((768, 768))
        output = BytesIO()
        image.save(output, "WEBP", quality=87)
    payload = output.getvalue()
    if len(payload) > 262144:
        raise ValueError("Optimized workbook image exceeds the storage limit")
    return payload.hex()


def read_rows(path):
    records = []
    book = load_workbook(path, data_only=True, read_only=True, keep_links=False)
    try:
        rows = iter(enumerate(book[SHEET].values, 1))
        _, header = next((number, row) for number, row in rows if "Packaging Name" in row)
        columns = {key: header.index(label) for key, label in COLUMNS.items()}
        image_column = get_column_letter(columns["image"] + 1)
        with ZipFile(path) as archive:
            images = cell_images(archive, image_column)
            optimized = {}
            for number, row in rows:
                item = {key: str(row[index]).strip() if row[index] is not None else None
                        for key, index in columns.items() if key != "image"}
                if not any(item.values()):
                    continue
                if not item["brand"] or not item["name"]:
                    raise ValueError(f"Missing packaging identity at {SHEET} row {number}")
                item["kind"] = TYPES[item["kind"].casefold()]
                reference = f"{item['brand']}\n{item['sku'] or ''}\n{item['name']}"
                address = f"{image_column}{number}"
                image = images.pop(address, None)
                if not image and row[columns["image"]] is not None:
                    raise ValueError(f"Unresolved packaging image at {SHEET}!{address}")
                if image and image not in optimized:
                    optimized[image] = web_image(archive.read(image))
                records.append(dict(
                    item, id=str(uuid.uuid5(uuid.NAMESPACE_URL, f"noble:packaging:{reference}")),
                    dimensions_unverified=bool(item["dimensions"] and not re.search(r"(?:mm|cm)\b", item["dimensions"], re.I)),
                    source_sheet=SHEET, source_row=number,
                    image_type="image/webp" if image else None, image_hex=optimized.get(image),
                ))
            if images:
                raise ValueError(f"Image cells without packaging rows: {', '.join(images)}")
    finally:
        book.close()
    identities = {(row["brand"].casefold(), (row["sku"] or "").casefold(), row["name"].casefold()) for row in records}
    if not records or len(identities) != len(records):
        raise ValueError("The workbook contains an empty or duplicate packaging catalogue")
    return records


def seed_sql(records, checksum):
    payload = json.dumps(records, ensure_ascii=False, separators=(",", ":"))
    if "$tracker$" in payload:
        raise ValueError("Unexpected SQL delimiter in tracker")
    return f"""BEGIN;
WITH imported AS (
  INSERT INTO public.noble_packaging_imports (source, checksum)
  VALUES ('{SOURCE}', '{checksum}')
  ON CONFLICT (source) DO NOTHING
  RETURNING source
)
INSERT INTO public.noble_packaging_items
  (id, sku, brand, kind, raw_name, name, dimensions, dimensions_unverified,
   used_by, status, supplier, source_sheet, source_row, image_type, image_data)
SELECT id, sku, brand, kind, raw_name, name, dimensions, dimensions_unverified,
       used_by, status, supplier, source_sheet, source_row, image_type, decode(image_hex, 'hex')
FROM jsonb_to_recordset($tracker${payload}$tracker$::jsonb)
AS row(id uuid, sku text, brand text, kind text, raw_name text, name text,
       dimensions text, dimensions_unverified boolean, used_by text, status text, supplier text, source_sheet text,
       source_row int, image_type text, image_hex text)
CROSS JOIN imported;
COMMIT;
"""


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("workbook", type=Path)
    cli.add_argument("output", type=Path)
    args = cli.parse_args()
    records = read_rows(args.workbook)
    args.output.write_text(seed_sql(records, hashlib.sha256(args.workbook.read_bytes()).hexdigest()), encoding="utf-8")
    print(f"Prepared {len(records)} items across {len({row['brand'] for row in records})} brands, "
          f"including {sum(bool(row['image_hex']) for row in records)} images.")
