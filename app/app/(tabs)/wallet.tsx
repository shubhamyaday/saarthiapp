import React, { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { rupees } from '@/lib/api';
import { Card, Sub, Button } from '@/components/ui';
import { C } from '@/lib/theme';

type Txn = { id: number; amount_paise: number; kind: string; note: string | null; created_at: string };
export default function Wallet() {
  const [bal, setBal] = useState<number | null>(null);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [note, setNote] = useState('');
  useFocusEffect(useCallback(() => {
    supabase.rpc('wallet_balance').then(({ data }) => setBal(Number(data ?? 0)));
    supabase.from('wallet_txns').select('id,amount_paise,kind,note,created_at').order('created_at', { ascending: false }).limit(50).then(({ data }) => setTxns((data as Txn[]) ?? []));
  }, []));
  return (
    <FlatList data={txns} keyExtractor={(t) => String(t.id)} contentContainerStyle={{ padding: 16, gap: 10 }}
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 6 }}>
          <Card style={{ backgroundColor: C.brand, borderColor: C.brand }}>
            <Text style={{ color: '#FFE9DC', fontSize: 13 }}>Wallet balance</Text>
            <Text style={{ color: '#fff', fontSize: 36, fontWeight: '800' }}>{bal === null ? '…' : rupees(bal)}</Text>
          </Card>
          <Button title="Add money" kind="ghost" onPress={() => setNote('Online top-ups are not switched on yet. Chats are free while we are in early access.')} />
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
