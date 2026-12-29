import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { supabase, sendChat, Guide, Agent, Msg, ChatReply } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { startChat } from '@/lib/api';
import { Button, Avatar, Card, Sub } from '@/components/ui';
import { C, R, stripMd } from '@/lib/theme';

type Sess = { id: string; agent_id: string; guide_id: string | null; ended_at: string | null };
export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const r = useRouter();
  const { profile } = useAuth();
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
  const [rated, setRated] = useState(false);
  const list = useRef<FlatList<Msg>>(null);

  useEffect(() => {
    (async () => {
      const { data: s } = await supabase.from('sessions').select('id,agent_id,guide_id,ended_at').eq('id', id).maybeSingle();
      if (!s) { setErr('Chat not found.'); return; }
      setSess(s as Sess);
      const [{ data: g }, { data: a }, { data: m }, { data: rv }] = await Promise.all([
        s.guide_id ? supabase.from('guides').select('*').eq('id', s.guide_id).maybeSingle() : Promise.resolve({ data: null }),
        supabase.from('agents').select('*').eq('id', s.agent_id).maybeSingle(),
        supabase.from('messages').select('id,role,content,created_at').eq('session_id', id).order('id'),
        supabase.from('reviews').select('session_id').eq('session_id', id).maybeSingle(),
      ]);
      setGuide(g as Guide | null); setAgent(a as Agent | null); setMsgs((m as Msg[]) ?? []); setRated(!!rv);
    })();
  }, [id]);

  const name = guide?.name ?? agent?.name ?? 'Guide';
  const first = profile?.name?.split(' ')[0];
  const greeting = `Namaste${first ? ' ' + first : ''}! Main ${name} hoon. ${guide?.tagline ?? ''} Aap kis baare mein baat karna chahenge?`;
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
    const { data: g } = await supabase.from('guides').select('*').eq('category', extra.handoff.guide).eq('status', 'live').order('sort_order').limit(1).maybeSingle();
    if (!g) return setErr('That guide is not available right now.');
    const gg = g as Guide;
    const { data, error } = await supabase.from('sessions').insert({ agent_id: gg.category, guide_id: gg.id, language: profile?.language ?? null, handoff_note: extra.handoff.summary }).select('id').single();
    if (error) return setErr(error.message);
    r.replace(`/chat/${data.id}`);
  }

  if (!sess) return err ? <Sub style={{ padding: 20 }}>{err}</Sub> : <ActivityIndicator color={C.brand} style={{ marginTop: 60 }} />;
  const data: Msg[] = [{ id: 'greet', role: 'assistant', content: greeting }, ...msgs];
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: name, headerRight: () => (ended ? (!rated ? <Pressable onPress={() => setStep('rate')}><Text style={{ color: C.brand, fontWeight: '700' }}>Rate</Text></Pressable> : null) : <Pressable onPress={() => setStep('confirm')}><Text style={{ color: C.danger, fontWeight: '700' }}>End chat</Text></Pressable>) }} />
      <FlatList ref={list} data={data} keyExtractor={(m) => String(m.id)} contentContainerStyle={{ padding: 12, gap: 8, maxWidth: 760, width: '100%', alignSelf: 'center' }}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => {
          const me = item.role === 'user';
          return (
            <View style={{ flexDirection: 'row', justifyContent: me ? 'flex-end' : 'flex-start', gap: 8 }}>
              {!me && <Avatar name={name} color={agent?.accent} size={30} />}
              <View style={{ maxWidth: '80%', backgroundColor: me ? C.userBubble : C.botBubble, borderRadius: 18, borderWidth: me ? 0 : 1, borderColor: C.line, paddingHorizontal: 14, paddingVertical: 10 }}>
                <Text selectable style={{ color: me ? '#fff' : C.ink, fontSize: 15.5, lineHeight: 22 }}>{me ? item.content : stripMd(item.content)}</Text>
              </View>
            </View>
          );
        }}
        ListFooterComponent={
          <View style={{ gap: 10, marginTop: 6 }}>
            {sending && <Sub>{name} is typing…</Sub>}
            {!ended && msgs.length === 0 && guide?.starter_questions?.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {guide.starter_questions.slice(0, 4).map((q) => (
                  <Pressable key={q} onPress={() => send(q)} style={{ backgroundColor: C.brandSoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 }}><Text style={{ color: C.brand, fontWeight: '600' }}>{q}</Text></Pressable>
                ))}
              </ScrollView>
            ) : null}
            {extra?.crisis && extra.helplines && (
              <Card style={{ backgroundColor: '#FDECEA', borderColor: '#F3B8B2', gap: 4 }}>
                <Text style={{ fontWeight: '800', color: C.danger }}>You are not alone. Help is available now:</Text>
                {extra.helplines.map((h) => <Text key={h.number} style={{ color: C.ink }}>{h.name}: <Text style={{ fontWeight: '800' }}>{h.number}</Text></Text>)}
              </Card>
            )}
            {extra?.handoff && !extra.crisis && <Button title={`Talk to ${extra.handoff.guide} guide`} kind="ghost" onPress={doHandoff} />}
            {needsPlan ? (
              <Card style={{ gap: 10, backgroundColor: C.goldSoft, borderColor: C.gold }}>
                <Text style={{ color: C.ink, fontSize: 16, fontWeight: '700' }}>{err}</Text>
                <Button title="See the plan" onPress={() => r.push('/plan')} />
                <Sub>Feeling very low or unsafe? Tele-MANAS is free, day and night: 14416. In danger, call 112.</Sub>
              </Card>
            ) : err ? <Text style={{ color: C.danger }}>{err}</Text> : null}
          </View>
        } />
      {ended ? (
        <View style={{ padding: 14, alignItems: 'center', borderTopWidth: 1, borderColor: C.line, gap: 8 }}>
          <Sub>This chat has ended.</Sub>
          <Button title="Back to Home" kind="ghost" onPress={() => r.replace('/(tabs)')} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 1, borderColor: C.line, backgroundColor: '#fff', alignItems: 'flex-end' }}>
          <TextInput value={text} onChangeText={setText} placeholder="Type your message…" placeholderTextColor="#A89B8A" multiline maxLength={2000}
            style={{ flex: 1, maxHeight: 120, minHeight: 44, borderWidth: 1.5, borderColor: C.line, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, fontSize: 16, color: C.ink, backgroundColor: C.bg }}
            onSubmitEditing={() => Platform.OS === 'web' && send(text)} />
          <Button title="Send" onPress={() => send(text)} disabled={!text.trim() || sending} style={{ minHeight: 44, borderRadius: 22 }} />
        </View>
      )}

      <Modal transparent animationType="fade" visible={step !== null} onRequestClose={() => setStep(null)}>
        <View style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: R.lg, padding: 20, gap: 14, maxWidth: 440, width: '100%', alignSelf: 'center' }}>
            {step === 'confirm' ? (
              <>
                <Text style={{ fontSize: 20, fontWeight: '800', color: C.ink }}>End this chat?</Text>
                <Sub>You will not be able to send more messages in this chat. You can always start a new one.</Sub>
                <Button title="End chat" kind="danger" onPress={endChat} loading={busy} />
                <Button title="Keep chatting" kind="ghost" onPress={() => setStep(null)} />
              </>
            ) : (
              <>
                <Text style={{ fontSize: 20, fontWeight: '800', color: C.ink }}>How was {name}?</Text>
                <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                  {[1, 2, 3, 4, 5].map((n) => <Pressable key={n} onPress={() => setRating(n)}><Text style={{ fontSize: 40, color: n <= rating ? '#E0A100' : '#D8CDBD' }}>★</Text></Pressable>)}
                </View>
                <TextInput value={comment} onChangeText={setComment} placeholder="Anything to add? (optional)" placeholderTextColor="#A89B8A" multiline maxLength={500}
                  style={{ borderWidth: 1.5, borderColor: C.line, borderRadius: R.md, padding: 12, minHeight: 70, fontSize: 15, color: C.ink }} />
                <Button title="Submit" onPress={submitRating} disabled={rating === 0} loading={busy} />
                <Button title="Skip" kind="ghost" onPress={() => { setStep(null); r.replace('/(tabs)'); }} />
              </>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
