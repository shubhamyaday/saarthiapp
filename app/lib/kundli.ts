// Small on-device kundli: sidereal (Lahiri) Moon sign, lagna and running mahadasha. Births in India (IST).
import * as A from 'astronomy-engine';

export type Planet = 'sun' | 'moon' | 'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn' | 'rahu' | 'ketu';
export type Chart = { moonSign: number; lagnaSign: number | null; dasha: Planet | null; weekday: Planet };

const CITY: Record<string, [number, number]> = {
  agra: [27.18, 78.02], ahmedabad: [23.03, 72.58], amritsar: [31.63, 74.87], bengaluru: [12.97, 77.59], bangalore: [12.97, 77.59], bhopal: [23.26, 77.41],
  bhubaneswar: [20.3, 85.82], chandigarh: [30.73, 76.78], chennai: [13.08, 80.27], coimbatore: [11.02, 76.96], dehradun: [30.32, 78.03], delhi: [28.61, 77.21],
  faridabad: [28.41, 77.31], ghaziabad: [28.67, 77.45], guwahati: [26.14, 91.74], gurugram: [28.46, 77.03], gurgaon: [28.46, 77.03], hyderabad: [17.39, 78.49],
  indore: [22.72, 75.86], jaipur: [26.91, 75.79], jammu: [32.73, 74.86], jodhpur: [26.24, 73.02], kanpur: [26.45, 80.33], kochi: [9.93, 76.27], kolkata: [22.57, 88.36],
  lucknow: [26.85, 80.95], ludhiana: [30.9, 75.86], madurai: [9.93, 78.12], mumbai: [19.08, 72.88], mysuru: [12.3, 76.64], nagpur: [21.15, 79.09], nashik: [20, 73.79],
  noida: [28.54, 77.39], panaji: [15.49, 73.83], patna: [25.59, 85.14], prayagraj: [25.44, 81.85], allahabad: [25.44, 81.85], pune: [18.52, 73.86], raipur: [21.25, 81.63],
  rajkot: [22.3, 70.8], ranchi: [23.34, 85.31], shimla: [31.1, 77.17], srinagar: [34.08, 74.8], surat: [21.17, 72.83], thane: [19.22, 72.98], thiruvananthapuram: [8.52, 76.94],
  udaipur: [24.58, 73.71], ujjain: [23.18, 75.78], vadodara: [22.31, 73.18], varanasi: [25.32, 82.97], vijayawada: [16.51, 80.65], visakhapatnam: [17.69, 83.22],
};
export const findCity = (place?: string | null) => {
  const words = (place ?? '').toLowerCase().split(/[^a-z]+/);
  const k = Object.keys(CITY).find((c) => words.includes(c));
  return k ? CITY[k] : null;
};

export const citiesLike = (q: string) => { const k = q.trim().toLowerCase(); return k.length < 2 ? [] : Object.keys(CITY).filter((c) => c.startsWith(k) && c !== k).slice(0, 4).map((c) => c[0].toUpperCase() + c.slice(1)); };

/** Accepts 1994-08-17, 17-08-1994 or 17/08/1994. */
export function parseDob(s?: string | null): [number, number, number] | null {
  const v = (s ?? '').trim();
  let m = v.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  let p = m ? [+m[1], +m[2], +m[3]] : null;
  if (!p && (m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) p = [+m[3], +m[2], +m[1]];
  if (!p) return null;
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  const real = d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
  return real && p[0] >= 1900 && d.getTime() <= Date.now() + 864e5 ? (p as [number, number, number]) : null;
}
/** Accepts 06:45 AM, 6.45 pm or 18:20. Returns minutes after midnight. */
export function parseTob(s?: string | null): number | null {
  const m = (s ?? '').trim().toLowerCase().match(/^(\d{1,2})[:.](\d{2})\s*([ap])?\.?m?\.?$/);
  if (!m) return null;
  let h = +m[1];
  if (+m[2] > 59 || h > 23 || (m[3] && (h < 1 || h > 12))) return null;
  if (m[3]) h = (h % 12) + (m[3] === 'p' ? 12 : 0);
  return h * 60 + +m[2];
}

const mod = (x: number) => ((x % 360) + 360) % 360;
const RAD = Math.PI / 180;
const DASHA: [Planet, number][] = [['ketu', 7], ['venus', 20], ['sun', 6], ['moon', 10], ['mars', 7], ['rahu', 18], ['jupiter', 16], ['saturn', 19], ['mercury', 17]];
const WEEKDAY: Planet[] = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];
const LORD: Planet[] = ['mars', 'venus', 'mercury', 'moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter'];
export const lordOf = (sign: number) => LORD[((sign % 12) + 12) % 12];

export function chart(dob?: string | null, tob?: string | null, place?: string | null, now = Date.now()): Chart | null {
  const d = parseDob(dob);
  if (!d) return null;
  const mins = parseTob(tob);
  const birth = new Date(Date.UTC(d[0], d[1] - 1, d[2]) + ((mins ?? 720) - 330) * 6e4);
  const t = A.MakeTime(birth), T = t.tt / 36525;
  const sid = (x: number) => mod(x - (23.857 + (5028.796195 * T + 1.1054 * T * T) / 3600));
  const moon = sid(A.EclipticGeoMoon(t).lon);
  const out: Chart = { moonSign: Math.floor(moon / 30), lagnaSign: null, dasha: null, weekday: WEEKDAY[new Date(Date.UTC(d[0], d[1] - 1, d[2])).getUTCDay()] };
  if (mins === null) return out; // without a birth time, lagna and dasha would be guesses
  const span = 360 / 27, n = Math.floor(moon / span), yr = 365.25 * 864e5;
  let end = birth.getTime() - ((moon % span) / span) * DASHA[n % 9][1] * yr;
  for (let i = 0; i < 18; i++) {
    const [lord, len] = DASHA[(n + i) % 9];
    end += len * yr;
    if (end > now) { out.dasha = lord; break; }
  }
  const c = findCity(place);
  if (c) {
    const e = (23.43929 - 0.0130042 * T) * RAD, r = mod(A.SiderealTime(t) * 15 + c[1]) * RAD;
    out.lagnaSign = Math.floor(sid(Math.atan2(Math.cos(r), -(Math.sin(r) * Math.cos(e) + Math.tan(c[0] * RAD) * Math.sin(e))) / RAD) / 30);
  }
  return out;
}
