import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, View, ActivityIndicator } from 'react-native';
import { useAuth } from '@/lib/auth';
import { supabase, Guide } from '@/lib/supabase';
import { Button, Card, Sub, Chip, Text } from '@/components/ui';
import { PlanAdmin } from '@/components/plan-admin';
import { C } from '@/lib/theme';

type Review = { session_id: string; guide_id: string | null; agent_id: string; rating: number; comment: string | null; hidden: boolean; created_at: string };
type Safety = { id: number; agent_id: string | null; categories: string[] | null; excerpt: string | null; human_requested: boolean; status: string; created_at: string };
type Tab = 'plan' | 'guides' | 'reviews' | 'safety';

export default function Admin() {
  const { profile, loading } = useAuth();
  const [tab, setTab] = useState<Tab>('plan');
  const [guides, setGuides] = useState<Guide[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [events, setEvents] = useState<Safety[]>([]);
  const load = useCallback(async () => {
    const [g, r, s] = await Promise.all([
      supabase.from('guides').select('*').order('category').order('sort_order'),
      supabase.from('reviews').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('safety_events').select('*').order('created_at', { ascending: false }).limit(50),
    ]);
    setGuides((g.data as Guide[]) ?? []); setReviews((r.data as Review[]) ?? []); setEvents((s.data as Safety[]) ?? []);
  }, []);
  useEffect(() => { if (profile?.is_admin) load(); }, [profile, load]);
  if (loading) return <ActivityIndicator color={C.brand} style={{ marginTop: 60 }} />;
  if (!profile?.is_admin) return <Sub style={{ padding: 20 }}>You do not have access to this page.</Sub>;

  const setStatus = async (g: Guide, status: string) => { await supabase.from('guides').update({ status }).eq('id', g.id); load(); };
  const hideReview = async (r: Review) => { await supabase.from('reviews').update({ hidden: !r.hidden }).eq('session_id', r.session_id); load(); };

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32, gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['plan', 'guides', 'reviews', 'safety'] as Tab[]).map((t) => <Button key={t} title={t[0].toUpperCase() + t.slice(1)} kind={tab === t ? 'primary' : 'ghost'} onPress={() => setTab(t)} style={{ flex: 1, minHeight: 40, paddingHorizontal: 4 }} />)}
      </View>
      {tab === 'plan' && <PlanAdmin />}
      {tab === 'guides' && guides.map((g) => (
        <Card key={g.id} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View><Text style={{ fontWeight: '700', color: C.ink }}>{g.name}</Text><Sub style={{ fontSize: 14 }}>{g.category} · {g.rating_count ? (g.rating_sum / g.rating_count).toFixed(1) + '★ (' + g.rating_count + ')' : 'no ratings'}</Sub></View>
            <Chip label={g.status} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {['live', 'hidden', 'draft'].filter((s) => s !== g.status).map((s) => <Button key={s} title={`Set ${s}`} kind="ghost" onPress={() => setStatus(g, s)} style={{ flex: 1, minHeight: 38 }} />)}
          </View>
        </Card>
      ))}
      {tab === 'reviews' && (reviews.length === 0 ? <Sub>No reviews yet.</Sub> : reviews.map((r) => (
        <Card key={r.session_id} style={{ gap: 6, opacity: r.hidden ? 0.5 : 1 }}>
          <Text style={{ fontWeight: '700', color: C.ink }}>{'★'.repeat(r.rating)}  <Text style={{ fontWeight: '400', color: C.sub }}>{r.guide_id ?? r.agent_id}</Text></Text>
          {r.comment ? <Text style={{ color: C.ink }}>{r.comment}</Text> : null}
          <Button title={r.hidden ? 'Unhide' : 'Hide'} kind="ghost" onPress={() => hideReview(r)} style={{ minHeight: 36 }} />
        </Card>
      )))}
      {tab === 'safety' && (events.length === 0 ? <Sub>No safety events.</Sub> : events.map((e) => (
        <Card key={e.id} style={{ gap: 4 }}>
          <Text style={{ fontWeight: '700', color: C.danger }}>{(e.categories ?? []).join(', ') || 'flag'} {e.human_requested ? '· human requested' : ''}</Text>
          <Text style={{ color: C.ink }}>{e.excerpt}</Text>
          <Sub style={{ fontSize: 14 }}>{e.agent_id} · {new Date(e.created_at).toLocaleString('en-IN')}</Sub>
        </Card>
      )))}
    </ScrollView>
  );
}
