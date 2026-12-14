import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, EmptyState, IconTile, PageHeader, Row, Section, Txt } from '../components/ui';
import { isReminderToday } from '../utils/format';
import { at, money, type Data, type Instance } from '../utils/model';
import type { Screen } from '../utils/navigation';
import { useColors } from '../components/theme';

type Props = {
  data: Data; today: string; reminderMessage?: string; overdue: Instance[]; week: Instance[]; paidCount: number;
  paidTotal: number; needsBackup: boolean;
  renderBill: (item: Instance) => ReactNode; open: (screen: Screen) => void;
  onPhoneSettings: () => void; onBackup: () => void;
};
export function HomePage(props: Props) {
  const colors = useColors();
  const { data, today, reminderMessage, overdue, week, paidCount, paidTotal,
    needsBackup, renderBill, open, onPhoneSettings, onBackup } = props;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const notes = data.notes.filter(note => isReminderToday(note, today));
  return <>
    <PageHeader title={greeting} subtitle={at(today).toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric' })}
      action={<Button label="Settings" icon="settings" iconOnly onPress={() => open({ name: 'settings' })} />} />
    {reminderMessage && <Card style={{ backgroundColor: colors.goldTint, borderColor: colors.goldTint }}>
      <Row><IconTile icon="bell" tone="gold" /><View style={styles.copy}><Txt color={colors.amber}>{reminderMessage}</Txt></View></Row>
      <Button label="Phone settings" onPress={onPhoneSettings} />
    </Card>}
    <View style={[styles.hero, { backgroundColor: colors.forest }]}>
      <View style={styles.heroHead}>
        <View style={styles.copy}><Txt bold color={colors.onForest} size={22}>Bills at a glance</Txt></View>
        <IconTile icon="receipt" tone="dark" />
      </View>
      <View style={[styles.metrics, { borderTopColor: colors.forestLine }]}>
        <View style={styles.metric}><Txt size={32} bold color={colors.onForest}>{week.length}</Txt><Txt color={colors.inverseSoft}>Due this week</Txt></View>
        <View style={styles.metric}><Txt size={32} bold color={overdue.length ? colors.gold : colors.onForest}>{overdue.length}</Txt><Txt color={colors.inverseSoft}>Overdue</Txt></View>
      </View>
    </View>
    <Button label="Add" solid icon="add" onPress={() => open({ name: 'add' })} />
    {!!overdue.length && <View style={styles.group}><Txt size={21} bold color={colors.red}>Overdue</Txt>{overdue.map(renderBill)}</View>}
    {!!week.length && <View style={styles.group}><Section>Due this week</Section>{week.map(renderBill)}</View>}
    {!overdue.length && !week.length && <EmptyState icon="check" title="Nothing due this week" />}
    <Card>
      <Row><IconTile icon="check" /><View style={styles.copy}><Section>Paid this month</Section><Txt color={colors.soft}>{paidCount} {paidCount === 1 ? 'bill' : 'bills'} paid</Txt></View><Txt size={26} bold color={colors.green}>{money(paidTotal)}</Txt></Row>
    </Card>
    {!!notes.length && <View style={styles.group}><Section>Today’s reminders</Section>{notes.map(note => <Button key={note.id} icon="bell" label={(note.reminder?.slice(11) ?? '') + ' · ' + (note.title || note.body || 'Open note')} onPress={() => open({ name: 'note', key: note.id })} />)}</View>}
    {needsBackup && <Card><Section>Time for a backup</Section><Button label="Back up now" onPress={onBackup} /></Card>}
  </>;
}
const styles = StyleSheet.create({
  hero: { padding: 21, borderRadius: 26, gap: 15 },
  heroHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, borderTopWidth: 1, paddingTop: 13 },
  metric: { flex: 1, minWidth: 102, gap: 2 },
  group: { gap: 12 },
  copy: { flex: 1, minWidth: 90, gap: 3 },
});
