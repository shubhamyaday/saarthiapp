import React, { useCallback, useState } from 'react';
import { Image, RefreshControl, ScrollView, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase, Guide, inHindi } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { Loading, TabHead, Tap, Text, Sub, page } from '@/components/ui';
import { PORTRAIT } from '@/lib/portraits';
import { C, R, look } from '@/lib/theme';

export default function Guides() {
  const r = useRouter();
  const { profile } = useAuth();
  const t = (en: string, hi: string) => (profile?.language === 'hi' ? hi : en);
  const [guides, setGuides] = useState<Guide[] | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('guides').select('*').eq('featured', true).eq('status', 'live').order('sort_order');
    if (error) setErr(t('We could not load the guides. Pull down to try again.', 'गाइड नहीं दिख पाए। नीचे खींचकर फिर कोशिश करें।')); else { setErr(''); setGuides(data as Guide[]); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return (
    <ScrollView contentContainerStyle={page} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
      <TabHead title={t('Who would you like to talk to?', 'किससे बात करना चाहेंगे?')} sub={t('Seven AI guides, day or night, in your language.', 'सात AI गाइड, दिन हो या रात, आपकी भाषा में।')} />
      {!guides && !err && <Loading />}
      {err ? <Text style={{ color: C.danger }}>{err}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 }}>
        {guides?.map((x) => inHindi(x, profile?.language === 'hi')).map((g, i) => {
          const k = look(g.category), wide = i === guides.length - 1 && guides.length % 2 === 1; // an odd guide out gets the full row
          const src = PORTRAIT[g.id] ?? (g.photo_url ? { uri: g.photo_url } : undefined);
          return (
            <Tap key={g.id} onPress={() => r.push(`/guide/${g.id}`)} accessibilityLabel={`${g.name}. ${g.title}`} style={{ width: wide ? '100%' : '48.2%', borderRadius: R.lg, overflow: 'hidden', backgroundColor: k.bg, flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'center' : 'stretch' }}>
              <View style={{ width: wide ? '46%' : '100%', aspectRatio: 1 }}><Image source={src} style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors /></View>
              <View style={{ padding: 13, paddingTop: wide ? 13 : 10, flex: wide ? 1 : undefined, gap: 1 }}>
                <Text numberOfLines={2} style={{ color: k.on, fontSize: 20, fontWeight: '700', lineHeight: 28 }}>{g.name}</Text>
                <Text style={{ color: k.on, fontSize: 15, fontWeight: '500', lineHeight: 20 }}>{g.title}</Text>
                {wide && <Text style={{ color: k.on, fontSize: 15, lineHeight: 21, marginTop: 8 }}>{g.tagline}</Text>}
              </View>
            </Tap>
          );
        })}
      </View>
      <Sub style={{ fontSize: 15 }}>{t('They share traditional views to help you think. They do not replace a doctor, lawyer or financial adviser.', 'ये पारंपरिक नज़रिए से सोचने में मदद करते हैं। डॉक्टर, वकील या वित्तीय सलाहकार की जगह नहीं लेते।')}</Sub>
    </ScrollView>
  );
}
