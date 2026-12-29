import React, { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { rupees } from '@/lib/api';
import { day, renews, usePlan } from '@/lib/plan';
import { Card, Sub, Button, Text, page } from '@/components/ui';
import { C } from '@/lib/theme';

type Txn = { id: number; amount_paise: number; kind: string; note: string | null; created_at: string };
export default function Wallet() {
  const [bal, setBal] = useState<number | null>(null);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [note, setNote] = useState('');
  const r = useRouter();
  const { plan } = usePlan();
  const hi = useAuth().profile?.language === 'hi', t = (en: string, h: string) => (hi ? h : en);
  useFocusEffect(useCallback(() => {
    supabase.rpc('wallet_balance').then(({ data }) => setBal(Number(data ?? 0)));
    supabase.from('wallet_txns').select('id,amount_paise,kind,note,created_at').order('created_at', { ascending: false }).limit(50).then(({ data }) => setTxns((data as Txn[]) ?? []));
  }, []));
  return (
    <FlatList data={txns} keyExtractor={(x) => String(x.id)} contentContainerStyle={[page, { paddingTop: 8, gap: 10 }]}
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 6 }}>
          <Stack.Screen options={{ title: t('Wallet', 'वॉलेट') }} />
          <Card style={{ backgroundColor: C.brand, borderColor: C.brand }}>
            <Text style={{ color: '#D9DDFB', fontSize: 16 }}>{t('Wallet balance', 'वॉलेट बैलेंस')}</Text>
            <Text style={{ color: '#fff', fontSize: 36, fontWeight: '800' }}>{bal === null ? '…' : rupees(bal)}</Text>
          </Card>
          {plan?.enabled && (
            <Card style={{ gap: 10 }}>
              <Text style={{ fontWeight: '700', fontSize: 16, color: C.ink }}>{renews(plan.sub) ? t(`Your plan is on. Next payment ${day(plan.sub!.paid_until, hi)}`, `प्लान चालू है। अगला भुगतान ${day(plan.sub!.paid_until, hi)}`) : plan.sub && plan.access && Date.parse(plan.sub.paid_until) > Date.now() ? t(`Plan cancelled. Open until ${day(plan.sub.paid_until, hi)}`, `प्लान रद्द है। ${day(plan.sub.paid_until, hi)} तक खुला है`) : plan.trial ? t(`${plan.trial_days} days for ${rupees(plan.trial_paise)}, then ${rupees(plan.monthly_paise)} a month`, `${plan.trial_days} दिन ${rupees(plan.trial_paise)} में, फिर ${rupees(plan.monthly_paise)} हर महीने`) : t(`${rupees(plan.monthly_paise)} a month`, `${rupees(plan.monthly_paise)} हर महीने`)}</Text>
              <Button title={plan.sub && plan.access ? t('Manage plan', 'प्लान देखें या बदलें') : t('See the plan', 'प्लान देखें')} onPress={() => r.push('/plan')} />
            </Card>
          )}
          <Button title={t('Add money', 'पैसे जोड़ें')} kind="ghost" onPress={() => setNote(t('Online top-ups are not switched on yet. ', 'ऑनलाइन पैसे जोड़ना अभी चालू नहीं है। ') + (plan?.enabled ? t('Your plan covers all chats.', 'आपके प्लान में सभी बातचीत शामिल है।') : t('Chats are free while we are in early access.', 'अभी बातचीत मुफ़्त है।')))} />
          {note ? <Sub>{note}</Sub> : null}
          <Text style={{ fontSize: 21, fontWeight: '700', color: C.ink, marginTop: 8 }}>{t('History', 'लेन-देन')}</Text>
        </View>
      }
      ListEmptyComponent={<Sub>{t('No transactions yet.', 'अभी कोई लेन-देन नहीं।')}</Sub>}
      renderItem={({ item }) => (
        <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '600', color: C.ink, textTransform: 'capitalize' }}>{item.note || item.kind}</Text>
            <Sub style={{ fontSize: 15 }}>{new Date(item.created_at).toLocaleDateString(hi ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' })}</Sub>
          </View>
          <Text style={{ fontWeight: '800', color: item.amount_paise > 0 ? C.ok : C.ink }}>{item.amount_paise > 0 ? '+' : ''}{rupees(item.amount_paise)}</Text>
        </Card>
      )} />
  );
}
