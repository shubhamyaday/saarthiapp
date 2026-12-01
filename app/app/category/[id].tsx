import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View, Pressable, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { supabase, Guide, Agent, avgRating } from '@/lib/supabase';
import { Card, Sub, Avatar, Chip } from '@/components/ui';
import { C } from '@/lib/theme';

export default function Category() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const r = useRouter();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [guides, setGuides] = useState<Guide[] | null>(null);
  useEffect(() => {
    supabase.from('agents').select('*').eq('id', id).maybeSingle().then(({ data }) => setAgent(data as Agent));
    supabase.from('guides').select('*').eq('category', id).eq('status', 'live').order('sort_order').then(({ data }) => setGuides((data as Guide[]) ?? []));
  }, [id]);
  if (!guides || !agent) return <ActivityIndicator color={C.brand} style={{ marginTop: 60 }} />;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
      <Stack.Screen options={{ title: agent.title }} />
      <Sub>{agent.tagline}</Sub>
      {guides.length === 0 && <Sub>No guides are available here yet.</Sub>}
      {guides.map((g) => {
        const a = avgRating(g);
        return (
          <Pressable key={g.id} onPress={() => r.push(`/guide/${g.id}`)}>
            <Card style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Avatar name={g.name} color={agent.accent} size={52} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 17, fontWeight: '700', color: C.ink }}>{g.name}</Text>
                  <Sub>{g.tagline}</Sub>
                </View>
                {a !== null && <Text style={{ fontWeight: '700', color: C.ink }}>★ {a.toFixed(1)}</Text>}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{g.languages.map((l) => <Chip key={l} label={l} />)}</View>
            </Card>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
