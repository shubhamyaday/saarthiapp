import React from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text as RNText, TextInput, TextProps, View, ViewStyle, StyleProp, TextStyle, PressableProps } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { C, R, S, initials, look } from '@/lib/theme';
import { PORTRAIT } from '@/lib/portraits';
import { Icon, IconName } from './icons';

const HEAD: Record<string, string> = { 600: 'AnekDevanagari_600SemiBold', 700: 'AnekDevanagari_700Bold', 800: 'AnekDevanagari_800ExtraBold' };
const BODY: Record<string, string> = { 400: 'Mukta_400Regular', 500: 'Mukta_500Medium', 600: 'Mukta_600SemiBold', 700: 'Mukta_700Bold', 800: 'Mukta_700Bold' };
/** Text that picks the right font file from fontWeight and size: Anek for large text, Mukta for reading. Both cover Hindi. */
export function Text({ style, ...p }: TextProps) {
  const s = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const size = s.fontSize ?? S.base, w = String(s.fontWeight ?? 400);
  const head = size >= 20 && Number(w) >= 600;
  return <RNText {...p} style={[{ fontSize: size, color: C.ink, lineHeight: Math.round(size * (head ? 1.38 : 1.45)) }, s, { fontWeight: undefined, fontFamily: head ? HEAD[w] ?? HEAD[700] : BODY[w] ?? BODY[400] }]} />;
}
export const Sub = ({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) => <Text style={[{ color: C.sub, fontSize: 16 }, style]}>{children}</Text>;
export const H = ({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) => <Text accessibilityRole="header" style={[{ fontSize: S.xl, fontWeight: '800', color: C.ink }, style]}>{children}</Text>;

/** A pressable that dips slightly, so a tap is felt. */
export const Tap = ({ style, ...p }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) => <Pressable accessibilityRole="button" {...p} style={({ pressed }) => [style, pressed && { opacity: 0.86, transform: [{ scale: 0.985 }] }]} />;

export function Button({ title, onPress, kind = 'primary', loading, disabled, style, icon }: { title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger' | 'sun'; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; icon?: IconName }) {
  const bg = { primary: C.brand, danger: C.danger, sun: C.sun, ghost: C.brandSoft }[kind];
  const fg = kind === 'ghost' ? C.brand : kind === 'sun' ? C.ink : '#fff';
  return (
    <Tap onPress={onPress} disabled={disabled || loading} accessibilityState={{ disabled: !!disabled, busy: !!loading }} style={[st.btn, { backgroundColor: bg, opacity: disabled ? 0.45 : 1 }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <>{icon && <Icon name={icon} size={20} color={fg} weight={2.2} />}<Text style={{ fontSize: 17, fontWeight: '700', color: fg, textAlign: 'center' }}>{title}</Text></>}
    </Tap>
  );
}
/** A guide's portrait. Falls back to the photo, then to initials on the subject's colour. */
export function Avatar({ name, id, category, photo, size = 48, square }: { name: string; id?: string | null; category?: string | null; photo?: string | null; size?: number; square?: boolean }) {
  const k = look(category), src = id && PORTRAIT[id] ? PORTRAIT[id] : photo ? { uri: photo } : null;
  const box = { width: size, height: size, borderRadius: square ? R.md : size / 2, backgroundColor: k.bg };
  if (src) return <Image source={src} style={box} accessibilityIgnoresInvertColors accessibilityLabel={name} />;
  return <View style={[box, { alignItems: 'center', justifyContent: 'center' }]}><Text style={{ color: k.on, fontWeight: '700', fontSize: size * 0.36, lineHeight: size * 0.5 }}>{initials(name)}</Text></View>;
}
export const Card = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[st.card, style]}>{children}</View>;
export const Chip = ({ label, bg = C.wash, fg = C.ink }: { label: string; bg?: string; fg?: string }) => <View style={[st.chip, { backgroundColor: bg }]}><Text style={{ color: fg, fontSize: 15, fontWeight: '600' }}>{label}</Text></View>;

/** The scalloped edge under every coloured header. It is the app's one ornament, so keep it off cards and buttons. */
export function Scallop({ color, step = 24 }: { color: string; step?: number }) {
  const n = 60, r = step / 2;
  return (
    <View style={{ height: r, overflow: 'hidden', marginTop: -1, alignItems: 'center' }} pointerEvents="none">
      <Svg width={n * step} height={r + 1} style={{ flexShrink: 0 }}><Path d={`M0 0H${n * step}${Array.from({ length: n }, () => `a${r} ${r} 0 0 1 -${step} 0`).join('')}Z`} fill={color} /></Svg>
    </View>
  );
}
/** Sunburst behind a coloured header. */
export function Rays({ color, cy = 170 }: { color: string; cy?: number }) {
  const d = Array.from({ length: 20 }, (_, i) => { const a = (i * Math.PI) / 10, b = a + Math.PI / 20, p = (t: number) => `${(500 + 900 * Math.cos(t)).toFixed(0)} ${(cy + 900 * Math.sin(t)).toFixed(0)}`; return `M500 ${cy}L${p(a)}L${p(b)}Z`; }).join('');
  return <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', overflow: 'hidden' }} pointerEvents="none"><Svg width={1000} height={900} viewBox="0 0 1000 900" style={{ flexShrink: 0 }}><Path d={d} fill={color} /></Svg></View>;
}
/** Plain header for a main tab. */
export function TabHead({ title, sub }: { title: string; sub?: string }) {
  const top = useSafeAreaInsets().top;
  return <View style={{ paddingTop: top + 20, paddingBottom: 4, gap: 2 }}><H style={{ fontSize: S.h1 }}>{title}</H>{sub ? <Sub style={{ fontSize: S.base }}>{sub}</Sub> : null}</View>;
}
/** Round back button that sits on a coloured header. */
export function BackDot({ color = C.ink, bg = '#fff' }: { color?: string; bg?: string }) {
  const r = useRouter(), top = useSafeAreaInsets().top;
  return (
    <Tap onPress={() => (r.canGoBack() ? r.back() : r.replace('/(tabs)'))} accessibilityLabel="Back" style={{ position: 'absolute', zIndex: 2, top: top + 12, left: 14, width: 46, height: 46, borderRadius: 23, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="back" color={color} size={22} weight={2.4} />
    </Tap>
  );
}
export function Row({ icon, title, sub, onPress, last, tint }: { icon: IconName; title: string; sub?: string; onPress: () => void; last?: boolean; tint?: string }) {
  return (
    <Tap onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 15, borderBottomWidth: last ? 0 : 1, borderColor: C.line }}>
      <Icon name={icon} color={tint ?? C.brand} size={24} />
      <View style={{ flex: 1 }}><Text style={{ fontWeight: '600', color: tint ?? C.ink }}>{title}</Text>{sub ? <Sub style={{ fontSize: 15 }}>{sub}</Sub> : null}</View>
      <Icon name="next" color={C.sub} size={18} weight={2.2} />
    </Tap>
  );
}
export function Field({ label, style, hint, ...p }: React.ComponentProps<typeof TextInput> & { label: string; hint?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: C.sub, fontSize: 16, fontWeight: '600' }}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholder={hint} placeholderTextColor={C.control} {...p} style={[st.input, style]} />
    </View>
  );
}
/** Two or three choices in one bar. */
export function Segments<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.wash, borderRadius: R.md, padding: 4 }}>
      {options.map(([k, l]) => (
        <Pressable key={k} onPress={() => onChange(k)} accessibilityRole="tab" accessibilityState={{ selected: value === k }} style={{ flex: 1, minHeight: 46, borderRadius: R.md - 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, backgroundColor: value === k ? '#fff' : 'transparent' }}>
          <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontWeight: '700', fontSize: 16, color: value === k ? C.brand : C.sub }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}
export const Loading = () => <ActivityIndicator color={C.brand} size="large" style={{ marginTop: 80 }} />;
export const page = { paddingHorizontal: 18, paddingBottom: 32, gap: 16, maxWidth: 720, width: '100%', alignSelf: 'center' } as const;
const st = StyleSheet.create({
  btn: { minHeight: 54, borderRadius: R.md, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  card: { backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1.5, borderColor: C.line, padding: 18 },
  chip: { paddingHorizontal: 13, paddingVertical: 6, borderRadius: 999 },
  input: { borderWidth: 1.5, borderColor: C.control, borderRadius: R.md, backgroundColor: '#fff', paddingHorizontal: 16, minHeight: 54, fontSize: 18, color: C.ink, fontFamily: BODY[500] },
});
