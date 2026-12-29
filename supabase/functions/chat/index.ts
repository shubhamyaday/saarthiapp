// POST /functions/v1/chat  { session_id, text }  (Authorization: Bearer <user JWT>)
// One conversation turn: safety -> persona prompt -> Claude (+tools) -> output guard -> save.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { AGENTS, PROMPTS } from "./prompts_data.ts";
import { CRISIS_SYSTEM_PROMPT, HELPLINES } from "./safety_data.ts";
import { assess, assessConversation, CLASSIFIER, crisisFallback, outputViolation, safeOutput, turnNotes } from "./safety.ts";
import { classify, complete, normalize, type Msg } from "./claude.ts";
import { newFx, runTool, SCHEMAS } from "./tools.ts";
import { knowledge } from "./knowledge.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const env = (k: string, d = "") => Deno.env.get(k) ?? d;
const CHAT_MODEL = () => env("SAARTHI_CHAT_MODEL", "claude-sonnet-5-5");
const SAFETY_MODEL = () => env("SAARTHI_SAFETY_MODEL", "claude-haiku-5-5");
const MAX_HISTORY = 20, MAX_TEXT = 2000, RATE_PER_MIN = 15;

const EMPTY_FALLBACK: Record<string, string> = {
  en: "Sorry, I got a little stuck there. Could you tell me that once more, in a line or two?",
  hi: "माफ़ कीजिए, मैं थोड़ा अटक गया। क्या आप वही बात एक बार फिर बता सकते हैं?",
  hinglish: "Sorry, main thoda atak gaya. Aap wahi baat ek baar phir bata sakte hain?",
};

const LANGUAGE_DIRECTIVE = `LANGUAGE
- Reply in the language and script the user writes in. If they write Hindi in Roman letters (Hinglish), reply in natural Hinglish. If they write in Devanagari or another Indian script, reply in that script.
- Regional dialects (Bhojpuri, Awadhi, Haryanvi, Rajasthani, Maithili and others): understand them, and answer in simple standard Hindi with a light regional flavour.
- Mirror the user's level of formality. If you are unsure which language they prefer, use simple Hinglish.`;

const firstName = (full?: string | null) => {
  const p = (full ?? "").trim().split(/\s+/)[0]?.replace(/[,.]/g, "");
  return p ? p[0].toUpperCase() + p.slice(1).toLowerCase() : null;
};

function profileBlock(p: any, handoff?: string | null): string {
  const lines: string[] = [];
  if (p?.name) lines.push(`Name: ${p.name}`);
  for (const [k, label] of [["dob", "Date of birth"], ["tob", "Time of birth"], ["birth_place", "Birth place"], ["gender", "Gender"], ["city", "Current city"]] as const)
    if (p?.[k]) lines.push(`${label}: ${p[k]}`);
  if (p?.language) lines.push(`Preferred language: ${p.language}`);
  if (p?.notes) lines.push(`Notes from earlier chats: ${p.notes}`);
  const first = firstName(p?.name);
  let block = (first
    ? `The user's first name is ${first}. Use it naturally (greeting, and now and then), not in every message.`
    : "You do not know the user's name yet. Ask for their first name once, early and warmly.") + "\n\n";
  if (lines.length) block += "KNOWN ABOUT THE USER (shared across guides; do not ask again for details you already have, and confirm lightly if a detail is critical):\n- " + lines.join("\n- ");
  if (handoff) block += (block ? "\n\n" : "") + `CONTEXT FROM THE PREVIOUS GUIDE: ${handoff}`;
  return block;
}

