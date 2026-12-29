import React from 'react';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { C } from '@/lib/theme';

export function Lamp({ lit, size = 36, onDark }: { lit: boolean; size?: number; onDark?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      {lit && <Ellipse cx={20} cy={14} rx={13} ry={13} fill="#FFE9AE" />}
      {lit && <Path d="M20 3C25 10 26 14 26 17A6 6 0 0 1 14 17C14 14 15 10 20 3Z" fill={C.gold} />}
      {lit && <Path d="M20 11C22 14 23 16 23 18A3 3 0 0 1 17 18C17 16 18 14 20 11Z" fill="#FFF7DF" />}
      <Path d="M4 23H36C35 32 28 36 20 36S5 32 4 23Z" fill={lit ? (onDark ? '#C27C10' : C.brand) : '#D4D6EE'} />
      <Path d="M4 23H36L34 27H6Z" fill={lit ? C.gold : '#C2C5E4'} />
    </Svg>
  );
}
