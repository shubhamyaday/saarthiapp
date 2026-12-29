import React, { useEffect, useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase, Guide, avgRating, inHindi } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { startChat } from '@/lib/api';
import { BackDot, Button, Chip, H, Loading, Scallop, Sub, Tap, Text } from '@/components/ui';
import { Icon } from '@/components/icons';
import { PORTRAIT } from '@/lib/portraits';
import { C, R, S, look } from '@/lib/theme';

const LANG: Record<string, string> = { hi: 'हिन्दी', hinglish: 'Hinglish', en: 'English', ta: 'தமிழ்', te: 'తెలుగు', bn: 'বাংলা', mr: 'मराठी', gu: 'ગુજરાતી', pa: 'ਪੰਜਾਬੀ', ur: 'اردو' };
export default function GuideProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const r = useRouter(), bottom = useSafeAreaInsets().bottom, top = useSafeAreaInsets().top;
  const { profile } = useAuth();
  const t = (en: string, hi: string) => (profile?.language === 'hi' ? hi : en);
  const [raw, setG] = useState<Guide | null>(null);
  const g = raw && inHindi(raw, profile?.language === 'hi');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { supabase.from('guides').select('*').eq('id', id).maybeSingle().then(({ data }) => { if (data) setG(data as Guide); else setErr(t('This guide is not available any more.', 'यह गाइड अब उपलब्ध नहीं है।')); }); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!g) return err ? <Sub style={{ padding: 24, paddingTop: 80 }}>{err}</Sub> : <Loading />;
  const avg = avgRating(g), k = look(g.category), src = PORTRAIT[g.id] ?? (g.photo_url ? { uri: g.photo_url } : null);
  async function go(q?: string) {
    setBusy(true); setErr('');
    try { r.replace({ pathname: '/chat/[id]', params: { id: await startChat(g!, profile?.language), ...(q ? { q } : {}) } }); } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <BackDot />
        <View style={{ backgroundColor: k.bg, alignItems: 'center', paddingTop: top }}>{src ? <Image source={src} style={{ width: '100%', maxWidth: 460, height: 350 }} resizeMode="cover" accessibilityLabel={g.name} /> : <View style={{ height: 120 }} />}</View>
        <Scallop color={k.bg} />
        <View style={{ paddingHorizontal: 18, paddingTop: 8, gap: 22, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
          <View style={{ gap: 4 }}>
            <H style={{ fontSize: S.h1 }}>{g.name}</H>
            <Text style={{ fontSize: 18, fontWeight: '600', color: k.deep }}>{g.title}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}><Chip label={t('AI guide', 'AI गाइड')} bg={k.soft} fg={k.deep} />{avg !== null && <Chip label={`★ ${avg.toFixed(1)} (${g.rating_count})`} />}</View>
          </View>
          <Text style={{ fontSize: 18, lineHeight: 28 }}>{g.about || g.tagline}</Text>
          {g.starter_questions.length > 0 && (
            <View style={{ gap: 10 }}>
              <H style={{ fontSize: S.lg }}>{t('Start with a question', 'एक सवाल से शुरू करें')}</H>
              {g.starter_questions.map((q) => (
                <Tap key={q} onPress={() => go(q)} disabled={busy} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: k.soft, borderRadius: R.md, paddingHorizontal: 16, paddingVertical: 14 }}>
                  <Text style={{ flex: 1, fontWeight: '600', color: C.ink }}>{q}</Text><Icon name="next" size={18} color={k.deep} weight={2.4} />
                </Tap>
              ))}
            </View>
          )}
          {g.topics.length > 0 && <View style={{ gap: 10 }}><H style={{ fontSize: S.lg }}>{t('Can help with', 'इनमें मदद')}</H><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{g.topics.map((x) => <Chip key={x} label={x} />)}</View></View>}
          <Sub>{t('Speaks', 'भाषाएँ')}: {g.languages.map((x) => LANG[x] ?? x).join(', ')}</Sub>
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: 18, paddingTop: 12, paddingBottom: bottom + 14, borderTopWidth: 1, borderColor: C.line, backgroundColor: '#fff', gap: 8 }}>
        {err ? <Text style={{ color: C.danger }}>{err}</Text> : null}
        <Button title={t(`Chat with ${g.name}`, `${g.name} से बात करें`)} icon="chat" onPress={() => go()} loading={busy} style={{ maxWidth: 684, width: '100%', alignSelf: 'center' }} />
      </View>
    </View>
  );
}
