import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NEW_LANG } from '@/lib/auth';
import { supabase, phoneAuth } from '@/lib/supabase';
import { Button, Field, H, Scallop, Segments, Sub, Text } from '@/components/ui';
import { C, S } from '@/lib/theme';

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
  const [lang, setLang] = useState<'hi' | 'hinglish' | 'en'>('en');
  const up = mode === 'up', t = (en: string, hi: string) => (lang === 'hi' ? hi : en);

  async function withPhone() {
    if (digits(phone).length < 10) return setMsg({ t: t('Enter your 10-digit mobile number.', '10 अंकों का मोबाइल नंबर लिखें।') });
    if (pin.length !== 4) return setMsg({ t: t('Enter your 4-digit PIN.', '4 अंकों का PIN लिखें।') });
    if (up && pin !== pin2) return setMsg({ t: t('The two PINs do not match.', 'दोनों PIN एक जैसे नहीं हैं।') });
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
    if (up && !name.trim()) return setMsg({ t: t('Please tell us your first name.', 'अपना नाम लिखें।') });
    setBusy(true);
    if (up) await AsyncStorage.setItem(NEW_LANG, lang).catch(() => {}); else await AsyncStorage.removeItem(NEW_LANG).catch(() => {});
    await (by === 'phone' ? withPhone() : withEmail());
    setBusy(false);
  }
  const swap = (f: () => void) => () => { f(); setMsg(null); setPin(''); setPin2(''); setPw(''); };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
        <Image source={require('../../assets/chariot.jpg')} style={{ width: '100%', height: up ? 120 : 180 }} resizeMode="cover" accessibilityLabel="Saarthi" />
        <View style={{ marginTop: -11, transform: [{ scaleY: -1 }] }}><Scallop color="#fff" /></View>
        <View style={{ paddingHorizontal: 22, gap: 16, maxWidth: 460, width: '100%', alignSelf: 'center' }}>
        <View><H style={{ fontSize: S.hero, color: C.brand }}>Saarthi</H>
        <Text style={{ fontSize: 18, fontWeight: '500' }}>{t('Small steps, every day. You are not driving alone.', 'रोज़ के छोटे क़दम। इस सफ़र में आप अकेले नहीं।')}</Text></View>
        <Segments value={lang} options={[['hi', 'हिन्दी'], ['hinglish', 'Hinglish'], ['en', 'English']]} onChange={setLang} />
        <Segments value={by} options={[['phone', t('Mobile number', 'मोबाइल नंबर')], ['email', t('Email', 'ईमेल')]]} onChange={(k) => swap(() => setBy(k))()} />
        {up && <Field label={t('First name', 'नाम')} value={name} onChangeText={setName} autoCapitalize="words" autoComplete="given-name" />}
        {by === 'phone' ? (
          <>
            <Field label={t('Mobile number', 'मोबाइल नंबर')} value={phone} onChangeText={(v) => setPhone(v.replace(/[^\d+ ]/g, ''))} keyboardType="phone-pad" autoComplete="tel" maxLength={16} />
            <Pin label={up ? t('Choose a 4-digit PIN', '4 अंकों का PIN चुनें') : t('4-digit PIN', '4 अंकों का PIN')} value={pin} onChangeText={(v) => setPin(digits(v))} />
            {up && <Pin label={t('Enter the PIN again', 'PIN दोबारा लिखें')} value={pin2} onChangeText={(v) => setPin2(digits(v))} />}
            {up && <Sub>{t('Remember this PIN. We cannot reset it for you yet.', 'यह PIN याद रखें। अभी इसे बदला नहीं जा सकता।')}</Sub>}
          </>
        ) : (
          <>
            <Field label={t('Email', 'ईमेल')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
            <Field label={t('Password (8 or more characters)', 'पासवर्ड (कम से कम 8 अक्षर)')} value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" />
          </>
        )}
        {msg && <Text accessibilityLiveRegion="polite" style={{ color: msg.ok ? C.ok : C.danger, fontSize: 15 }}>{msg.t}</Text>}
        <Button title={up ? t('Create account', 'खाता बनाएँ') : t('Sign in', 'साइन इन करें')} onPress={submit} loading={busy} />
        <Button kind="ghost" title={up ? t('Already have an account? Sign in', 'पहले से खाता है? साइन इन करें') : t('New here? Create an account', 'नए हैं? खाता बनाएँ')} onPress={swap(() => setMode(up ? 'in' : 'up'))} />
        <Sub style={{ fontSize: 15, textAlign: 'center' }}>{t('Saarthi guides are AI. They offer reflection and traditional perspectives, not medical, legal or financial advice.', 'सारथी के गाइड AI हैं। ये पारंपरिक नज़रिया देते हैं, डॉक्टरी, क़ानूनी या वित्तीय सलाह नहीं।')}</Sub>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
const Pin = (p: React.ComponentProps<typeof TextInput> & { label: string }) => <Field {...p} secureTextEntry keyboardType="number-pad" maxLength={4} autoComplete="off" style={{ fontSize: 26, letterSpacing: 16 }} />;
