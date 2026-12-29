import React, { useEffect, useState } from 'react';
import { AppState, ScrollView, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { billing, day, pay, renews, usePlan } from '@/lib/plan';
import { rupees } from '@/lib/api';
import { Button, Card, Loading, Rays, Scallop, Sub, Text, page } from '@/components/ui';
import { BigDiya } from '@/components/lamp';
import { C, S } from '@/lib/theme';

export default function PlanScreen() {
  const r = useRouter();
  const hi = useAuth().profile?.language === 'hi';
  const t = (en: string, h: string) => (hi ? h : en);
  const { plan, reload } = usePlan();
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [err, setErr] = useState('');

  async function check(tapped: boolean) {
    if (tapped) { setBusy(true); setErr(''); }
    try {
      await billing({ action: 'sync' });
      const p = await reload();
      if (p?.access) setWaiting(false);
      else if (tapped) setErr(t('We cannot see the payment yet. UPI can take a minute. Please try again.', 'भुगतान अभी नहीं दिखा। UPI में एक मिनट लग सकता है। फिर कोशिश करें।'));
    } catch (e) { if (tapped) setErr((e as Error).message); }
    if (tapped) setBusy(false);
  }
  useEffect(() => { // back from the UPI app
    if (!waiting) return;
    const s = AppState.addEventListener('change', (x) => { if (x === 'active') check(false); });
    return () => s.remove();
  });
  async function act(f: () => Promise<unknown>, done: () => void) {
    setBusy(true); setErr('');
    try { await f(); done(); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  if (!plan) return <Loading />;
  const { sub } = plan, on = renews(sub), left = !!sub && plan.access && !on && Date.parse(sub.paid_until) > Date.now();
  const inTrial = on && sub!.status === 'authenticated';
  const h1 = { fontSize: S.h1, fontWeight: '800' } as const;
  const month = rupees(plan.monthly_paise), first = rupees(plan.trial_paise), n = plan.trial_days;
  const starts = day(new Date(Date.now() + n * 86400000), hi);

  return (
    <ScrollView contentContainerStyle={page}>
      <Stack.Screen options={{ title: t('Your plan', 'आपका प्लान') }} />
      {on ? (
        <>
          <Text style={h1}>{inTrial ? t('Your trial is on', 'आपका ट्रायल चालू है') : t('Your plan is on', 'आपका प्लान चालू है')}</Text>
          <Card style={{ gap: 12 }}>
            <Row a={inTrial ? t('First monthly payment', 'पहला मासिक भुगतान') : t('Next payment', 'अगला भुगतान')} b={day(sub!.paid_until, hi)} />
            <Row a={t('Amount', 'राशि')} b={t(`${rupees(sub!.monthly_paise)} a month`, `${rupees(sub!.monthly_paise)} हर महीने`)} />
          </Card>
          {sub!.status === 'pending' && <Text style={{ color: C.warn, lineHeight: 21 }}>{t('Your last payment did not go through. Please keep enough balance; your bank will try again.', 'पिछला भुगतान नहीं हो पाया। खाते में बैलेंस रखें, बैंक फिर कोशिश करेगा।')}</Text>}
          <Button title={t('Go to today’s practice', 'आज का अभ्यास करें')} onPress={() => r.dismissTo('/(tabs)')} />
          {stopping && <Sub style={{ fontSize: 16, lineHeight: 24 }}>{t(`Cancel? Nothing more will be charged. Everything stays open until ${day(sub!.paid_until, hi)}, and your lamps are kept.`, `रद्द करें? आगे कोई पैसा नहीं कटेगा। ${day(sub!.paid_until, hi)} तक सब खुला रहेगा और आपके दीये सुरक्षित रहेंगे।`)}</Sub>}
          <Button title={stopping ? t('Yes, cancel my plan', 'हाँ, प्लान रद्द करें') : t('Cancel plan', 'प्लान रद्द करें')} kind={stopping ? 'danger' : 'ghost'} loading={busy && stopping}
            onPress={() => (stopping ? act(async () => { await billing({ action: 'cancel' }); await reload(); }, () => setStopping(false)) : setStopping(true))} />
          {stopping && <Button title={t('Keep my plan', 'प्लान रहने दें')} kind="ghost" onPress={() => setStopping(false)} />}
        </>
      ) : left ? (
        <>
          <Text style={h1}>{t('Your plan is cancelled', 'आपका प्लान रद्द है')}</Text>
          <Sub style={{ fontSize: 16, lineHeight: 24 }}>{t(`Nothing more will be charged. Everything stays open until ${day(sub!.paid_until, hi)}. After that you can start again from here.`, `आगे कोई पैसा नहीं कटेगा। ${day(sub!.paid_until, hi)} तक सब खुला है। उसके बाद यहीं से फिर शुरू कर सकते हैं।`)}</Sub>
        </>
      ) : !plan.enabled ? (
        <>
          <Text style={h1}>{t('Everything is free right now', 'अभी सब कुछ मुफ़्त है')}</Text>
          <Sub style={{ fontSize: 16, lineHeight: 24 }}>{t('There is nothing to pay during early access.', 'शुरुआती दौर में कोई भुगतान नहीं है।')}</Sub>
        </>
      ) : waiting ? (
        <>
          <Text style={h1}>{t('Finish on the payment page', 'भुगतान पेज पर पूरा करें')}</Text>
          <Sub style={{ fontSize: 16, lineHeight: 24 }}>{t('Approve the payment in your UPI app, then come back here.', 'अपने UPI ऐप में मंज़ूरी दें, फिर यहाँ लौटें।')}</Sub>
          <Button title={t('I have paid', 'मैंने भुगतान कर दिया')} onPress={() => check(true)} loading={busy} />
          <Button title={t('Open the payment page again', 'भुगतान पेज फिर खोलें')} kind="ghost" onPress={() => act(pay, () => {})} disabled={busy} />
        </>
      ) : (
        <>
          <View style={{ marginHorizontal: -18 }}>
            <View style={{ backgroundColor: C.sun, alignItems: 'center', paddingVertical: 18 }}><Rays color="#FFD04F" cy={75} /><BigDiya lit={[true, true, true]} size={170} /></View>
            <Scallop color={C.sun} />
          </View>
          <Text style={h1}>{plan.trial ? t(`${n} days for ${first}`, `${n} दिन सिर्फ़ ${first} में`) : t(`${month} a month`, `${month} हर महीने`)}</Text>
          <Sub style={{ fontSize: 16, lineHeight: 24 }}>{t('Your 41-day practice from your kundli, daily reminders, and chats with every guide.', 'कुंडली से चुना 41 दिन का संकल्प, रोज़ का रिमाइंडर, और सभी गाइड से बातचीत।')}</Sub>
          <Card style={{ gap: 12 }}>
            <Row a={t('Today', 'आज')} b={plan.trial ? first : month} />
            {plan.trial ? <Row a={t(`From ${starts}`, `${starts} से`)} b={t(`${month} every month`, `${month} हर महीने`)} /> : <Row a={t('After that', 'उसके बाद')} b={t(`${month} every month`, `${month} हर महीने`)} />}
          </Card>
          <Sub style={{ fontSize: 15, lineHeight: 23 }}>{plan.trial
            ? t(`${month} is taken automatically each month until you cancel. Cancel here before ${starts} and you pay only ${first}.`, `रद्द करने तक हर महीने ${month} अपने आप कटेंगे। ${starts} से पहले यहीं रद्द करें तो सिर्फ़ ${first} लगेंगे।`)
            : t(`${month} is taken automatically each month until you cancel. You can cancel here any time.`, `रद्द करने तक हर महीने ${month} अपने आप कटेंगे। यहीं से कभी भी रद्द करें।`)}</Sub>
          <Button title={plan.trial ? t(`Pay ${first} and start`, `${first} देकर शुरू करें`) : t(`Pay ${month} and start`, `${month} देकर शुरू करें`)} loading={busy} onPress={() => act(pay, () => setWaiting(true))} />
          <Sub>{t('Paid safely through Razorpay by UPI Autopay or card.', 'Razorpay से सुरक्षित भुगतान, UPI ऑटोपे या कार्ड से।')}</Sub>
        </>
      )}
      {err ? <Text style={{ color: C.danger, lineHeight: 21 }}>{err}</Text> : null}
    </ScrollView>
  );
}
const Row = ({ a, b }: { a: string; b: string }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
    <Text style={{ color: C.sub, fontSize: 16 }}>{a}</Text><Text style={{ color: C.ink, fontSize: 16, fontWeight: '700', flexShrink: 1, textAlign: 'right' }}>{b}</Text>
  </View>
);
