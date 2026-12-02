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

    const { phone, code } = await req.json();
    const normalized = normalizePhone(String(phone ?? ""));
    if (!normalized) return json({ error: "invalid_phone" }, 400);
    if (!/^\d{6}$/.test(String(code ?? ""))) return json({ error: "invalid_otp" }, 400);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const { data: rows, error } = await admin
      .from("otp_verification_codes")
      .select("id, code_hash, expires_at, consumed")
      .eq("phone_number", normalized)
      .eq("consumed", false)
      .gte("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1);
    if (error) return json({ error: "verification_failed" }, 500);

    const record = rows?.[0];
    const codeHash = await sha256(`${normalized}:${code}`);
    if (!record || record.code_hash !== codeHash) return json({ error: "invalid_otp" }, 401);

    await admin.from("otp_verification_codes").update({ consumed: true }).eq("id", record.id);

    const email = `phone-${normalized.replace("+", "")}@phone.fruvera.app`;

    // Reuse the existing auth user for this phone, or create one.
    let link: { data: { properties?: { hashed_token?: string } }; error: { message: string } | null };
    try {
      link = await admin.auth.generateLink({ type: "magiclink", email });
      if (link.error) throw new Error(link.error.message);
    } catch {
      const randomPassword = crypto.randomUUID() + crypto.randomUUID();
      const created = await admin.auth.createUser({
        email,
        password: randomPassword,
        email_confirm: true,
        user_metadata: { phone_number: normalized },
      });
      if (created.error) return json({ error: "user_creation_failed" }, 500);
      link = await admin.auth.generateLink({ type: "magiclink", email });
      if (link.error) return json({ error: "session_link_failed" }, 500);
    }

    const tokenHash = link.data.properties?.hashed_token;
    if (!tokenHash) return json({ error: "session_link_failed" }, 500);

    return json({ email, token_hash: tokenHash, type: "magiclink", phone: normalized });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "unknown_error" }, 500);
  }
});
