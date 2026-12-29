import React from 'react';
import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '@/components/icons';
import { Text } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';

export default function TabsLayout() {
  const bottom = useSafeAreaInsets().bottom;
  const hi = useAuth().profile?.language === 'hi';
  const tab = (icon: IconName, en: string, h: string) => ({
    title: hi ? h : en,
    tabBarIcon: ({ focused }: { focused: boolean }) => <View style={{ width: 58, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? C.sun : 'transparent' }}><Icon name={icon} size={25} color={focused ? C.ink : C.sub} filled={focused} /></View>,
    tabBarLabel: ({ focused }: { focused: boolean }) => <Text maxFontSizeMultiplier={1.15} numberOfLines={1} style={{ fontSize: 14, lineHeight: 19, fontWeight: focused ? '700' : '500', color: focused ? C.ink : C.sub }}>{hi ? h : en}</Text>,
  });
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarStyle: { backgroundColor: '#fff', borderTopColor: C.line, height: 74 + bottom, paddingTop: 7, paddingBottom: 8 + bottom }, tabBarIconStyle: { width: 58, height: 32 }, sceneStyle: { backgroundColor: C.bg } }}>
      <Tabs.Screen name="index" options={tab('diya', 'Today', 'आज')} />
      <Tabs.Screen name="guides" options={tab('guides', 'Guides', 'गाइड')} />
      <Tabs.Screen name="saarthi" options={tab('chat', 'Chats', 'बातचीत')} />
      <Tabs.Screen name="profile" options={tab('you', 'Profile', 'प्रोफ़ाइल')} />
    </Tabs>
  );
}
