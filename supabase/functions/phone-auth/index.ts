// POST /functions/v1/phone-auth  { action: "signin" | "signup", phone, pin, name? }  -> { access_token, refresh_token }
// Runs before sign-in, so it is deployed with verify_jwt = false and does its own limiting.
// It does not prove who owns the number. Add an SMS code before relying on that.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { isPin, normalPhone, weakPin } from "./rules.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const URL_ = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const fresh = () => createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const wait = (s: number) => (s >= 7200 ? `${Math.ceil(s / 3600)} hours` : s > 3600 ? "2 hours" : s > 60 ? `${Math.ceil(s / 60)} minutes` : "a minute");

async function session(email: string) {
  const link = await fresh().auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) throw link.error;
  const v = await fresh().auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: "email" });
  if (v.error || !v.data.session) throw v.error ?? new Error("no session");
  return { access_token: v.data.session.access_token, refresh_token: v.data.session.refresh_token };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let b: { action?: string; phone?: unknown; pin?: unknown; name?: unknown };
  try { b = await req.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const phone = normalPhone(b?.phone);
  if (!phone) return json({ error: "Enter a valid 10-digit mobile number." }, 400);
  if (!isPin(b.pin)) return json({ error: "Your PIN must be 4 digits." }, 400);
  const pin = b.pin, db = fresh(), email = `${phone}@phone.saarthi.invalid`; // .invalid can never receive mail, so no login link can leak
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const rpc = async (fn: string, args: Record<string, unknown>) => { const { data, error } = await db.rpc(fn, args); if (error) throw error; return data; };

  try {
    if (b.action === "signin") {
      // Mobile networks share addresses, so this limit is loose. The per-number lock does the real work.
      if (!(await rpc("throttle_hit", { p_key: `in:${ip}`, p_limit: 100 }))) return json({ error: "Too many tries from this network. Please wait an hour." }, 429);
      const r = (await rpc("pin_check", { p_phone: phone, p_pin: pin }))[0];
      if (r.status === "locked") return json({ error: `Too many wrong PINs. Try again in ${wait(r.wait_seconds)}.` }, 429);
      if (r.status !== "ok") return json({ error: "Wrong number or PIN. If you are new, create an account first." }, 401);
      return json(await session(email));
    }
    if (b.action === "signup") {
      const name = String(b.name ?? "").trim().slice(0, 60);
      if (!name) return json({ error: "Please tell us your first name." }, 400);
      if (weakPin(pin, phone)) return json({ error: "That PIN is easy to guess. Avoid 1234, 1111, birth years and digits from your number." }, 400);
      if (!(await rpc("throttle_hit", { p_key: `up:${ip}`, p_limit: 20 }))) return json({ error: "Too many new accounts from this network. Please wait an hour." }, 429);
      const made = await db.auth.admin.createUser({ email, password: crypto.randomUUID() + crypto.randomUUID().slice(0, 30), email_confirm: true, user_metadata: { name, phone: "+" + phone } });
      const taken = () => json({ error: "This number already has an account. Please sign in." }, 409);
      if (made.error) { if (made.error.code === "email_exists") return taken(); throw made.error; }
      const id = made.data.user.id;
      let set = false;
      try { set = await rpc("pin_set", { p_phone: phone, p_user: id, p_pin: pin }); }
      finally { if (!set) await db.auth.admin.deleteUser(id); }
      if (!set) return taken();
      return json(await session(email));
    }
    return json({ error: "Unknown action." }, 400);
  } catch (e) {
    console.error("phone-auth", String((e as Error)?.message ?? e).slice(0, 200));
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
