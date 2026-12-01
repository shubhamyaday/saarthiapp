// Tools the guides call instead of computing from memory.
import { CITIES, DECK, DIRECTIONS, SPREADS, VASTU_ROOMS } from "./tools_data.ts";

export type Fx = {
  handoff: { guide: string; summary: string } | null;
  humanRequested: { reason: string; urgency: string } | null;
  calls: string[];
  kbHits: string[];
};
export const newFx = (): Fx => ({ handoff: null, humanRequested: null, calls: [], kbHits: [] });

const AGENT_IDS = ["astrology", "tarot", "numerology", "vastu", "pandit", "counsellor", "friend"];

export const SCHEMAS: Record<string, unknown> = {
  numerology_calc: {
    name: "numerology_calc",
    description: "Compute Life Path, Mulank, Bhagyank, Personal Year and name numbers (Expression, Soul Urge, Personality). Always use this instead of mental arithmetic. Name must be romanised (transliterate Indic names).",
    input_schema: { type: "object", properties: {
      dob: { type: "string", description: "Date of birth YYYY-MM-DD" },
      name: { type: "string", description: "Full name in Latin letters" },
      system: { type: "string", enum: ["pythagorean", "chaldean"] } } },
  },
  draw_tarot: {
    name: "draw_tarot",
    description: "Fairly draw tarot cards at random for a spread. Never choose cards yourself. Ask the user's permission first.",
    input_schema: { type: "object", properties: {
      spread: { type: "string", enum: Object.keys(SPREADS).sort() }, allow_reversed: { type: "boolean" } }, required: ["spread"] },
  },
  vastu_zone_guide: {
    name: "vastu_zone_guide",
    description: "Traditional Vastu placement guidance for a room and/or direction, with easy non-structural fixes. Directions: N, NE, E, SE, S, SW, W, NW.",
    input_schema: { type: "object", properties: {
      room: { type: "string", enum: Object.keys(VASTU_ROOMS).sort() },
      direction: { type: "string", enum: Object.keys(DIRECTIONS).sort() },
      entrance_facing: { type: "string", enum: Object.keys(DIRECTIONS).sort() } } },
  },
  geocode_place: {
    name: "geocode_place",
    description: "Look up latitude, longitude and time zone for a city or town (needed for kundli and panchang).",
    input_schema: { type: "object", properties: { place: { type: "string" } }, required: ["place"] },
  },
  kundli: {
    name: "kundli",
    description: "Vedic birth chart: lagna, planets, nakshatra, houses and Vimshottari dasha. Needs exact birth date, time and place (use geocode_place first for lat/lon). You must convert the date to YYYY-MM-DD and the time to 24-hour HH:MM yourself; ask the user if unclear.",
    input_schema: { type: "object", properties: {
      dob: { type: "string", description: "YYYY-MM-DD" }, tob: { type: "string", description: "24-hour HH:MM, local time" },
      lat: { type: "number" }, lon: { type: "number" },
      tz_offset_hours: { type: "number", description: "UTC offset in hours, 5.5 for India" } }, required: ["dob", "tob", "lat", "lon"] },
  },
  panchang: {
    name: "panchang",
    description: "Daily panchang for a place: tithi, nakshatra, yoga, karana, sunrise/sunset. Use for festival timing and muhurat questions.",
    input_schema: { type: "object", properties: {
      date: { type: "string", description: "YYYY-MM-DD" }, lat: { type: "number" }, lon: { type: "number" },
      tz_offset_hours: { type: "number" } }, required: ["date", "lat", "lon"] },
  },
  search_knowledge: {
    name: "search_knowledge",
    description: "Search Saarthi's expert-reviewed notes for your subject (rules, meanings, rituals, remedies, how-tos). Call it before explaining a rule, meaning, ritual or remedy. Write the query in English keywords, e.g. 'saturn sade sati meaning'.",
    input_schema: { type: "object", properties: { query: { type: "string", description: "English keywords" }, k: { type: "integer" } }, required: ["query"] },
  },
  handoff_to_guide: {
    name: "handoff_to_guide",
    description: "Offer the user a warm handoff to another Saarthi guide. Call after you have answered your part. Include a one-line summary so the user does not repeat themselves.",
    input_schema: { type: "object", properties: {
      guide: { type: "string", enum: AGENT_IDS }, summary: { type: "string", description: "One-line context for the next guide" } }, required: ["guide", "summary"] },
  },
  request_human: {
    name: "request_human",
    description: "Ask the Saarthi support team to have a real person reach out. Use when the user is in distress or asks for a human.",
    input_schema: { type: "object", properties: { reason: { type: "string" }, urgency: { type: "string", enum: ["normal", "high"] } }, required: ["reason"] },
  },
};

