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

    const keyId = Deno.env.get("RAZORPAY_KEY_ID");
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!keyId || !keySecret) return json({ error: "razorpay_not_configured" }, 503);

    const { amount, order_number } = await req.json();
    if (!Number.isInteger(amount) || (amount as number) <= 0) {
      return json({ error: "invalid_amount" }, 400);
    }

    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`,
      },
      body: JSON.stringify({
        amount: amount * 100, // paise
        currency: "INR",
        receipt: order_number ?? undefined,
      }),
    });
    if (!res.ok) return json({ error: "razorpay_request_failed" }, 502);

    const rzpOrder = await res.json();
    return json({ key_id: keyId, razorpay_order_id: rzpOrder.id, amount: rzpOrder.amount });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "unknown_error" }, 500);
  }
});
