import React, { useEffect, useRef } from 'react';
import { Animated, Platform, View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { C, ramp } from '@/lib/theme';

/** A small diya: one day of the practice. */
export function Lamp({ lit, size = 36 }: { lit: boolean; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      {lit && <Path d="M20 2C25.5 9 27 13 27 16A7 7 0 0 1 13 16C13 13 14.5 9 20 2Z" fill={C.sun} />}
      {lit && <Path d="M20 10C22.5 13.5 23.5 15.5 23.5 17.5A3.5 3.5 0 0 1 16.5 17.5C16.5 15.5 17.5 13.5 20 10Z" fill={ramp.sindoor[55]} />}
      <Path d="M3 24H37C36 33 29 37 20 37S4 33 3 24Z" fill={lit ? ramp.rani[45] : C.line} />
      <Path d="M3 24H37L35.5 28.5H4.5Z" fill={lit ? ramp.rani[25] : '#C9CEEA'} />
    </Svg>
  );
}

const FLAME = 'M18 0C27 11 33 19 33 28A15 15 0 0 1 3 28C3 19 9 11 18 0Z', CORE = 'M18 17C23 23 26 27 26 32A8 8 0 0 1 10 32C10 27 13 23 18 17Z';
function Flame({ lit, size }: { lit: boolean; size: number }) {
  const v = useRef(new Animated.Value(lit ? 1 : 0)).current;
  useEffect(() => { Animated.spring(v, { toValue: lit ? 1 : 0, useNativeDriver: Platform.OS !== 'web', speed: 14, bounciness: 9 }).start(); }, [lit, v]);
  return (
    <View style={{ width: size, height: size * 1.25, alignItems: 'center', justifyContent: 'flex-end' }}>
      <View style={{ position: 'absolute', bottom: 0, width: 4, height: size * 0.28, borderRadius: 2, backgroundColor: ramp.marigold[25] }} />
      <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [size * 0.5, 0] }) }, { scale: v }], opacity: v }}>
        <Svg width={size} height={size * 1.22} viewBox="0 0 36 44"><Path d={FLAME} fill={ramp.sindoor[55]} /><Path d={CORE} fill="#fff" /></Svg>
      </Animated.View>
    </View>
  );
}
/** Today's diya has three wicks, one for each step. */
export function BigDiya({ lit, size = 200 }: { lit: readonly boolean[]; size?: number }) {
  return (
    <View style={{ width: size, alignItems: 'center' }} accessible accessibilityLabel={`${lit.filter(Boolean).length} / 3`}>
      <View style={{ flexDirection: 'row', gap: size * 0.08, marginBottom: -2, alignItems: 'flex-end' }}>
        <Flame lit={lit[0]} size={size * 0.19} /><View style={{ marginBottom: 3 }}><Flame lit={lit[1]} size={size * 0.24} /></View><Flame lit={lit[2]} size={size * 0.19} />
      </View>
      <Svg width={size} height={size * 0.46} viewBox="0 0 200 92">
        <Path d="M4 12C10 62 54 80 100 80S190 62 196 12Z" fill={ramp.rani[45]} />
        <Ellipse cx={100} cy={12} rx={96} ry={11} fill={ramp.rani[25]} />
        <Ellipse cx={100} cy={13} rx={82} ry={6.5} fill={ramp.marigold[25]} />
        <Path d="M72 78H128L136 92H64Z" fill={ramp.rani[25]} />
        {[34, 67, 100, 133, 166].map((x, i) => <Path key={x} d={`M${x} ${[38, 46, 49, 46, 38][i] - 9}l8 9 -8 9 -8 -9Z`} fill={C.sun} />)}
      </Svg>
    </View>
  );
}