// ---------------- numerology
const PYTH: Record<string, number> = {};
"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach((c, i) => (PYTH[c] = (i % 9) + 1));
const CHALDEAN: Record<string, number> = {};
const chal: [string, number][] = [["AIJQY", 1], ["BKR", 2], ["CGLS", 3], ["DMT", 4], ["EHNX", 5], ["UVW", 6], ["OZ", 7], ["FP", 8]];
for (const [letters, n] of chal) for (const c of letters) CHALDEAN[c] = n;
const MASTERS = [11, 22, 33];
const digits = (n: number) => String(n).split("").reduce((a, d) => a + Number(d), 0);

function reduce(n: number, keepMaster = true): [number, number[]] {
  const chain = [n];
  while (n > 9 && !(keepMaster && MASTERS.includes(n))) { n = digits(n); chain.push(n); }
  return [n, chain];
}
const fmt = (c: number[]) => c.join(" -> ");

function numerology(a: any) {
  const out: any = { system: a.system === "chaldean" ? "chaldean" : "pythagorean", steps: [] };
  if (!a.dob && !a.name) return { error: "provide dob and/or name" };
  if (a.dob) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(a.dob));
    if (!m) return { error: "dob must be YYYY-MM-DD" };
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const [dr, dc] = reduce(d), [mr, mc] = reduce(mo), [yr, yc] = reduce(y);
    const [lp, lpc] = reduce(dr + mr + yr);
    out.life_path = lp;
    out.steps.push(`Life Path: day ${d} (${fmt(dc)}) + month ${mo} (${fmt(mc)}) + year ${y} (${fmt(yc)}) = ${dr}+${mr}+${yr} = ${dr + mr + yr} (${fmt(lpc)})`);
    const [mulank, mk] = reduce(d, false);
    out.birthday_number_mulank = mulank;
    out.steps.push(`Mulank (birth-day number): ${d} (${fmt(mk)})`);
    const total = digits(Number(`${String(d).padStart(2, "0")}${String(mo).padStart(2, "0")}${y}`));
    const [bh, bc] = reduce(total, false);
    out.destiny_number_bhagyank = bh;
    out.steps.push(`Bhagyank (all digits of the date): ${fmt([total, ...bc.slice(1)])}`);
    const year = new Date().getFullYear();
    const pyTotal = dr + mr + reduce(year, false)[0];
    const [py, pc] = reduce(pyTotal, false);
    out.personal_year = py; out.personal_year_for = year;
    out.steps.push(`Personal Year ${year}: ${dr} + ${mr} + ${reduce(year, false)[0]} = ${pyTotal} (${fmt(pc)})`);
  }
  if (a.name) {
    const table = out.system === "chaldean" ? CHALDEAN : PYTH;
    const letters = String(a.name).toUpperCase().split("").filter((c) => c in table);
    if (!letters.length) return { error: "name must contain Latin letters (transliterate first)" };
    const keep = out.system !== "chaldean";
    const expTotal = letters.reduce((s, c) => s + table[c], 0);
    const [exp, ec] = reduce(expTotal, keep);
    out.expression_number = exp;
    out.steps.push(`Expression (${out.system}): letters sum ${expTotal} (${fmt(ec)})`);
    if (keep) {
      const vowels = "AEIOU";
      const vt = letters.filter((c) => vowels.includes(c)).reduce((s, c) => s + table[c], 0);
      const ct = letters.filter((c) => !vowels.includes(c)).reduce((s, c) => s + table[c], 0);
      const [su, suc] = reduce(vt), [pe, pec] = reduce(ct);
      out.soul_urge_number = su; out.personality_number = pe;
      out.steps.push(`Soul Urge (vowels): ${vt} (${fmt(suc)}); Personality (consonants): ${ct} (${fmt(pec)}). Y is counted as a consonant.`);
    }
    out.name_used = String(a.name).trim().split(/\s+/).join(" ");
  }
  out.note = "Numerology is a traditional framework, not science. Master numbers 11/22/33 are kept in Life Path and name numbers (Pythagorean).";
  return out;
}

