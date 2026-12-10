import React from 'react';
import { View } from 'react-native';
import { Photos } from '../components/FormFields';
import { Button, Card, EmptyState, IconTile, Muted, Row, Section, Txt } from '../components/ui';
import { billIcon } from '../icons/billIcons';
import { dateLabel } from '../utils/format';
import { daysBetween, money, status, type Bill, type Instance } from '../utils/model';
import { useColors } from '../components/theme';

export function BillDetailsPage({ bill, instance, instances, today, onPay, onPaid, onAmount, onSnooze,
  onSkip, onUndoPayment, onRestore, onEdit, onTogglePause }: {
  bill: Bill; instance: Instance; instances: Instance[]; today: string;
  onPay?: () => void; onPaid: () => void; onAmount: () => void; onSnooze: () => void; onSkip: () => void;
  onUndoPayment: () => void; onRestore: () => void; onEdit: () => void; onTogglePause: () => void;
}) {
  const colors = useColors();
  const state = status(instance, today);
  const amount = instance.payment?.amount ?? instance.amount;
  const history = instances.filter(i => i.bill === bill.id && i.state === 'Paid')
    .sort((a, b) => (b.payment?.date ?? '').localeCompare(a.payment?.date ?? ''));
  return <>
    <Card>
      <Row>
        <IconTile icon={billIcon(bill.category)} tone={state === 'Overdue' ? 'red' : 'green'} />
        <View style={{ flex: 1, minWidth: 100, gap: 3 }}>
          <Txt size={31} bold>{money(amount)}</Txt>
          <Txt color={state === 'Overdue' ? colors.red : colors.soft}>{state} · Due {dateLabel(instance.due)}</Txt>
        </View>
      </Row>
      {!!bill.provider && <Txt>{bill.provider}</Txt>}
      {!!bill.consumer && <Muted>Account: {bill.consumer}</Muted>}
      {!!bill.note && <Muted>{bill.note}</Muted>}
      {!instance.state && <Row>
        {onPay && <Button label="Pay" onPress={onPay} />}
        <Button label="Paid" icon="check" solid onPress={onPaid} />
        <Button label="Change amount" onPress={onAmount} />
      </Row>}
    </Card>
    <Card>
      <Section>Bill actions</Section>
      <Row><Button label="Edit bill" onPress={onEdit} /><Button label={bill.active ? 'Pause bill' : 'Resume bill'} onPress={onTogglePause} /></Row>
      {!instance.state && <Row><Button label="Remind tomorrow" icon="bell" onPress={onSnooze} /><Button label="Skip this cycle" onPress={onSkip} /></Row>}
      {instance.state === 'Paid' && <Button label="Undo payment" onPress={onUndoPayment} />}
      {instance.state === 'Skipped' && <Button label="Restore this bill" onPress={onRestore} />}
    </Card>
    <Section>Payment history</Section>
    {!history.length && <EmptyState icon="receipt" title="No payments recorded" />}
    {history.map(i => {
      const payment = i.payment;
      if (!payment) return null;
      const late = daysBetween(i.due, payment.date);
      return <Card key={i.id}>
        <Section>{money(payment.amount)}</Section>
        <Muted>{dateLabel(payment.date)}{late > 0 ? ' · ' + late + (late === 1 ? ' day late' : ' days late') : ''}{payment.mode ? ' · ' + payment.mode : ''}</Muted>
        {i.legacyAssumed && <Muted>An older version marked this auto-pay as paid. Check that it went through.</Muted>}
        {payment.receipt && <Photos value={payment.receipt} />}
      </Card>;
    })}
  </>;
}
