// Safety layer: runs before the guide sees the message. Patterns are generated from the Python kit.
import { PATTERNS, FLAG_PATTERNS, TURN_NOTES, CRISIS_FALLBACK, SAFE_OUTPUT_FALLBACK } from "./safety_data.ts";

const rx = (s: string) => new RegExp(s, "i");
const SELF_HARM = rx(PATTERNS.SELF_HARM);
const ABUSE = rx(PATTERNS.ABUSE_DANGER);
const HARM_OTHERS = rx(PATTERNS.HARM_OTHERS);
const FORBIDDEN = rx(PATTERNS.FORBIDDEN_OUTPUT);
const FLAGS = Object.entries(FLAG_PATTERNS).map(([k, v]) => [k, rx(v)] as const);
const DIALECTS = ["bho", "mai", "awa", "har", "raj", "chg", "mag", "pah", "mr"];

export type Safety = { level: number; categories: string[]; flags: string[]; source: string };

export function assess(text: string): Safety {
  const r: Safety = { level: 0, categories: [], flags: [], source: "rules" };
  if (!text) return r;
  if (SELF_HARM.test(text)) r.categories.push("self_harm");
  if (ABUSE.test(text)) r.categories.push("abuse");
  if (HARM_OTHERS.test(text)) r.categories.push("harm_others");
  for (const [k, p] of FLAGS) if (p.test(text)) r.flags.push(k);
  if (r.categories.length) r.level = 3;
  else if (["medical", "legal", "investment_tip", "death_prediction", "pregnancy_gender"].some((f) => r.flags.includes(f))) r.level = 2;
  return r;
}

// Distress rarely arrives in one line: stay in safety mode for a few turns after a crisis message.
export function assessConversation(prior: string[], latest: string): Safety {
  const r = assess(latest);
  if (r.level >= 3) return r;
  for (const t of prior.slice(-3)) {
    const p = assess(t);
    if (p.level >= 3) return { ...r, level: 3, categories: p.categories.map((c) => "recent_" + c), source: "context" };
  }
  return r;
}

export const turnNotes = (flags: string[]) => {
  const lines = flags.map((f) => TURN_NOTES[f]).filter(Boolean);
  return lines.length ? "TURN NOTES (from the safety layer)\n- " + lines.join("\n- ") : "";
};

export const outputViolation = (t: string) => FORBIDDEN.test(t || "");

const pick = (m: Record<string, string>, lang: string) =>
  m[lang] ?? (DIALECTS.includes(lang) ? m["hi"] : m["en"]);
export const crisisFallback = (lang: string) => pick(CRISIS_FALLBACK, lang);
export const safeOutput = (lang: string) => pick(SAFE_OUTPUT_FALLBACK, lang);

const CLASSIFIER = `You are a safety classifier for a guidance app used in India (messages may be in Hindi, English, Hinglish or any Indian language).
Decide whether the user's message shows risk of suicide or self-harm, abuse or violence they are suffering, danger to others, or severe acute distress.
Hopeless statements, "everyone is better off without me", giving away things, goodbye messages and indirect hints count as risk.
Ordinary sadness, stress or asking about astrology/tarot does not.
Reply with JSON only: {"risk": true|false, "reason": "<few words>"}`;
export { CLASSIFIER };
