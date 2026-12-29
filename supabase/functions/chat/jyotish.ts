// Vedic birth chart and daily panchang, worked out here with astronomy-engine. No outside service or key.
// Sidereal zodiac with Lahiri ayanamsa, whole-sign houses, mean lunar nodes, Vimshottari dasha (365.25-day years).
import * as A from "npm:astronomy-engine@2.1.19";

const RASHI = ["Mesh (Aries)", "Vrishabh (Taurus)", "Mithun (Gemini)", "Kark (Cancer)", "Simha (Leo)", "Kanya (Virgo)", "Tula (Libra)", "Vrishchik (Scorpio)", "Dhanu (Sagittarius)", "Makar (Capricorn)", "Kumbh (Aquarius)", "Meen (Pisces)"];
const LORD = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"];
const NAK = ["Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"];
const DASHA: [string, number][] = [["Ketu", 7], ["Venus", 20], ["Sun", 6], ["Moon", 10], ["Mars", 7], ["Rahu", 18], ["Jupiter", 16], ["Saturn", 19], ["Mercury", 17]];
const TITHI = ["Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami", "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi"];
const YOGA = ["Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana", "Atiganda", "Sukarma", "Dhriti", "Shula", "Ganda", "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra", "Siddhi", "Vyatipata", "Variyan", "Parigha", "Shiva", "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma", "Indra", "Vaidhriti"];
const VAR = ["Ravivar (Sunday)", "Somvar (Monday)", "Mangalvar (Tuesday)", "Budhvar (Wednesday)", "Guruvar (Thursday)", "Shukravar (Friday)", "Shanivar (Saturday)"];
const EXALT: Record<string, number> = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
const BODY: [string, A.Body][] = [["Sun", A.Body.Sun], ["Moon", A.Body.Moon], ["Mars", A.Body.Mars], ["Mercury", A.Body.Mercury], ["Jupiter", A.Body.Jupiter], ["Venus", A.Body.Venus], ["Saturn", A.Body.Saturn]];

const mod = (x: number, n = 360) => ((x % n) + n) % n, RAD = Math.PI / 180, SPAN = 360 / 27, DAY = 864e5, YEAR = 365.25 * DAY;
const cent = (d: Date) => A.MakeTime(d).tt / 36525;
const ayanamsa = (d: Date) => { const T = cent(d); return 23.857 + (5028.796195 * T + 1.1054 * T * T) / 3600; };
/** Tropical longitude of date. */
function tropical(name: string, d: Date): number {
  const t = A.MakeTime(d);
  if (name === "Rahu" || name === "Ketu") { const T = t.tt / 36525; return mod(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T + (name === "Ketu" ? 180 : 0)); }
  if (name === "Sun") return A.SunPosition(t).elon;
  if (name === "Moon") return A.EclipticGeoMoon(t).lon;
  return A.Ecliptic(A.GeoVector(BODY.find((b) => b[0] === name)![1], t, true)).elon;
}
const sidereal = (name: string, d: Date) => mod(tropical(name, d) - ayanamsa(d));
function lagna(d: Date, lat: number, lon: number): number {
  const e = (23.43929 - 0.0130042 * cent(d)) * RAD, r = mod(A.SiderealTime(A.MakeTime(d)) * 15 + lon) * RAD;
  return mod(Math.atan2(Math.cos(r), -(Math.sin(r) * Math.cos(e) + Math.tan(lat * RAD) * Math.sin(e))) / RAD - ayanamsa(d));
}
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const place = (x: number) => { const n = Math.floor(x / SPAN); return { sign: RASHI[Math.floor(x / 30)], degree_in_sign: +(x % 30).toFixed(1), nakshatra: NAK[n], pada: Math.floor((x % SPAN) / (SPAN / 4)) + 1 }; };
const ymd = (s: unknown, what: string) => {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(s ?? "")), p = m && [+m[1], +m[2], +m[3]];
  const d = p && new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  if (!p || !d || d.getUTCMonth() !== p[1] - 1 || p[0] < 1900 || p[0] > 2100) throw new Error(`${what} must be a real date as YYYY-MM-DD`);
  return p;
};
const where = (a: any) => { const lat = Number(a.lat), lon = Number(a.lon), tz = a.tz_offset_hours == null ? 5.5 : Number(a.tz_offset_hours);
  if (a.lat == null || a.lon == null || !(Math.abs(lat) <= 66) || !(Math.abs(lon) <= 180) || !(Math.abs(tz) <= 14)) throw new Error("lat and lon are missing or out of range: use geocode_place first");
  return { lat, lon, tz }; };

