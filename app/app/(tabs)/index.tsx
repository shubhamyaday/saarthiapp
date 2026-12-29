import React, { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { C, R, S, look, ramp } from '@/lib/theme';
import { Button, H, Loading, Rays, Row, Scallop, Sub, Tap, Text, page } from '@/components/ui';
import { Icon, IconName } from '@/components/icons';
import { BigDiya, Lamp } from '@/components/lamp';
import { CONCERNS, DAYS, PLANETS, concern, explain, Lang } from '@/lib/practices';
import { Sankalp, dayNumber, litCount, load, save, today, toggle } from '@/lib/sankalp';
import { setReminder } from '@/lib/reminders';
import { usePlan } from '@/lib/plan';
import { rupees } from '@/lib/api';

export default function Today() {
  const r = useRouter(), top = useSafeAreaInsets().top;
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
  if (s === undefined) return <Loading />;
  if (!s || s.status === 'ended') return <Picker l={l} name={profile?.name?.split(' ')[0]} />;

  const lit = litCount(s), done = today(s), c = concern(s.concern), why = explain(s.plan, s.concern, l), all = done.every(Boolean), n = done.filter(Boolean).length;
  const m = PLANETS[s.plan.mantra], v = PLANETS[s.plan.seva];
  const rows = [
    { h: t('Mantra, 11 times', 'मंत्र, 11 बार'), b: m.mantra[l], w: why.mantra, ink: ramp.sindoor[45] },
    { h: t('One act of kindness', 'एक नेक काम'), b: v.seva[l], w: why.seva, ink: ramp.rani[45] },
    { h: t('One real step', 'एक ठोस क़दम'), b: c.steps[(dayNumber(s) - 1) % c.steps.length][l], w: t('Prayer steadies you. This moves you forward.', 'प्रार्थना मन को स्थिर करती है। यह क़दम आगे बढ़ाता है।'), ink: ramp.leaf[35] },
  ];
  const share = () => Share.share({ message: t(`I have lit ${lit} of ${DAYS} lamps in my 41-day practice on Saarthi. Will you walk with me?`, `सारथी पर अपने 41 दिन के संकल्प में मैंने ${lit} दीये जलाए हैं। क्या आप साथ चलेंगे?`) }).catch(() => {});

  if (s.status === 'done') return (
    <ScrollView contentContainerStyle={[page, { alignItems: 'center', paddingTop: top + 60 }]}>
      <BigDiya lit={[true, true, true]} size={230} />
      <Text style={{ fontSize: S.h1, fontWeight: '800', textAlign: 'center' }}>{t('All 41 lamps are lit', 'सभी 41 दीये जल गए')}</Text>
      <Sub style={{ textAlign: 'center', fontSize: 16, lineHeight: 24 }}>{t('You kept your word to yourself. Keep whichever habit helped you most.', 'आपने ख़ुद से किया वादा निभाया। जो आदत सबसे अच्छी लगी, उसे जारी रखें।')}</Sub>
      <Button title={t('Share', 'साझा करें')} onPress={share} style={{ alignSelf: 'stretch' }} />
      <Button title={t('Begin a new practice', 'नया संकल्प शुरू करें')} kind="ghost" onPress={() => update({ ...s, status: 'ended' })} style={{ alignSelf: 'stretch' }} />
    </ScrollView>
  );

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }} style={{ backgroundColor: C.bg }}>
      <View style={{ backgroundColor: C.sun }}>
        <Rays color="#FFD04F" cy={top + 175} />
        <View style={{ alignItems: 'center', paddingTop: top + 18, paddingHorizontal: 18, paddingBottom: 14 }}>
          <Text style={{ fontWeight: '600', fontSize: 18 }}>{c.title[l]}</Text>
          <Text accessibilityRole="header" style={{ fontSize: S.hero, fontWeight: '800' }}>{t(`Day ${dayNumber(s)} of ${DAYS}`, `दिन ${dayNumber(s)} / ${DAYS}`)}</Text>
          <View style={{ height: 10 }} />
          <BigDiya lit={done} size={210} />
          <Text style={{ fontSize: 18, fontWeight: '600', textAlign: 'center', marginTop: 12 }}>{all ? t('Today’s lamp is lit. Come back tomorrow.', 'आज का दीया जल गया। कल फिर आइए।') : n ? t(`${3 - n} more to light today’s lamp`, `आज का दीया जलाने में ${3 - n} बाकी`) : t('Three small steps light today’s lamp', 'तीन छोटे काम, और आज का दीया जलेगा')}</Text>
        </View>
      </View>
      <Scallop color={C.sun} />
      <View style={[page, { paddingBottom: 0, paddingTop: 10 }]}>
        {locked && plan && (
          <View style={st.offer}>
            <Text style={{ fontSize: S.lg, fontWeight: '800', color: '#fff' }}>{plan.trial ? t(`Continue for ${rupees(plan.trial_paise)}`, `${rupees(plan.trial_paise)} में जारी रखें`) : t('Continue your practice', 'अपना संकल्प जारी रखें')}</Text>
            <Text style={{ color: '#fff' }}>{plan.trial ? t(`${plan.trial_days} days for ${rupees(plan.trial_paise)}, then ${rupees(plan.monthly_paise)} a month. Your lamps are safe.`, `${plan.trial_days} दिन ${rupees(plan.trial_paise)} में, फिर ${rupees(plan.monthly_paise)} हर महीने। आपके दीये सुरक्षित हैं।`) : t(`${rupees(plan.monthly_paise)} a month. Your lamps are safe.`, `${rupees(plan.monthly_paise)} हर महीने। आपके दीये सुरक्षित हैं।`)}</Text>
            <Button title={t('See the plan', 'प्लान देखें')} kind="sun" onPress={() => r.push('/plan')} />
          </View>
        )}
        <View>
          {rows.map((x, i) => (
            <Tap key={i} onPress={() => (locked ? r.push('/plan') : update(toggle(s, i as 0 | 1 | 2)))} accessibilityRole={locked ? 'button' : 'checkbox'} accessibilityState={locked ? undefined : { checked: done[i] }} accessibilityLabel={`${x.h}. ${x.b}${locked ? `. ${t('See the plan', 'प्लान देखें')}` : ''}`} style={[st.task, i < 2 && { borderBottomWidth: 1 }]}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ color: x.ink, fontWeight: '700', fontSize: 16 }}>{x.h}</Text>
                <Text style={{ fontWeight: '700', fontSize: 20, lineHeight: 27 }}>{x.b}</Text>
                <Sub style={{ fontSize: 15, lineHeight: 22 }}>{x.w}</Sub>
              </View>
              <View style={[st.tick, done[i] ? { backgroundColor: C.ok, borderColor: C.ok } : null]}>{done[i] ? <Icon name="check" color="#fff" size={26} weight={3} /> : locked ? <Icon name="lock" color={C.sub} size={22} /> : null}</View>
            </Tap>
          ))}
        </View>
        <View style={{ gap: 10, marginTop: 6 }}>
          <H style={{ fontSize: S.lg }}>{t(`${lit} of ${DAYS} lamps lit`, `${DAYS} में से ${lit} दीये जले`)}</H>
          <View style={st.lamps} accessible accessibilityLabel={`${lit} / ${DAYS}`}>
            {Array.from({ length: DAYS }, (_, i) => <View key={i} style={st.lamp}><Lamp lit={i < lit} /></View>)}
          </View>
          <Sub>{t('Missed a day? Nothing bad happens. Your lamps wait for you.', 'एक दिन छूट गया? कुछ बुरा नहीं होता। आपके दीये आपका इंतज़ार करते हैं।')}</Sub>
          {!synced && <Sub style={{ color: C.warn }}>{t('Saved on this phone. It will sync when the server is reachable.', 'इस फ़ोन पर सेव है। सर्वर मिलने पर सिंक हो जाएगा।')}</Sub>}
        </View>
        <Button title={t('Ask Pandit ji about this', 'पंडित जी से पूछें')} icon="chat" onPress={() => r.push('/category/pandit')} />
        <Button title={t('Share my lamps', 'मेरे दीये साझा करें')} icon="share" kind="ghost" onPress={share} />
        <Pressable onPress={() => (ending ? update({ ...s, status: 'ended' }) : setEnding(true))} accessibilityRole="button" style={{ padding: 12, alignItems: 'center' }}>
          <Text style={{ color: ending ? C.danger : C.sub, fontWeight: '600', fontSize: 16, textAlign: 'center' }}>{ending ? t('Tap again to end it. Your lamps will be cleared.', 'ख़त्म करने के लिए फिर दबाएँ। दीये हट जाएँगे।') : t('End this practice', 'यह संकल्प ख़त्म करें')}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const CONCERN_ICON: Record<string, IconName> = { work: 'work', study: 'study', marriage: 'marriage', money: 'money', home: 'home' };
