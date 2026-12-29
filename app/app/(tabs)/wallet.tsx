import React, { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { rupees } from '@/lib/api';
import { day, renews, usePlan } from '@/lib/plan';
import { Card, Sub, Button } from '@/components/ui';
import { C } from '@/lib/theme';

type Txn = { id: number; amount_paise: number; kind: string; note: string | null; created_at: string };
export default function Wallet() {
  const [bal, setBal] = useState<number | null>(null);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [note, setNote] = useState('');
  const r = useRouter();
  const { plan } = usePlan();
  useFocusEffect(useCallback(() => {
    supabase.rpc('wallet_balance').then(({ data }) => setBal(Number(data ?? 0)));
    supabase.from('wallet_txns').select('id,amount_paise,kind,note,created_at').order('created_at', { ascending: false }).limit(50).then(({ data }) => setTxns((data as Txn[]) ?? []));
  }, []));
  return (
    <FlatList data={txns} keyExtractor={(t) => String(t.id)} contentContainerStyle={{ padding: 16, gap: 10 }}
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 6 }}>
          <Card style={{ backgroundColor: C.brand, borderColor: C.brand }}>
            <Text style={{ color: '#D9DDFB', fontSize: 13 }}>Wallet balance</Text>
            <Text style={{ color: '#fff', fontSize: 36, fontWeight: '800' }}>{bal === null ? '…' : rupees(bal)}</Text>
          </Card>
          {plan?.enabled && (
            <Card style={{ gap: 10 }}>
              <Text style={{ fontWeight: '700', fontSize: 16, color: C.ink }}>{renews(plan.sub) ? `Your plan is on. Next payment ${day(plan.sub!.paid_until, false)}` : plan.sub && plan.access && Date.parse(plan.sub.paid_until) > Date.now() ? `Plan cancelled. Open until ${day(plan.sub.paid_until, false)}` : plan.trial ? `${plan.trial_days} days for ${rupees(plan.trial_paise)}, then ${rupees(plan.monthly_paise)} a month` : `${rupees(plan.monthly_paise)} a month`}</Text>
              <Button title={plan.sub && plan.access ? 'Manage plan' : 'See the plan'} onPress={() => r.push('/plan')} />
            </Card>
          )}
          <Button title="Add money" kind="ghost" onPress={() => setNote('Online top-ups are not switched on yet.' + (plan?.enabled ? ' Your plan covers all chats.' : ' Chats are free while we are in early access.'))} />
          {note ? <Sub>{note}</Sub> : null}
          <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink, marginTop: 8 }}>History</Text>
        </View>
      }
      ListEmptyComponent={<Sub>No transactions yet.</Sub>}
      renderItem={({ item }) => (
        <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '600', color: C.ink, textTransform: 'capitalize' }}>{item.note || item.kind}</Text>
            <Sub style={{ fontSize: 12 }}>{new Date(item.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</Sub>
          </View>
          <Text style={{ fontWeight: '800', color: item.amount_paise > 0 ? C.ok : C.ink }}>{item.amount_paise > 0 ? '+' : ''}{rupees(item.amount_paise)}</Text>
        </Card>
      )} />
  );
}
