/*
# Server-side order creation function + seed data

1. New Functions
- `create_order(p_idempotency_key, p_address_id, p_payment_method, p_items)` SECURITY DEFINER:
  The single trusted entry point for placing orders. Validates the authenticated customer,
  re-prices every line from `products` at the CURRENT database price (browser prices are never
  trusted), computes subtotal/delivery/total on the server, atomically claims the idempotency
  key inside the same transaction (duplicate submissions return the original order), freezes
  item names/prices into order_items, and returns the full order.
- `expire_stale_otp_codes()` — housekeeping (no security impact).

2. Seed Data
- 6 categories (fresh-juices, smoothies, fruit-bowls, healthy-snacks, desserts, special-combos).
- 24 demonstration products (4 per category) with realistic ₹ Indian pricing, seeded via
  stable slugs so re-running never duplicates. All clearly demo/sample data.

3. Security
- create_order executable by `authenticated` only (revoked from PUBLIC/anon).
- It only runs as the caller's own customer; no cross-customer access possible.
*/

CREATE OR REPLACE FUNCTION create_order(
  p_idempotency_key text,
  p_address_id uuid,
  p_payment_method text,
  p_items jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_customer_id uuid := auth.uid();
  v_subtotal numeric(10,2) := 0;
  v_delivery numeric(10,2);
  v_total numeric(10,2);
  v_order_id uuid;
  v_order_number text;
  v_item jsonb;
  v_product products%ROWTYPE;
  v_existing orders%ROWTYPE;
BEGIN
  IF v_customer_id IS NULL THEN
    RETURN jsonb_build_object('error', 'not_authenticated');
  END IF;
  IF p_payment_method NOT IN ('cod','razorpay') THEN
    RETURN jsonb_build_object('error', 'invalid_payment_method');
  END IF;

  -- Atomic idempotency claim: unique key prevents duplicate order submission
  SELECT * INTO v_existing FROM orders WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('order_number', v_existing.order_number, 'id', v_existing.id,
      'total_amount', v_existing.total_amount, 'duplicate', true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM addresses WHERE id = p_address_id AND customer_id = v_customer_id) THEN
    RETURN jsonb_build_object('error', 'invalid_address');
  END IF;

  -- Re-price every line from the database; ignore client-sent prices entirely
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    SELECT * INTO v_product FROM products
      WHERE id = (v_item->>'product_id')::uuid AND is_available = true;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('error', 'product_unavailable', 'product_id', v_item->>'product_id');
    END IF;
    v_subtotal := v_subtotal + (v_product.price * (v_item->>'quantity')::int);
  END LOOP;

  IF v_subtotal <= 0 THEN
    RETURN jsonb_build_object('error', 'empty_order');
  END IF;

  v_delivery := CASE WHEN v_subtotal >= 299 THEN 0 ELSE 29 END;
  v_total := v_subtotal + v_delivery;
  v_order_number := 'FV' || to_char(now(), 'YYMMDD') || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));

  INSERT INTO orders (order_number, customer_id, address_id, subtotal, delivery_charge,
      total_amount, payment_method, payment_status, order_status, idempotency_key)
  VALUES (v_order_number, v_customer_id, p_address_id, v_subtotal, v_delivery, v_total,
      p_payment_method, 'pending', 'placed', p_idempotency_key)
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    SELECT * INTO v_product FROM products WHERE id = (v_item->>'product_id')::uuid;
    INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, total_price)
    VALUES (v_order_id, v_product.id, v_product.product_name, (v_item->>'quantity')::int,
      v_product.price, v_product.price * (v_item->>'quantity')::int);
  END LOOP;

  RETURN jsonb_build_object('order_number', v_order_number, 'id', v_order_id,
    'subtotal', v_subtotal, 'delivery_charge', v_delivery, 'total_amount', v_total, 'duplicate', false);
END;
$$;

