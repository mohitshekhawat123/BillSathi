import React, { type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { PageHeader, Field, IconButton, Txt, Button, Card, EmptyState, Group, IconTile, Muted, Row, Section } from '../components/ui';
import { useColors } from '../components/theme';
import { billIcon } from '../icons/billIcons';
import { money, type Bill, type Instance } from '../utils/model';

export function BillsPage({ search, overdue, week, upcoming, paid, skipped, bills, onEdit, onResume, renderBill }: {
  search: boolean; overdue: Instance[]; week: Instance[]; upcoming: Instance[]; paid: Instance[]; skipped: Instance[]; bills: Bill[];
  onEdit: (bill: Bill) => void; onResume: (bill: Bill) => void;
  renderBill: (i: Instance) => ReactNode;
}) {
  const colors = useColors();
  const [searching, show] = React.useState(search);
  const [query, setQuery] = React.useState('');
  const [history, toggle] = React.useState(false);
  const matches = (b: Bill) => [b.name, b.category, b.consumer, b.provider].join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const ids = new Set(bills.filter(matches).map(b => b.id));
  const filter = (items: Instance[]) => items.filter(i => ids.has(i.bill));
  const sum = (items: Instance[]) => money(items.reduce((total, i) => total + (i.payment?.amount ?? i.amount), 0));
  const sections = (history ? [{ label: 'Paid this month', items: paid }] : [
    { label: 'Needs attention', items: overdue }, { label: 'This week', items: week },
    { label: 'Later', items: upcoming }, { label: 'Skipped', items: skipped },
  ]).map(g => ({ ...g, items: filter(g.items) })).filter(g => g.items.length);
  const paused = history ? [] : bills.filter(b => !b.active && matches(b));
  const total = filter([...overdue, ...week, ...upcoming]).length;
  const payments = filter(paid);
  const subtitle = history ? payments.length + (payments.length === 1 ? ' payment' : ' payments') + ' · ' + sum(payments) + ' this month'
    : total + ' upcoming · ' + sum(filter([...overdue, ...week])) + ' due this week';
  return <>
    <PageHeader title="Bills" subtitle={subtitle}
      action={<IconButton label={searching ? 'Close search' : 'Search bills'} icon={searching ? 'close' : 'search'} onPress={() => { setQuery(''); show(!searching); }} />} />
    {searching && <Field autoFocus label="Search bills" value={query} onChangeText={setQuery} />}
    <View style={{ backgroundColor: colors.inset, flexDirection: 'row', borderRadius: 14, padding: 4 }}>
      {[false, true].map(past => <Pressable key={String(past)} accessibilityRole="tab" accessibilityState={{ selected: past === history }}
        onPress={() => toggle(past)} style={{ flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
          flexDirection: 'row', gap: 6, backgroundColor: history === past ? colors.surface : undefined }}>
        <Txt size={14} bold={past === history}>{past ? 'Paid' : 'Upcoming'}</Txt>
        <Txt size={12} color={colors.green} style={{ backgroundColor: colors.tint, paddingHorizontal: 7, borderRadius: 10 }}>{past ? payments.length : total}</Txt>
      </Pressable>)}
    </View>
    {sections.map(({ label, items }) => <View key={label} style={{ gap: 10 }}>
      <Row><Txt bold size={16} color={label === 'Needs attention' ? colors.red : colors.ink} style={{ flex: 1 }}>{label}</Txt>
        <Muted>{label === 'Needs attention' ? items.length + (items.length === 1 ? ' bill' : ' bills') : sum(items)}</Muted></Row>
      <Group>{items.map(renderBill)}</Group>
    </View>)}
    {paused.map(b => <Card key={b.id}>
      <Row><IconTile icon={billIcon(b.category)} /><View style={{ flex: 1 }}><Section>{b.name}</Section><Muted>Paused</Muted></View></Row>
      <Row><Button label="Edit bill" onPress={() => onEdit(b)} /><Button label="Resume bill" onPress={() => onResume(b)} /></Row>
    </Card>)}

    {!sections.length && !paused.length && <EmptyState icon="bills" title={query ? 'No matching bills' : history ? 'No payments this month' : 'No upcoming bills'} description={!bills.length ? 'Tap + to add your first bill.' : undefined} />}
  </>;
}
