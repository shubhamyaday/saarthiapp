import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase, inHindi, sendChat, Guide, Agent, Msg, ChatReply } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { startChat } from '@/lib/api';
import { Avatar, Button, Card, Loading, Sub, Tap, Text } from '@/components/ui';
import { C, R, look, ramp, stripMd } from '@/lib/theme';
import { Icon } from '@/components/icons';

type Sess = { id: string; agent_id: string; guide_id: string | null; ended_at: string | null };
export default function Chat() {
  const { id, q } = useLocalSearchParams<{ id: string; q?: string }>();
  const r = useRouter();
  const { profile } = useAuth();
  const hi = profile?.language === 'hi', t = (en: string, h: string) => (hi ? h : en);
  const bottom = useSafeAreaInsets().bottom;
  const [sess, setSess] = useState<Sess | null>(null);
  const [guide, setGuide] = useState<Guide | null>(null);
  const [agent, setAgent] = useState<Agent | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');
  const [needsPlan, setNeedsPlan] = useState(false);
  const [extra, setExtra] = useState<ChatReply | null>(null);
  const [step, setStep] = useState<null | 'confirm' | 'rate'>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [rated, setRated] = useState(false);
  const list = useRef<FlatList<Msg>>(null);

  useEffect(() => {
    (async () => {
      const { data: s } = await supabase.from('sessions').select('id,agent_id,guide_id,ended_at').eq('id', id).maybeSingle();
      if (!s) { setErr('This chat could not be found.'); return; }
      setSess(s as Sess);
      const [{ data: g }, { data: a }, { data: m }, { data: rv }] = await Promise.all([
        s.guide_id ? supabase.from('guides').select('*').eq('id', s.guide_id).maybeSingle() : Promise.resolve({ data: null }),
        supabase.from('agents').select('*').eq('id', s.agent_id).maybeSingle(),
        supabase.from('messages').select('id,role,content,created_at').eq('session_id', id).order('id'),
        supabase.from('reviews').select('session_id').eq('session_id', id).maybeSingle(),
      ]);
      setGuide(g ? inHindi(g as Guide, hi) : null); setAgent(a as Agent | null); setMsgs((m as Msg[]) ?? []); setRated(!!rv); setLoaded(true);
    })();
  }, [id, hi]);

  const name = guide?.name ?? agent?.name ?? 'Guide';
  const first = profile?.name?.split(' ')[0];
  const k = look(sess?.agent_id);
  const hello = guide?.greetings?.[profile?.language ?? 'hinglish'] ?? guide?.greetings?.hinglish;
  const greeting = hello ? hello.replace('{name}', first ? ' ' + first : '') : `Namaste${first ? ' ' + first : ''}! Main ${name} hoon. ${guide?.tagline ?? ''} Aap kis baare mein baat karna chahenge?`;
  const ended = !!sess?.ended_at;

  const send = useCallback(async (t: string) => {
    const body = t.trim();
    if (!body || sending || !sess) return;
    setText(''); setErr(''); setNeedsPlan(false); setExtra(null); setSending(true);
    setMsgs((p) => [...p, { id: 'u' + Date.now(), role: 'user', content: body }]);
    try {
      const res = await sendChat(sess.id, body);
      setMsgs((p) => [...p, { id: 'a' + Date.now(), role: 'assistant', content: res.reply }]);
      if (res.crisis || res.handoff || res.human_requested) setExtra(res);
    } catch (e) { setErr((e as Error).message); setNeedsPlan((e as { code?: string }).code === 'plan_needed'); setText(body); setMsgs((p) => p.slice(0, -1)); }
    setSending(false);
  }, [sending, sess]);

  // A question tapped on the guide's page is sent once the chat has opened.
  const asked = useRef(false);
  useEffect(() => { if (q && loaded && !asked.current && !msgs.length) { asked.current = true; send(q); } }, [q, loaded, msgs.length, send]);

  async function endChat() {
    setBusy(true);
    const { error } = await supabase.rpc('end_session', { p_session: id });
    setBusy(false);
    if (error) return setErr(error.message);
    setSess((s) => (s ? { ...s, ended_at: new Date().toISOString() } : s)); setStep('rate');
  }
  async function submitRating() {
    setBusy(true);
    const { error } = await supabase.rpc('submit_review', { p_session: id, p_rating: rating, p_comment: comment });
    setBusy(false);
    if (error && !/already reviewed/.test(error.message)) return setErr(error.message);
    setRated(true); setStep(null); r.replace('/(tabs)');
  }
  async function doHandoff() {
    if (!extra?.handoff) return;
    const { data: g } = await supabase.from('guides').select('*').eq('category', extra.handoff.guide).eq('status', 'live').order('featured', { ascending: false }).order('sort_order').limit(1).maybeSingle();
    if (!g) return setErr(t('That guide is not available right now.', 'वह गाइड अभी उपलब्ध नहीं है।'));
    const gg = g as Guide;
    const { data, error } = await supabase.from('sessions').insert({ agent_id: gg.category, guide_id: gg.id, language: profile?.language ?? null, handoff_note: extra.handoff.summary }).select('id').single();
    if (error) return setErr(error.message);
    r.replace(`/chat/${data.id}`);
  }

  if (!sess) return err ? <Sub style={{ padding: 20 }}>{err}</Sub> : <Loading />;
  const data: Msg[] = [{ id: 'greet', role: 'assistant', content: greeting }, ...msgs];
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'web' ? undefined : 'padding'} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: name, headerTitle: () => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Avatar name={name} id={sess.guide_id} category={sess.agent_id} photo={guide?.photo_url} size={40} /><View><Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontWeight: '700', fontSize: 18, lineHeight: 26, maxWidth: 190 }}>{name}</Text><Sub style={{ fontSize: 14, lineHeight: 18 }}>{t('AI guide', 'AI गाइड')}</Sub></View></View>, headerRight: () => (ended ? (!rated ? <Pressable onPress={() => setStep('rate')} hitSlop={10} style={{ paddingRight: 16 }}><Text style={{ color: C.brand, fontWeight: '700' }}>{t('Rate', 'रेटिंग दें')}</Text></Pressable> : null) : <Pressable onPress={() => setStep('confirm')} hitSlop={10} style={{ paddingRight: 16 }}><Text style={{ color: C.danger, fontWeight: '700' }}>{t('End chat', 'ख़त्म करें')}</Text></Pressable>) }} />
      <FlatList ref={list} data={data} keyExtractor={(m) => String(m.id)} contentContainerStyle={{ padding: 12, gap: 8, maxWidth: 760, width: '100%', alignSelf: 'center' }}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => {
          const me = item.role === 'user';
          return (
            <View style={{ flexDirection: 'row', justifyContent: me ? 'flex-end' : 'flex-start', gap: 8 }}>
                            <View style={{ maxWidth: '84%', backgroundColor: me ? C.userBubble : k.soft, borderRadius: 22, borderBottomRightRadius: me ? 6 : 22, borderBottomLeftRadius: me ? 22 : 6, paddingHorizontal: 16, paddingVertical: 11 }}>
                <Text selectable style={{ color: me ? '#fff' : C.ink, fontSize: 17, lineHeight: 26 }}>{me ? item.content : stripMd(item.content)}</Text>
              </View>
            </View>
          );
        }}
        ListFooterComponent={
          <View style={{ gap: 10, marginTop: 6 }}>
            {sending && <Sub style={{ paddingLeft: 6 }}>{t(`${name} is typing…`, `${name} लिख रहे हैं…`)}</Sub>}
            {!ended && msgs.length === 0 && guide?.starter_questions?.length ? (
              <View style={{ gap: 8, alignItems: 'flex-end' }}>
                {guide.starter_questions.slice(0, 4).map((x) => (
                  <Pressable key={x} onPress={() => send(x)} style={{ borderWidth: 1.5, borderColor: C.brand, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 22 }}><Text style={{ color: C.brand, fontWeight: '600', fontSize: 16 }}>{x}</Text></Pressable>
                ))}
              </View>
            ) : null}
            {extra?.crisis && extra.helplines && (
              <Card style={{ backgroundColor: '#FDECEA', borderColor: '#F3B8B2', gap: 4 }}>
                <Text style={{ fontWeight: '800', color: C.danger }}>{t('You are not alone. Help is available now:', 'आप अकेले नहीं हैं। मदद अभी उपलब्ध है:')}</Text>
                {extra.helplines.map((h) => <Text key={h.number} style={{ color: C.ink }}>{h.name}: <Text style={{ fontWeight: '800' }}>{h.number}</Text></Text>)}
              </Card>
            )}
            {extra?.handoff && !extra.crisis && <Button title={t('Talk to the right guide for this', 'इसके लिए सही गाइड से बात करें')} kind="ghost" onPress={doHandoff} />}
            {needsPlan ? (
              <Card style={{ gap: 10, backgroundColor: C.goldSoft, borderColor: C.gold }}>
                <Text style={{ color: C.ink, fontSize: 16, fontWeight: '700' }}>{t('Start your plan to keep talking to your guides.', 'गाइड से बात जारी रखने के लिए प्लान शुरू करें।')}</Text>
                <Button title={t('See the plan', 'प्लान देखें')} onPress={() => r.push('/plan')} />
                <Sub>{t('Feeling very low or unsafe? Tele-MANAS is free, day and night: 14416. In danger, call 112.', 'मन बहुत भारी है या ख़तरा है? टेली-मानस दिन-रात मुफ़्त है: 14416। ख़तरे में 112 पर कॉल करें।')}</Sub>
              </Card>
            ) : err ? <Text style={{ color: C.danger }}>{err}</Text> : null}
          </View>
        } />
      {ended ? (
        <View style={{ padding: 14, paddingBottom: 14 + bottom, alignItems: 'center', borderTopWidth: 1, borderColor: C.line, gap: 8 }}>
          <Sub>{t('This chat has ended.', 'यह बातचीत ख़त्म हो गई।')}</Sub>
          <Button title={t('Back to Today', 'आज पर लौटें')} kind="ghost" onPress={() => r.replace('/(tabs)')} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8, padding: 10, paddingBottom: 10 + bottom, borderTopWidth: 1, borderColor: C.line, backgroundColor: '#fff', alignItems: 'flex-end' }}>
          <TextInput value={text} onChangeText={setText} placeholder={profile?.language === 'hi' ? 'अपना सवाल लिखें' : 'Type your question'} placeholderTextColor="#6B70A0" multiline numberOfLines={1} maxLength={2000}
            style={{ flex: 1, maxHeight: 120, minHeight: 50, borderRadius: 25, paddingHorizontal: 18, paddingVertical: 12, fontSize: 17, fontFamily: 'Mukta_400Regular', color: C.ink, backgroundColor: C.wash }}
            onSubmitEditing={() => Platform.OS === 'web' && send(text)} />
          <Tap onPress={() => send(text)} disabled={!text.trim() || sending} accessibilityLabel="Send" style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center', opacity: !text.trim() || sending ? 0.4 : 1 }}><Icon name="send" color="#fff" size={24} weight={2.6} /></Tap>
        </View>
      )}

      <Modal transparent animationType="fade" visible={step !== null} onRequestClose={() => setStep(null)}>
        <View style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: R.lg, padding: 20, gap: 14, maxWidth: 440, width: '100%', alignSelf: 'center' }}>
            {step === 'confirm' ? (
              <>
                <Text style={{ fontSize: 20, fontWeight: '800', color: C.ink }}>{t('End this chat?', 'बातचीत ख़त्म करें?')}</Text>
                <Sub>{t('You will not be able to send more messages in this chat. You can always start a new one.', 'इसमें आगे संदेश नहीं भेज पाएँगे। नई बातचीत कभी भी शुरू कर सकते हैं।')}</Sub>
                <Button title={t('End chat', 'ख़त्म करें')} kind="danger" onPress={endChat} loading={busy} />
                <Button title={t('Keep chatting', 'बात जारी रखें')} kind="ghost" onPress={() => setStep(null)} />
              </>
            ) : (
              <>
                <Text style={{ fontSize: 20, fontWeight: '800', color: C.ink }}>{t(`How was ${name}?`, `${name} से बात कैसी रही?`)}</Text>
                <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                  {[1, 2, 3, 4, 5].map((n) => <Pressable key={n} onPress={() => setRating(n)} accessibilityRole="button" accessibilityLabel={`${n} / 5`} accessibilityState={{ selected: n <= rating }}><Text style={{ fontSize: 40, color: n <= rating ? ramp.rani[45] : C.control }}>★</Text></Pressable>)}
                </View>
                <TextInput value={comment} onChangeText={setComment} placeholder={t('Anything to add? (optional)', 'कुछ और कहना है? (ज़रूरी नहीं)')} placeholderTextColor="#A89B8A" multiline maxLength={500}
                  style={{ borderWidth: 1.5, borderColor: C.line, borderRadius: R.md, padding: 12, minHeight: 70, fontSize: 15, color: C.ink }} />
                <Button title={t('Submit', 'भेजें')} onPress={submitRating} disabled={rating === 0} loading={busy} />
                <Button title={t('Skip', 'छोड़ें')} kind="ghost" onPress={() => { setStep(null); r.replace('/(tabs)'); }} />
              </>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
