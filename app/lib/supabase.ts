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
};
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
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
  return j as ChatReply;
}
