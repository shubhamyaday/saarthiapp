import React, { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { Avatar, Button, H, Loading, Sub, TabHead, Tap, Text, page } from '@/components/ui';
import { BigDiya } from '@/components/lamp';
import { C } from '@/lib/theme';

type Row = { id: string; agent_id: string; guide_id: string | null; created_at: string; ended_at: string | null; guides: { name: string; title: string; photo_url: string | null; hi: { name?: string; title?: string } } | null };
const when = (d: string, hi: boolean) => { const x = new Date(d), l = hi ? 'hi-IN' : 'en-IN'; return x.toDateString() === new Date().toDateString() ? x.toLocaleTimeString(l, { hour: 'numeric', minute: '2-digit' }) : x.toLocaleDateString(l, { day: 'numeric', month: 'short' }); };
export default function Chats() {
  const r = useRouter();
  const hi = useAuth().profile?.language === 'hi', t = (en: string, h: string) => (hi ? h : en);
  const [rows, setRows] = useState<Row[] | null>(null);
  useFocusEffect(useCallback(() => {
    supabase.from('sessions').select('id,agent_id,guide_id,created_at,ended_at,guides(name,title,photo_url,hi)').order('created_at', { ascending: false }).limit(50)
      .then(({ data }) => setRows(((data as unknown as Row[]) ?? []).map((x) => (hi && x.guides ? { ...x, guides: { ...x.guides, name: x.guides.hi?.name ?? x.guides.name, title: x.guides.hi?.title ?? x.guides.title } } : x))));
  }, [hi]));
  if (!rows) return <Loading />;
  return (
    <FlatList data={rows} keyExtractor={(x) => x.id} contentContainerStyle={[page, { gap: 0 }]}
      ListHeaderComponent={<View style={{ paddingBottom: 12 }}><TabHead title={t('Your chats', 'आपकी बातचीत')} /></View>}
      ListEmptyComponent={<View style={{ alignItems: 'center', marginTop: 36, gap: 10 }}><BigDiya lit={[false, true, false]} size={150} /><H style={{ marginTop: 14 }}>{t('No chats yet', 'अभी कोई बातचीत नहीं')}</H><Sub style={{ textAlign: 'center' }}>{t('Pick a guide and ask what is on your mind.', 'कोई गाइड चुनें और मन की बात पूछें।')}</Sub><Button title={t('See the guides', 'गाइड देखें')} onPress={() => r.push('/(tabs)/guides')} style={{ alignSelf: 'stretch', marginTop: 8 }} /></View>}
      renderItem={({ item }) => (
        <Tap onPress={() => r.push(`/chat/${item.id}`)} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line }}>
          <Avatar name={item.guides?.name ?? item.agent_id} id={item.guide_id} category={item.agent_id} photo={item.guides?.photo_url} size={58} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: '700' }}>{item.guides?.name ?? item.agent_id}</Text>
            <Sub style={{ fontSize: 15 }}>{item.ended_at ? t('Chat ended', 'बातचीत ख़त्म') : item.guides?.title ?? t('Open', 'चालू')}</Sub>
          </View>
          <Sub style={{ fontSize: 14 }}>{when(item.created_at, hi)}</Sub>
        </Tap>
      )} />
  );
}
