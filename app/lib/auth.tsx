import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { supabase, Profile } from './supabase';

export const NEW_LANG = 'saarthi.newLanguage';
type Ctx = { session: Session | null; profile: Profile | null; loading: boolean; refreshProfile: () => Promise<void> };
const AuthCtx = createContext<Ctx>({ session: null, profile: null, loading: true, refreshProfile: async () => {} });
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (uid?: string) => {
    if (!uid) { setProfile(null); return; }
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
    let p = (data as Profile) ?? null;
    // The language picked on the sign-in screen is saved to a new account once.
    const picked = await AsyncStorage.getItem(NEW_LANG).catch(() => null);
    if (p && picked) {
      const { error } = await supabase.from('profiles').update({ language: picked }).eq('id', uid);
      if (!error) { p = { ...p, language: picked }; AsyncStorage.removeItem(NEW_LANG).catch(() => {}); }
    }
    setProfile(p);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); load(data.session?.user.id).finally(() => setLoading(false)); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); load(s?.user.id); });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  return <AuthCtx.Provider value={{ session, profile, loading, refreshProfile: () => load(session?.user.id) }}>{children}</AuthCtx.Provider>;
}
