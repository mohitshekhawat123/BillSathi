import React, { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { Button, Card, Choices, Field, Muted, Txt } from './ui';
import { DateField } from './FormFields';
import { ActionMenu } from './ActionMenu';
import { api, configured, enroll, enrolled, failureMessage, type Biller, type BillLink, type Plan, type Quote } from '../services/billApi';
import { id, money, type Bill, type Instance } from '../utils/model';
import { dateLabel } from '../utils/format';

function useLookup() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(action: () => Promise<void>) {
    setError('');
    setBusy(true);
    try { await action(); }
    catch (e) { setError(failureMessage(e)); }
    finally { setBusy(false); }
  }
  return { busy, run, message: busy ? <Muted>Connecting…</Muted> : error ? <Muted>{error}</Muted> : null };
}

export function OnlineSetup() {
  const [active, setActive] = useState<boolean>();
  const [house, setHouse] = useState('');
  const [owner, setOwner] = useState('');
  const { busy, run, message } = useLookup();
  useEffect(() => { if (configured) void run(async () => setActive(await enrolled())); }, []);
  if (!configured) return null;
  return <Card>
    <Txt bold>Online bill lookup · Mock</Txt>
    {active ? <Muted>Device enrolled. Open a bill to link a test account.</Muted> : active === false && <>
      <Muted>Use test names. Enrollment sends these names and Android device type. Bills stay local until you choose to link one.</Muted>
      <Field label="Household name" maxLength={80} value={house} onChangeText={setHouse} />
      <Field label="Owner display name" maxLength={80} value={owner} onChangeText={setOwner} />
      <Button label="Enroll this device" disabled={busy || !house.trim() || !owner.trim()}
        onPress={() => run(async () => { await enroll(house.trim(), owner.trim()); setActive(true); })} />
    </>}
    {message}
  </Card>;
}

