import React from 'react';
import { Pressable, Text, View, ActivityIndicator, StyleSheet, ViewStyle } from 'react-native';
import { C, R, initials } from '@/lib/theme';

export function Button({ title, onPress, kind = 'primary', loading, disabled, style }: { title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; loading?: boolean; disabled?: boolean; style?: ViewStyle }) {
  const bg = kind === 'primary' ? C.brand : kind === 'danger' ? C.danger : 'transparent';
  const fg = kind === 'ghost' ? C.brand : '#fff';
  return (
    <Pressable onPress={onPress} disabled={disabled || loading}
      style={[s.btn, { backgroundColor: bg, borderColor: kind === 'ghost' ? C.brand : bg, opacity: disabled ? 0.5 : 1 }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.btnT, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}
export function Avatar({ name, color = C.brand, size = 48 }: { name: string; color?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.36 }}>{initials(name)}</Text>
    </View>
  );
}
export const Card = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => <View style={[s.card, style]}>{children}</View>;
export const Center = ({ children }: { children: React.ReactNode }) => <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg, padding: 24 }}>{children}</View>;
export const H = ({ children }: { children: React.ReactNode }) => <Text style={{ fontSize: 22, fontWeight: '800', color: C.ink }}>{children}</Text>;
export const Sub = ({ children, style }: { children: React.ReactNode; style?: object }) => <Text style={[{ color: C.sub, fontSize: 14, lineHeight: 20 }, style]}>{children}</Text>;
export const Chip = ({ label }: { label: string }) => <View style={s.chip}><Text style={{ color: C.brand, fontSize: 12, fontWeight: '600' }}>{label}</Text></View>;

const s = StyleSheet.create({
  btn: { minHeight: 48, borderRadius: R.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  btnT: { fontSize: 16, fontWeight: '700' },
  card: { backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, borderColor: C.line, padding: 16 },
  chip: { backgroundColor: C.brandSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
});