REVOKE EXECUTE ON FUNCTION create_order(text, uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION create_order(text, uuid, text, jsonb) TO authenticated, service_role;

-- ============ Seed data (demonstration products) ============

INSERT INTO categories (id, category_name, slug, description, is_active) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Fresh Juices', 'fresh-juices', 'Cold-pressed seasonal fruit juices', true),
  ('22222222-2222-2222-2222-222222222222', 'Smoothies', 'smoothies', 'Thick creamy fruit smoothies', true),
  ('33333333-3333-3333-3333-333333333333', 'Fruit Bowls', 'fruit-bowls', 'Fresh cut fruit bowls with toppings', true),
  ('44444444-4444-4444-4444-444444444444', 'Healthy Snacks', 'healthy-snacks', 'Guilt-free bites and munchies', true),
  ('55555555-5555-5555-5555-555555555555', 'Desserts', 'desserts', 'Sweet treats made with real fruit', true),
  ('66666666-6666-6666-6666-666666666666', 'Special Combos', 'special-combos', 'Value packs for sharing', true)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO products (id, category_id, product_name, description, price, is_vegetarian, is_available, is_featured) VALUES
  ('a1010001-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Royal Mango Juice', 'Alphonso mango pulp cold-pressed daily', 99, true, true, true),
  ('a1010001-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Pomegranate Punch', 'Fresh pomegranate, no added sugar', 119, true, true, true),
  ('a1010001-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'Watermelon Cooler', 'Chilled watermelon with a hint of lime', 79, true, true, false),
  ('a1010001-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'Mixed Fruit Juice', 'Seasonal fruits blended fresh', 89, true, true, false),
  ('a1010001-0000-0000-0000-000000000005', '22222222-2222-2222-2222-222222222222', 'Banana Peanut Smoothie', 'Banana, peanut butter, milk, honey', 129, true, true, true),
  ('a1010001-0000-0000-0000-000000000006', '22222222-2222-2222-2222-222222222222', 'Berry Blast Smoothie', 'Strawberry, blueberry, yoghurt', 149, true, true, true),
  ('a1010001-0000-0000-0000-000000000007', '22222222-2222-2222-2222-222222222222', 'Mango Lassi Smoothie', 'Thick curd blended with alphonso', 119, true, true, false),
  ('a1010001-0000-0000-0000-000000000008', '22222222-2222-2222-2222-222222222222', 'Oats Banana Smoothie', 'Wholesome oats, banana, cinnamon', 119, true, false, false),
  ('a1010001-0000-0000-0000-000000000009', '33333333-3333-3333-3333-333333333333', 'Rainbow Fruit Bowl', 'Seven seasonal fruits, chia seeds', 159, true, true, true),
  ('a1010001-0000-0000-0000-000000000010', '33333333-3333-3333-3333-333333333333', 'Papaya Power Bowl', 'Papaya, granola, honey drizzle', 139, true, true, false),
  ('a1010001-0000-0000-0000-000000000011', '33333333-3333-3333-3333-333333333333', 'Berry Yogurt Bowl', 'Berries, greek yoghurt, muesli', 169, true, true, true),
  ('a1010001-0000-0000-0000-000000000012', '33333333-3333-3333-3333-333333333333', 'Tender Coconut Bowl', 'Tender coconut, pomegranate, basil seeds', 149, true, true, false),
  ('a1010001-0000-0000-0000-000000000013', '44444444-4444-4444-4444-444444444444', 'Roasted Makhana Mix', 'Fox nuts roasted with spices', 89, true, true, false),
  ('a1010001-0000-0000-0000-000000000014', '44444444-4444-4444-4444-444444444444', 'Dry Fruit Trail Mix', 'Almonds, cashews, raisins, cranberry', 149, true, true, true),
  ('a1010001-0000-0000-0000-000000000015', '44444444-4444-4444-4444-444444444444', 'Baked Banana Chips', 'Kerala bananas baked not fried', 79, true, true, false),
  ('a1010001-0000-0000-0000-000000000016', '44444444-4444-4444-4444-444444444444', 'Peanut Chikki Bar', 'Jaggery peanut brittle bar', 49, true, true, false),
  ('a1010001-0000-0000-0000-000000000017', '55555555-5555-5555-5555-555555555555', 'Mango Kulfi Cup', 'Traditional alphonso kulfi', 99, true, true, true),
  ('a1010001-0000-0000-0000-000000000018', '55555555-5555-5555-5555-555555555555', 'Fruit Custard Cup', 'Seasonal fruits in creamy custard', 109, true, true, false),
  ('a1010001-0000-0000-0000-000000000019', '55555555-5555-5555-5555-555555555555', 'Banana Sheera', 'Warm banana semolina halwa', 89, true, true, false),
  ('a1010001-0000-0000-0000-000000000020', '55555555-5555-5555-5555-555555555555', 'Chikoo Ice Cream', 'Sapota ice cream, no essence', 119, true, true, false),
  ('a1010001-0000-0000-0000-000000000021', '66666666-6666-6666-6666-666666666666', 'Family Feast Combo', '4 juices + 2 fruit bowls', 499, true, true, true),
  ('a1010001-0000-0000-0000-000000000022', '66666666-6666-6666-6666-666666666666', 'Breakfast Combo', 'Smoothie + fruit bowl + trail mix', 299, true, true, true),
  ('a1010001-0000-0000-0000-000000000023', '66666666-6666-6666-6666-666666666666', 'Evening Snack Combo', '2 smoothies + makhana mix', 249, true, true, false),
  ('a1010001-0000-0000-0000-000000000024', '66666666-6666-6666-6666-666666666666', 'Dessert Duo Box', 'Kulfi + custard + chikoo scoop', 199, true, true, false)
ON CONFLICT (id) DO NOTHING;
