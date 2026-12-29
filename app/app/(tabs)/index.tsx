import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { C, R } from '@/lib/theme';
import { Button, Sub } from '@/components/ui';
import { Lamp } from '@/components/lamp';
import { CONCERNS, DAYS, PLANETS, concern, explain, Lang } from '@/lib/practices';
import { Sankalp, dayNumber, litCount, load, save, today, toggle } from '@/lib/sankalp';
import { setReminder } from '@/lib/reminders';
import { usePlan } from '@/lib/plan';
import { rupees } from '@/lib/api';

const page = { padding: 16, gap: 14, maxWidth: 720, width: '100%', alignSelf: 'center' } as const;

export default function Today() {
  const r = useRouter();
  const { session, profile } = useAuth();
  const uid = session?.user.id;
  const l: Lang = profile?.language === 'hi' ? 'hi' : 'en';
  const t = (en: string, hi: string) => (l === 'hi' ? hi : en);
  const [s, setS] = useState<Sankalp | null | undefined>(undefined);
  const [synced, setSynced] = useState(true);
  const [ending, setEnding] = useState(false);
  const { plan, locked } = usePlan();

  useFocusEffect(useCallback(() => {
    if (!uid) return;
    let live = true;
    setEnding(false);
    load(uid).then((x) => { if (live) { setS(x.sankalp); setSynced(x.synced); } }).catch(() => { if (live) setS(null); });
    return () => { live = false; };
  }, [uid]));

  async function update(next: Sankalp) {
    setS(next);
    if (next.status !== 'active') setReminder(null, '', '').catch(() => {});
    setSynced(await save(uid!, next).catch(() => false));
  }
  if (s === undefined) return <ActivityIndicator color={C.brand} style={{ marginTop: 60 }} />;
  if (!s || s.status === 'ended') return <Picker l={l} name={profile?.name?.split(' ')[0]} />;

  const lit = litCount(s), done = today(s), c = concern(s.concern), why = explain(s.plan, s.concern, l), all = done.every(Boolean);
  const m = PLANETS[s.plan.mantra], v = PLANETS[s.plan.seva];
  const rows = [
    { h: t('Mantra, 11 times', 'मंत्र, 11 बार'), b: m.mantra[l], w: why.mantra, big: true },
    { h: t('One act of kindness', 'एक नेक काम'), b: v.seva[l], w: why.seva },
    { h: t('One real step', 'एक ठोस क़दम'), b: c.steps[(dayNumber(s) - 1) % c.steps.length][l], w: t('Prayer steadies you. This moves you forward.', 'प्रार्थना मन को स्थिर करती है। यह क़दम आगे बढ़ाता है।') },
  ];
  const share = () => Share.share({ message: t(`I have lit ${lit} of ${DAYS} lamps in my 41-day practice on Saarthi. Will you walk with me?`, `सारथी पर अपने 41 दिन के संकल्प में मैंने ${lit} दीये जलाए हैं। क्या आप साथ चलेंगे?`) }).catch(() => {});

  if (s.status === 'done') return (
    <ScrollView contentContainerStyle={[page, { alignItems: 'center', paddingTop: 32 }]}>
      <Lamp lit size={120} />
      <Text style={[st.h1, { textAlign: 'center' }]}>{t('All 41 lamps are lit', 'सभी 41 दीये जल गए')}</Text>
      <Sub style={{ textAlign: 'center', fontSize: 16, lineHeight: 24 }}>{t('You kept your word to yourself. Keep whichever habit helped you most.', 'आपने ख़ुद से किया वादा निभाया। जो आदत सबसे अच्छी लगी, उसे जारी रखें।')}</Sub>
      <Button title={t('Share', 'साझा करें')} onPress={share} style={{ alignSelf: 'stretch' }} />
      <Button title={t('Begin a new practice', 'नया संकल्प शुरू करें')} kind="ghost" onPress={() => update({ ...s, status: 'ended' })} style={{ alignSelf: 'stretch' }} />
    </ScrollView>
  );

  return (
    <ScrollView contentContainerStyle={page}>
      <View style={st.day}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#D9DDFB', fontSize: 15 }}>{c.title[l]}</Text>
          <Text style={{ color: '#fff', fontSize: 32, fontWeight: '800' }}>{t(`Day ${dayNumber(s)} of ${DAYS}`, `दिन ${dayNumber(s)} / ${DAYS}`)}</Text>
          <Text style={{ color: '#D9DDFB', fontSize: 15, marginTop: 2 }}>{all ? t('Today’s lamp is lit. Come back tomorrow.', 'आज का दीया जल गया। कल फिर आइए।') : t('Finish all three to light today’s lamp.', 'तीनों पूरे करें और आज का दीया जलाएँ।')}</Text>
        </View>
        <Lamp lit={all} size={72} onDark />
      </View>

      {locked && plan && (
        <View style={st.offer}>
          <Text style={{ color: C.ink, fontSize: 18, fontWeight: '800' }}>{plan.trial ? t(`Continue for ${rupees(plan.trial_paise)}`, `${rupees(plan.trial_paise)} में जारी रखें`) : t('Continue your practice', 'अपना संकल्प जारी रखें')}</Text>
          <Text style={{ color: C.ink, fontSize: 15, lineHeight: 22 }}>{plan.trial ? t(`${plan.trial_days} days for ${rupees(plan.trial_paise)}, then ${rupees(plan.monthly_paise)} a month. Your lamps are safe.`, `${plan.trial_days} दिन ${rupees(plan.trial_paise)} में, फिर ${rupees(plan.monthly_paise)} हर महीने। आपके दीये सुरक्षित हैं।`) : t(`${rupees(plan.monthly_paise)} a month. Your lamps are safe.`, `${rupees(plan.monthly_paise)} हर महीने। आपके दीये सुरक्षित हैं।`)}</Text>
          <Button title={t('See the plan', 'प्लान देखें')} onPress={() => r.push('/plan')} />
        </View>
      )}
      {rows.map((x, i) => (
        <Pressable key={i} onPress={() => (locked ? r.push('/plan') : update(toggle(s, i as 0 | 1 | 2)))} accessibilityRole="checkbox" accessibilityState={{ checked: done[i] }} accessibilityLabel={`${x.h}. ${x.b}`}
          style={[st.task, done[i] && { backgroundColor: C.goldSoft, borderColor: C.gold }]}>
          <View style={[st.tick, done[i] && { backgroundColor: C.brand, borderColor: C.brand }]}>{done[i] && <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17 }}>✓</Text>}</View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: C.goldInk, fontWeight: '700', fontSize: 14 }}>{x.h}</Text>
            <Text style={{ color: C.ink, fontWeight: '700', fontSize: x.big ? 22 : 17, lineHeight: x.big ? 32 : 25 }}>{x.b}</Text>
            <Sub>{x.w}</Sub>
          </View>
        </Pressable>
      ))}

      <Text style={st.h2}>{t(`${lit} of ${DAYS} lamps lit`, `${DAYS} में से ${lit} दीये जले`)}</Text>
      <View style={st.lamps} accessible accessibilityLabel={`${lit} / ${DAYS}`}>
        {Array.from({ length: DAYS }, (_, i) => <View key={i} style={st.lamp}><Lamp lit={i < lit} /></View>)}
      </View>
      <Sub>{t('Missed a day? Nothing bad happens. Your lamps wait for you.', 'एक दिन छूट गया? कुछ बुरा नहीं होता। आपके दीये आपका इंतज़ार करते हैं।')}</Sub>
      {!synced && <Sub style={{ color: C.warn }}>{t('Saved on this phone. It will sync when the server is reachable.', 'इस फ़ोन पर सेव है। सर्वर मिलने पर सिंक हो जाएगा।')}</Sub>}
      <Button title={t('Share my lamps', 'मेरे दीये साझा करें')} onPress={share} />
      <Button title={t('Ask a guide about this', 'गाइड से पूछें')} kind="ghost" onPress={() => r.push('/category/pandit')} />
      <Pressable onPress={() => (ending ? update({ ...s, status: 'ended' }) : setEnding(true))} accessibilityRole="button" style={{ padding: 14, alignItems: 'center' }}>
        <Text style={{ color: ending ? C.danger : C.sub, fontWeight: '600' }}>{ending ? t('Tap again to end it. Your lamps will be cleared.', 'ख़त्म करने के लिए फिर दबाएँ। दीये हट जाएँगे।') : t('End this practice', 'यह संकल्प ख़त्म करें')}</Text>
      </Pressable>
    </ScrollView>
  );
}

