// The paid plan: a short low-price trial, then a monthly price. Prices come from the server, where the admin sets them.
import { useCallback, useState } from 'react';
import { Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useAuth } from './auth';
import { supabase, callFunction } from './supabase';

export type Sub = { status: string; monthly_paise: number; trial_ends_at: string | null; paid_until: string };
export type Plan = { enabled: boolean; trial_paise: number; trial_days: number; monthly_paise: number; trial: boolean; access: boolean; sub: Sub | null };

/** Will Razorpay charge again? */
export const renews = (s: Sub | null) => !!s && ['authenticated', 'active', 'pending'].includes(s.status);
export const day = (d: string | Date, hi: boolean) => new Date(d).toLocaleDateString(hi ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long' });

const key = (uid: string) => `saarthi.plan.${uid}`;
/** The last known plan is kept on the phone. With no answer at all, the app stays open rather than locking someone out. */
export function usePlan() {
  const uid = useAuth().session?.user.id;
  const [plan, setPlan] = useState<Plan | null>(null);
  const reload = useCallback(async (): Promise<Plan | null> => {
    if (!uid) return null;
    const { data, error } = await supabase.rpc('my_plan');
    const raw = error ? await AsyncStorage.getItem(key(uid)).catch(() => null) : null;
    const next = (error ? raw && JSON.parse(raw) : data) as Plan | null;
    if (!error && data) AsyncStorage.setItem(key(uid), JSON.stringify(data)).catch(() => {});
    setPlan(next);
    return next;
  }, [uid]);
  useFocusEffect(useCallback(() => { reload().catch(() => {}); }, [reload]));
  return { plan, locked: !!plan && !plan.access, reload };
}

export const billing = <T = { ok: true }>(body: Record<string, unknown>) => callFunction<T>('billing', body);
/** Opens Razorpay's own payment page, where the person approves UPI Autopay or a card. */
export async function pay(): Promise<void> {
  const { url } = await billing<{ url: string }>({ action: 'subscribe' });
  if (Platform.OS === 'web') window.location.href = url; // a new tab would be blocked after the wait
  else await Linking.openURL(url);
}
