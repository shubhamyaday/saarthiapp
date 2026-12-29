// POST /functions/v1/billing  { action }  (Authorization: Bearer <user JWT>)
//   subscribe -> { url }     sync -> { ok }     cancel -> { ok }
//   admin: plan_status -> { ready }     plan_save { enabled, trial_paise, trial_days, monthly_paise } -> { ok }
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { KEY_ID, ready, rzp, sync } from "./razorpay.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const LIVE = ["authenticated", "active", "pending"];
const HOUR = 3600;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: u } = await db.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, ""));
  const user = u?.user;
  if (!user) return json({ error: "Please sign in again." }, 401);
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const ok = <T>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data; };

  try {
    if (b?.action === "plan_status" || b?.action === "plan_save") {
      const me = ok(await db.from("profiles").select("is_admin").eq("id", user.id).maybeSingle()) as any;
      if (!me?.is_admin) return json({ error: "Only an admin can do this." }, 403);
      if (b.action === "plan_status") return json({ ready: ready() });
      const n = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
      if (!n(b.trial_paise, 100, 100000)) return json({ error: "The trial price must be ₹1 to ₹1,000." }, 400);
      if (!n(b.trial_days, 1, 90)) return json({ error: "The trial must be 1 to 90 days." }, 400);
      if (!n(b.monthly_paise, 100, 1000000)) return json({ error: "The monthly price must be ₹1 to ₹10,000." }, 400);
      if (b.enabled === true && !ready()) return json({ error: "Add the Razorpay keys in Supabase before switching payments on." }, 409);
      ok(await db.from("app_plan").update({ enabled: b.enabled === true, trial_paise: b.trial_paise, trial_days: b.trial_days, monthly_paise: b.monthly_paise, updated_at: new Date().toISOString(), updated_by: user.id }).eq("id", true));
      return json({ ok: true });
    }

    if (!["subscribe", "sync", "cancel"].includes(b?.action)) return json({ error: "Unknown action." }, 400);
    if (!ready()) return json({ error: "Payments are not switched on yet." }, 409);
    // Any subscription that Razorpay may still change: refresh it before deciding anything.
    const open = ok(await db.from("subscriptions").select("id").eq("user_id", user.id).in("status", ["created", "halted", "paused", ...LIVE]).order("created_at", { ascending: false }).limit(5)) as { id: string }[];
    for (const s of open) await sync(db, s.id);
    if (b.action === "sync") return json({ ok: true });

    const subs = ok(await db.from("subscriptions").select("*").eq("user_id", user.id).order("created_at", { ascending: false })) as any[];
    const stop = subs.filter((s) => [...LIVE, "halted", "paused"].includes(s.status));

    if (b.action === "cancel") {
      // Stops at Razorpay right away, so nothing more is charged. Days already paid for stay open (paid_until).
      for (const s of stop) { await rzp("POST", `/subscriptions/${s.id}/cancel`, { cancel_at_cycle_end: 0 }); await sync(db, s.id); }
      return json({ ok: true });
    }

    const plan = ok(await db.from("app_plan").select("*").single()) as any;
    if (!plan.enabled) return json({ error: "Everything is free right now. There is nothing to pay." }, 409);
    if (stop.some((s) => LIVE.includes(s.status))) return json({ error: "You already have a plan." }, 409);
    for (const s of stop) { await rzp("POST", `/subscriptions/${s.id}/cancel`, { cancel_at_cycle_end: 0 }); await sync(db, s.id); }

    const trial = !(ok(await db.rpc("trial_used", { p_user: user.id })));
    const waiting = subs.filter((s) => s.status === "created");
    const same = waiting.find((s) => s.monthly_paise === plan.monthly_paise && s.trial_paise === (trial ? plan.trial_paise : null) && Date.now() - Date.parse(s.created_at) < 30 * 60_000
      && (!trial || Math.abs(Date.parse(s.trial_ends_at) - Date.parse(s.created_at) - (plan.trial_days * 24 + 1) * HOUR * 1000) < 60_000));
    if (same) return json({ url: same.pay_url });
    // An older unpaid link must not be paid as well as the new one.
    for (const s of waiting) { await rzp("POST", `/subscriptions/${s.id}/cancel`, { cancel_at_cycle_end: 0 }).catch(() => {}); await sync(db, s.id); }

    let planId = (ok(await db.from("provider_plans").select("plan_id").eq("key_id", KEY_ID).eq("monthly_paise", plan.monthly_paise).maybeSingle()) as any)?.plan_id;
    if (!planId) {
      planId = (await rzp("POST", "/plans", { period: "monthly", interval: 1, item: { name: "Saarthi monthly", amount: plan.monthly_paise, currency: "INR" } })).id;
      ok(await db.from("provider_plans").upsert({ key_id: KEY_ID, monthly_paise: plan.monthly_paise, plan_id: planId }));
    }
    const now = Math.floor(Date.now() / 1000);
    // The payment link lasts an hour, so the trial gets that hour on top and is never shorter than promised.
    const ends = now + plan.trial_days * 24 * HOUR + HOUR;
    const sub = await rzp("POST", "/subscriptions", {
      plan_id: planId, total_count: 120, customer_notify: 1, expire_by: now + HOUR, notes: { user_id: user.id },
      ...(trial ? { start_at: ends, addons: [{ item: { name: `Saarthi ${plan.trial_days}-day trial`, amount: plan.trial_paise, currency: "INR" } }] } : {}),
    });
    ok(await db.from("subscriptions").insert({ id: sub.id, user_id: user.id, status: sub.status, monthly_paise: plan.monthly_paise, pay_url: sub.short_url,
      trial_paise: trial ? plan.trial_paise : null, trial_ends_at: trial ? new Date(ends * 1000).toISOString() : null }));
    return json({ url: sub.short_url });
  } catch (e) {
    console.error("billing", String((e as Error)?.message ?? e).slice(0, 300));
    return json({ error: "The payment service did not answer. Please try again in a minute." }, 502);
  }
});