function Picker({ l, name }: { l: Lang; name?: string }) {
  const r = useRouter();
  const t = (en: string, hi: string) => (l === 'hi' ? hi : en);
  return (
    <ScrollView>
      <Image source={require('../../assets/chariot.jpg')} style={{ width: '100%', height: 270 }} resizeMode="cover" accessibilityLabel="Saarthi" />
      <View style={page}>
        <Text style={st.h1}>{t(`Namaste${name ? `, ${name}` : ''}. What weighs on you?`, `नमस्ते${name ? ` ${name}` : ''}। मन में क्या चल रहा है?`)}</Text>
        <Sub style={{ fontSize: 16, lineHeight: 24 }}>{t('Pick one. You get three small things to do each day for 41 days, chosen from your kundli.', 'एक चुनें। आपकी कुंडली के अनुसार 41 दिन तक रोज़ तीन छोटे काम मिलेंगे।')}</Sub>
        {CONCERNS.map((c) => (
          <Pressable key={c.id} onPress={() => r.push({ pathname: '/sankalp/new', params: { concern: c.id } })} accessibilityRole="button" style={st.pick}>
            <View style={{ flex: 1 }}><Text style={{ fontSize: 18, fontWeight: '700', color: C.ink }}>{c.title[l]}</Text><Sub>{c.line[l]}</Sub></View>
            <Text style={{ color: C.brand, fontSize: 24 }}>›</Text>
          </Pressable>
        ))}
        <Pressable onPress={() => r.push('/category/counsellor')} accessibilityRole="button" style={{ paddingVertical: 12 }}>
          <Text style={{ color: C.brand, fontWeight: '700', fontSize: 16 }}>{t('Something heavier? Talk it through', 'बात भारी है? खुलकर बात करें')}</Text>
          <Sub>{t('For illness, please see a doctor. In danger, call 112.', 'बीमारी के लिए डॉक्टर से मिलें। ख़तरे में 112 पर कॉल करें।')}</Sub>
        </Pressable>
      </View>
    </ScrollView>
  );
}
const st = StyleSheet.create({
  h1: { fontSize: 27, lineHeight: 35, fontWeight: '800', color: C.ink },
  h2: { fontSize: 20, fontWeight: '800', color: C.ink, marginTop: 10 },
  day: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.brand, borderRadius: R.lg, padding: 20 },
  task: { flexDirection: 'row', gap: 14, backgroundColor: C.card, borderRadius: R.md, borderWidth: 1.5, borderColor: C.line, padding: 16 },
  offer: { gap: 10, backgroundColor: C.goldSoft, borderColor: C.gold, borderWidth: 1.5, borderRadius: R.md, padding: 16 },
  tick: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: C.sub, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  lamps: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: C.card, borderRadius: R.md, paddingVertical: 10, paddingHorizontal: 6 },
  lamp: { width: '14.28%', alignItems: 'center', paddingVertical: 5 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, borderColor: C.line, padding: 16 },
});
