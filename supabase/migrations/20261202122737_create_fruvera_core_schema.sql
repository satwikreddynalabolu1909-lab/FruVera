/*
# Create FruVera core schema

1. New Tables
- `customers` — one row per registered customer, keyed by the Supabase auth user id.
  Columns: id (uuid, PK = auth user id), full_name, phone_number (unique), email (optional),
  preferred_language (en | te | hi, default 'en'), created_at.
- `addresses` — delivery addresses belonging to a customer.
  Columns: id, customer_id (FK -> customers, cascade), house_number, street, locality, city,
  state, pincode, address_type (home | work | other), created_at.
- `categories` — food categories shown on the storefront.
  Columns: id, category_name, slug, image_url, description, is_active, created_at.
- `products` — menu items.
  Columns: id, category_id (FK -> categories), product_name, description, price numeric(10,2),
  image_url, is_vegetarian, is_available, is_featured, created_at.
- `orders` — placed orders. Created ONLY by the server-side edge function (no client insert grant).
  Columns: id uuid PK, order_number text UNIQUE (public-facing, e.g. FV-XXXXXX),
  customer_id (FK -> customers), address_id (FK -> addresses), subtotal, delivery_charge,
  total_amount (all numeric(10,2), computed server-side), payment_method (cod | razorpay),
  payment_status (pending | paid | failed), order_status (placed | confirmed | preparing |
  out_for_delivery | delivered | cancelled), idempotency_key text UNIQUE (prevents duplicate
  submissions), created_at.
- `order_items` — line items frozen at purchase time (product_name and unit_price are copied
  from the product so later price changes do not alter history).
  Columns: id, order_id (FK -> orders, cascade), product_id (FK -> products, SET NULL),
  product_name, quantity, unit_price, total_price.
- `admins` — administrator accounts. id (uuid, PK = auth user id), email UNIQUE, role
  ('super_admin' | 'manager'), created_at.
- `otp_verification_codes` — hashed OTP codes for phone login (dev SMS bridging).
  Columns: id, phone_number, code_hash (sha256), expires_at, consumed boolean, created_at.

2. New Functions
- `is_admin()` SECURITY DEFINER — returns true when the current auth user exists in `admins`.
  Used by admin RLS policies. Execute revoked from public/anon, granted to authenticated.

3. Security
- RLS enabled on ALL tables.
- Public (anon + authenticated): SELECT on active categories and all products (storefront).
- Customers: SELECT/INSERT/UPDATE own customers row (id = auth.uid()), full CRUD on own
  addresses, SELECT own orders and order items. NO client insert/update/delete on orders,
  order_items, products, categories, admins, otp codes.
- Admins: full CRUD on categories, products, and UPDATE/SELECT on orders, via is_admin().
- Explicit GRANTs for anon, authenticated, and service_role (edge functions).
*/

-- ============ ENUM-like check constraints are inlined as CHECK ============

CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT auth.uid(),
  full_name text NOT NULL DEFAULT '',
  phone_number text UNIQUE NOT NULL,
  email text,
  preferred_language text NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en','te','hi')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  house_number text NOT NULL,
  street text NOT NULL,
  locality text NOT NULL DEFAULT '',
  city text NOT NULL,
  state text NOT NULL,
  pincode text NOT NULL,
  address_type text NOT NULL DEFAULT 'home' CHECK (address_type IN ('home','work','other')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_name text NOT NULL,
  slug text UNIQUE NOT NULL,
  image_url text,
  description text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  product_name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price numeric(10,2) NOT NULL CHECK (price >= 0),
  image_url text,
  is_vegetarian boolean NOT NULL DEFAULT true,
  is_available boolean NOT NULL DEFAULT true,
  is_featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  address_id uuid NOT NULL REFERENCES addresses(id),
  subtotal numeric(10,2) NOT NULL CHECK (subtotal >= 0),
  delivery_charge numeric(10,2) NOT NULL DEFAULT 0 CHECK (delivery_charge >= 0),
  total_amount numeric(10,2) NOT NULL CHECK (total_amount >= 0),
  payment_method text NOT NULL CHECK (payment_method IN ('cod','razorpay')),
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid','failed')),
  order_status text NOT NULL DEFAULT 'placed' CHECK (order_status IN ('placed','confirmed','preparing','out_for_delivery','delivered','cancelled')),
  idempotency_key text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(10,2) NOT NULL CHECK (unit_price >= 0),
  total_price numeric(10,2) NOT NULL CHECK (total_price >= 0)
);

