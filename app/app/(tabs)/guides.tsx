import React, { useCallback, useState } from 'react';
import { ScrollView, Text, View, Pressable, RefreshControl, ActivityIndicator } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { supabase, Agent } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { Card, Sub, Avatar } from '@/components/ui';
import { C } from '@/lib/theme';

export default function Guides() {
  const r = useRouter();
  const { profile } = useAuth();
  const [agents, setAgents] = useState<Agent[] | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('agents').select('*').order('sort_order');
    if (error) setErr(error.message); else { setErr(''); setAgents(data as Agent[]); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const first = profile?.name?.split(' ')[0];
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center' }} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
      <Text style={{ fontSize: 26, fontWeight: '800', color: C.ink }}>Namaste{first ? `, ${first}` : ''}</Text>
      <Sub>Who would you like to talk to today?</Sub>
      {!agents && !err && <ActivityIndicator color={C.brand} style={{ marginTop: 40 }} />}
      {err ? <Text style={{ color: C.danger }}>{err}</Text> : null}
      {agents?.map((a) => (
        <Pressable key={a.id} onPress={() => r.push(`/category/${a.id}`)}>
          <Card style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <Avatar name={a.name} color={a.accent} size={52} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 17, fontWeight: '700', color: C.ink }}>{a.title}</Text>
              <Sub>{a.tagline}</Sub>
            </View>
            <Text style={{ color: C.sub, fontSize: 20 }}>›</Text>
          </Card>
        </Pressable>
      ))}
    </ScrollView>
  );
}
