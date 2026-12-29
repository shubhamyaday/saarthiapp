// Saarthi's theme. Colour ramps come from Astryx's palette generator (@astryxdesign/core/palette, recipe astryx-oklch-v2,
// vibrancy 85) seeded with the chariot logo's navy and gold and the inks of old Indian matchbox labels.
// Sizes follow Astryx's scales: type = 17 x 1.22^n, corners = 4 x (1, 2, 3, 7) x 1.35, spacing in steps of 4.
export const ramp = {
  indigo: { 15: '#110476', 25: '#1D1CA2', 35: '#2B36CA', 80: '#B8C6EB', 90: '#DBE2F5', 95: '#EDF1FA' },
  marigold: { 15: '#332300', 25: '#4D3700', 35: '#6A4D00', 80: '#FFC21A', 90: '#FFE2A7', 95: '#FBF1DB' },
  rani: { 25: '#720034', 45: '#C3005F', 90: '#F8D9E0', 95: '#FCECF0' },
  peacock: { 25: '#00444F', 45: '#00788B', 90: '#C2EBF4', 95: '#E8F3F6' },
  leaf: { 25: '#004923', 35: '#006433', 90: '#BAF3CA', 95: '#D2FEDE' },
  sindoor: { 25: '#730800', 45: '#C51C00', 55: '#F02600', 90: '#F8DBD5', 95: '#FBEDEA' },
  jamun: { 25: '#4F0A86', 35: '#6825A9', 90: '#E6DEF4', 95: '#F2EFF9' },
  ink: { 15: '#1F2147', 35: '#474C83', 45: '#5E64A0', 90: '#DEE1F4', 95: '#EEF0FB' },
} as const;

export const C = {
  bg: '#FFFFFF', card: '#FFFFFF', wash: ramp.ink[95], ink: ramp.ink[15], sub: ramp.ink[35], line: ramp.ink[90], control: ramp.ink[45],
  brand: ramp.indigo[25], brandSoft: ramp.indigo[95], sun: ramp.marigold[80], sunSoft: ramp.marigold[95], sunInk: ramp.marigold[25],
  gold: ramp.marigold[80], goldSoft: ramp.marigold[95], goldInk: ramp.marigold[35],
  ok: ramp.leaf[35], warn: '#8A4B00', danger: ramp.sindoor[45], userBubble: ramp.indigo[25], botBubble: ramp.ink[95],
};
export const R = { sm: 11, md: 16, lg: 22, page: 38 };
/** Type steps: 14, 17, 21, 25, 31, 38. */
export const S = { sm: 14, base: 17, lg: 21, xl: 25, h1: 31, hero: 38 };

/** Each subject has its own label colour. `on` is the text colour that reads on `bg`. */
export type Look = { bg: string; ray: string; on: string; soft: string; deep: string };
export const LOOK: Record<string, Look> = {
  astrology: { bg: ramp.indigo[25], ray: ramp.indigo[35], on: '#fff', soft: ramp.indigo[95], deep: ramp.indigo[25] },
  tarot: { bg: ramp.jamun[25], ray: ramp.jamun[35], on: '#fff', soft: ramp.jamun[95], deep: ramp.jamun[25] },
  numerology: { bg: ramp.rani[45], ray: '#EE0076', on: '#fff', soft: ramp.rani[95], deep: ramp.rani[45] },
  vastu: { bg: ramp.leaf[35], ray: '#008044', on: '#fff', soft: ramp.leaf[95], deep: ramp.leaf[25] },
  pandit: { bg: ramp.marigold[80], ray: '#FFD65E', on: ramp.ink[15], soft: ramp.marigold[95], deep: ramp.marigold[35] },
  counsellor: { bg: ramp.peacock[45], ray: '#0A8A9E', on: '#fff', soft: ramp.peacock[95], deep: ramp.peacock[25] },
  friend: { bg: '#D92200', ray: '#F02600', on: '#fff', soft: ramp.sindoor[95], deep: ramp.sindoor[25] },
};
export const look = (id?: string | null) => LOOK[id ?? ''] ?? LOOK.astrology;

export const initials = (n: string) => n.split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
export const stripMd = (t: string) => t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '').replace(/^\s*[-*]\s+/gm, '• ');
