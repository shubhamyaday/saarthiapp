import React, { useState } from 'react';
import { View } from 'react-native';
import { Chip, Field, Segments, Sub, Tap, Text } from './ui';
import { C } from '@/lib/theme';
import { citiesLike, findCity, parseDob, parseTob } from '@/lib/kundli';

export type Birth = { dob: string; tob: string; birth_place: string };
const pad = (n: number) => String(n).padStart(2, '0');
const showDob = (v: string) => { const d = parseDob(v); return d ? `${pad(d[2])}/${pad(d[1])}/${d[0]}` : v; };
const showTob = (v: string): [string, 'AM' | 'PM'] => { const m = parseTob(v); return m === null ? [v.replace(/\s*[ap]m\s*$/i, ''), 'AM'] : [`${pad(Math.floor(m / 60) % 12 || 12)}:${pad(m % 60)}`, m < 720 ? 'AM' : 'PM']; };
const slot = (v: string, cuts: number[], mark: string, max: number) => { const n = v.replace(/\D/g, '').slice(0, max); return cuts.reduceRight((s, c) => (s.length > c ? s.slice(0, c) + mark + s.slice(c) : s), n); };

/** Date, time and place the way people in India write them. Values are stored as 1994-08-17 and 06:45 AM. */
export function BirthFields({ value, onChange, t }: { value: Birth; onChange: (b: Birth) => void; t: (en: string, hi: string) => string }) {
  const [dob, setDob] = useState(showDob(value.dob));
  const [[tob, half], setTob] = useState(showTob(value.tob));
  const time = (v: string, h: 'AM' | 'PM') => { setTob([v, h]); onChange({ ...value, tob: v ? `${v} ${h}` : '' }); };
  const place = value.birth_place.trim();
  return (
    <View style={{ gap: 16 }}>
      <Field label={t('Date of birth', 'जन्म तिथि')} value={dob} hint="DD/MM/YYYY" keyboardType="number-pad" inputMode="numeric" maxLength={10}
        onChangeText={(v) => { const s = slot(v, [2, 4], '/', 8), d = parseDob(s); setDob(s); onChange({ ...value, dob: d ? `${d[0]}-${pad(d[1])}-${pad(d[2])}` : s }); }} />
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}><Field label={t('Time of birth', 'जन्म समय')} value={tob} hint="HH:MM" keyboardType="number-pad" inputMode="numeric" maxLength={5} onChangeText={(v) => time(slot(v, [2], ':', 4), half)} /></View>
          <View style={{ width: 140 }}><Segments value={half} options={[['AM', 'AM'], ['PM', 'PM']]} onChange={(h) => time(tob, h)} /></View>
        </View>
        <Sub style={{ fontSize: 15 }}>{t('Not sure? Leave it empty.', 'पता न हो तो ख़ाली छोड़ दें।')}</Sub>
      </View>
      <View style={{ gap: 8 }}>
        <Field label={t('Birth city', 'जन्म का शहर')} value={value.birth_place} hint={t('Jaipur', 'Jaipur')} autoCapitalize="words" onChangeText={(v) => onChange({ ...value, birth_place: v })} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{citiesLike(place).map((c) => <Tap key={c} onPress={() => onChange({ ...value, birth_place: c })}><Chip label={c} bg={C.brandSoft} fg={C.brand} /></Tap>)}</View>
        {place !== '' && !findCity(place) && citiesLike(place).length === 0 && <Text style={{ fontSize: 15, color: C.sub }}>{t('We do not know this place yet. Enter the nearest big city for a fuller chart.', 'यह जगह अभी सूची में नहीं है। पास का बड़ा शहर लिखें।')}</Text>}
      </View>
    </View>
  );
}
/** Null when fine, otherwise what to fix. */
export const birthError = (b: Birth, t: (en: string, hi: string) => string) =>
  !parseDob(b.dob) ? t('Enter your birth date as day, month, year. For example 17/08/1994.', 'जन्म तिथि दिन, महीना, साल में लिखें। जैसे 17/08/1994।')
    : b.tob.trim() && parseTob(b.tob) === null ? t('Enter the time like 06:45, or leave it empty.', 'समय 06:45 की तरह लिखें, या ख़ाली छोड़ दें।') : null;
