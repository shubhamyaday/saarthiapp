// One 41-day practice per user. Saved on the phone first, then synced to Supabase when it is reachable.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import { ConcernId, DAYS, Plan } from './practices';

export type Done = [boolean, boolean, boolean];
export type Sankalp = {
  id: string; concern: ConcernId; plan: Plan; log: Record<string, Done>; reminder: string | null;
  status: 'active' | 'done' | 'ended'; started_on: string; updated_at: string;
};
const key = (uid: string) => `saarthi.sankalp.${uid}`;
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const uuid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); });

const full = (d?: Done) => !!d && d.every(Boolean);
/** Lit lamps are finished days. Missing a day pauses the count; it never resets. */
export const litCount = (s: Sankalp) => Math.min(DAYS, Object.values(s.log).filter(full).length);
export const today = (s: Sankalp): Done => s.log[dayKey()] ?? [false, false, false];
export const dayNumber = (s: Sankalp) => Math.min(DAYS, litCount(s) + (full(today(s)) ? 0 : 1));

export const create = (concern: ConcernId, plan: Plan, reminder: string | null): Sankalp =>
  ({ id: uuid(), concern, plan, reminder, log: {}, status: 'active', started_on: dayKey(), updated_at: new Date().toISOString() });

export function toggle(s: Sankalp, i: 0 | 1 | 2): Sankalp {
  const d = [...today(s)] as Done;
  d[i] = !d[i];
  const next: Sankalp = { ...s, log: { ...s.log, [dayKey()]: d } };
  return { ...next, status: litCount(next) >= DAYS ? 'done' : 'active' };
}

const COLS = 'id,concern,plan,log,reminder,status,started_on,updated_at';
export async function load(uid: string): Promise<{ sankalp: Sankalp | null; synced: boolean }> {
  const raw = await AsyncStorage.getItem(key(uid)).catch(() => null);
  let local: Sankalp | null = null;
  try { local = raw ? JSON.parse(raw) : null; } catch { /* unreadable copy: fall back to the server */ }
  const { data, error } = await supabase.from('sankalps').select(COLS).eq('user_id', uid).order('updated_at', { ascending: false }).limit(1).maybeSingle();
  if (error) return { sankalp: local, synced: false };
  const remote = data as Sankalp | null;
  if (remote && (!local || Date.parse(remote.updated_at) > Date.parse(local.updated_at))) {
    await AsyncStorage.setItem(key(uid), JSON.stringify(remote)).catch(() => {});
    return { sankalp: remote, synced: true };
  }
  if (local && (!remote || Date.parse(local.updated_at) > Date.parse(remote.updated_at))) return { sankalp: local, synced: await push(uid, local) };
  return { sankalp: local, synced: true };
}

let queue: Promise<unknown> = Promise.resolve(); // quick taps are sent in order
const push = (uid: string, s: Sankalp): Promise<boolean> => {
  const job = queue.then(async () => !(await supabase.from('sankalps').upsert({ ...s, user_id: uid })).error).catch(() => false);
  queue = job;
  return job;
};
export async function save(uid: string, s: Sankalp): Promise<boolean> {
  const next = { ...s, updated_at: new Date().toISOString() };
  await AsyncStorage.setItem(key(uid), JSON.stringify(next));
  return push(uid, next);
}
