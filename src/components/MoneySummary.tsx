import React from 'react';
import { StyleSheet, View } from 'react-native';
import { balance, money, type Data } from '../utils/model';
import { type totals } from '../utils/format';
import { Txt } from './ui';
import { useColors } from './theme';

export function Balances({ data, inverse = false }: { data: Data; inverse?: boolean }) {
  const colors = useColors();
  const kinds = ['Cash', 'Bank'] as const;
  return <View style={styles.values}>
    {kinds.map(kind => <View key={kind} style={styles.balance}>
      <Txt color={inverse ? colors.inverseSoft : colors.soft}>{kind}</Txt>
      <Txt size={29} bold color={inverse ? colors.onForest : colors.ink}>
        {money(data.accounts.filter(a => a.kind === kind).reduce((sum, a) => sum + balance(data, a), 0))}
      </Txt>
    </View>)}
  </View>;
}

export function MoneyTotals({ value, left = true }: { value: ReturnType<typeof totals>; left?: boolean }) {
  const colors = useColors();
  const values = [{ label: 'Money In', cents: value.in, color: colors.green }, { label: 'Money Out', cents: value.out, color: colors.ink }];
  if (left) values.push({ label: 'Left', cents: value.in - value.out, color: colors.ink });
  return <View style={styles.values}>
    {values.map(({ label, cents, color }) => <View key={label} style={styles.total}>
      <Txt size={14} color={colors.soft}>{label}</Txt>
      <Txt size={23} bold color={color}>{money(cents)}</Txt>
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  values: { flexDirection: 'row', gap: 14, flexWrap: 'wrap' },
  balance: { flex: 1, minWidth: 100, gap: 4 },
  total: { flex: 1, minWidth: 84, gap: 4 },
});