CREATE TABLE IF NOT EXISTS admins (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  role text NOT NULL DEFAULT 'super_admin' CHECK (role IN ('super_admin','manager')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS otp_verification_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_number text NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ Indexes ============

CREATE INDEX IF NOT EXISTS idx_addresses_customer ON addresses(customer_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_otp_phone ON otp_verification_codes(phone_number, created_at DESC);

-- ============ Helper: is_admin ============

CREATE OR REPLACE FUNCTION is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM admins WHERE id = auth.uid());
$$;

REVOKE EXECUTE ON FUNCTION is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION is_admin() TO authenticated, service_role;

-- ============ RLS ============

ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE otp_verification_codes ENABLE ROW LEVEL SECURITY;

-- customers: own row only
DROP POLICY IF EXISTS "customers_select_own" ON customers;
CREATE POLICY "customers_select_own" ON customers FOR SELECT
TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "customers_insert_own" ON customers;
CREATE POLICY "customers_insert_own" ON customers FOR INSERT
TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "customers_update_own" ON customers;
CREATE POLICY "customers_update_own" ON customers FOR UPDATE
TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- addresses: own
DROP POLICY IF EXISTS "addresses_select_own" ON addresses;
CREATE POLICY "addresses_select_own" ON addresses FOR SELECT
TO authenticated USING (auth.uid() = customer_id);

DROP POLICY IF EXISTS "addresses_insert_own" ON addresses;
CREATE POLICY "addresses_insert_own" ON addresses FOR INSERT
TO authenticated WITH CHECK (auth.uid() = customer_id);

DROP POLICY IF EXISTS "addresses_update_own" ON addresses;
CREATE POLICY "addresses_update_own" ON addresses FOR UPDATE
TO authenticated USING (auth.uid() = customer_id) WITH CHECK (auth.uid() = customer_id);

DROP POLICY IF EXISTS "addresses_delete_own" ON addresses;
CREATE POLICY "addresses_delete_own" ON addresses
TO authenticated USING (auth.uid() = customer_id);

-- categories: public read active; admin writes
DROP POLICY IF EXISTS "categories_public_read" ON categories;
CREATE POLICY "categories_public_read" ON categories FOR SELECT
TO anon, authenticated USING (is_active = true OR is_admin());

DROP POLICY IF EXISTS "categories_admin_insert" ON categories;
CREATE POLICY "categories_admin_insert" ON categories FOR INSERT
TO authenticated WITH CHECK (is_admin());

DROP POLICY IF EXISTS "categories_admin_update" ON categories;
CREATE POLICY "categories_admin_update" ON categories FOR UPDATE
TO authenticated USING (is_admin()) WITH CHECK (is_admin());

DROP POLICY IF EXISTS "categories_admin_delete" ON categories;
CREATE POLICY "categories_admin_delete" ON categories
TO authenticated USING (is_admin());

-- products: public read; admin writes
DROP POLICY IF EXISTS "products_public_read" ON products;
CREATE POLICY "products_public_read" ON products FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "products_admin_insert" ON products;
CREATE POLICY "products_admin_insert" ON products FOR INSERT
TO authenticated WITH CHECK (is_admin());

DROP POLICY IF EXISTS "products_admin_update" ON products;
CREATE POLICY "products_admin_update" ON products FOR UPDATE
TO authenticated USING (is_admin()) WITH CHECK (is_admin());

DROP POLICY IF EXISTS "products_admin_delete" ON products;
CREATE POLICY "products_admin_delete" ON products
TO authenticated USING (is_admin());

-- orders: customer reads own; admin reads/updates. No client insert (edge function only).
DROP POLICY IF EXISTS "orders_select_own" ON orders;
CREATE POLICY "orders_select_own" ON orders FOR SELECT
TO authenticated USING (auth.uid() = customer_id OR is_admin());

DROP POLICY IF EXISTS "orders_admin_update" ON orders;
CREATE POLICY "orders_admin_update" ON orders FOR UPDATE
TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- order_items: customer reads own; admin reads
DROP POLICY IF EXISTS "order_items_select_own" ON order_items;
CREATE POLICY "order_items_select_own" ON order_items FOR SELECT
TO authenticated USING (
  EXISTS (SELECT 1 FROM orders WHERE orders.id = order_items.order_id AND orders.customer_id = auth.uid())
  OR is_admin()
);

-- admins: readable only by admins (needed for role checks)
DROP POLICY IF EXISTS "admins_select_admin" ON admins;
CREATE POLICY "admins_select_admin" ON admins FOR SELECT
TO authenticated USING (is_admin());

-- otp codes: no client policies at all (edge function with service_role only)

-- ============ Grants ============

GRANT SELECT ON categories, products TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON customers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON addresses TO authenticated;
GRANT SELECT ON orders, order_items TO authenticated;
GRANT SELECT ON admins TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON categories, products, orders, order_items TO service_role;
GRANT SELECT, INSERT ON otp_verification_codes TO service_role;
GRANT SELECT, UPDATE ON otp_verification_codes TO service_role;
GRANT ALL ON admins TO service_role;
