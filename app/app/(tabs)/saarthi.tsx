import React, { useCallback, useState } from 'react';
import { FlatList, Text, View, Pressable, ActivityIndicator } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Card, Sub, Chip } from '@/components/ui';
import { C } from '@/lib/theme';

type Row = { id: string; agent_id: string; guide_id: string | null; created_at: string; ended_at: string | null; guides: { name: string } | null };
export default function Chats() {
  const r = useRouter();
  const [rows, setRows] = useState<Row[] | null>(null);
  useFocusEffect(useCallback(() => {
    supabase.from('sessions').select('id,agent_id,guide_id,created_at,ended_at,guides(name)').order('created_at', { ascending: false }).limit(50)
      .then(({ data }) => setRows((data as unknown as Row[]) ?? []));
  }, []));
  if (!rows) return <ActivityIndicator color={C.brand} style={{ marginTop: 60 }} />;
  return (
    <FlatList data={rows} keyExtractor={(x) => x.id} contentContainerStyle={{ padding: 16, gap: 10 }}
      ListEmptyComponent={<View style={{ alignItems: 'center', marginTop: 60, gap: 8 }}><Text style={{ fontSize: 40 }}>✦</Text><Text style={{ fontSize: 18, fontWeight: '700', color: C.ink }}>No chats yet</Text><Sub>Pick a guide from Guides to begin.</Sub></View>}
      renderItem={({ item }) => (
        <Pressable onPress={() => r.push(`/chat/${item.id}`)}>
          <Card style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink }}>{item.guides?.name ?? item.agent_id}</Text>
              <Chip label={item.ended_at ? 'Ended' : 'Open'} />
            </View>
            <Sub>{new Date(item.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</Sub>
          </Card>
        </Pressable>
      )} />
  );
}
