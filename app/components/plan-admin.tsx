import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Switch, TextInput, View } from 'react-native';
import { supabase } from '@/lib/supabase';
import { billing } from '@/lib/plan';
import { rupees } from '@/lib/api';
import { Button, Card, Sub, Text } from '@/components/ui';
import { C, R } from '@/lib/theme';

type Row = { status: string; paid_until: string | null };
/** Admin > Plan: switch payments on and set the trial and monthly prices. */
export function PlanAdmin() {
  const [f, setF] = useState<{ enabled: boolean; trial: string; days: string; month: string } | null>(null);
  const [ready, setReady] = useState<boolean | null>(null);
  const [subs, setSubs] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const load = useCallback(async () => {
    const [{ data: p, error }, { data: s }] = await Promise.all([supabase.from('app_plan').select('*').maybeSingle(), supabase.from('subscriptions').select('status,paid_until').not('paid_until', 'is', null)]);
    if (error || !p) return setMsg({ ok: false, text: error?.message ?? 'The plan could not be loaded.' });
    setF({ enabled: p.enabled, trial: String(p.trial_paise / 100), days: String(p.trial_days), month: String(p.monthly_paise / 100) });
    setSubs((s as Row[]) ?? []);
    billing<{ ready: boolean }>({ action: 'plan_status' }).then((x) => setReady(x.ready)).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!f) return msg ? <Text style={{ color: C.danger }}>{msg.text}</Text> : <ActivityIndicator color={C.brand} />;

  const paise = (v: string) => (/^\d+(\.\d{1,2})?$/.test(v.trim()) ? Math.round(Number(v) * 100) : NaN);
  const set = (k: 'trial' | 'days' | 'month') => (v: string) => { setMsg(null); setF({ ...f, [k]: v }); };
  async function save() {
    const body = { enabled: f!.enabled, trial_paise: paise(f!.trial), trial_days: Number(f!.days), monthly_paise: paise(f!.month) };
    if (!body.trial_paise || !body.monthly_paise || !Number.isInteger(body.trial_days)) return setMsg({ ok: false, text: 'Enter prices like 9 or 299, and whole days.' });
    setBusy(true); setMsg(null);
    try {
      await billing({ action: 'plan_save', ...body });
      setMsg({ ok: true, text: body.enabled ? `Saved. New people pay ${rupees(body.trial_paise)} for ${body.trial_days} days, then ${rupees(body.monthly_paise)} a month.` : 'Saved. Everything is free for everyone.' });
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    setBusy(false);
  }
  const count = (...s: string[]) => subs.filter((x) => s.includes(x.status)).length;
  return (
    <>
      <Card style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {([['In trial', count('authenticated')], ['Paying monthly', count('active', 'pending')], ['Stopped', count('cancelled', 'halted', 'completed', 'expired', 'paused')]] as const).map(([l, n]) => (
          <View key={l}><Text style={{ fontSize: 26, fontWeight: '800', color: C.ink }}>{n}</Text><Sub>{l}</Sub></View>
        ))}
      </Card>
      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}><Text style={{ fontWeight: '700', fontSize: 16, color: C.ink }}>Ask people to pay</Text><Sub>When off, the whole app is free.</Sub></View>
          <Switch value={f.enabled} onValueChange={(v) => { setMsg(null); setF({ ...f, enabled: v }); }} trackColor={{ true: C.brand, false: C.line }} accessibilityLabel="Ask people to pay" />
        </View>
        <Num label="Trial price (₹)" v={f.trial} on={set('trial')} />
        <Num label="Trial length (days)" v={f.days} on={set('days')} />
        <Num label="Monthly price after the trial (₹)" v={f.month} on={set('month')} />
        <Sub>New prices apply to people who join from now on. Existing subscribers keep the price they approved.</Sub>
        {ready === false && <Text style={{ color: C.warn, lineHeight: 20 }}>Razorpay is not connected yet. Add its keys in Supabase before switching payments on (steps in DEPLOY.md).</Text>}
        {msg && <Text style={{ color: msg.ok ? C.ok : C.danger, lineHeight: 20 }}>{msg.text}</Text>}
        <Button title="Save plan" onPress={save} loading={busy} />
      </Card>
    </>
  );
}
const Num = ({ label, v, on }: { label: string; v: string; on: (s: string) => void }) => (
  <View style={{ gap: 6 }}>
    <Text style={{ color: C.sub, fontSize: 16, fontWeight: '600' }}>{label}</Text>
    <TextInput accessibilityLabel={label} value={v} onChangeText={on} inputMode="decimal" style={{ borderWidth: 1.5, borderColor: C.line, borderRadius: R.md, backgroundColor: '#fff', paddingHorizontal: 14, minHeight: 52, fontSize: 18, fontFamily: 'Mukta_500Medium', color: C.ink }} />
  </View>
);
