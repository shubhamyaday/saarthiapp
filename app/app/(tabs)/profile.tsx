import React, { useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { Button, Card, Sub } from '@/components/ui';
import { C, R } from '@/lib/theme';

const LANGS: [string, string][] = [['hinglish', 'Hinglish'], ['hi', 'हिन्दी'], ['en', 'English']];
export default function Profile() {
  const { profile, session, refreshProfile } = useAuth();
  const r = useRouter();
  const [f, setF] = useState({ name: '', dob: '', tob: '', birth_place: '', city: '', language: 'hinglish' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (profile) setF({ name: profile.name ?? '', dob: profile.dob ?? '', tob: profile.tob ?? '', birth_place: profile.birth_place ?? '', city: profile.city ?? '', language: profile.language ?? 'hinglish' }); }, [profile]);
  async function save() {
    setBusy(true); setMsg('');
    const { error } = await supabase.from('profiles').update({ ...f }).eq('id', session!.user.id);
    setBusy(false);
    if (error) return setMsg(error.message);
    await refreshProfile(); setMsg('Saved.');
  }
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
      <Card><Text style={{ fontWeight: '700', color: C.ink }}>{(session?.user.email ?? '').includes('@phone.saarthi.') ? '+' + session!.user.email!.split('@')[0] : session?.user.email || session?.user.phone}</Text><Sub>Shared with your guides so you don't repeat yourself. Everything here is optional.</Sub></Card>
      <In label="First name" v={f.name} on={set('name')} />
      <In label="Date of birth (YYYY-MM-DD)" v={f.dob} on={set('dob')} />
      <In label="Time of birth (e.g. 06:45 AM)" v={f.tob} on={set('tob')} />
      <In label="Place of birth" v={f.birth_place} on={set('birth_place')} />
      <In label="Current city" v={f.city} on={set('city')} />
      <Text style={{ color: C.sub, fontSize: 13, fontWeight: '600' }}>Preferred language</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {LANGS.map(([k, l]) => <Button key={k} title={l} kind={f.language === k ? 'primary' : 'ghost'} onPress={() => set('language')(k)} style={{ flex: 1, minHeight: 42 }} />)}
      </View>
      {msg ? <Text style={{ color: msg === 'Saved.' ? C.ok : C.danger }}>{msg}</Text> : null}
      <Button title="Save" onPress={save} loading={busy} />
      <Button title="My plan" kind="ghost" onPress={() => r.push('/plan')} />
      {profile?.is_admin && <Button title="Open admin" kind="ghost" onPress={() => r.push('/admin')} />}
      <Button title="Sign out" kind="ghost" onPress={() => supabase.auth.signOut()} />
    </ScrollView>
  );
}
function In({ label, v, on }: { label: string; v: string; on: (s: string) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: C.sub, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      <TextInput value={v} onChangeText={on} style={{ borderWidth: 1.5, borderColor: C.line, borderRadius: R.md, backgroundColor: '#fff', paddingHorizontal: 14, minHeight: 48, fontSize: 16, color: C.ink }} />
    </View>
  );
}
