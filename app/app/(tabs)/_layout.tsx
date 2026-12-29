import React from 'react';
import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { C } from '@/lib/theme';

const icon = (g: string) => ({ color }: { color: unknown }) => <Text style={{ fontSize: 20, color: color as string }}>{g}</Text>;
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: C.brand, tabBarInactiveTintColor: C.sub, headerStyle: { backgroundColor: C.bg }, headerShadowVisible: false, headerTitleStyle: { fontWeight: '800' }, tabBarStyle: { backgroundColor: '#fff', borderTopColor: C.line }, sceneStyle: { backgroundColor: C.bg } }}>
      <Tabs.Screen name="index" options={{ title: 'Today', headerTitle: 'Saarthi', tabBarIcon: icon('☀') }} />
      <Tabs.Screen name="guides" options={{ title: 'Guides', tabBarIcon: icon('✦') }} />
      <Tabs.Screen name="saarthi" options={{ title: 'Chats', tabBarIcon: icon('✉') }} />
      <Tabs.Screen name="wallet" options={{ title: 'Wallet', tabBarIcon: icon('₹') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('☺') }} />
    </Tabs>
  );
}