// ---------------- tarot (cryptographic randomness)
function rand(n: number): number {
  const buf = new Uint32Array(1);
  const limit = Math.floor(0xffffffff / n) * n;
  do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
  return buf[0] % n;
}
function tarot(a: any) {
  const spread = a.spread ?? "three_situation";
  const positions = SPREADS[spread];
  if (!positions) return { error: `unknown spread; choose one of ${Object.keys(SPREADS).sort().join(", ")}` };
  const deck = [...DECK];
  for (let i = deck.length - 1; i > 0; i--) { const j = rand(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  const reversedOk = a.allow_reversed !== false;
  return {
    spread,
    cards: positions.map((position, i) => ({ position, card: deck[i], orientation: reversedOk && rand(2) === 1 ? "reversed" : "upright" })),
    note: "Interpret as reflection, not prediction. Do not draw again for the same question.",
  };
}

// ---------------- vastu
function vastu(a: any) {
  const out: any = { tradition_note: "Traditional design guidance, not science. Prefer non-structural fixes. Never compromise safety.", directions: {} };
  const dir = a.direction ? String(a.direction).toUpperCase() : null;
  if (dir) {
    if (!DIRECTIONS[dir]) return { error: `direction must be one of ${Object.keys(DIRECTIONS).sort().join(", ")}` };
    const [name, ruler, element, theme] = DIRECTIONS[dir];
    out.directions[dir] = { name, ruler, element, traditionally_linked_with: theme };
  }
  if (a.room) {
    const key = String(a.room).toLowerCase().replace(/ /g, "_");
    const info = VASTU_ROOMS[key];
    if (!info) return { error: `unknown room; choose one of ${Object.keys(VASTU_ROOMS).sort().join(", ")}` };
    out.room = key; out.preferred_directions = info.preferred; out.avoid_directions = info.avoid; out.easy_fixes = info.fixes;
    if (dir) out.verdict = info.preferred.includes(dir) ? "traditionally preferred"
      : info.avoid.includes(dir) ? "traditionally avoided; use the easy fixes, do not rebuild" : "neutral; no strong tradition either way";
  }
  if (a.entrance_facing) {
    const e = String(a.entrance_facing).toUpperCase();
    if (DIRECTIONS[e]) { const [name, ruler, element, theme] = DIRECTIONS[e]; out.entrance_facing = { direction: e, name, ruler, element, traditionally_linked_with: theme }; }
  }
  if (!a.room && !dir && !a.entrance_facing) out.rooms = Object.keys(VASTU_ROOMS).sort();
  return out;
}

// ---------------- geocode (Open-Meteo, with an offline city fallback)
function offlineCity(place: string) {
  const key = place.toLowerCase().replace(/[^a-z ,]/g, " ").split(",")[0].trim();
  for (const t of [key, ...key.split(/\s+/)]) {
    if (CITIES[t]) return { place: t.replace(/\b\w/g, (c) => c.toUpperCase()), country: "India", lat: CITIES[t][0], lon: CITIES[t][1], tz_offset_hours: 5.5, note: "approximate city-centre coordinates" };
  }
  return null;
}
async function geocode(place: string) {
  try {
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=3&language=en&format=json`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error("geocode http " + r.status);
    const res = (await r.json()).results ?? [];
    if (res.length) {
      const best = res.find((x: any) => x.country_code === "IN") ?? res[0];
      return { place: best.name, admin: best.admin1, country: best.country, lat: best.latitude, lon: best.longitude, tz_name: best.timezone,
               tz_offset_hours: best.country_code === "IN" ? 5.5 : undefined, alternatives: res.slice(0, 3).map((x: any) => `${x.name}, ${x.admin1 ?? ""}, ${x.country ?? ""}`) };
    }
  } catch { /* fall through to offline */ }
  return offlineCity(place) ?? { error: `could not find '${place}'. Ask for the nearest big city.` };
}

// ---------------- AstrologyAPI.com (kundli, panchang)
async function astroPost(path: string, body: unknown) {
  const u = Deno.env.get("ASTROLOGY_API_USER_ID"), k = Deno.env.get("ASTROLOGY_API_KEY");
  if (!u || !k) throw new Error("chart service is not configured");
  const r = await fetch(`https://json.astrologyapi.com/v1/${path}`, {
    method: "POST", signal: AbortSignal.timeout(12000),
    headers: { authorization: "Basic " + btoa(`${u}:${k}`), "Content-Type": "application/json", "Accept-Language": "en" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`chart service returned ${r.status}`);
  return r.json();
}
function birthBody(a: any) {
  const d = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(a.dob ?? ""));
  const t = /^(\d{1,2}):(\d{2})$/.exec(String(a.tob ?? ""));
  if (!d) throw new Error("dob must be YYYY-MM-DD");
  if (!t) throw new Error("tob must be 24-hour HH:MM");
  return { day: +d[3], month: +d[2], year: +d[1], hour: +t[1], min: +t[2], lat: Number(a.lat), lon: Number(a.lon), tzone: a.tz_offset_hours ?? 5.5 };
}
async function kundli(a: any) {
  const body = birthBody(a);
  const [planets, dasha] = await Promise.all([astroPost("planets", body), astroPost("current_vdasha", body)]);
  let lagna: any = null, moon: any = null;
  const out: Record<string, any> = {};
  for (const p of planets as any[]) {
    if (p.name === "Ascendant") { lagna = { sign: p.sign, degree_in_sign: +Number(p.normDegree ?? 0).toFixed(2) }; continue; }
    out[p.name] = { sign: p.sign, degree_in_sign: +Number(p.normDegree ?? 0).toFixed(2), house: p.house, nakshatra: p.nakshatra, pada: p.nakshatra_pad,
                    retrograde: p.isRetro === true || String(p.isRetro).toLowerCase() === "true" };
    if (p.name === "Moon") moon = out[p.name];
  }
  if (!lagna || !moon) throw new Error("chart response was missing the ascendant or the Moon");
  return {
    source: "astrologyapi.com", ayanamsa: "Lahiri (provider default)", house_system: "whole sign", lagna,
    moon_sign_rashi: moon.sign, birth_nakshatra: { name: moon.nakshatra, pada: moon.pada }, planets: out,
    dasha: {
      current_mahadasha: { lord: dasha.major?.planet, from: dasha.major?.start, to: dasha.major?.end },
      current_antardasha: { lord: dasha.minor?.planet, start: dasha.minor?.start, end: dasha.minor?.end },
    },
    note: "Chart from a hosted astrology API. Accuracy depends on the exact birth time and place.",
  };
}
async function panchang(a: any) {
  const d = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(a.date ?? ""));
  if (!d) throw new Error("date must be YYYY-MM-DD");
  const body = { day: +d[3], month: +d[2], year: +d[1], hour: 6, min: 0, lat: Number(a.lat), lon: Number(a.lon), tzone: a.tz_offset_hours ?? 5.5 };
  return { source: "astrologyapi.com", ...(await astroPost("basic_panchang", body)) };
}

export type Ctx = { fx: Fx; allowed: Set<string>; kb: (q: string, k: number) => Promise<unknown> };

export async function runTool(name: string, a: any, c: Ctx): Promise<unknown> {
  c.fx.calls.push(name);
  if (!c.allowed.has(name)) return { error: `tool '${name}' is not available to this guide` };
  try {
    switch (name) {
      case "numerology_calc": return numerology(a);
      case "draw_tarot": return tarot(a);
      case "vastu_zone_guide": return vastu(a);
      case "geocode_place": return await geocode(String(a.place ?? ""));
      case "kundli": return await kundli(a);
      case "panchang": return await panchang(a);
      case "search_knowledge": return await c.kb(String(a.query ?? ""), Number(a.k ?? 3));
      case "handoff_to_guide":
        if (!AGENT_IDS.includes(a.guide)) return { error: "unknown guide" };
        c.fx.handoff = { guide: a.guide, summary: String(a.summary ?? "").slice(0, 300) };
        return { ok: true, note: "The app will show the user a handoff button. Tell them warmly." };
      case "request_human":
        c.fx.humanRequested = { reason: String(a.reason ?? "").slice(0, 300), urgency: a.urgency === "high" ? "high" : "normal" };
        return { ok: true, note: "Human support has been requested." };
      default: return { error: `unknown tool ${name}` };
    }
  } catch (e) {
    const m = String((e as Error).message ?? e);
    if (/not configured|chart service|dob must|tob must|date must|missing/.test(m))
      return { error: `${m}. If it is a missing or unclear detail, ask the user to confirm it and try once more; if the service is unavailable, say so honestly and give general guidance only.` };
    return { error: "tool failed; say so briefly and give general guidance." };
  }
}
