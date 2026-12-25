import { DesignIcon } from '../icons/DesignIcon';
import { shortDate, clockLabel } from '../utils/shortDate';
import { useTheme } from '../components/theme';
import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, EmptyState, Group, IconButton, Row, Title, Txt } from '../components/ui';
import { AppIcon } from '../icons/AppIcon';
import { isReminderToday } from '../utils/format';
import { addDays, at, money, type Data, type Instance } from '../utils/model';
import type { Screen } from '../utils/navigation';

type Props = {
  data: Data; today: string; reminderMessage?: string; overdue: Instance[]; week: Instance[]; showBills: (search: boolean) => void; paidCount: number;
  paidTotal: number; needsBackup: boolean;
  renderBill: (item: Instance) => ReactNode; open: (screen: Screen) => void;
  onPhoneSettings: () => void; onBackup: () => void;
};
export function HomePage(props: Props) {
  const { colors: c, isDark } = useTheme();
  const { data, today, reminderMessage, overdue, week, paidCount, paidTotal,
    needsBackup, renderBill, open, onPhoneSettings, onBackup } = props;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const active = new Map(data.bills.filter(b => b.active).map(b => [b.id, b]));
  const pending = [...overdue, ...week];
  const auto = overdue.filter(i => active.get(i.bill)?.autopay);
  const coming = pending.filter(i => !auto.includes(i));
  const month = today.slice(0, 7);
  const count = paidCount + data.instances.filter(i => !i.state && i.due.startsWith(month) && active.has(i.bill)).length;
  const notes = data.notes.filter(n => isReminderToday(n, today) || isReminderToday(n, addDays(today, 1)));
  const segments = Math.min(16, count);
  return <>
    <Row>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt size={13} color={c.soft}>{at(today).toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric' })}</Txt>
        <Title>{greeting}</Title>
      </View>
      <IconButton label="Search bills" icon="search" onPress={() => props.showBills(true)} />
      <IconButton label="Settings" icon="settings" onPress={() => open({ name: 'settings' })} />
    </Row>
    <View style={{ borderRadius: 21, overflow: 'hidden', padding: 16, gap: 4, backgroundColor: c.primary,
      experimental_backgroundImage: isDark ? 'linear-gradient(153deg, #136b51, #0b3a2c)' : 'linear-gradient(153deg, #12795b, #0a4a38)' }}>
      {(['DecorRing', 'DecorRing1', 'DecorRing2'] as const).map((ring, i) =>
        <View key={ring} style={{ position: 'absolute', right: -38 - i * 45, top: -46 - i * 45 }}>
          <DesignIcon asset={isDark ? `1334${ring}` : `64${ring}`} />
        </View>)}
      <Row><Txt size={14} color="white" style={{ flex: 1 }}>To pay this week</Txt>
        <Txt size={12} bold color="white" style={{ paddingHorizontal: 10, paddingVertical: 4, backgroundColor: '#ffffff24', borderRadius: 14 }}>
          {today.slice(0, 7) === addDays(today, 7).slice(0, 7) ? Number(today.slice(-2)) : shortDate(today)}–{shortDate(addDays(today, 7))}
        </Txt></Row>
      <Txt size={31} bold color="white">{money(pending.reduce((total, i) => total + i.amount, 0))}</Txt>
      <Row><Txt size={14} color="white">{pending.length} {pending.length === 1 ? 'bill' : 'bills'}</Txt>
        {!!overdue.length && <><DesignIcon asset={isDark ? '1334Dot' : '64Dot'} /><Txt bold size={15} color="#ffdbd6">{overdue.length} overdue</Txt></>}</Row>
      <View style={{ marginTop: 9, gap: 7 }}>
        <Row><Txt size={13} color="white" style={{ flexGrow: 1 }}>{at(today).toLocaleDateString('en-IN', { month: 'long' })} bills</Txt>
          <Txt size={13} bold color="white">{paidCount} of {count} paid · {money(paidTotal)}</Txt></Row>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {Array.from({ length: segments || 1 }, (_, i) => <View key={i} style={{ flex: 1, height: 8, borderRadius: 4,
            backgroundColor: i < Math.round(paidCount * segments / (count || 1)) ? '#a6ebc9' : '#ffffff38' }} />)}
        </View>
      </View>
    </View>
    {reminderMessage && <Pressable accessibilityRole="button" accessibilityHint="Open phone settings" onPress={onPhoneSettings}
      style={({ pressed }) => [styles.banner, { backgroundColor: c.goldTint, opacity: pressed ? 0.7 : 1 }]}>
      <AppIcon name="bell" size={20} color={c.amber} />
      <Txt size={14} bold color={c.amber} style={{ flex: 1 }}>{reminderMessage}</Txt>
      <AppIcon name="right" size={18} color={c.amber} />
    </Pressable>}

    {auto.map(i => <Pressable key={i.id} onPress={() => open({ name: 'paid', key: i.id })}>
      <Card style={styles.line}><View style={[styles.tile, { backgroundColor: isDark ? '#252a4a' : '#e9ecfa' }]}><DesignIcon asset={isDark ? '1334RepeatIcon' : '64RepeatIcon'} /></View>
        <View style={{ flex: 1 }}><Txt bold size={16}>{active.get(i.bill)?.name} auto-pay</Txt>
          <Txt size={13} color={c.soft}>{money(i.amount)} was due {shortDate(i.due)}. Did it go through?</Txt></View>
        <Txt size={13} bold color={c.green} style={{ padding: 10, borderRadius: 14, backgroundColor: c.tint }}>Confirm</Txt>
      </Card></Pressable>)}
    <View style={{ gap: 10 }}>
      <Row><Txt bold size={17} style={{ flex: 1 }}>{coming.some(i => i.due < today) ? 'Needs attention' : 'Coming up'}</Txt>
        <Pressable hitSlop={10} onPress={() => props.showBills(false)}><Txt size={13} bold color={c.accent}>See all bills</Txt></Pressable></Row>
      {coming.length ? <Group>{coming.slice(0, 4).map(renderBill)}</Group> : !auto.length &&
        <EmptyState icon="check" title="Nothing due this week" description={data.bills.length ? undefined : 'Tap + to add your first bill.'} />}
    </View>
    {notes.map(n => <Pressable key={n.id} onPress={() => open({ name: 'note', key: n.id })}>
      <Card style={styles.line}><View style={[styles.tile, { backgroundColor: c.tint }]}><DesignIcon asset={isDark ? '1334BellIcon' : '64BellIcon'} /></View>
        <View style={{ flex: 1 }}><Txt bold lines={2}>{n.title || n.body || 'Open note'}</Txt>
          <Txt size={13} color={c.soft}>Note reminder · {isReminderToday(n, today) ? 'Today' : 'Tomorrow'}, {clockLabel(n.reminder!.slice(11))}</Txt></View>
        <DesignIcon asset={isDark ? '1334ChevronIcon' : '64ChevronIcon'} />
      </Card></Pressable>)}
    {needsBackup && <Pressable onPress={onBackup}><Txt color={c.accent} bold>Time for a backup · Back up now</Txt></Pressable>}
  </>;
}
const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  tile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 14, paddingVertical: 13, borderRadius: 16 },
});
