// Razorpay calls shared by billing and razorpay-webhook (the webhook folder holds an identical copy).
export const KEY_ID = Deno.env.get("RAZORPAY_KEY_ID") ?? "", SECRET = Deno.env.get("RAZORPAY_KEY_SECRET") ?? "";
export const ready = () => !!KEY_ID && !!SECRET && !!Deno.env.get("RAZORPAY_WEBHOOK_SECRET");

export async function rzp(method: string, path: string, body?: unknown): Promise<any> {
  const r = await fetch(`https://api.razorpay.com/v1${path}`, {
    method, headers: { Authorization: "Basic " + btoa(`${KEY_ID}:${SECRET}`), "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`razorpay ${method} ${path.split("/")[1]} ${r.status}: ${j?.error?.description ?? ""}`);
  return j;
}

const iso = (s: number) => new Date(s * 1000).toISOString();
/** Until when has this been paid for? Null when Razorpay shows no new payment, so earlier access is left alone. */
export function paidUntil(sub: any, trialEndsAt: string | null): string | null {
  if (sub.status === "active" && sub.paid_count > 0 && sub.current_end) return iso(sub.current_end);
  if (["authenticated", "active", "pending"].includes(sub.status) && trialEndsAt) return trialEndsAt; // the upfront trial amount was paid
  return null;
}

/** Copies the current state from Razorpay. Always asks Razorpay, so late or repeated webhooks cannot undo anything. */
export async function sync(db: any, id: string): Promise<string | null> {
  const { data: row, error: e1 } = await db.from("subscriptions").select("id,trial_ends_at,paid_until").eq("id", id).maybeSingle();
  if (e1) throw e1;
  if (!row) return null;
  const sub = await rzp("GET", `/subscriptions/${id}`);
  const until = paidUntil(sub, row.trial_ends_at);
  const keep = until && (!row.paid_until || Date.parse(until) > Date.parse(row.paid_until)) ? { paid_until: until } : {};
  const { error } = await db.from("subscriptions").update({ status: sub.status, updated_at: new Date().toISOString(), ...keep }).eq("id", id);
  if (error) throw error;
  return sub.status;
}
