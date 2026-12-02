import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  try {
    if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: authData } = await supabase.auth.getUser(token);
    if (!authData?.user) return json({ error: "not_authenticated" }, 401);

    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!keySecret) return json({ error: "razorpay_not_configured" }, 503);

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, order_number } = await req.json();
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !order_number) {
      return json({ error: "missing_fields" }, 400);
    }

    // Verify the HMAC signature server-side before trusting the payment.
    const payload = `${razorpay_order_id}|${razorpay_payment_id}`;
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(keySecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
    const expected = Array.from(new Uint8Array(signature)).map((b) => b.toString(16).padStart(2, "0")).join("");

    if (expected !== razorpay_signature) {
      return json({ error: "signature_mismatch" }, 400);
    }

    // Mark the order paid only for the caller's own order.
    const { data: order, error } = await supabase
      .from("orders")
      .update({ payment_status: "paid" })
      .eq("order_number", order_number)
      .eq("customer_id", authData.user.id)
      .select("order_number, payment_status")
      .maybeSingle();
    if (error || !order) return json({ error: "order_not_found" }, 404);

    return json({ ok: true, order });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "unknown_error" }, 500);
  }
});
