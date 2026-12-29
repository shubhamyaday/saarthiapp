import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { useFonts } from 'expo-font';
import { AnekDevanagari_600SemiBold } from '@expo-google-fonts/anek-devanagari/600SemiBold';
import { AnekDevanagari_700Bold } from '@expo-google-fonts/anek-devanagari/700Bold';
import { AnekDevanagari_800ExtraBold } from '@expo-google-fonts/anek-devanagari/800ExtraBold';
import { Mukta_400Regular } from '@expo-google-fonts/mukta/400Regular';
import { Mukta_500Medium } from '@expo-google-fonts/mukta/500Medium';
import { Mukta_600SemiBold } from '@expo-google-fonts/mukta/600SemiBold';
import { Mukta_700Bold } from '@expo-google-fonts/mukta/700Bold';
import { AuthProvider, useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';

function Gate() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [fonts, fontError] = useFonts({ AnekDevanagari_600SemiBold, AnekDevanagari_700Bold, AnekDevanagari_800ExtraBold, Mukta_400Regular, Mukta_500Medium, Mukta_600SemiBold, Mukta_700Bold });
  const wait = loading || (!fonts && !fontError);
  useEffect(() => {
    if (wait) return;
    const inAuth = segments[0] === '(auth)';
    if (!session && !inAuth) router.replace('/(auth)/login');
    else if (session && inAuth) router.replace('/(tabs)');
  }, [session, wait, segments, router]);
  if (wait) return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: C.sun }}><ActivityIndicator color={C.ink} size="large" /></View>;
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: C.bg }, headerTintColor: C.ink, headerTitleStyle: { fontFamily: 'AnekDevanagari_700Bold', fontSize: 20 }, headerShadowVisible: false, contentStyle: { backgroundColor: C.bg } }}>
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="sankalp/new" options={{ title: '' }} />
      <Stack.Screen name="plan" options={{ title: '' }} />
      <Stack.Screen name="wallet" options={{ title: 'Wallet' }} />
      <Stack.Screen name="category/[id]" options={{ title: '' }} />
      <Stack.Screen name="guide/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="chat/[id]" options={{ title: '' }} />
      <Stack.Screen name="admin/index" options={{ title: 'Admin' }} />
    </Stack>
  );
}
export default function Root() {
  return <AuthProvider><StatusBar style="dark" /><Gate /></AuthProvider>;
}
