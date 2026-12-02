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

function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, "");
  let local = digits;
  if (local.length === 12 && local.startsWith("91")) local = local.slice(2);
  else if (local.length === 11 && local.startsWith("0")) local = local.slice(1);
  if (!/^[6-9]\d{9}$/.test(local)) return null;
  return `+91${local}`;
}

async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  try {
    if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

    const { phone } = await req.json();
    const normalized = normalizePhone(String(phone ?? ""));
    if (!normalized) return json({ error: "invalid_phone" }, 400);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // Rate limit: max 5 codes per phone per 10 minutes
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count } = await admin
      .from("otp_verification_codes")
      .select("id", { count: "exact", head: true })
      .eq("phone_number", normalized)
      .gte("created_at", since);
    if ((count ?? 0) >= 5) return json({ error: "too_many_attempts" }, 429);

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const codeHash = await sha256(`${normalized}:${code}`);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    const { error: insertError } = await admin.from("otp_verification_codes").insert({
      phone_number: normalized,
      code_hash: codeHash,
      expires_at: expiresAt,
    });
    if (insertError) return json({ error: "storage_failed" }, 500);

    const twilioSid = Deno.env.get("TWILIO_ACCOUNT_SID");
    const twilioToken = Deno.env.get("TWILIO_AUTH_TOKEN");
    const twilioFrom = Deno.env.get("TWILIO_SMS_FROM");

    if (twilioSid && twilioToken && twilioFrom) {
      const body = new URLSearchParams({
        To: normalized,
        From: twilioFrom,
        Body: `${code} is your FruVera verification code. It expires in 5 minutes. Never share this code.`,
      });
      const twilioRes = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${btoa(`${twilioSid}:${twilioToken}`)}`,
        },
        body,
      });
      if (!twilioRes.ok) return json({ error: "sms_send_failed" }, 502);
      return json({ mode: "production", message: "OTP sent via SMS" });
    }

    // No SMS provider connected: development-only testing mode.
    // The code is returned ONLY here so the flow can be tested before Twilio is configured.
    return json({
      mode: "development",
      dev_code: code,
      message: "Development mode: no SMS provider connected. Configure TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_SMS_FROM to send real SMS.",
    });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "unknown_error" }, 500);
  }
});
