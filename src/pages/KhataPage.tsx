import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Balances, MoneyTotals } from '../components/MoneySummary';
import { MonthSelector } from '../components/MonthSelector';
import { Button, Card, Choices, EmptyState, Field, IconTile, Muted, PageHeader, Row, Section, Txt } from '../components/ui';
import { dateLabel, type totals } from '../utils/format';
import { money, type Data, type Entry } from '../utils/model';
import type { Screen } from '../utils/navigation';
import { useColors } from '../components/theme';

export type KhataFilters = { range: 'Today' | 'By month'; month: string; account: string; category: string; query: string };

export function KhataPage({ data, today, filters, onFilters, monthTotals, todayTotals, open }: {
  data: Data; today: string; filters: KhataFilters; onFilters: (patch: Partial<KhataFilters>) => void;
  monthTotals: ReturnType<typeof totals>; todayTotals: ReturnType<typeof totals>; open: (screen: Screen) => void;
}) {
  const colors = useColors();
  const { range, month, account, category, query } = filters;
  const [showFilters, setShowFilters] = useState(Boolean(account || category));
  const entries = data.entries.filter(e =>
    (range === 'Today' ? e.date === today : e.date.startsWith(month)) &&
    (!account || e.account === account || e.to === account) && (!category || e.category === category) &&
    (e.category + ' ' + e.note).toLowerCase().includes(query.trim().toLowerCase())
  ).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  return <>
    <PageHeader title="Khata" action={<Button label="Add money" solid icon="add" onPress={() => open({ name: 'entryForm' })} />} />
    <View style={[styles.hero, { backgroundColor: colors.forest }]}>
      <View style={styles.heroHead}><Txt bold color={colors.onForest} size={22}>Your balances</Txt><IconTile icon="khata" tone="dark" /></View>
      <Balances data={data} inverse />
    </View>
    <Row><Button label="Accounts" icon="khata" onPress={() => open({ name: 'accounts' })} /><Button label="Categories" onPress={() => open({ name: 'categories' })} /></Row>
    <Card><Section>This month</Section><MoneyTotals value={monthTotals} /><Button label="Month summary" onPress={() => open({ name: 'summary' })} /></Card>
    <Section>Entries</Section>
    <Row><Choices values={['Today', 'By month']} value={range} set={value => onFilters({ range: value })} /><Button label={showFilters ? 'Hide filters' : 'Filters'} icon="settings" onPress={() => setShowFilters(value => !value)} /></Row>
    {range === 'Today' ? <Card><MoneyTotals value={todayTotals} left={false} /></Card> : <MonthSelector value={month} set={value => onFilters({ month: value })} />}
    <Field label="Search by word" value={query} onChangeText={value => onFilters({ query: value })} />
    {showFilters && <Card>
      <Txt bold>Account</Txt>
      <Row>
        <Button label="All accounts" solid={!account} onPress={() => onFilters({ account: '' })} />
        {data.accounts.map(a => <Button key={a.id} label={a.name} solid={account === a.id} onPress={() => onFilters({ account: a.id })} />)}
      </Row>
      <Txt bold>Category</Txt>
      <Choices values={['All categories', ...new Set(Object.values(data.categories).flat())]} value={category || 'All categories'}
        set={value => onFilters({ category: value === 'All categories' ? '' : value })} />
    </Card>}
    {entries.length ? entries.map(entry => <EntryCard data={data} entry={entry} key={entry.id} onOpen={() => open({ name: 'entry', key: entry.id })} />) :
      <EmptyState icon="khata" title="No entries found" />}
  </>;
}

function EntryCard({ data, entry, onOpen }: { data: Data; entry: Entry; onOpen: () => void }) {
  const { kind } = entry;
  const from = data.accounts.find(a => a.id === entry.account)?.name;
  const to = data.accounts.find(a => a.id === entry.to)?.name;
  return <Card>
    <Row>
      <IconTile icon={kind === 'Money In' ? 'income' : kind === 'Money Out' ? 'expense' : 'transfer'} />
      <View style={styles.entryCopy}><Section>{kind === 'Transfer' ? 'Transfer' : entry.category}</Section><Muted>{from}{kind === 'Transfer' ? ' → ' + to : ''}</Muted></View>
      <Txt size={23} bold>{kind === 'Money Out' ? '−' : kind === 'Money In' ? '+' : ''}{money(entry.amount)}</Txt>
    </Row>
    <Muted>{dateLabel(entry.date)}{entry.note ? ' · ' + entry.note : ''}</Muted>
    <Button label="Details" onPress={onOpen} />
  </Card>;
}

const styles = StyleSheet.create({
  hero: { padding: 21, borderRadius: 26, gap: 14 },
  heroHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  entryCopy: { flex: 1, minWidth: 80, gap: 2 },
});
