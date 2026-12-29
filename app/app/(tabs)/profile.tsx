import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { Button, Field, H, Row, Segments, Sub, TabHead, Text, page } from '@/components/ui';
import { BirthFields, birthError } from '@/components/birth';
import { day, renews, usePlan } from '@/lib/plan';
import { rupees } from '@/lib/api';
import { C, S } from '@/lib/theme';

const LANGS: [string, string][] = [['hinglish', 'Hinglish'], ['hi', 'हिन्दी'], ['en', 'English']];
export default function Profile() {
  const { profile, session, refreshProfile } = useAuth();
  const { plan } = usePlan();
  const r = useRouter();
  const [f, setF] = useState({ name: '', dob: '', tob: '', birth_place: '', city: '', language: 'hinglish' });
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const hi = f.language === 'hi', t = (en: string, h: string) => (hi ? h : en);
  useEffect(() => { if (profile) { setF({ name: profile.name ?? '', dob: profile.dob ?? '', tob: profile.tob ?? '', birth_place: profile.birth_place ?? '', city: profile.city ?? '', language: profile.language ?? 'hinglish' }); setReady(true); } }, [profile]);
  async function save() {
    const bad = (f.dob || f.tob) && birthError(f, t);
    if (bad) return setMsg({ ok: false, t: bad });
    setBusy(true); setMsg(null);
    const { error } = await supabase.from('profiles').update({ ...f }).eq('id', session!.user.id);
    setBusy(false);
    if (error) return setMsg({ ok: false, t: error.message });
    await refreshProfile(); setMsg({ ok: true, t: t('Saved.', 'सेव हो गया।') });
  }
  const login = (session?.user.email ?? '').includes('@phone.saarthi.') ? '+' + session!.user.email!.split('@')[0].replace(/^(91)(\d{5})/, '$1 $2 ') : session?.user.email || session?.user.phone;
  const planLine = !plan || !plan.enabled ? t('Everything is free right now', 'अभी सब मुफ़्त है') : renews(plan.sub) ? t(`Next payment ${day(plan.sub!.paid_until, hi)}`, `अगला भुगतान ${day(plan.sub!.paid_until, hi)}`) : plan.trial ? t(`${plan.trial_days} days for ${rupees(plan.trial_paise)}`, `${plan.trial_days} दिन ${rupees(plan.trial_paise)} में`) : t(`${rupees(plan.monthly_paise)} a month`, `${rupees(plan.monthly_paise)} हर महीने`);
  return (
    <ScrollView contentContainerStyle={page} keyboardShouldPersistTaps="handled">
      <TabHead title={f.name || t('Your profile', 'आपकी प्रोफ़ाइल')} sub={login} />
      <View style={{ gap: 8 }}>
        <Text style={{ color: C.sub, fontSize: 16, fontWeight: '600' }}>{t('Language', 'भाषा')}</Text>
        <Segments value={f.language} options={LANGS} onChange={(language) => { setF({ ...f, language }); supabase.from('profiles').update({ language }).eq('id', session!.user.id).then(() => refreshProfile()); }} />
      {f.language === 'hinglish' && <Sub style={{ fontSize: 15 }}>Your guides will talk in Hinglish. The app’s own screens stay in English.</Sub>}</View>
      <View>
        <Row icon="star" title={t('My plan', 'मेरा प्लान')} sub={planLine} onPress={() => r.push('/plan')} />
        <Row icon="wallet" title={t('Wallet', 'वॉलेट')} onPress={() => r.push('/wallet')} last={!profile?.is_admin} />
        {profile?.is_admin && <Row icon="settings" title="Open admin" onPress={() => r.push('/admin')} last />}
      </View>
      <View style={{ gap: 4 }}><H style={{ fontSize: S.lg }}>{t('Your details', 'आपका विवरण')}</H><Sub>{t('Your guides use these, so you never repeat yourself. All optional.', 'गाइड इन्हें देख सकते हैं, ताकि बार-बार न बताना पड़े। भरना ज़रूरी नहीं।')}</Sub></View>
      <Field label={t('First name', 'नाम')} value={f.name} onChangeText={(name) => setF({ ...f, name })} autoCapitalize="words" />
      {ready && <BirthFields value={f} onChange={(b) => setF({ ...f, ...b })} t={t} />}
      <Field label={t('Current city', 'अभी का शहर')} value={f.city} onChangeText={(city) => setF({ ...f, city })} autoCapitalize="words" />
      {msg ? <Text accessibilityLiveRegion="polite" style={{ color: msg.ok ? C.ok : C.danger, fontWeight: '600' }}>{msg.t}</Text> : null}
      <Button title={t('Save', 'सेव करें')} onPress={() => save()} loading={busy} />
      <Button title={t('Sign out', 'साइन आउट')} kind="ghost" onPress={() => supabase.auth.signOut()} />
    </ScrollView>
  );
}
