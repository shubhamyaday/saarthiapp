import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { C, R } from '@/lib/theme';
import { Button, Card, Sub } from '@/components/ui';
import { DAYS, PLANETS, concern, explain, makePlan, Lang } from '@/lib/practices';
import { chart, findCity, parseDob, parseTob } from '@/lib/kundli';
import { create, save } from '@/lib/sankalp';
import { usePlan } from '@/lib/plan';
import { rupees } from '@/lib/api';
import { canRemind, setReminder } from '@/lib/reminders';

const TIMES: (string | null)[] = ['06:30', '08:00', '13:00', '20:00', null];
const clock = (x: string) => { const [h, m] = x.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

export default function NewSankalp() {
  const { concern: id } = useLocalSearchParams<{ concern: string }>();
  const c = concern(id);
  const r = useRouter();
  const { profile, session, refreshProfile } = useAuth();
  const l: Lang = profile?.language === 'hi' ? 'hi' : 'en';
  const t = (en: string, hi: string) => (l === 'hi' ? hi : en);
  const [f, setF] = useState({ dob: '', tob: '', birth_place: '' });
  const { plan: price, locked } = usePlan();
  const filled = useRef(false);
  const [ready, setReady] = useState(false);
  const [time, setTime] = useState<string | null>(canRemind ? '08:00' : null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!profile || filled.current) return;
    filled.current = true;
    setF({ dob: profile.dob ?? '', tob: profile.tob ?? '', birth_place: profile.birth_place ?? '' });
    setReady(!!parseDob(profile.dob) && (!profile.tob || parseTob(profile.tob) !== null));
  }, [profile]);

  const plan = useMemo(() => { const ch = ready ? chart(f.dob, f.tob, f.birth_place) : null; return ch && makePlan(c.id, ch); }, [ready, f, c.id]);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  async function details() {
    setErr('');
    if (!parseDob(f.dob)) return setErr(t('Enter the birth date like 1994-08-17.', 'जन्म तिथि 1994-08-17 की तरह लिखें।'));
    if (f.tob.trim() && parseTob(f.tob) === null) return setErr(t('Enter the time like 06:45 AM, or leave it empty.', 'समय 06:45 AM की तरह लिखें, या ख़ाली छोड़ दें।'));
    setBusy(true);
    const { error } = await supabase.from('profiles').update(f).eq('id', session!.user.id);
    setBusy(false);
    if (!error) await refreshProfile();
    setReady(true); // the plan is worked out on the phone, so a failed save does not block it
  }
  async function begin() {
    if (locked) return r.push('/plan');
    setBusy(true); setErr('');
    try {
      const title = 'Saarthi', body = t('Your three small steps are waiting. Light today’s lamp.', 'आपके तीन छोटे काम बाकी हैं। आज का दीया जलाएँ।');
      const allowed = await setReminder(time, title, body).catch(() => false);
      await save(session!.user.id, create(c.id, plan!, allowed ? time : null));
      r.dismissTo('/(tabs)');
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  const why = plan && explain(plan, c.id, l);
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, maxWidth: 720, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: c.title[l] }} />
      {!plan || !why ? (
        <>
          <Text style={{ fontSize: 25, lineHeight: 33, fontWeight: '800', color: C.ink }}>{t('Your birth details', 'आपका जन्म विवरण')}</Text>
          <Sub>{t('Used to choose your practice. Saved to your profile, so you enter it once.', 'इसी से आपका संकल्प चुना जाता है। प्रोफ़ाइल में सेव रहेगा, दोबारा नहीं भरना होगा।')}</Sub>
          <In label={t('Date of birth (YYYY-MM-DD)', 'जन्म तिथि (YYYY-MM-DD)')} v={f.dob} on={set('dob')} hint="1994-08-17" />
          <In label={t('Time of birth (leave empty if unsure)', 'जन्म समय (पता न हो तो ख़ाली छोड़ें)')} v={f.tob} on={set('tob')} hint="06:45 AM" />
          <In label={t('Birth city in India', 'जन्म का शहर (भारत)')} v={f.birth_place} on={set('birth_place')} hint="Jaipur" />
          {f.birth_place.trim() !== '' && !findCity(f.birth_place) && <Sub>{t('We do not know this place yet. We will count from your Moon sign, or you can enter the nearest big city.', 'यह जगह अभी सूची में नहीं है। हम चंद्र राशि से गिनेंगे, या पास का बड़ा शहर लिखें।')}</Sub>}
          {err ? <Text style={{ color: C.danger }}>{err}</Text> : null}
          <Button title={t('Show my practice', 'मेरा संकल्प दिखाएँ')} onPress={details} loading={busy} />
        </>
      ) : (
        <>
          <Text style={{ fontSize: 25, lineHeight: 33, fontWeight: '800', color: C.ink }}>{t(`Your ${DAYS}-day practice`, `आपका ${DAYS} दिन का संकल्प`)}</Text>
          <Sub style={{ fontSize: 16, lineHeight: 24 }}>{t('About ten minutes a day. No stones or rituals to buy.', 'रोज़ क़रीब दस मिनट। कोई रत्न या पूजा ख़रीदनी नहीं है।')}</Sub>
          <Item h={t('Mantra, 11 times', 'मंत्र, 11 बार')} b={PLANETS[plan.mantra].mantra[l]} w={why.mantra} />
          <Item h={t('One act of kindness', 'एक नेक काम')} b={PLANETS[plan.seva].seva[l]} w={why.seva} />
          <Item h={t('One real step, new each day', 'एक ठोस क़दम, हर दिन नया')} b={c.steps[0][l]} w={t('This is the part that changes things.', 'असली बदलाव इसी से आता है।')} />
          {c.note && <Card style={{ backgroundColor: C.goldSoft, borderColor: C.gold }}><Text style={{ color: C.ink, fontSize: 15, lineHeight: 22 }}>{c.note[l]}</Text></Card>}
          {canRemind ? (
            <View style={{ gap: 8 }}>
              <Text style={{ fontWeight: '700', fontSize: 17, color: C.ink }}>{t('Remind me at', 'याद दिलाएँ')}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {TIMES.map((x) => (
                  <Pressable key={x ?? 'none'} onPress={() => setTime(x)} accessibilityRole="radio" accessibilityState={{ checked: time === x }}
                    style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 999, borderWidth: 1.5, borderColor: C.brand, backgroundColor: time === x ? C.brand : 'transparent' }}>
                    <Text style={{ color: time === x ? '#fff' : C.brand, fontWeight: '700' }}>{x ? clock(x) : t('No reminder', 'याद न दिलाएँ')}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : <Sub>{t('Daily reminders work in the phone app.', 'रोज़ का रिमाइंडर फ़ोन ऐप में मिलता है।')}</Sub>}
          {err ? <Text style={{ color: C.danger }}>{err}</Text> : null}
          {locked && price && <Sub style={{ fontSize: 15 }}>{price.trial ? t(`${price.trial_days} days for ${rupees(price.trial_paise)}, then ${rupees(price.monthly_paise)} a month.`, `${price.trial_days} दिन ${rupees(price.trial_paise)} में, फिर ${rupees(price.monthly_paise)} हर महीने।`) : t(`${rupees(price.monthly_paise)} a month.`, `${rupees(price.monthly_paise)} हर महीने।`)}</Sub>}
          <Button title={locked ? t('See the plan to begin', 'शुरू करने के लिए प्लान देखें') : t('Begin today', 'आज से शुरू करें')} onPress={begin} loading={busy} />
          <Button title={t('Change birth details', 'जन्म विवरण बदलें')} kind="ghost" onPress={() => setReady(false)} />
          <Sub style={{ fontSize: 13 }}>{t('These are traditional practices for calm and discipline. They do not guarantee any result and never replace medical, legal or financial help.', 'ये मन की शांति और अनुशासन के पारंपरिक अभ्यास हैं। इनसे किसी नतीजे की गारंटी नहीं है और ये डॉक्टर, वकील या वित्तीय सलाह की जगह नहीं लेते।')}</Sub>
        </>
      )}
    </ScrollView>
  );
}
const Item = ({ h, b, w }: { h: string; b: string; w: string }) => (
  <Card style={{ gap: 4 }}><Text style={{ color: C.goldInk, fontWeight: '700', fontSize: 14 }}>{h}</Text><Text style={{ color: C.ink, fontWeight: '700', fontSize: 19, lineHeight: 28 }}>{b}</Text><Sub>{w}</Sub></Card>
);
function In({ label, v, on, hint }: { label: string; v: string; on: (s: string) => void; hint: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: C.sub, fontSize: 14, fontWeight: '600' }}>{label}</Text>
      <TextInput accessibilityLabel={label} value={v} onChangeText={on} placeholder={hint} placeholderTextColor="#8A8FAF" style={{ borderWidth: 1.5, borderColor: C.line, borderRadius: R.md, backgroundColor: '#fff', paddingHorizontal: 14, minHeight: 50, fontSize: 16, color: C.ink }} />
    </View>
  );
}
