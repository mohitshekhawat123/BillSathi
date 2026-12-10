import React, { useState } from 'react';
import { AccountChoices, DateField, Photos } from '../../components/FormFields';
import { Button, Card, Choices, Field, Section, Txt } from '../../components/ui';
import { invalid } from '../../utils/errors';
import { amountOf, day, id, type Account, type Data, type Entry, type Mode } from '../../utils/model';

const modes: Mode[] = ['Cash', 'UPI', 'Bank', 'Card'];

export function AccountForm({ item, save }: { item?: Account; save: (v: Account) => void }) {
  const [name, setName] = useState(item?.name ?? '');
  const [kind, setKind] = useState<Account['kind']>(item?.kind ?? 'Bank');
  const [amount, setAmount] = useState(String((item?.opening ?? 0) / 100));
  return <><Field label="Account name" value={name} onChangeText={setName} /><Choices values={['Cash', 'Bank']} value={kind} set={setKind} /><Field label="Opening balance (₹)" keyboardType="numeric" value={amount} onChangeText={setAmount} />
    <Button solid label="Save account" icon="check" onPress={() => {
      const opening = amountOf(amount);
      if (!name.trim() || !Number.isFinite(opening)) return invalid('Enter an account name and opening balance.');
      save({ id: item?.id ?? id(), name: name.trim(), kind, opening });
    }} /></>;
}
export function EntryForm({ data, item, payment, save }: { data: Data; item?: Entry; payment?: number; save: (v: Entry) => void }) {
  const isPayment = payment !== undefined;
  const [kind, setKind] = useState<Entry['kind']>(item?.kind ?? 'Money Out');
  const [amount, setAmount] = useState(item || isPayment ? String((item?.amount ?? payment!) / 100) : '');
  const [date, setDate] = useState(item?.date ?? day());
  const [account, setAccount] = useState(item?.account ?? data.settings.lastAccount ?? data.accounts[0].id);
  const [to, setTo] = useState(item?.to ?? '');
  const [mode, setMode] = useState<Mode>(item?.mode ?? (data.accounts.find(a => a.id === account)?.kind === 'Bank' ? 'UPI' : 'Cash'));
  const [category, setCategory] = useState(item?.category ?? '');
  const [note, setNote] = useState(item?.note ?? '');
  const [photo, setPhoto] = useState(item?.photo);
  const [repeat, setRepeat] = useState(item?.repeat ?? false);
  const [details, showDetails] = useState(isPayment || !!item);
  return <>
    <Card><Field label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" autoFocus={!item && !isPayment} />
    {!isPayment && kind !== 'Adjustment' && <Choices values={['Money Out', 'Money In', 'Transfer']} value={kind} set={v => { setKind(v); setCategory(''); }} />}
    {!isPayment && (kind === 'Money In' || kind === 'Money Out') && <Choices values={data.categories[kind]} value={category} set={setCategory} />}
    </Card>
    <Card><Txt bold>{kind === 'Transfer' ? 'From account' : 'Account'}</Txt>
    <AccountChoices accounts={data.accounts} value={account} set={v => { setAccount(v); setMode(data.accounts.find(a => a.id === v)?.kind === 'Cash' ? 'Cash' : 'UPI'); }} />
    {kind === 'Transfer' && <><Txt bold>To account</Txt><AccountChoices accounts={data.accounts.filter(a => a.id !== account)} value={to} set={setTo} /></>}
    </Card>
    {!details && <Button label="Add details" onPress={() => showDetails(true)} />}
    {details && <Card><Section>{isPayment ? 'Payment details' : 'Entry details'}</Section>
      <DateField label="Date" value={date} set={setDate} />
      {kind !== 'Transfer' && kind !== 'Adjustment' && <Choices values={modes.filter(m => data.accounts.find(a => a.id === account)?.kind === 'Cash' ? m === 'Cash' : m !== 'Cash')} value={mode} set={setMode} />}
      {!isPayment && <Field label="Note (optional)" value={note} onChangeText={setNote} />}
      {kind === 'Money In' && <Choices values={['One time', 'Repeat monthly']} value={repeat ? 'Repeat monthly' : 'One time'} set={v => setRepeat(v === 'Repeat monthly')} />}
      <Photos value={photo} set={setPhoto} />
    </Card>}
    <Button icon="check" label={isPayment ? 'Save payment' : 'Save entry'} solid onPress={() => {
      const cents = amountOf(amount);
      if (!Number.isFinite(cents) || (kind !== 'Adjustment' && (isPayment ? cents < 0 : cents <= 0))) return invalid('Enter a valid amount.');
      if (date > day()) return invalid('Choose today or an earlier date.');
      if (kind === 'Transfer' && (!to || to === account)) return invalid('Choose two different accounts.');
      if (!data.accounts.some(a => a.id === account)) return invalid('Choose an account.');
      save({ id: item?.id ?? id(), kind, amount: cents, date, account, to: kind === 'Transfer' ? to : undefined, category: isPayment ? 'Bills' : category || 'Other', mode, note, photo, bill: item?.bill, repeat: kind === 'Money In' && repeat });
    }} />
  </>;
}
