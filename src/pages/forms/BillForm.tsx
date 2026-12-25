import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AppIcon } from '../../icons/AppIcon';
import { useColors } from '../../components/theme';
import { ActionMenu } from '../../components/ActionMenu';
import { BillTemplates } from '../../components/BillTemplates';
import { DateField } from '../../components/FormFields';
import { Button, Card, Choices, Field, IconTile, Muted, Row, Section, Txt } from '../../components/ui';
import { billIcon } from '../../icons/billIcons';
import { invalid } from '../../utils/errors';
import { amountOf, cycles, day, id, validDate, validPaymentLink, type Bill } from '../../utils/model';

const linked = new Set(['Electricity', 'Water', 'Wi-Fi', 'Gas', 'Mobile', 'DTH']);
const defaultKind = (category: string): Bill['kind'] => linked.has(category) ? 'Linked' : 'Manual';

interface BillFormProps {
  item?: Bill;
  category?: string;
  allowLookup?: boolean;
  save: (bill: Bill, startLookup?: boolean) => void;
}

export function BillForm({ item, category = 'Other', save, allowLookup }: BillFormProps) {
  const [bill, setBill] = useState<Bill>(() => item ?? {
    id: id(), name: category === 'Other' ? '' : category, category, kind: defaultKind(category), provider: '', consumer: '',
    amount: 0, fixed: true, first: day(), cycle: 'Monthly', days: 30, offsets: [3, 1, 0], autopay: false,
    link: '', note: '', active: true,
  });
  const c = useColors();
  const [showProvider, setShowProvider] = useState(!!(item?.consumer || item?.provider));
  const [amount, setAmount] = useState(item ? String(item.amount / 100) : '');
  const [offsets, setOffsets] = useState(bill.offsets.join(', '));
  const [days, setDays] = useState(String(bill.days));
  const [showCategories, setShowCategories] = useState(false);
  const [showOptions, setShowOptions] = useState(Boolean(bill.link || bill.note || bill.autopay || offsets !== '3, 1, 0'));

  const update = <K extends keyof Bill>(key: K, value: Bill[K]) => setBill(old => ({ ...old, [key]: value }));
  function selectCategory(value: string): void {
    setBill(old => ({
      ...old, category: value,
      name: !old.name || old.name === old.category ? (value === 'Other' ? '' : value) : old.name,
      kind: !item && old.kind === defaultKind(old.category) ? defaultKind(value) : old.kind,
    }));
    setShowCategories(false);
  }
  function submit(startLookup = false): void {
    const cents = amountOf(amount);
    const reminders = offsets.trim() ? offsets.split(',').map(value => value.trim()) : [];
    if (!bill.name.trim() || !Number.isFinite(cents) || cents < 0) return invalid('Enter a bill name and a valid amount.');
    if (!validDate(bill.first)) return invalid('Choose a valid due date or plan expiry.');
    if (bill.cycle === 'Custom days' && (!/^\d+$/.test(days) || Number(days) < 1 || Number(days) > 3650)) return invalid('Enter 1 to 3,650 days.');
    if (reminders.some(value => !/^\d+$/.test(value) || Number(value) > 365)) return invalid('Enter reminder days from 0 to 365, separated by commas.');
    if (bill.link.trim() && !validPaymentLink(bill.link.trim())) return invalid('Use an HTTPS or UPI payment link.');
    save({ ...bill, name: bill.name.trim(), amount: cents, days: Number(days) || 30, offsets: [...new Set(reminders.map(Number))], link: bill.link.trim() }, startLookup);
  }

  return <>
    <Card>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: showCategories }}
        onPress={() => setShowCategories(value => !value)}>
        <Row>
          <IconTile icon={billIcon(bill.category)} />
          <View style={{ flex: 1 }}><Section>{bill.category === 'Other' ? 'Choose category' : bill.category}</Section></View>
          <AppIcon name="expand" color={c.soft} size={18} />
        </Row>
      </Pressable>
      {showCategories && <BillTemplates selected={bill.category} onSelect={selectCategory} />}
      <Field label="Bill name" value={bill.name} onChangeText={value => update('name', value)} />
      <Muted>Bill type</Muted>
      <Choices values={['Linked', 'Manual', 'Prepaid']} value={bill.kind} set={value => update('kind', value)} />
      {bill.kind !== 'Manual' && <>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: showProvider }}
          onPress={() => setShowProvider(!showProvider)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Row>
            <Txt color={c.accent} size={14} style={{ flex: 1 }}>{showProvider ? 'Hide provider details' : 'Provider and account (optional)'}</Txt>
            <AppIcon name={showProvider ? 'close' : 'expand'} color={c.accent} size={17} />
          </Row>
        </Pressable>
        {showProvider && <>
          <Muted>Local details appear in backups. Enter mock numbers separately when linking.</Muted>
          <Field label="Provider (optional)" value={bill.provider} onChangeText={value => update('provider', value)} />
          <Field label="Consumer or account number (optional)" value={bill.consumer} onChangeText={value => update('consumer', value)} />
        </>}
      </>}
    </Card>
    <Card>
      <Field label="Usual amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <Choices values={['Fixed amount', 'Amount changes']} value={bill.fixed ? 'Fixed amount' : 'Amount changes'} set={value => update('fixed', value === 'Fixed amount')} />
      <DateField label={bill.kind === 'Prepaid' ? 'Plan expiry' : 'First due date'} value={bill.first} set={value => update('first', value)} />
      <ActionMenu label="Repeats" trigger={open =>
        <Pressable accessibilityRole="button" onPress={open} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Row>
            <Txt bold size={14} style={{ flex: 1 }}>Repeats</Txt>
            <Txt color={c.accent}>{bill.cycle}</Txt>
            <AppIcon name="expand" color={c.accent} size={17} />
          </Row>
        </Pressable>}
        actions={Object.keys(cycles).map(value => ({
          label: value, icon: value === bill.cycle ? 'check' : 'repeat', onPress: () => update('cycle', value),
        }))} />
      {bill.cycle === 'Custom days' && <Field label="Days between bills" keyboardType="number-pad" value={days} onChangeText={setDays} />}
    </Card>
    <Card>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: showOptions }} onPress={() => setShowOptions(!showOptions)}>
        <Row>
          <View style={{ flex: 1, gap: 5 }}>
            <Txt bold>Reminders and payment</Txt>
            {!showOptions && <Muted>{offsets ? offsets.split(',').map(v => Number(v) ? Number(v) + 'd before' : 'On due date').join(' · ') : 'No advance reminders'}</Muted>}
          </View>
          <AppIcon name={showOptions ? 'close' : 'expand'} color={c.soft} size={18} />
        </Row>
      </Pressable>
      {showOptions && <>
        <Field label="Days before due date to remind" value={offsets} onChangeText={setOffsets} placeholder="3, 1, 0" />
        <Choices values={['Pay myself', 'Auto-pay']} value={bill.autopay ? 'Auto-pay' : 'Pay myself'} set={value => update('autopay', value === 'Auto-pay')} />
        {bill.autopay && <Muted>Check that auto-pay went through, then mark this bill as Paid.</Muted>}
        <Field label="Official payment link (optional)" value={bill.link} onChangeText={value => update('link', value)} keyboardType="url" autoCapitalize="none" />
        <Field label="Note (optional)" value={bill.note} onChangeText={value => update('note', value)} multiline />
      </>}
    </Card>
    <Button label="Save bill" icon="check" solid onPress={() => submit()} />
    {allowLookup && !item && bill.kind !== 'Manual' && <Button label="Save and link bill" onPress={() => submit(true)} />}
  </>;
}