const CONCERN_LOOK: Record<string, string> = { work: 'astrology', study: 'vastu', marriage: 'numerology', money: 'pandit', home: 'counsellor' };
function Picker({ l, name }: { l: Lang; name?: string }) {
  const r = useRouter();
  const t = (en: string, hi: string) => (l === 'hi' ? hi : en);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
      <Image source={require('../../assets/chariot.jpg')} style={{ width: '100%', height: 210 }} resizeMode="cover" accessibilityLabel="Saarthi" />
      <View style={{ marginTop: -11, transform: [{ scaleY: -1 }] }}><Scallop color="#fff" /></View>
      <View style={[page, { paddingBottom: 0 }]}>
        <View style={{ gap: 6 }}>
          <H style={{ fontSize: S.h1 }}>{t(`Namaste${name ? `, ${name}` : ''}. What weighs on you?`, `नमस्ते${name ? ` ${name}` : ''}। मन में क्या चल रहा है?`)}</H>
          <Sub style={{ fontSize: 17 }}>{t('Pick one. Your kundli decides three small things to do each day, for 41 days.', 'एक चुनें। आपकी कुंडली से तय होंगे रोज़ के तीन छोटे काम, 41 दिन तक।')}</Sub>
        </View>
        <View style={{ gap: 12 }}>
          {CONCERNS.map((c) => { const k = look(CONCERN_LOOK[c.id]); return (
            <Tap key={c.id} onPress={() => r.push({ pathname: '/sankalp/new', params: { concern: c.id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: k.bg, borderRadius: R.lg, paddingHorizontal: 18, paddingVertical: 16 }}>
              <Icon name={CONCERN_ICON[c.id] ?? 'star'} size={32} color={k.on} filled />
              <View style={{ flex: 1 }}><Text style={{ fontSize: 20, fontWeight: '700', color: k.on }}>{c.title[l]}</Text><Text style={{ color: k.on, fontSize: 16 }}>{c.line[l]}</Text></View>
              <Icon name="next" size={20} color={k.on} weight={2.4} />
            </Tap>
          ); })}
        </View>
        <Row icon="chat" title={t('Something heavier? Talk it through', 'बात भारी है? खुलकर बात करें')} sub={t('For illness, please see a doctor. In danger, call 112.', 'बीमारी के लिए डॉक्टर से मिलें। ख़तरे में 112 पर कॉल करें।')} onPress={() => r.push('/category/counsellor')} last />
      </View>
    </ScrollView>
  );
}
const st = StyleSheet.create({
  offer: { gap: 10, backgroundColor: ramp.rani[45], borderRadius: R.lg, padding: 18 },
  task: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 18, borderColor: C.line },
  tick: { width: 50, height: 50, borderRadius: 25, borderWidth: 2.5, borderColor: C.control, alignItems: 'center', justifyContent: 'center' },
  lamps: { flexDirection: 'row', flexWrap: 'wrap' },
  lamp: { width: '14.28%', alignItems: 'center', paddingVertical: 6 },
});
