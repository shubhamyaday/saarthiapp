// Razorpay calls this when a subscription is paid, renewed, fails or is cancelled. Deployed with verify_jwt = false:
// the signature is the check. The event only says which subscription changed; its state is read back from Razorpay.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { sync } from "./razorpay.ts";

const hex = (s: string) => /^[0-9a-f]{64}$/i.test(s) ? Uint8Array.from(s.match(/../g)!, (x) => parseInt(x, 16)) : null;

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("POST only", { status: 405 });
  const secret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");
  if (!secret) return new Response("not configured", { status: 503 });
  const raw = await req.text(), sig = hex(req.headers.get("x-razorpay-signature") ?? "");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  if (!sig || !(await crypto.subtle.verify("HMAC", key, sig, new TextEncoder().encode(raw)))) return new Response("bad signature", { status: 401 });
  try {
    const id = JSON.parse(raw)?.payload?.subscription?.entity?.id;
    if (typeof id === "string" && /^sub_\w+$/.test(id)) {
      const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
      await sync(db, id);
    }
    return new Response("ok");
  } catch (e) {
    console.error("razorpay-webhook", String((e as Error)?.message ?? e).slice(0, 300));
    return new Response("retry", { status: 500 }); // Razorpay sends it again
  }
});