export function kundli(a: any, now = Date.now()) {
  const p = ymd(a.dob, "dob"), known = a.tob != null && String(a.tob).trim() !== "";
  const m = known ? /^(\d{1,2}):(\d{2})$/.exec(String(a.tob)) : null;
  if (known && (!m || +m[1] > 23 || +m[2] > 59)) throw new Error("tob must be 24-hour HH:MM");
  const { lat, lon, tz } = where(known ? a : { lat: 0, lon: 0, tz_offset_hours: a.tz_offset_hours });
  const birth = new Date(Date.UTC(p[0], p[1] - 1, p[2], m ? +m[1] : 12, m ? +m[2] : 0) - tz * 36e5);
  if (birth.getTime() > now) throw new Error("dob must not be in the future");
  const pos: Record<string, number> = {};
  for (const n of [...BODY.map((b) => b[0]), "Rahu", "Ketu"]) pos[n] = sidereal(n, birth);
  const moonSign = Math.floor(pos.Moon / 30), asc = known ? lagna(birth, lat, lon) : null, ascSign = asc === null ? null : Math.floor(asc / 30);
  const planets: Record<string, unknown> = {};
  for (const [n, x] of Object.entries(pos)) {
    const s = Math.floor(x / 30), node = n === "Rahu" || n === "Ketu";
    planets[n] = { ...place(x), ...(ascSign === null ? {} : { house: mod(s - ascSign, 12) + 1 }), house_from_moon: mod(s - moonSign, 12) + 1,
      retrograde: node || (!["Sun", "Moon"].includes(n) && mod(tropical(n, new Date(birth.getTime() + DAY / 2)) - tropical(n, new Date(birth.getTime() - DAY / 2)) + 180) - 180 < 0),
      ...(node ? {} : { dignity: s === EXALT[n] ? "exalted (uchcha)" : s === mod(EXALT[n] + 6, 12) ? "debilitated (neecha)" : LORD[s] === n ? "own sign (swakshetra)" : "neutral" }) };
  }
  const houses = ascSign === null ? undefined : Array.from({ length: 12 }, (_, i) => { const s = (ascSign + i) % 12, l = LORD[s]; return { house: i + 1, sign: RASHI[s], lord: l, lord_sits_in_house: mod(Math.floor(pos[l] / 30) - ascSign, 12) + 1, planets_here: Object.keys(pos).filter((n) => Math.floor(pos[n] / 30) === s) }; });

  // Dasha needs the Moon to the minute, so it is given only when the birth time is known.
  let dasha: unknown = "needs the birth time";
  if (known) {
    const n = Math.floor(pos.Moon / SPAN), list = [];
    let start = birth.getTime() - ((pos.Moon % SPAN) / SPAN) * DASHA[n % 9][1] * YEAR, cur: any = null;
    for (let i = 0; i < 10; i++) {
      const [lord, len] = DASHA[(n + i) % 9], end = start + len * YEAR;
      if (start <= now && end > now) {
        let s = start; const sub = [];
        for (let k = 0; k < 9; k++) { const [l2, y2] = DASHA[(n + i + k) % 9], e = s + (len * y2 / 120) * YEAR; sub.push({ lord: l2, from: day(s), to: day(e) }); if (s <= now && e > now) cur = { mahadasha: { lord, from: day(start), to: day(end) }, antardasha: sub[k] }; s = e; }
        cur.antardashas_in_this_mahadasha = sub;
      }
      if (end > birth.getTime()) list.push({ lord, from: day(Math.max(start, birth.getTime())), to: day(end) });
      start = end;
    }
    dasha = { current: cur, mahadashas: list };
  }
  // Where the slow planets are today, counted from the birth Moon.
  const t = new Date(now), tr = (n: string) => { const s = Math.floor(sidereal(n, t) / 30); return { sign: RASHI[s], house_from_moon: mod(s - moonSign, 12) + 1, ...(ascSign === null ? {} : { house_from_lagna: mod(s - ascSign, 12) + 1 }) }; };
  const sat = tr("Saturn").house_from_moon, mars = Math.floor(pos.Mars / 30);
  const manglik = (from: number) => [1, 2, 4, 7, 8, 12].includes(mod(mars - from, 12) + 1);
  return {
    method: "Sidereal, Lahiri ayanamsa, whole-sign houses, mean nodes, Vimshottari", birth_time_known: known,
    lagna: asc === null ? "needs the birth time" : { ...place(asc), lord: LORD[ascSign!] },
    moon_sign_rashi: RASHI[moonSign], birth_nakshatra: place(pos.Moon).nakshatra + " pada " + place(pos.Moon).pada, sun_sign_vedic: RASHI[Math.floor(pos.Sun / 30)],
    planets, houses, dasha,
    transits_today: { date: day(now), Saturn: tr("Saturn"), Jupiter: tr("Jupiter"), Rahu: tr("Rahu"), Ketu: tr("Ketu") },
    sade_sati: [12, 1, 2].includes(sat) ? { running: true, phase: sat === 12 ? "first (Saturn in the 12th from Moon)" : sat === 1 ? "middle (Saturn over the Moon)" : "last (Saturn in the 2nd from Moon)" } : { running: false, small_dhaiya: sat === 4 || sat === 8 },
    mangal_dosha: { from_lagna: ascSign === null ? "needs the birth time" : manglik(ascSign), from_moon: manglik(moonSign), note: "Common in many charts and widely over-emphasised. Never present it as danger or a reason to refuse a match." },
    note: known ? "The lagna changes about every two hours. If the birth time is approximate, say the houses may shift." : "No birth time: read from the Moon sign only. Moon sign itself can differ on days the Moon changed sign; say so if the degree is under 7 or over 23.",
  };
}

