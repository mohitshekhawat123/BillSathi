import { configured, type Quote } from '../services/billApi';
import { BillLookup } from '../components/BillLookup';
import { Pressable, Switch, View } from 'react-native';
import { ActionMenu } from '../components/ActionMenu';
import { ActionRow, Group, IconButton, Title } from '../components/ui';
import { clockLabel, shortDate } from '../utils/shortDate';
import React from 'react';
import { Photos } from '../components/FormFields';
import { Button, Card, EmptyState, IconTile, Muted, Row, Section, Txt } from '../components/ui';
import { billIcon } from '../icons/billIcons';
import { at, daysBetween, money, status, type Bill, type Instance } from '../utils/model';
import { billStatusColors, useColors } from '../components/theme';

export function BillDetailsPage({ back, time, onAuto, bill, instance, instances, today, onPay, onPaid, onAmount, onSnooze,
  onSkip, onUndoPayment, onRestore, onEdit, onTogglePause, onQuote, startLookup }: {
  onQuote: (quote: Quote) => void; startLookup?: boolean;
  back: () => void; time: string; onAuto: () => void; bill: Bill; instance: Instance; instances: Instance[]; today: string;
  onPay?: () => void; onPaid: () => void; onAmount: () => void; onSnooze: () => void; onSkip: () => void;
  onUndoPayment: () => void; onRestore: () => void; onEdit: () => void; onTogglePause: () => void;
}) {
  const colors = useColors();
  const state = status(instance, today);
  const amount = instance.payment?.amount ?? instance.amount;
  const history = instances.filter(i => i.bill === bill.id && i.state === 'Paid')
    .sort((a, b) => (b.payment?.date ?? '').localeCompare(a.payment?.date ?? ''));
  const [all, expand] = React.useState(false);
  const recent = history.filter(i => i.due < instance.due).sort((a,b) => b.due.localeCompare(a.due)).slice(0, 5);
  const bars = [...recent.reverse(), instance];
  const max = Math.max(1, ...bars.map(i => i.payment?.amount ?? i.amount));
  const avg = recent.length ? recent.reduce((total, i) => total + (i.payment?.amount ?? i.amount), 0) / recent.length : 0;
  const late = daysBetween(instance.due, today);
  const [statusColor, statusBackground] = billStatusColors(colors, state, -late);
  const provider = [bill.provider, bill.consumer && 'A/c ' + bill.consumer].filter(Boolean).join(' · ');
  return <>
    <Row><IconButton label="Back" icon="back" onPress={back} /><View style={{ flex: 1 }} />
      <IconButton label="Edit bill" icon="edit" onPress={onEdit} />
      <ActionMenu label="Bill actions" actions={[
        { label: bill.active ? 'Pause bill' : 'Resume bill', icon: bill.active ? 'pause' : 'play', onPress: onTogglePause },
        ...(!instance.state ? [
          { label: 'Change amount', icon: 'edit' as const, onPress: onAmount },
          { label: 'Remind tomorrow', icon: 'bell' as const, onPress: onSnooze },
          { label: 'Skip this cycle', icon: 'skip' as const, onPress: onSkip },
        ] : []),
      ]} />
    </Row>
    <Row><IconTile icon={billIcon(bill.category)} /><View style={{ flex: 1 }}><Title>{bill.name}</Title>{!!provider && <Muted>{provider}</Muted>}</View></Row>
    <Card style={{ padding: 20 }}>
      <Row><View style={{ flexGrow: 1 }}><Muted>{instance.payment ? 'Amount paid' : 'Amount due'}</Muted>
        <Pressable disabled={!!instance.state} onPress={onAmount}><Txt bold size={34}>{money(amount)}</Txt></Pressable></View>
        <Txt size={13} bold color={statusColor} style={{ borderRadius: 16, padding: 7, backgroundColor: statusBackground }}>
          {state === 'Overdue' ? 'Overdue by ' + late + (late === 1 ? ' day' : ' days') : state}
        </Txt>
      </Row>
      <Muted>{late > 0 ? 'Was due ' : 'Due '}{shortDate(instance.due, true)} · {at(instance.due).toLocaleDateString('en-IN', { month: 'long' })} bill</Muted>
      {!!bill.note && <Muted>{bill.note}</Muted>}
      {!!recent.length && <>
        <View style={{ height: 1, backgroundColor: colors.line }} />
        <Row><Txt bold size={13} style={{ flexGrow: 1 }}>Last {bars.length} bills</Txt>
          {avg > 0 && <Txt size={12} color={colors.green}>{amount === avg ? 'At your average' : Math.round(Math.abs(amount / avg - 1) * 100) + '% ' + (amount > avg ? 'above' : 'below') + ' your average'}</Txt>}</Row>
        <View style={{ flexDirection: 'row' }}>{bars.map(i => <View key={i.id} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
          <View accessibilityLabel={money(i.payment?.amount ?? i.amount)} style={{ height: Math.max(3, (i.payment?.amount ?? i.amount) / max * 66), width: '54%', borderRadius: 6, backgroundColor: i === instance ? colors.primary : colors.tint }} />
          <Txt size={12}>{at(i.due).toLocaleDateString('en-IN', { month: 'short' })}</Txt>
        </View>)}</View>
      </>}
    </Card>
    {configured && !instance.state && bill.kind !== 'Manual' &&
      <BillLookup bill={bill} instance={instance} update={onQuote} start={startLookup} />}
    <Group>
      <ActionRow label={'Repeats · ' + (bill.cycle === 'Custom days' ? 'Every ' + bill.days + ' days' : bill.cycle)} icon="calendar" onPress={onEdit} />
      <ActionRow label={'Reminders · ' + clockLabel(time) + '\n' + (bill.offsets.map(d => d ? d + 'd before' : 'On the day').join(', ') || 'None')} icon="bell" onPress={onEdit} />
      {bill.link ? <ActionRow label={'Pay link\n' + bill.link} icon="link" onPress={onPay ?? onEdit} /> : null}
      <View style={{ flexDirection: 'row', padding: 16, gap: 10, alignItems: 'center' }}><IconTile icon="repeat" />
        <View style={{ flex: 1 }}><Txt>Auto-pay</Txt><Muted>{bill.autopay ? 'Confirm after payment' : 'Off · BillSaathi reminds you to pay'}</Muted></View>
        <Switch accessibilityLabel="Auto-pay" value={bill.autopay} onValueChange={onAuto} trackColor={{ true: colors.primary }} />
      </View>
    </Group>
    <Row><View style={{ flex: 1 }}><Section>Payment history</Section></View>
      {history.length > 3 && <Pressable hitSlop={10} onPress={() => expand(!all)}><Txt color={colors.accent}>{all ? 'Show less' : 'See all ' + history.length}</Txt></Pressable>}
    </Row>
    {!history.length ? <EmptyState icon="receipt" title="No payments recorded" /> : <Group>
      {history.slice(0, all ? undefined : 3).map(i => {
        const p = i.payment;
        if (!p) return null;
        return <View key={i.id} style={{ padding: 16, gap: 8 }}>
          <Row><IconTile icon="check" tone="green" /><View style={{ flex: 1 }}>
            <Txt bold>{at(i.due).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })} bill</Txt>
            <Muted>{['Paid ' + shortDate(p.date), p.mode, p.receipt && 'Receipt saved'].filter(Boolean).join(' · ')}</Muted>
          </View><Txt bold size={16}>{money(p.amount)}</Txt></Row>
          {i.legacyAssumed && <Txt size={13} bold color={colors.amber}>An older version marked this auto-pay as paid. Check that it went through.</Txt>}
          {p.receipt && <Photos value={p.receipt} />}
        </View>;
      })}
    </Group>}
    {instance.state === 'Paid' && <Button label="Undo payment" onPress={onUndoPayment} />}
    {instance.state === 'Skipped' && <Button label="Restore this bill" onPress={onRestore} />}
  </>;
}
