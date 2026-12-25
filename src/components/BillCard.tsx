import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { billIcon } from '../icons/billIcons';
import { shortDate } from '../utils/shortDate';
import { daysBetween, money, status, type Bill, type Instance } from '../utils/model';
import { IconTile, Txt } from './ui';
import { ActionMenu } from './ActionMenu';

import { billStatusColors, useTheme } from './theme';

export function BillCard({ bill, instance, today, amount, onDetails, onPaid, onPay }: {
  bill: Bill; instance: Instance; today: string; amount: number; onDetails: () => void; onPaid: () => void; onPay?: () => void;
}) {
  const { colors, isDark } = useTheme();
  const state = status(instance, today);
  const days = daysBetween(today, instance.due);
  const confirm = !instance.state && bill.autopay && days <= 0;
  const caption = instance.state || (confirm ? 'Confirm' : days < 0 ? -days + (days === -1 ? ' day late' : ' days late')
    : !days ? 'Today' : days === 1 ? 'Tomorrow' : bill.autopay ? 'Auto-pay' : 'In ' + days + ' days');
  const [color, backgroundColor] = confirm || (!instance.state && bill.autopay && days > 1)
    ? (isDark ? ['#aab7ff', '#252a4a'] : ['#394ccc', '#e9ecfa'])
    : billStatusColors(colors, state, days);
  const detail = [bill.autopay ? 'Auto-pay' : bill.provider, instance.payment ? 'Paid ' + shortDate(instance.payment.date)
    : days < 0 ? 'was due ' + shortDate(instance.due) : 'Due ' + shortDate(instance.due, true)].filter(Boolean).join(' · ');
  const row = (menu?: () => void) => <Pressable accessibilityRole="button" accessibilityHint="Bill details" onPress={onDetails}
    onLongPress={menu} style={({ pressed }) => [styles.head, pressed && { opacity: 0.6 }]}>
    <IconTile icon={billIcon(bill.category)} />
    <View style={{ flex: 1, gap: 3 }}>
      <Txt size={16} bold lines={2}>{bill.name}</Txt>
      <Txt size={13} color={colors.soft}>{detail}</Txt>
    </View>
    <View style={{ alignItems: 'flex-end', gap: 4, maxWidth: '43%' }}>
      <Txt bold size={17}>{money(amount)}</Txt>
      <Txt bold size={13} color={color} style={{ backgroundColor, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 14 }}>{caption}</Txt>
    </View>
  </Pressable>;
  return instance.state ? row() : <ActionMenu label={'Actions for ' + bill.name} trigger={row} actions={[
    { label: 'Mark as paid', icon: 'check', onPress: onPaid },
    ...(onPay ? [{ label: 'Pay now', icon: 'external' as const, onPress: onPay }] : []),
    { label: 'Details', icon: 'bills', onPress: onDetails },
  ]} />;
}
const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 13, minHeight: 68 },
});
