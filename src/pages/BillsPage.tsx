import React, { type ReactNode } from 'react';
import { View } from 'react-native';
import { Button, Card, EmptyState, IconTile, Muted, PageHeader, Row, Section } from '../components/ui';
import { billIcon } from '../icons/billIcons';
import { type Bill, type Instance } from '../utils/model';

export function BillsHeader({ onAdd }: { onAdd: () => void }) {
  return <PageHeader title="Bills" action={<Button label="Add bill" icon="add" solid onPress={onAdd} />} />;
}

export function BillsPage({ overdue, week, upcoming, paid, skipped, bills, onEdit, onResume, renderBill }: {
  overdue: Instance[]; week: Instance[]; upcoming: Instance[]; paid: Instance[]; skipped: Instance[]; bills: Bill[];
  onEdit: (bill: Bill) => void; onResume: (bill: Bill) => void;
  renderBill: (i: Instance) => ReactNode;
}) {
  const sections = [
    { label: 'Overdue', items: overdue }, { label: 'Due this week', items: week },
    { label: 'Upcoming', items: upcoming }, { label: 'Paid this month', items: paid }, { label: 'Skipped', items: skipped },
  ];
  return <>
    {sections.filter(section => section.items.length > 0).map(section => (
      <View key={section.label} style={{ gap: 12 }}>
        <Section>{section.label}</Section>
        {section.items.map(renderBill)}
      </View>
    ))}
    {bills.filter(b => !b.active).map(b => <Card key={b.id}>
      <Row><IconTile icon={billIcon(b.category)} /><View><Section>{b.name}</Section><Muted>Paused</Muted></View></Row>
      <Row><Button label="Edit bill" onPress={() => onEdit(b)} /><Button label="Resume bill" onPress={() => onResume(b)} /></Row>
    </Card>)}
    {!bills.length && <EmptyState icon="bills" title="No bills yet" description="Add electricity, water, Wi-Fi or another bill to see when it’s due." />}
  </>;
}
