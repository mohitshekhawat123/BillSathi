import React, { useState } from 'react';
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
  save: (bill: Bill) => void;
}

export function BillForm({ item, category = 'Other', save }: BillFormProps) {
  const [bill, setBill] = useState<Bill>(() => item ?? {
    id: id(), name: category === 'Other' ? '' : category, category, kind: defaultKind(category), provider: '', consumer: '',
    amount: 0, fixed: true, first: day(), cycle: 'Monthly', days: 30, offsets: [3, 1, 0], autopay: false,
    link: '', note: '', active: true,
  });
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
  function submit(): void {
    const cents = amountOf(amount);
    const reminders = offsets.trim() ? offsets.split(',').map(value => value.trim()) : [];
    if (!bill.name.trim() || !Number.isFinite(cents) || cents < 0) return invalid('Enter a bill name and a valid amount.');
    if (!validDate(bill.first)) return invalid('Choose a valid due date or plan expiry.');
    if (bill.cycle === 'Custom days' && (!/^\d+$/.test(days) || Number(days) < 1 || Number(days) > 3650)) return invalid('Enter 1 to 3,650 days.');
    if (reminders.some(value => !/^\d+$/.test(value) || Number(value) > 365)) return invalid('Enter reminder days from 0 to 365, separated by commas.');
    if (bill.link.trim() && !validPaymentLink(bill.link.trim())) return invalid('Use an HTTPS or UPI payment link.');
    save({ ...bill, name: bill.name.trim(), amount: cents, days: Number(days) || 30, offsets: [...new Set(reminders.map(Number))], link: bill.link.trim() });
  }

  return <>
    <Card>
      <Row><IconTile icon={billIcon(bill.category)} /><Section>{bill.category === 'Other' ? 'Bill details' : bill.category}</Section></Row>
      <Button label={showCategories ? 'Hide categories' : 'Choose category'} icon="expand" onPress={() => setShowCategories(value => !value)} />
      {showCategories && <BillTemplates selected={bill.category} onSelect={selectCategory} />}
      <Field label="Bill name" value={bill.name} onChangeText={value => update('name', value)} />
      <Txt bold>Bill type</Txt>
      <Choices values={['Linked', 'Manual', 'Prepaid']} value={bill.kind} set={value => update('kind', value)} />
      {bill.kind !== 'Manual' && <>
        <Muted>Enter provider details from your latest bill or recharge confirmation.</Muted>
        <Field label="Provider (optional)" value={bill.provider} onChangeText={value => update('provider', value)} />
        <Field label="Consumer or account number (optional)" value={bill.consumer} onChangeText={value => update('consumer', value)} />
      </>}
    </Card>
    <Card>
      <Section>Amount and due date</Section>
      <Field label="Usual amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <Choices values={['Fixed amount', 'Amount changes']} value={bill.fixed ? 'Fixed amount' : 'Amount changes'} set={value => update('fixed', value === 'Fixed amount')} />
      <DateField label={bill.kind === 'Prepaid' ? 'Plan expiry' : 'First due date'} value={bill.first} set={value => update('first', value)} />
      <Txt bold>Repeats</Txt>
      <Choices values={Object.keys(cycles)} value={bill.cycle} set={value => update('cycle', value)} />
      {bill.cycle === 'Custom days' && <Field label="Days between bills" keyboardType="number-pad" value={days} onChangeText={setDays} />}
    </Card>
    <Card>
      <Section>Reminders and payment</Section>
      {!showOptions && <Muted>{offsets ? 'Reminder days before due date: ' + offsets + '.' : 'No advance reminder days.'}</Muted>}
      <Button label={showOptions ? 'Hide options' : 'Edit reminders and payment'} icon="expand" onPress={() => setShowOptions(value => !value)} />
      {showOptions && <>
        <Field label="Days before due date to remind" value={offsets} onChangeText={setOffsets} placeholder="3, 1, 0" />
        <Choices values={['Pay myself', 'Auto-pay']} value={bill.autopay ? 'Auto-pay' : 'Pay myself'} set={value => update('autopay', value === 'Auto-pay')} />
        {bill.autopay && <Muted>Check that auto-pay went through, then mark this bill as Paid.</Muted>}
        <Field label="Official payment link (optional)" value={bill.link} onChangeText={value => update('link', value)} keyboardType="url" autoCapitalize="none" />
        <Field label="Note (optional)" value={bill.note} onChangeText={value => update('note', value)} multiline />
      </>}
    </Card>
    <Button label="Save bill" icon="check" solid onPress={submit} />
  </>;
}