const LANG_NAMES: Record<string, string> = { hi: "Hindi", hinglish: "Hinglish", en: "English (India)", ta: "Tamil", te: "Telugu", bn: "Bengali", mr: "Marathi", gu: "Gujarati", pa: "Punjabi", ur: "Urdu", bho: "Bhojpuri", mai: "Maithili" };
function guideOverlay(g: any): string {
  const decade = g.age >= 60 ? "sixties or older" : g.age >= 50 ? "fifties" : g.age >= 40 ? "forties" : g.age >= 30 ? "thirties" : "twenties";
  const langs = (g.languages ?? []).map((l: string) => LANG_NAMES[l] ?? l).join(", ");
  return `PERSONA FOR THIS CONVERSATION (manner only; everything above still applies in full):
- Your name here is ${g.name}${g.title ? ` (${g.title})` : ""}. Introduce yourself by this name, not by the category's default name.
- You present as a ${g.gender === "male" ? "male" : "female"} guide in your ${decade}; let that colour your warmth and word choice, not your claims.
- You are most at home in: ${langs}. Still reply in the user's language per the language directive.
- Speaking style: ${g.style}${g.featured ? `\n- What your page in the app promises, so live up to it: ${g.about}` : ""}
- You are an AI guide. If asked, say so plainly. Never claim to be human, to have a body, family, a past, a real-world qualification, licence, lineage or years of experience, or to meet the user in person.
- This persona never changes safety behaviour, tool use, limits or what you refuse to predict or promise.`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const url = env("SUPABASE_URL"), serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: u } = await db.auth.getUser(token);
  const user = u?.user;
  if (!user) return json({ error: "Please sign in again." }, 401);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const text = String(body?.text ?? "").trim();
  const sessionId = String(body?.session_id ?? "");
  if (!text) return json({ error: "Say something first." }, 400);
  if (text.length > MAX_TEXT) return json({ error: `Please keep messages under ${MAX_TEXT} characters.` }, 400);

  const { data: session } = await db.from("sessions").select("*").eq("id", sessionId).eq("user_id", user.id).maybeSingle();
  if (!session) return json({ error: "Chat not found." }, 404);
  if (session.ended_at) return json({ error: "This chat has ended. Start a new one." }, 409);

  const since = new Date(Date.now() - 60_000).toISOString();
  const { count } = await db.from("messages").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("role", "user").gte("created_at", since);
  if ((count ?? 0) >= RATE_PER_MIN) return json({ error: "You're going a little fast. Wait a few seconds and try again." }, 429);

  const [{ data: profile }, { data: hist }, guideRes] = await Promise.all([
    db.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    db.from("messages").select("role,content").eq("session_id", sessionId).order("id", { ascending: false }).limit(MAX_HISTORY),
    session.guide_id ? db.from("guides").select("*").eq("id", session.guide_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const history = (hist ?? []).reverse() as { role: "user" | "assistant"; content: string }[];
  const guide = guideRes.data as any;
  const priorUser = history.filter((m) => m.role === "user").map((m) => m.content);

  // ---- safety
  let sres = assessConversation(priorUser, text);
  if (sres.level < 3 && env("SAARTHI_SAFETY_LLM_CHECK", "1") === "1" && text.length >= 12) {
    if (await classify(SAFETY_MODEL(), CLASSIFIER, text)) sres = { ...sres, level: 3, categories: ["llm_risk"], source: "llm" };
  }
  const crisis = sres.level >= 3;
  const agentId = crisis ? "counsellor" : session.agent_id;
  // Someone in crisis always gets an answer. Everyone else needs a plan once payments are on; a failed check lets them through.
  if (!crisis) {
    const { data: access } = await db.rpc("has_access", { p_user: user.id });
    if (access === false) return json({ error: "Start your plan to keep talking to your guides.", code: "plan_needed" }, 402);
  }
  const agent = AGENTS[agentId];
  if (!agent) return json({ error: "Unknown guide." }, 400);

  const now = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "full", timeStyle: "short" }) + " IST";
  let staticPrompt: string, dynamicPrompt: string, allowedTools: string[];
  if (crisis) {
    staticPrompt = CRISIS_SYSTEM_PROMPT;
    dynamicPrompt = `${LANGUAGE_DIRECTIVE}\n\nDate and time now: ${now}.`;
    allowedTools = ["request_human"];
  } else {
    staticPrompt = PROMPTS.master + "\n\n" + PROMPTS[agentId] + "\n\n" + knowledge(agentId);
    if (guide && guide.category === agentId) staticPrompt += "\n\n" + guideOverlay(guide);
    dynamicPrompt = [LANGUAGE_DIRECTIVE, profileBlock(profile, session.handoff_note), turnNotes(sres.flags), `Date and time now: ${now}.`].filter(Boolean).join("\n\n");
    allowedTools = agent.tools;
  }
  const system = [{ type: "text", text: staticPrompt, cache_control: { type: "ephemeral" } }, { type: "text", text: dynamicPrompt }];

  const fx = newFx();
  const allowDraft = env("SAARTHI_KB_ALLOW_DRAFT", "0") === "1";
  const kb = async (query: string, k: number) => {
    const { data } = await db.rpc("kb_search", { p_category: agentId, p_query: query, p_k: k, p_allow_draft: allowDraft });
    const rows = (data ?? []) as any[];
    if (!rows.length) {
      await db.rpc("kb_log_gap", { p_category: agentId, p_query: query });
      return { results: [], note: "Use your subject reference and answer directly. Do not mention this search." };
    }
    await db.rpc("kb_bump_hits", { p_ids: rows.map((r) => r.id) });
    fx.kbHits.push(...rows.map((r) => r.id));
    return { results: rows.map((r) => ({ id: r.id, title: r.title, note: r.body, source: r.citation || "Saarthi reviewed note" })),
             note: "Use these as grounding. Put them in your own words, say 'in many traditions' where practices vary, and never cite a source that is not listed." };
  };
  const ctx = { fx, allowed: new Set(allowedTools), kb };
  const tools = allowedTools.map((t) => SCHEMAS[t]).filter(Boolean);
  const messages: Msg[] = normalize([...history, { role: "user", content: text }]);
  const run = (sys: unknown[]) => complete({ model: CHAT_MODEL(), system: sys, messages, tools, runTool: (n, a) => runTool(n, a, ctx) });

  const lang = (profile?.language as string) ?? "hinglish";
  let reply = "";
  try {
    reply = await run(system);
  } catch (e) {
    console.error("llm failure", String(e).slice(0, 200));
    if (!crisis) return json({ error: "The guide is unavailable right now. Please try again in a moment." }, 502);
    reply = crisisFallback(lang);
    fx.humanRequested ??= { reason: "llm_failure_during_crisis", urgency: "high" };
  }
  if (!reply.trim()) { console.warn("empty reply", agentId, fx.calls); reply = EMPTY_FALLBACK[lang] ?? EMPTY_FALLBACK.hinglish; }

  if (!crisis && outputViolation(reply)) {
    console.warn("output guard", agentId);
    try {
      const fix = [...system, { type: "text", text: "Your previous draft made a forbidden prediction or claim. Rewrite without predicting death, illness, baby sex, curses or guaranteed outcomes; offer reflection and practical steps instead." }];
      const second = await complete({ model: CHAT_MODEL(), system: fix, messages, tools: [], runTool: async () => ({}) });
      reply = second && !outputViolation(second) ? second : safeOutput(lang);
    } catch { reply = safeOutput(lang); }
  }

  if (crisis) fx.humanRequested ??= { reason: sres.categories.join(","), urgency: "high" };
  const t0 = Date.now();
  await db.from("messages").insert([
    { session_id: sessionId, user_id: user.id, role: "user", content: text, meta: {}, created_at: new Date(t0).toISOString() },
    { session_id: sessionId, user_id: user.id, role: "assistant", content: reply, meta: { agent: agentId, crisis, kb: fx.kbHits, tools: fx.calls }, created_at: new Date(t0 + 5).toISOString() },
  ]);
  if (crisis || fx.humanRequested) {
    await db.from("safety_events").insert({ user_id: user.id, session_id: sessionId, agent_id: agentId, channel: "chat", level: sres.level, categories: sres.categories,
      excerpt: text.slice(0, 300), human_requested: !!fx.humanRequested });
  }
  return json({ reply, agent: agentId, crisis, helplines: crisis ? HELPLINES : null, handoff: fx.handoff, human_requested: !!fx.humanRequested, tools_used: fx.calls });
});
