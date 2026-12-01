import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { supabase, Guide, Agent, avgRating } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { startChat } from '@/lib/api';
import { Avatar, Button, Card, Chip, Sub } from '@/components/ui';
import { C } from '@/lib/theme';

export default function GuideProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const r = useRouter();
  const { profile } = useAuth();
  const [g, setG] = useState<Guide | null>(null);
  const [agent, setAgent] = useState<Agent | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    supabase.from('guides').select('*').eq('id', id).maybeSingle().then(async ({ data }) => {
      setG(data as Guide);
      if (data) { const { data: a } = await supabase.from('agents').select('*').eq('id', (data as Guide).category).maybeSingle(); setAgent(a as Agent); }
    });
  }, [id]);
  if (!g || !agent) return <ActivityIndicator color={C.brand} style={{ marginTop: 60 }} />;
  const avg = avgRating(g);
  async function go() {
    setBusy(true); setErr('');
    try { r.replace(`/chat/${await startChat(g!, profile?.language)}`); } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
      <Stack.Screen options={{ title: g.name }} />
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Avatar name={g.name} color={agent.accent} size={92} />
        <Text style={{ fontSize: 24, fontWeight: '800', color: C.ink }}>{g.name}</Text>
        <Sub style={{ textAlign: 'center' }}>{agent.title} · AI guide</Sub>
        <Text style={{ color: C.ink, fontWeight: '600' }}>{avg !== null ? `★ ${avg.toFixed(1)} (${g.rating_count} ratings)` : 'New'}</Text>
      </View>
      <Card style={{ gap: 8 }}><Text style={{ fontWeight: '700', color: C.ink }}>About</Text><Sub>{g.about || g.tagline}</Sub></Card>
      {g.topics.length > 0 && <View style={{ gap: 8 }}><Text style={{ fontWeight: '700', color: C.ink }}>Can help with</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{g.topics.map((t) => <Chip key={t} label={t} />)}</View></View>}
      <View style={{ gap: 8 }}><Text style={{ fontWeight: '700', color: C.ink }}>Languages</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{g.languages.map((t) => <Chip key={t} label={t} />)}</View></View>
      <Sub style={{ fontSize: 12 }}>This is an AI guide. It offers reflection and traditional perspectives, not medical, legal or financial advice.</Sub>
      {err ? <Text style={{ color: C.danger }}>{err}</Text> : null}
      <Button title={`Chat with ${g.name}`} onPress={go} loading={busy} />
    </ScrollView>
  );
}
