import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY!;

export const supabase = createClient(SUPABASE_URL, KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});

export type Agent = { id: string; name: string; title: string; tagline: string; accent: string; sort_order: number; greetings: Record<string, string> };
export type Guide = {
  id: string; category: string; name: string; tagline: string; about: string; gender: string; age: number | null;
  languages: string[]; topics: string[]; starter_questions: string[]; style: string; status: string;
  rating_sum: number; rating_count: number;
  title: string; featured: boolean; photo_url: string | null; greetings: Record<string, string>;
  hi: { name?: string; title?: string; tagline?: string; about?: string; topics?: string[]; starters?: string[] };
};
/** The guide's page in Hindi when the person uses Hindi and it has been written. */
export const inHindi = (g: Guide, hi: boolean): Guide => (hi && g.hi ? { ...g, name: g.hi.name ?? g.name, title: g.hi.title ?? g.title, tagline: g.hi.tagline ?? g.tagline, about: g.hi.about ?? g.about, topics: g.hi.topics ?? g.topics, starter_questions: g.hi.starters ?? g.starter_questions } : g);
export type Msg = { id: number | string; role: 'user' | 'assistant'; content: string; created_at?: string };
export type Profile = { id: string; name: string | null; language: string | null; dob: string | null; tob: string | null; birth_place: string | null; gender: string | null; city: string | null; is_admin: boolean };

export const avgRating = (g: Guide) => (g.rating_count ? g.rating_sum / g.rating_count : null);

export type ChatReply = {
  reply: string; agent: string; crisis: boolean; helplines: { name: string; number: string }[] | null;
  handoff: { guide: string; summary: string } | null; human_requested: boolean;
};

export async function sendChat(sessionId: string, text: string): Promise<ChatReply> {
  const { data: s } = await supabase.auth.getSession();
  const r = await fetch(`${SUPABASE_URL}/functions/v1/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.session?.access_token ?? ''}`, apikey: KEY },
    body: JSON.stringify({ session_id: sessionId, text }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong. Please try again.'), { code: j.code });
  return j as ChatReply;
}

/** Calls an Edge Function as the signed-in person. */
export async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data: s } = await supabase.auth.getSession();
  const r = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.session?.access_token ?? ''}`, apikey: KEY },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!r) throw new Error('No connection. Check your internet and try again.');
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
  return j as T;
}

/** Phone + PIN is checked on the server (supabase/functions/phone-auth), which limits wrong guesses. */
export async function phoneAuth(action: 'signin' | 'signup', phone: string, pin: string, name?: string): Promise<void> {
  const r = await fetch(`${SUPABASE_URL}/functions/v1/phone-auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: KEY },
    body: JSON.stringify({ action, phone, pin, name }),
  }).catch(() => null);
  if (!r) throw new Error('No connection. Check your internet and try again.');
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
  const { error } = await supabase.auth.setSession({ access_token: j.access_token, refresh_token: j.refresh_token });
  if (error) throw new Error(error.message);
}
