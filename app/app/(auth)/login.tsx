import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View, Pressable } from 'react-native';
import { supabase, phoneAuth } from '@/lib/supabase';
import { Button, Sub } from '@/components/ui';
import { C, R } from '@/lib/theme';

const isEmail = (v: string) => /^\S+@\S+\.\S+$/.test(v.trim());
const digits = (v: string) => v.replace(/\D/g, '');

export default function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [by, setBy] = useState<'phone' | 'email'>('phone');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: string; ok?: boolean } | null>(null);
  const up = mode === 'up';

  async function withPhone() {
    if (digits(phone).length < 10) return setMsg({ t: 'Enter your 10-digit mobile number.' });
    if (pin.length !== 4) return setMsg({ t: 'Enter your 4-digit PIN.' });
    if (up && pin !== pin2) return setMsg({ t: 'The two PINs do not match.' });
    try { await phoneAuth(up ? 'signup' : 'signin', phone, pin, name.trim()); } catch (e) { setPin(''); setPin2(''); setMsg({ t: (e as Error).message }); }
  }
  async function withEmail() {
    if (!isEmail(email)) return setMsg({ t: 'Enter a valid email.' });
    if (pw.length < 8) return setMsg({ t: 'Password must be at least 8 characters.' });
    const cred = { email: email.trim().toLowerCase(), password: pw };
    const { data, error } = up ? await supabase.auth.signUp({ ...cred, options: { data: { name: name.trim() } } }) : await supabase.auth.signInWithPassword(cred);
    if (error) return setMsg({ t: /Invalid login/i.test(error.message) ? 'Wrong email or password. If you are new, create an account first.' : /not confirmed/i.test(error.message) ? 'Please confirm your email first (check your inbox).' : error.message });
    if (up && !data.session) setMsg({ t: 'Account created. Check your inbox to confirm your email, then sign in.', ok: true });
  }
  async function submit() {
    setMsg(null);
    if (up && !name.trim()) return setMsg({ t: 'Please tell us your first name.' });
    setBusy(true);
    await (by === 'phone' ? withPhone() : withEmail());
    setBusy(false);
  }
  const swap = (f: () => void) => () => { f(); setMsg(null); setPin(''); setPin2(''); setPw(''); };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, gap: 14, maxWidth: 460, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        <Image source={require('../../assets/chariot.jpg')} style={{ width: 132, height: 132, borderRadius: 30 }} accessibilityLabel="Saarthi logo" />
        <Text style={{ fontSize: 34, fontWeight: '800', color: C.brand }}>Saarthi</Text>
        <Text style={{ fontSize: 18, color: C.ink, fontWeight: '600' }}>Small steps, every day. You are not driving alone.</Text>
        <View style={{ flexDirection: 'row', backgroundColor: C.brandSoft, borderRadius: R.md, padding: 4 }}>
          {(['phone', 'email'] as const).map((k) => (
            <Pressable key={k} onPress={swap(() => setBy(k))} accessibilityRole="tab" accessibilityState={{ selected: by === k }}
              style={{ flex: 1, minHeight: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: by === k ? '#fff' : 'transparent' }}>
              <Text style={{ fontWeight: '700', fontSize: 16, color: by === k ? C.brand : C.sub }}>{k === 'phone' ? 'Mobile number' : 'Email'}</Text>
            </Pressable>
          ))}
        </View>
        {up && <Field label="First name" value={name} onChangeText={setName} autoCapitalize="words" autoComplete="given-name" />}
        {by === 'phone' ? (
          <>
            <Field label="Mobile number" value={phone} onChangeText={(v) => setPhone(v.replace(/[^\d+ ]/g, ''))} keyboardType="phone-pad" autoComplete="tel" maxLength={16} />
            <Pin label={up ? 'Choose a 4-digit PIN' : '4-digit PIN'} value={pin} onChangeText={(v) => setPin(digits(v))} />
            {up && <Pin label="Enter the PIN again" value={pin2} onChangeText={(v) => setPin2(digits(v))} />}
            {up && <Sub>Remember this PIN. We cannot reset it for you yet.</Sub>}
          </>
        ) : (
          <>
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
            <Field label="Password (8 or more characters)" value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" />
          </>
        )}
        {msg && <Text accessibilityLiveRegion="polite" style={{ color: msg.ok ? C.ok : C.danger, fontSize: 15 }}>{msg.t}</Text>}
        <Button title={up ? 'Create account' : 'Sign in'} onPress={submit} loading={busy} />
        <Pressable onPress={swap(() => setMode(up ? 'in' : 'up'))} accessibilityRole="button" style={{ padding: 12, alignItems: 'center' }}>
          <Text style={{ color: C.brand, fontWeight: '600', fontSize: 16 }}>{up ? 'Already have an account? Sign in' : 'New here? Create an account'}</Text>
        </Pressable>
        <Sub style={{ fontSize: 12, textAlign: 'center' }}>Saarthi guides are AI. They offer reflection and traditional perspectives, not medical, legal or financial advice.</Sub>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
function Field({ label, style, ...p }: React.ComponentProps<typeof TextInput> & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: C.sub, fontSize: 14, fontWeight: '600' }}>{label}</Text>
      <TextInput accessibilityLabel={label} {...p} style={[{ borderWidth: 1.5, borderColor: C.line, borderRadius: R.md, backgroundColor: '#fff', paddingHorizontal: 14, minHeight: 50, fontSize: 17, color: C.ink }, style]} />
    </View>
  );
}
const Pin = (p: React.ComponentProps<typeof TextInput> & { label: string }) => <Field {...p} secureTextEntry keyboardType="number-pad" maxLength={4} autoComplete="off" style={{ fontSize: 24, letterSpacing: 14 }} />;