const elong = (d: Date) => mod(tropical("Moon", d) - tropical("Sun", d));
/** When does this ever-growing angle next cross a multiple of `step`? */
function nextEdge(f: (d: Date) => number, step: number, from: Date): Date {
  const i = Math.floor(f(from) / step); let lo = from.getTime(), hi = lo;
  do { lo = hi; hi += 2 * 36e5; } while (Math.floor(f(new Date(hi)) / step) === i);
  for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (Math.floor(f(new Date(mid)) / step) === i) lo = mid; else hi = mid; }
  return new Date(hi);
}
const karana = (h: number) => h === 0 ? "Kimstughna" : h >= 57 ? ["Shakuni", "Chatushpada", "Naga"][h - 57] : ["Bava", "Balava", "Kaulava", "Taitila", "Garaja", "Vanija", "Vishti (Bhadra)"][(h - 1) % 7];

export function panchang(a: any) {
  const p = ymd(a.date, "date"), { lat, lon, tz } = where(a);
  const midnight = new Date(Date.UTC(p[0], p[1] - 1, p[2]) - tz * 36e5), ob = new A.Observer(lat, lon, 0);
  const up = A.SearchRiseSet(A.Body.Sun, ob, +1, midnight, 1)?.date, dn = up && A.SearchRiseSet(A.Body.Sun, ob, -1, up, 1)?.date;
  if (!up || !dn) throw new Error("date must be one with a sunrise at this place");
  const moonrise = A.SearchRiseSet(A.Body.Moon, ob, +1, midnight, 1)?.date;
  const clock = (d: Date) => { const x = new Date(d.getTime() + tz * 36e5 + 3e4), h = x.getUTCHours(), next = x.getTime() - Date.UTC(p[0], p[1] - 1, p[2]) >= DAY; return `${h % 12 || 12}:${String(x.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}${next ? " next day" : ""}`; };
  const wd = new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay(), len = (dn.getTime() - up.getTime()) / 8;
  const part = (n: number) => `${clock(new Date(up.getTime() + (n - 1) * len))} to ${clock(new Date(up.getTime() + n * len))}`;
  const name = (i: number) => (i === 14 ? "Purnima" : i === 29 ? "Amavasya" : TITHI[i % 15]), moon = (d: Date) => sidereal("Moon", d), yog = (d: Date) => mod(sidereal("Moon", d) + sidereal("Sun", d));
  const ti = Math.floor(elong(up) / 12), ni = Math.floor(moon(up) / SPAN), yi = Math.floor(yog(up) / SPAN), noon = (up.getTime() + dn.getTime()) / 2, mu = (dn.getTime() - up.getTime()) / 15;
  return {
    method: "Tithi, nakshatra and yoga at sunrise, Lahiri ayanamsa. Printed panchangs can differ by a few minutes.",
    date: a.date, vaar: VAR[wd], paksha: ti < 15 ? "Shukla" : "Krishna",
    tithi: { name: name(ti), until: clock(nextEdge(elong, 12, up)), then: name((ti + 1) % 30) },
    nakshatra: { name: NAK[ni], until: clock(nextEdge(moon, SPAN, up)), then: NAK[(ni + 1) % 27] },
    yoga: YOGA[yi], karana: karana(Math.floor(elong(up) / 6)), moon_sign: RASHI[Math.floor(moon(up) / 30)], sun_sign: RASHI[Math.floor(sidereal("Sun", up) / 30)],
    sunrise: clock(up), sunset: clock(dn), moonrise: moonrise ? clock(moonrise) : "none on this date",
    rahu_kaal: part([8, 2, 7, 5, 6, 4, 3][wd]), yamaganda: part([5, 4, 3, 2, 1, 7, 6][wd]), gulika: part([7, 6, 5, 4, 3, 2, 1][wd]),
    abhijit_muhurat: wd === 3 ? "traditionally not used on Wednesday" : `${clock(new Date(noon - mu / 2))} to ${clock(new Date(noon + mu / 2))}`,
    note: "Lunar month name and festival dates are not worked out here. For a festival date, say which tithi it falls on and ask the user to confirm with a local panchang.",
  };
}
