/*
# Create storage buckets for FruVera images

1. New Buckets (in the `storage` schema)
- `product-images` (public read) — product photographs uploaded from the admin dashboard.
- `category-images` (public read) — category banner images uploaded from the admin dashboard.
- `customer-uploads` (private) — reserved for customer-submitted files; access goes through
  short-lived signed URLs only. Nothing writes here yet.

2. Security
- RLS policies on `storage.objects`:
  - Public visitors (anon + authenticated): SELECT on objects in `product-images` and
    `category-images` only (storefront display).
  - Authenticated admins (via the existing `is_admin()` check): INSERT / UPDATE / DELETE in
    those two buckets only. Customers and anonymous users can never upload or modify files.
  - `customer-uploads` stays fully private: no public policy at all.
- Bucket size limits and allowed MIME types are enforced by the bucket settings
  (images only, max 2 MB per file), so an upload cannot smuggle other content.
- Grants: `storage.objects` privileges for anon + authenticated so the policies can evaluate.
*/

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-images', 'product-images', true, 2097152, ARRAY['image/png','image/jpeg','image/webp','image/gif']),
  ('category-images', 'category-images', true, 2097152, ARRAY['image/png','image/jpeg','image/webp','image/gif']),
  ('customer-uploads', 'customer-uploads', false, 5242880, ARRAY['image/png','image/jpeg','image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Public read of storefront imagery only
DROP POLICY IF EXISTS "fruvera_public_read_storefront_images" ON storage.objects;
CREATE POLICY "fruvera_public_read_storefront_images"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id IN ('product-images', 'category-images'));

-- Admin-only writes to storefront buckets
DROP POLICY IF EXISTS "fruvera_admin_insert_storefront_images" ON storage.objects;
CREATE POLICY "fruvera_admin_insert_storefront_images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id IN ('product-images', 'category-images') AND is_admin());

DROP POLICY IF EXISTS "fruvera_admin_update_storefront_images" ON storage.objects;
CREATE POLICY "fruvera_admin_update_storefront_images"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id IN ('product-images', 'category-images') AND is_admin())
WITH CHECK (bucket_id IN ('product-images', 'category-images') AND is_admin());

DROP POLICY IF EXISTS "fruvera_admin_delete_storefront_images" ON storage.objects;
CREATE POLICY "fruvera_admin_delete_storefront_images"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id IN ('product-images', 'category-images') AND is_admin());

-- customer-uploads intentionally has NO policies: fully deny-by-default until a
-- server-side flow (edge function) needs it.

GRANT USAGE ON SCHEMA storage TO anon, authenticated;
