import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View, Pressable } from 'react-native';
import { supabase } from '@/lib/supabase';
import { Button, Sub } from '@/components/ui';
import { C, R } from '@/lib/theme';

const isEmail = (v: string) => /^\S+@\S+\.\S+$/.test(v.trim());
// Phone numbers are normalised to 10 Indian digits and mapped to an internal email, so no SMS/OTP is needed.
const phoneDigits = (v: string) => { const d = v.replace(/\D/g, ''); return d.length === 12 && d.startsWith('91') ? d.slice(2) : d.length === 11 && d.startsWith('0') ? d.slice(1) : d; };
const phoneEmail = (v: string) => `91${phoneDigits(v)}@phone.saarthi.app`;

export default function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: string; ok?: boolean } | null>(null);

  async function submit() {
    setMsg(null);
    const email = isEmail(id);
    const phone = !email && phoneDigits(id).length === 10;
    if (!email && !phone) return setMsg({ t: 'Enter a valid email or a 10-digit mobile number.' });
    if (pw.length < 8) return setMsg({ t: 'Password must be at least 8 characters.' });
    if (mode === 'up' && !name.trim()) return setMsg({ t: 'Please tell us your first name.' });
    setBusy(true);
    const cred = { email: email ? id.trim().toLowerCase() : phoneEmail(id), password: pw };
    const { data, error } = mode === 'in'
      ? await supabase.auth.signInWithPassword(cred)
      : await supabase.auth.signUp({ ...cred, options: { data: { name: name.trim(), ...(email ? {} : { phone: '+91' + phoneDigits(id) }) } } });
    setBusy(false);
    if (error) {
      const m = /Invalid login/i.test(error.message) ? 'Wrong email/phone or password. If you are new, create an account first.' : /not confirmed/i.test(error.message) ? 'Please confirm your email first (check your inbox).' : error.message;
      return setMsg({ t: m });
    }
    if (mode === 'up' && !data.session) setMsg({ t: email ? 'Account created. Check your inbox to confirm your email, then sign in.' : 'Account created. Please sign in.', ok: true });
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, gap: 14, maxWidth: 460, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        <Image source={require('../../assets/chariot.jpg')} style={{ width: 148, height: 148, borderRadius: 34 }} accessibilityLabel="Saarthi logo" />
        <Text style={{ fontSize: 34, fontWeight: '800', color: C.brand }}>Saarthi</Text>
        <Text style={{ fontSize: 18, color: C.ink, fontWeight: '600' }}>Small steps, every day. You are not driving alone.</Text>
        <Sub>{mode === 'in' ? 'Welcome back. Sign in with your phone or email.' : 'Create your account with a phone number or email.'}</Sub>
        {mode === 'up' && <Field label="First name" value={name} onChangeText={setName} autoCapitalize="words" />}
        <Field label="Phone or email" value={id} onChangeText={setId} autoCapitalize="none" keyboardType="email-address" />
        <Field label="Password" value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" />
        {msg && <Text style={{ color: msg.ok ? C.ok : C.danger, fontSize: 14 }}>{msg.t}</Text>}
        <Button title={mode === 'in' ? 'Sign in' : 'Create account'} onPress={submit} loading={busy} />
        <Pressable onPress={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg(null); }} style={{ padding: 8, alignItems: 'center' }}>
          <Text style={{ color: C.brand, fontWeight: '600' }}>{mode === 'in' ? 'New here? Create an account' : 'Already have an account? Sign in'}</Text>
        </Pressable>
        <Sub style={{ fontSize: 12, textAlign: 'center' }}>Saarthi guides are AI. They offer reflection and traditional perspectives, not medical, legal or financial advice.</Sub>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
function Field({ label, ...p }: React.ComponentProps<typeof TextInput> & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: C.sub, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      <TextInput {...p} placeholderTextColor="#A89B8A" style={{ borderWidth: 1.5, borderColor: C.line, borderRadius: R.md, backgroundColor: '#fff', paddingHorizontal: 14, minHeight: 50, fontSize: 16, color: C.ink }} />
    </View>
  );
}
