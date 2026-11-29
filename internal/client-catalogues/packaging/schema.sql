BEGIN;

CREATE TABLE public.noble_packaging_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text CHECK (char_length(sku) BETWEEN 1 AND 80),
  brand text NOT NULL CHECK (char_length(trim(brand)) BETWEEN 1 AND 100),
  kind text NOT NULL CHECK (kind IN ('Stickers', 'Bags', 'Boxes', 'Pouches', 'Sleeves', 'Containers', 'Molds')),
  raw_name text CHECK (char_length(raw_name) <= 300),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 240),
  dimensions text CHECK (char_length(dimensions) <= 100),
  dimensions_unverified boolean NOT NULL DEFAULT false,
  used_by text CHECK (char_length(used_by) <= 100),
  status text CHECK (status IN ('Ongoing', 'Discontinued')),
  supplier text CHECK (char_length(supplier) <= 160),
  source_sheet text,
  source_row integer UNIQUE CHECK (source_row > 0),
  image_type text CHECK (image_type IN ('image/png', 'image/jpeg', 'image/webp')),
  image_data bytea CHECK (octet_length(image_data) BETWEEN 1 AND 262144),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  CHECK ((image_type IS NULL) = (image_data IS NULL))
);

CREATE UNIQUE INDEX noble_packaging_unique_variant ON public.noble_packaging_items
  (lower(trim(brand)), lower(trim(coalesce(sku, ''))), lower(trim(name)));

CREATE TABLE public.noble_packaging_assignments (
  range_id text NOT NULL CHECK (char_length(range_id) BETWEEN 1 AND 100),
  product_key text NOT NULL CHECK (product_key ~ '^[a-f0-9]{64}$'),
  item_id uuid NOT NULL REFERENCES public.noble_packaging_items ON DELETE RESTRICT,
  PRIMARY KEY (range_id, product_key, item_id)
);
CREATE INDEX noble_packaging_assignment_item ON public.noble_packaging_assignments (item_id);

CREATE TABLE public.noble_packaging_imports (
  source text PRIMARY KEY,
  checksum text NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION public.noble_confirm_packaging_assignments(
  target_range text, target_product text, expected_ids uuid[], selected_ids uuid[]
) RETURNS boolean
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  current_ids uuid[];
BEGIN
  -- Serialize replacements of this product's set. The previous set must match the version the editor reviewed.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target_range || ':' || target_product, 0));
  SELECT coalesce(array_agg(item_id ORDER BY item_id), '{}'::uuid[]) INTO current_ids
  FROM public.noble_packaging_assignments WHERE range_id = target_range AND product_key = target_product;
  IF current_ids IS DISTINCT FROM ARRAY(SELECT DISTINCT x FROM unnest(expected_ids) AS x ORDER BY x) THEN
    RETURN false;
  END IF;
  DELETE FROM public.noble_packaging_assignments
    WHERE range_id = target_range AND product_key = target_product AND NOT (item_id = ANY(selected_ids));
  INSERT INTO public.noble_packaging_assignments (range_id, product_key, item_id)
    SELECT target_range, target_product, item FROM unnest(selected_ids) AS item
    ON CONFLICT DO NOTHING;
  RETURN true;
END;
$$;

ALTER TABLE public.noble_packaging_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.noble_packaging_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.noble_packaging_imports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.noble_packaging_items, public.noble_packaging_assignments, public.noble_packaging_imports
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.noble_packaging_items, public.noble_packaging_assignments TO service_role;
REVOKE ALL ON FUNCTION public.noble_confirm_packaging_assignments(text, text, uuid[], uuid[])
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.noble_confirm_packaging_assignments(text, text, uuid[], uuid[]) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
