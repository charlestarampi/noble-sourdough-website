import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";

const items = "/noble_packaging_items";
const assignments = "/noble_packaging_assignments";
const fields = "id,sku,brand,kind,raw_name,name,dimensions,dimensions_unverified,used_by,status,source_sheet,source_row,image_type,version";
const privateFields = `${fields},supplier`;
const statuses = new Set(["Ongoing", "Discontinued"]);
const kinds = new Set(["Stickers", "Bags", "Boxes", "Pouches", "Sleeves", "Containers", "Molds"]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const skuFormat = /^[A-Z0-9][A-Z0-9.-]*$/i;
const maxImageBytes = 262144;
const maxBodyBytes = 370000;
const media = {
  "image/png": (b) => b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a",
  "image/jpeg": (b) => b.subarray(0, 3).toString("hex") === "ffd8ff",
  "image/webp": (b) => b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP"
};
let catalogueSnapshot;

class PackagingError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(response, status, data) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(data));
}

async function database(path, params, options = {}) {
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
  if (!url || !key) throw new PackagingError(503, "The packaging database is unavailable.");
  const endpoint = new URL(`${url.replace(/\/$/, "")}/rest/v1${path}`);
  endpoint.search = new URLSearchParams(params);
  const headers = { apikey: key };
  if (!key.startsWith("sb_secret_")) headers.Authorization = `Bearer ${key}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.method) headers.Prefer = "return=representation";
  const result = await fetch(endpoint, {
    method: options.method, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: AbortSignal.timeout(7000)
  });
  const data = await result.json();
  if (result.ok) return data;
  if (data.code === "23505") throw new PackagingError(409, "This brand, SKU and packaging name already exist.");
  if (data.code === "23503") {
    throw new PackagingError(409, "An item is still assigned or is no longer available. Review the product assignments and try again.");
  }
  throw new PackagingError(503, "The packaging database is unavailable.");
}

async function body(request) {
  if (request.headers["content-type"]?.split(";")[0] !== "application/json") {
    throw new PackagingError(415, "Send packaging updates as JSON.");
  }
  if (Number(request.headers["content-length"]) > maxBodyBytes) throw new PackagingError(413, "The image is too large.");
  let input = request.body;
  if (input === undefined) {
    let size = 0;
    const chunks = [];
    for await (const chunk of request) {
      size += chunk.length;
      if (size > maxBodyBytes) throw new PackagingError(413, "The image is too large.");
      chunks.push(chunk);
    }
    input = Buffer.concat(chunks);
  }
  if (Buffer.isBuffer(input)) input = input.toString();
  if (typeof input === "string") {
    try { input = JSON.parse(input); } catch { input = null; }
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new PackagingError(400, "Invalid packaging update.");
  return input;
}

function textField(value, label, max, required = false) {
  const normalized = typeof value === "string" ? value.trim() : "";
  if ((required && !normalized) || normalized.length > max || normalized.includes("\0")) {
    throw new PackagingError(400, `Check the ${label} field.`);
  }
  return normalized || null;
}

function record(input) {
  const item = {
    sku: textField(input.sku, "SKU", 80), brand: textField(input.brand, "brand", 100, true),
    kind: input.kind, raw_name: textField(input.raw_name, "internal name", 300),
    name: textField(input.name, "packaging name", 240, true),
    dimensions: textField(input.dimensions, "dimensions", 100),
    used_by: textField(input.used_by, "used by", 100),
    supplier: textField(input.supplier, "supplier", 160),
    status: textField(input.status, "status", 30)
  };
  if (!kinds.has(item.kind)) throw new PackagingError(400, "Choose a packaging type.");
  if (item.status && !statuses.has(item.status)) throw new PackagingError(400, "Choose a packaging status.");
  item.dimensions_unverified = Boolean(item.dimensions && input.dimensions_unverified === true);
  if (input.image === null) {
    item.image_data = null;
    item.image_type = null;
  } else if (input.image !== undefined) {
    const { type, data } = input.image || {};
    const valid = Object.hasOwn(media, type) && typeof data === "string" && data.length <= Math.ceil(maxImageBytes / 3) * 4 &&
      /^[A-Za-z0-9+/]+={0,2}$/.test(data);
    const bytes = valid && Buffer.from(data, "base64");
    if (!bytes || bytes.length > maxImageBytes || !media[type](bytes)) {
      throw new PackagingError(400, "Choose a PNG, JPEG or WebP image up to 256 KB.");
    }
    item.image_data = `\\x${bytes.toString("hex")}`;
    item.image_type = type;
  }
  return item;
}

function productKey(product) {
  return JSON.stringify([product.internalSku || "", product.customerSku || "", product.name]);
}

async function verifyProduct(contentRoot, range, key) {
  if (typeof range !== "string" || !/^[a-z0-9-]{1,100}$/.test(range) ||
      typeof key !== "string" || !key || key.length > 600 || key.includes("\0")) {
    throw new PackagingError(400, "Choose a valid client catalogue and product.");
  }
  const file = join(contentRoot, "catalogues.json");
  const info = await stat(file);
  const stamp = `${file}:${info.mtimeMs}:${info.size}`;
  if (catalogueSnapshot?.stamp !== stamp) {
    catalogueSnapshot = { stamp, data: readFile(file, "utf8").then(JSON.parse) };
  }
  const snapshot = catalogueSnapshot;
  const catalogue = await snapshot.data.catch((error) => {
    if (catalogueSnapshot === snapshot) catalogueSnapshot = null;
    throw error;
  });
  if (catalogue.ranges.find((entry) => entry.id === range)?.products.filter((product) => productKey(product) === key).length !== 1) {
    throw new PackagingError(409, "This product could not be verified in its current client catalogue.");
  }
  return createHash("sha256").update(key).digest("hex");
}

function withReview(item) {
  const review = [];
  if (!item.sku) review.push("Missing SKU");
  else if (!skuFormat.test(item.sku)) review.push("Check SKU");
  if (!item.raw_name) review.push("Missing internal name");
  if (!item.dimensions) review.push("Dimensions unavailable");
  else if (item.dimensions_unverified) review.push("Verify dimensions");
  if (!item.image_type) review.push("Missing image");
  if (!item.status) review.push("Status unavailable");
  return { ...item, review };
}

function itemIds(value) {
  if (!Array.isArray(value) || value.length > 100 || value.some((id) => typeof id !== "string" || !uuid.test(id))) {
    throw new PackagingError(400, "Choose up to 100 valid packaging items.");
  }
  return value;
}

export async function servePackaging(request, response, url, { guest, canManage, verifiedForm, contentRoot }) {
  try {
    if (request.method === "GET") {
      const id = url.searchParams.get("image");
      if (id !== null) {
        if (!uuid.test(id)) throw new PackagingError(404, "Packaging image unavailable.");
        const [image] = await database(items, { select: "image_type,image_data,version", id: `eq.${id}` });
        if (!image?.image_data?.startsWith("\\x") || !Object.hasOwn(media, image.image_type)) {
          throw new PackagingError(404, "Packaging image unavailable.");
        }
        const bytes = Buffer.from(image.image_data.slice(2), "hex");
        if (guest && url.searchParams.get("v") === String(image.version)) {
          response.setHeader("Cache-Control", "private, max-age=1800");
        }
        response.writeHead(200, { "Content-Type": image.image_type, "Content-Length": bytes.length });
        return response.end(bytes);
      }
      const range = url.searchParams.get("range");
      const key = url.searchParams.get("product");
      const visibleFields = guest ? fields : privateFields;
      let list;
      if (range !== null || key !== null) {
        const verified = await verifyProduct(contentRoot, range, key);
        const result = await database(assignments, {
          select: `item:noble_packaging_items(${visibleFields})`, range_id: `eq.${range}`, product_key: `eq.${verified}`
        });
        list = result.map(({ item }) => item).sort((a, b) => a.name.localeCompare(b.name));
      } else {
        list = [];
        for (;;) {
          const batch = await database(items, { select: visibleFields, order: "brand.asc,name.asc,id.asc", limit: 500, offset: list.length });
          list.push(...batch);
          if (batch.length < 500) break;
        }
      }
      return json(response, 200, { items: list.map(withReview), canManage });
    }

    if (request.method !== "POST" || guest) throw new PackagingError(405, "Packaging is read-only here.");
    if (!canManage || !verifiedForm) throw new PackagingError(403, "Packaging updates require an authorized admin session.");
    const input = await body(request);
    if (input.action === "assign") {
      if (input.confirmed !== true) throw new PackagingError(400, "Verify the product and selected packaging before saving.");
      const verified = await verifyProduct(contentRoot, input.range, input.product);
      const changed = await database("/rpc/noble_confirm_packaging_assignments", undefined, { method: "POST", body: {
        target_range: input.range, target_product: verified,
        expected_ids: itemIds(input.expected), selected_ids: itemIds(input.selected)
      } });
      if (!changed) throw new PackagingError(409, "Assignments changed while you were editing. Reopen the product to review them.");
      return json(response, 200, { saved: true });
    }
    if (input.action === "add") {
      const [added] = await database(items, { select: privateFields }, { method: "POST", body: record(input) });
      return json(response, 201, { item: withReview(added) });
    }
    if (!uuid.test(input.id || "") || !Number.isSafeInteger(input.version) || input.version < 1) {
      throw new PackagingError(400, "This packaging item could not be verified.");
    }
    const match = { id: `eq.${input.id}`, version: `eq.${input.version}`, select: privateFields };
    if (input.action === "edit") {
      const [updated] = await database(items, match, { method: "PATCH", body: { ...record(input), version: input.version + 1 } });
      if (updated) return json(response, 200, { item: withReview(updated) });
    } else if (input.action === "delete") {
      const deleted = await database(items, match, { method: "DELETE" });
      if (deleted.length) return json(response, 200, { deleted: true });
    } else {
      throw new PackagingError(400, "Unknown packaging action.");
    }
    throw new PackagingError(409, "This item changed while you were editing. Reopen the guide and try again.");
  } catch (error) {
    if (!response.headersSent) return json(response, error.status || 503, { error: error.status ? error.message : "The packaging database is unavailable." });
    response.destroy();
  }
}
