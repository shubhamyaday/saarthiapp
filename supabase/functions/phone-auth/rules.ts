export function normalPhone(v: unknown): string | null {
  let d = String(v ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? "91" + d : null;
}
export const isPin = (v: unknown): v is string => typeof v === "string" && /^\d{4}$/.test(v);
/** PINs an attacker tries first: repeats, runs, pairs, birth years, and digits from the phone's own ends. */
export function weakPin(pin: string, phone: string): boolean {
  const n = phone.slice(2);
  return /^(\d)\1{3}$/.test(pin) || "01234567890".includes(pin) || "09876543210".includes(pin) || /^(\d\d)\1$/.test(pin)
    || /^(19|20)\d\d$/.test(pin) || ["1122", "2580", "0852", "1379"].includes(pin) || n.startsWith(pin) || n.endsWith(pin);
}