const categories: Record<string, string> = {
  Electricity: 'ELECTRICITY', 'Wi-Fi': 'BROADBAND', Mobile: 'MOBILE', DTH: 'DTH', Water: 'WATER',
};
export function BillLookup({ bill, instance, update, start }: {
  bill: Bill; instance: Instance; update: (quote: Quote) => void; start?: boolean;
}) {
  const { busy, run, message } = useLookup();
  const [link, setLink] = useState<BillLink>();
  const [ready, setReady] = useState(false);
  const [enabled, setEnabled] = useState<boolean>();
  const [editing, setEditing] = useState(!!start);
  const [category, setCategory] = useState(categories[bill.category] ? bill.category : 'Electricity');
  const [directory, setDirectory] = useState<Biller[]>();
  const [selected, setSelected] = useState<Biller>();
  const [number, setNumber] = useState('');
  const [expiry, setExpiry] = useState(instance.due);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [quote, setQuote] = useState<Quote>();
  const prepaid = bill.kind === 'Prepaid';
  const kind = prepaid ? 'PREPAID' : 'POSTPAID';
  const key = React.useMemo(id, [number, selected, expiry]);
  function load() {
    return run(async () => {
      const active = await enrolled();
      setEnabled(active);
      if (!active) return;
      const { links } = await api<{ links: BillLink[] }>('/bills/links');
      setLink(links.find(item => item.localBillId === bill.id));
      setReady(true);
    });
  }
  useEffect(() => { void load(); }, []);
  const path = '/bills/links/' + link?.linkId;
  function submit() {
    if (!selected) return;
    const payload = {
      localBillId: bill.id, category: selected.category, kind, billerId: selected.billerId,
      providerName: selected.providerName, consumerNumber: number, currentExpiryDate: prepaid ? expiry : undefined,
    };
    Alert.alert('Link test account?', 'Send the bill ID, type, provider, category, number and any expiry to the mock server. It keeps link history after unlinking. No payments will be made.', [
      { text: 'Cancel' },
      { text: 'Agree and link', onPress: () => run(async () => {
        setLink(await api<BillLink>('/bills/link', 'POST', payload, key));
        setNumber('');
        setEditing(false);
      }) },
    ]);
  }
  function unlink() {
    Alert.alert('Unlink bill?', 'Future lookups stop. Your local reminders and server history stay intact.', [
      { text: 'Cancel' },
      { text: 'Unlink', onPress: () => run(async () => {
        await api(path, 'DELETE');
        setLink(undefined);
        setPlans([]);
        setQuote(undefined);
        setEditing(false);
      }) },
    ]);
  }
  return <Card>
    <Txt bold>Bill lookup · Mock</Txt>
    {message}
    {enabled === false ? <Muted>Enroll in Settings to link a test bill.</Muted> : !ready ?
      !busy && <Button label="Retry connection" onPress={load} /> : link ? <>
      <Txt>Linked · {link.providerName} · {link.consumerNumberMasked}</Txt>
      {link.kind !== kind ? <Muted>Bill type changed. Unlink before linking a different account.</Muted> : prepaid ? <>
        <Muted>Entered expiry · {dateLabel(link.currentExpiryDate ?? instance.due)}</Muted>
        <Button label="View recharge plans" disabled={busy} onPress={() => run(async () =>
          setPlans((await api<{ plans: Plan[] }>(path + '/plans')).plans))} />
        {plans.map(plan => <Txt key={plan.providerPlanId}>{money(plan.pricePaise)} · {plan.validityDays} days · {plan.benefits}</Txt>)}
      </> : <>
        <Button label="Fetch latest bill" disabled={busy} onPress={() => run(async () => {
          setQuote(undefined);
          setQuote(await api<Quote>(path + '/fetch', 'POST'));
        })} />
        {quote && <>
          <Txt>{money(quote.amountPaise)} due {dateLabel(quote.dueDate)}</Txt>
          <Button label="Update this cycle" onPress={() => Alert.alert('Use this mock bill?',
            'Change this cycle to ' + money(quote.amountPaise) + ' due ' + dateLabel(quote.dueDate) + '? Other cycles stay the same.',
            [{ text: 'Cancel' }, { text: 'Update', onPress: () => {
              if (Date.parse(quote.expiresAt) <= Date.now()) return Alert.alert('Fetch a fresh bill first.');
              update(quote);
              setQuote(undefined);
            } }])} />
        </>}
      </>}
      <Button label="Unlink bill" disabled={busy} onPress={unlink} />
    </> : !editing ? <Button label="Link bill" onPress={() => setEditing(true)} /> : <>
      <Muted>{prepaid ? 'Prepaid' : 'Postpaid'} · Use synthetic numbers only.</Muted>
      <ActionMenu label="Category" trigger={open => <Button disabled={busy} label={'Category · ' + category} onPress={open} />}
        actions={Object.keys(categories).map(value => ({ label: value, icon: 'bills', onPress: () => {
          setCategory(value); setSelected(undefined); setDirectory(undefined);
        } }))} />
      <Button label="Find providers" disabled={busy} onPress={() => run(async () => {
        const result = await api<{ billers: Biller[] }>('/billers?category=' + categories[category]);
        setDirectory(result.billers.filter(b => b.kinds.includes(kind) && b.mode !== 'MANUAL_ONLY'));
      })} />
      {directory?.length === 0 && <Muted>No supported provider for this type. Continue with local reminders.</Muted>}
      {!!directory?.length && <Choices values={directory.map(b => b.providerName)} value={selected?.providerName ?? ''}
        set={value => setSelected(directory.find(b => b.providerName === value))} />}
      {selected && <>
        <Field label="Test consumer or subscriber number" keyboardType="number-pad" secureTextEntry maxLength={16}
          value={number} onChangeText={setNumber} />
        {prepaid && <DateField label="Current expiry" value={expiry} set={setExpiry} />}
        <Button label="Link bill" solid disabled={busy || !number} onPress={submit} />
      </>}
      <Button label="Cancel" disabled={busy} onPress={() => { setNumber(''); setEditing(false); }} />
    </>}
  </Card>;
}
