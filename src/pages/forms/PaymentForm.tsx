import React, { useState } from 'react';
import { DateField, Photos } from '../../components/FormFields';
import { Button, Card, Choices, Field, Section, Txt } from '../../components/ui';
import { invalid } from '../../utils/errors';
import { amountOf, day, paymentModes, type Mode, type Payment } from '../../utils/model';

export function PaymentForm({ amount: initialAmount, save }: { amount: number; save: (payment: Payment) => void }) {
  const [amount, setAmount] = useState(String(initialAmount / 100));
  const [date, setDate] = useState(day);
  const [mode, setMode] = useState<Mode | 'None'>('None');
  const [receipt, setReceipt] = useState<string>();

  function submit() {
    const cents = amountOf(amount);
    if (!Number.isSafeInteger(cents) || cents < 0) return invalid('Enter a valid amount.');
    if (date > day()) return invalid('Choose today or an earlier date.');
    save({ amount: cents, date, mode: mode === 'None' ? undefined : mode, receipt });
  }

  return <>
    <Card>
      <Field label="Amount paid (₹)" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />
      <DateField label="Date paid" value={date} set={setDate} />
      <Txt bold>How did you pay? (optional)</Txt>
      <Choices values={['None', ...paymentModes]} value={mode} set={setMode} />
    </Card>
    <Card>
      <Section>Receipt photo (optional)</Section>
      <Photos value={receipt} set={setReceipt} />
    </Card>
    <Button label="Save payment" solid icon="check" onPress={submit} />
  </>;
}
