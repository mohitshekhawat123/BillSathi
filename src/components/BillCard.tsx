import React from 'react';
import { StyleSheet, View } from 'react-native';
import { billIcon } from '../icons/billIcons';
import { dateLabel } from '../utils/format';
import { daysBetween, money, status, type Bill, type Instance } from '../utils/model';
import { Button, Card, IconTile, Row, Section, Txt } from './ui';
import { useColors } from './theme';

export function BillCard({ bill, instance, today, amount, onDetails, onPaid, onPay }: {
  bill: Bill; instance: Instance; today: string; amount: number; onDetails: () => void; onPaid: () => void; onPay?: () => void;
}) {
  const colors = useColors();
  const state = status(instance, today);
  const days = daysBetween(today, instance.due);
  let caption = 'Due ' + dateLabel(instance.due);
  if (state === 'Overdue') caption = Math.abs(days) + (days === -1 ? ' day late' : ' days late');
  if (state === 'Due today') caption = 'Due today';
  if (state === 'Due soon') caption = days === 1 ? 'Due tomorrow' : 'Due in ' + days + ' days';
  if (instance.state) caption = instance.state + (instance.payment ? ' · ' + dateLabel(instance.payment.date) : '');
  const tone = state === 'Overdue' ? 'red' : state.startsWith('Due') ? 'gold' : 'green';
  const statusColor = { red: colors.red, gold: colors.amber, green: instance.state === 'Paid' ? colors.green : colors.soft }[tone];
  return <Card>
    <View style={styles.head}>
      <IconTile icon={billIcon(bill.category)} tone={tone} />
      <View style={styles.copy}>
        <Section>{bill.name}</Section>
        <Txt size={14} bold color={statusColor}>{caption}</Txt>
      </View>
      <Txt bold size={24}>{money(amount)}</Txt>
    </View>
    <Row>
      {!instance.state && <Button label="Paid" icon="check" solid onPress={onPaid} />}
      {!instance.state && onPay && <Button label="Pay" onPress={onPay} />}
      <Button label="Details" onPress={onDetails} />
    </Row>
  </Card>;
}
const styles = StyleSheet.create({
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 11 },
  copy: { flex: 1, minWidth: 80, gap: 3 },
});
