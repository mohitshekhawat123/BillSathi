import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, AppState, BackHandler, Linking, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';
import Constants from 'expo-constants';
import { loadData, saveData, schedule, notificationSetup, exportBackup, importBackup } from './src/services/device';
import { BillCard } from './src/components/BillCard';
import { DateField } from './src/components/FormFields';
import { MoneyTotals } from './src/components/MoneySummary';
import { MonthSelector } from './src/components/MonthSelector';
import { ScreenLayout } from './src/components/ScreenLayout';
import { Button, Card, Choices, Field, IconTile, Large, Muted, PageHeader, Row, s, Section, Title, Txt } from './src/components/ui';
import { ThemeContext, useAppTheme } from './src/components/theme';
import { BillDetailsPage } from './src/pages/BillDetailsPage';
import { EntryDetailsPage } from './src/pages/EntryDetailsPage';
import { BillsHeader, BillsPage } from './src/pages/BillsPage';
import { HomePage } from './src/pages/HomePage';
import { KhataPage, type KhataFilters } from './src/pages/KhataPage';
import { NotesPage } from './src/pages/NotesPage';
import { SetupPage } from './src/pages/SetupPage';
import { BillForm } from './src/pages/forms/BillForm';
import { AccountForm, EntryForm } from './src/pages/forms/MoneyForms';
import { NoteForm } from './src/pages/forms/NoteForm';
import { AmountForm, CategoryForm, LockForm, pinKey, biometricKey } from './src/pages/forms/SettingsForms';
import { report } from './src/utils/errors';
import { dateLabel, totals } from './src/utils/format';
import { addDays, balance, day, daysBetween, deleteEntry, empty, id, money, recordPayment, refresh, replace, status, unpay, validPaymentLink, type Bill, type Data, type Entry, type Instance } from './src/utils/model';
import type { Screen, Tab } from './src/utils/navigation';

type Mutation = (d: Data) => Data;
const headings: Record<Screen['name'], string> = {
  add: 'What would you like to add?', settings: 'Settings', accounts: 'Accounts', account: 'Account details', correct: 'Correct balance',
  bill: 'Bill details', billForm: 'Bill details', paid: 'Mark as paid', amount: 'Change this bill amount', entry: 'Money details',
  entryForm: 'Money details', note: 'Note', categories: 'Categories', summary: 'Month summary', backup: 'Backup and restore', lock: 'App lock',
};
function AppContent() {
  const [data, showData] = useState<Data>(empty);
  const appearance = data.settings.theme ?? 'system';
  const theme = useAppTheme(appearance);
  const { colors } = theme;
  const latest = useRef(empty);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const reminders = useRef<Promise<unknown>>(Promise.resolve());
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [allowed, setAllowed] = useState(false);
  const [reminderError, setReminderError] = useState(false);
  const [tab, setTab] = useState<Tab>('Home');
  const [stack, setStack] = useState<Screen[]>([]);
  const screen = stack.at(-1);
  const open = (value: Screen) => setStack(old => [...old, value]);
  const back = () => setStack(old => old.slice(0, -1));
  const close = () => setStack([]);
  const [today, setToday] = useState(day());
  const [noteQuery, setNoteQuery] = useState('');
  const [filters, setFilters] = useState<KhataFilters>({ range: 'Today', month: day().slice(0, 7), account: '', category: '', query: '' });
  const [month, setMonth] = useState(day().slice(0, 7));
  const [undo, setUndo] = useState<{ message: string; update?: Mutation }>();
  const [locked, setLocked] = useState(true);
  const [hasPin, setHasPin] = useState(false);
  const [fingerprint, setFingerprint] = useState(false);
  const [pass, setPass] = useState('');
  const [pending, setPending] = useState<Notifications.NotificationResponse>();
  const handled = useRef<string | undefined>(undefined);

  function sync(value: Data) {
    reminders.current = reminders.current.then(() => schedule(value)).then(() => setReminderError(false)).catch(() => setReminderError(true));
  }
  function commit(update: Mutation) {
    const task = queue.current.then(async () => {
      const before = latest.current;
      const result = refresh(update(before));
      if (JSON.stringify(before) !== JSON.stringify(result)) await saveData(result);
      latest.current = result;
      showData(result);
      sync(result);
    });
    queue.current = task.catch(() => {});
    return task;
  }
  function apply(update: Mutation, after?: () => void) {
    void commit(update).then(after).catch(report);
  }
  function flash(message: string, update?: Mutation) { setUndo({ message, update }); }
  function permit(request = false) {
    void notificationSetup(request).then(value => { setAllowed(value); if (value) sync(latest.current); }).catch(report);
  }
  function unlock() { setLocked(false); setPass(''); }

  useEffect(() => {
    let active = true;
    void Promise.all([loadData(), SecureStore.getItemAsync(pinKey), SecureStore.getItemAsync(biometricKey)]).then(async ([saved, pin, bio]) => {
      if (!active) return;
      latest.current = saved;
      await commit(d => d);
      if (!active) return;
      setHasPin(!!pin);
      setFingerprint(bio === 'yes');
      if (!pin && bio !== 'yes') unlock();
      setLoaded(true);
      permit();
      const response = Notifications.getLastNotificationResponse();
      if (response) setPending(response);
    }).catch(() => { if (active) setLoadError(true); });
    const subscription = Notifications.addNotificationResponseReceivedListener(setPending);
    const state = AppState.addEventListener('change', visibility => {
      if (visibility === 'active' && active) {
        setToday(day());
        if (latest.current.settings.setup >= 3) permit();
        apply(d => d);
      }
    });
    return () => { active = false; subscription.remove(); state.remove(); };
  }, [reload]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (loaded && AppState.currentState === 'active' && day() !== today) { setToday(day()); apply(d => d); }
    }, 30000);
    return () => clearInterval(timer);
  }, [loaded, today]);

  useEffect(() => {
    let background = 0;
    const state = AppState.addEventListener('change', next => {
      if (next === 'background') background = Date.now();
      if (next === 'active' && background && Date.now() - background >= 30000 && (hasPin || fingerprint)) {
        setLocked(true);
      }
    });
    return () => state.remove();
  }, [hasPin, fingerprint]);
  useEffect(() => {
    if (!loaded || locked || !pending) return;
    const token = pending.notification.request.identifier + pending.actionIdentifier;
    if (handled.current === token) return;
    handled.current = token;
    Notifications.clearLastNotificationResponse();
    const payload = pending.notification.request.content.data;
    if (typeof payload.bill === 'string') {
      const key = payload.bill;
      const instance = latest.current.instances.find(i => i.id === key);
      if (!instance) return;
      if (pending.actionIdentifier === 'snooze' && !instance.state) {
        apply(d => ({ ...d, instances: d.instances.map(i => i.id === key && !i.state ? { ...i, snooze: addDays(day(), 1) } : i) }), () => flash('Reminder moved to tomorrow'));
      } else setStack([{ name: pending.actionIdentifier === 'paid' && !instance.state ? 'paid' : 'bill', key }]);
    } else if (typeof payload.note === 'string') setStack([{ name: 'note', key: payload.note }]);
    else if (payload.settings) setStack([{ name: 'backup' }]);
  }, [loaded, locked, pending]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (!screen) return false; back(); return true; });
    return () => sub.remove();
  }, [screen]);
  useEffect(() => {
    if (!undo) return;
    const timeout = setTimeout(() => setUndo(undefined), 8500);
    return () => clearTimeout(timeout);
  }, [undo]);

  const setSettings = (patch: Partial<Data['settings']>) => apply(d => ({ ...d, settings: { ...d.settings, ...patch } }));
  const switchTab = (next: Tab) => {
    setTab(next);
    setNoteQuery('');
    setFilters(old => ({ ...old, query: '' }));
    close();
  };
  const openPhoneSettings = () => void Linking.openSettings().catch(report);
  const billOf = (i: Instance) => data.bills.find(b => b.id === i.bill);
  const due = [...data.instances].filter(i => !i.state && billOf(i)?.active).sort((a, b) => a.due.localeCompare(b.due));
  const paid = data.instances.filter(i => i.state === 'Paid' && i.paid?.startsWith(today.slice(0, 7)));
  const paidTotal = data.entries.filter(e => paid.some(i => i.id === e.bill)).reduce((sum, e) => sum + e.amount, 0);
  const week = due.filter(i => ['Due today', 'Due soon'].includes(status(i, today)));
  const overdue = due.filter(i => status(i, today) === 'Overdue');
  const monthTotals = totals(data.entries.filter(e => e.date.startsWith(today.slice(0, 7))));
  const todayTotals = totals(data.entries.filter(e => e.date === today));
  const cash = data.accounts.filter(a => a.kind === 'Cash');
  const cashCheck = cash.length > 0 && daysBetween(data.settings.cashCheck ?? today, today) >= 7;
  const needsBackup = daysBetween(data.settings.backup ?? data.settings.setupDate ?? today, today) >= 30;
  const selectedBill = screen?.name === 'billForm' ? data.bills.find(b => b.id === screen.key) : undefined;
  const instance = data.instances.find(i => i.id === screen?.key);
  const bill = instance && billOf(instance);
  const entry = data.entries.find(e => e.id === screen?.key);
  const note = data.notes.find(n => n.id === screen?.key);
  const account = data.accounts.find(a => a.id === screen?.key);

  function toggleSkip(i: Instance) {
    apply(d => ({ ...d, instances: d.instances.map(v => v.id === i.id ? { ...v, state: 'Skipped' } : v) }), () => {
      back();
      flash('Bill skipped', d => ({ ...d, instances: d.instances.map(v => v.id === i.id && v.state === 'Skipped' ? { ...v, state: undefined, manualOnly: true } : v) }));
    });
  }
  function removeEntry(e: Entry) {
    const removed = data.instances.find(i => i.id === e.bill);
    apply(d => deleteEntry(d, e), () => {
      back();
      flash('Entry deleted', d => removed && d.instances.find(i => i.id === removed.id)?.state ? d : { ...d, entries: replace(d.entries, e), instances: removed ? replace(d.instances, removed) : d.instances });
    });
  }
  function saveBill(b: Bill) {
    apply(d => {
      const old = d.bills.find(v => v.id === b.id);
      const recurrenceChanged = old && (old.first !== b.first || old.days !== b.days || old.cycle !== b.cycle);
      const instances = d.instances.filter(i => i.bill !== b.id || i.state || !recurrenceChanged).map(i => i.bill === b.id && !i.state && i.amount === old?.amount ? { ...i, amount: b.amount } : i);
      return { ...d, bills: replace(d.bills, b), instances };
    }, () => recurrenceChangedFrom(selectedBill, b) ? close() : back());
  }
  function payLink(link: string) {
    if (!validPaymentLink(link)) return Alert.alert('Check the payment link');
    void Linking.openURL(link).catch(() => Alert.alert('Could not open the payment link'));
  }
  function billCard(i: Instance) {
    const b = billOf(i);
    if (!b) return null;
    return <BillCard key={i.id} instance={i} bill={b} today={today}
      amount={data.entries.find(e => e.bill === i.id)?.amount ?? i.amount}
      onDetails={() => open({ name: 'bill', key: i.id })}
      onPaid={() => open({ name: 'paid', key: i.id })}
      onPay={b.link ? () => payLink(b.link) : undefined} />;
  }
  const setup = data.settings.setup;
  function advance() {
    setSettings({ setup: setup + 1, ...(setup === 5 ? { cashCheck: today, setupDate: today } : {}) });
  }
  function backupNow() {
    void exportBackup(latest.current, size => flash('Backup ready · ' + (size / 1024 / 1024).toFixed(2) + ' MB')).then(() => setSettings({ backup: day() })).catch(report);
  }
  const backupOptions = <><Muted>Last backup: {data.settings.backup ? dateLabel(data.settings.backup) : 'None yet'}</Muted><Button solid label="Back up now" onPress={backupNow} /><Button label="Restore from file" onPress={() => Alert.alert('Replace the data on this phone?', 'Restoring a backup replaces the current bills, money and notes.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Choose backup', onPress: () => void importBackup().then(restored => {
    if (restored) apply(() => ({ ...restored, settings: { ...restored.settings, setup: 6 } }), () => { close(); flash('Backup restored'); });
  }).catch(report) }])} /></>;

  let body: ReactNode;
  if (!loaded) {
    body = <><IconTile icon="receipt" /><Title>BillSaathi</Title><Muted>{loadError ? 'Could not open your data.' : 'Never miss a bill again.'}</Muted>{loadError && <Button label="Try again" onPress={() => { setLoadError(false); setReload(n => n + 1); }} />}</>;
  } else if (locked) {
    body = <><IconTile icon="lock" /><Title>Unlock BillSaathi</Title>{hasPin && <><Field label="PIN" value={pass} onChangeText={setPass} keyboardType="number-pad" secureTextEntry /><Button solid label="Unlock" onPress={() => void SecureStore.getItemAsync(pinKey).then(pin => pass === pin ? unlock() : Alert.alert('That PIN did not match')).catch(report)} /></>}
      {fingerprint && <Button label="Unlock with fingerprint" onPress={() => void LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock BillSaathi', disableDeviceFallback: true }).then(result => { if (result.success) unlock(); }).catch(report)} />}</>;
  } else if (screen) {
    let content: ReactNode;
    switch (screen.name) {
      case 'add': content = <Card>
        <Button label="Add Bill" icon="bills" solid onPress={() => open({ name: 'billForm' })} />
        <Button label="Add Money" icon="khata" onPress={() => open({ name: 'entryForm' })} />
        <Button label="Add Note" icon="notes" onPress={() => open({ name: 'note' })} />
      </Card>; break;
      case 'billForm': content = <BillForm item={selectedBill} category={screen.template} save={saveBill} />; break;
      case 'bill': content = instance && bill && <BillDetailsPage
        bill={bill} instance={instance} instances={data.instances} entries={data.entries} today={today}
        onPay={bill.link ? () => payLink(bill.link) : undefined}
        onPaid={() => open({ name: 'paid', key: instance.id })}
        onAmount={() => open({ name: 'amount', key: instance.id })}
        onSnooze={() => apply(d => ({ ...d, instances: d.instances.map(i => i.id === instance.id ? { ...i, snooze: addDays(day(), 1) } : i) }), () => flash('Reminder moved to tomorrow'))}
        onSkip={() => toggleSkip(instance)}
        onUndoPayment={() => apply(d => unpay(d, instance.id), () => flash('Payment undone'))}
        onRestore={() => apply(d => ({ ...d, instances: d.instances.map(i => i.id === instance.id ? { ...i, state: undefined, manualOnly: true } : i) }))}
        onEdit={() => open({ name: 'billForm', key: bill.id })}
        onTogglePause={() => apply(d => ({ ...d, bills: replace(d.bills, { ...bill, active: !bill.active }) }))}
        onViewPayment={key => open({ name: 'entry', key })}
      />; break;
      case 'amount': content = instance && <AmountForm label="Bill amount (₹)" initial={instance.amount} save={amount => apply(d => ({ ...d, instances: d.instances.map(i => i.id === instance.id && !i.state ? { ...i, amount } : i) }), back)} />; break;
      case 'paid': content = instance && !instance.state && <><Section>{bill?.name}</Section><EntryForm data={data} payment={instance.amount} save={e => apply(d => ({ ...recordPayment(d, instance.id, e.amount, e.date, e.mode, e.account, e.photo), settings: { ...d.settings, lastAccount: e.account } }), () => { close(); flash('Bill paid', d => unpay(d, instance.id)); })} /></>; break;
      case 'entryForm': content = <>{entry?.bill && <Muted>This entry is linked to a bill. Changes also update the payment.</Muted>}<EntryForm data={data} item={entry} payment={entry?.bill ? entry.amount : undefined} save={e => apply(d => ({
        ...d, entries: replace(d.entries, e), settings: { ...d.settings, lastAccount: e.account },
        instances: e.bill ? d.instances.map(i => i.id === e.bill ? { ...i, paid: e.date, receipt: e.photo } : i) : d.instances,
      }), () => { if (entry) back(); else close(); flash(entry ? 'Changes saved' : 'Money saved'); })} /></>; break;
      case 'entry': content = entry && <EntryDetailsPage entry={entry} accounts={data.accounts}
        onEdit={() => open({ name: 'entryForm', key: entry.id })} onDelete={() => removeEntry(entry)} />; break;
      case 'note': content = <><NoteForm item={note} save={n => apply(d => ({ ...d, notes: replace(d.notes, n) }), () => { close(); flash('Note saved'); })} />{note && <Button label="Delete note" danger onPress={() => apply(d => ({ ...d, notes: d.notes.filter(n => n.id !== note.id) }), () => { close(); flash('Note deleted', d => ({ ...d, notes: replace(d.notes, note) })); })} />}</>; break;
      case 'accounts': content = <><Button label="Add account" solid onPress={() => open({ name: 'account' })} />{data.accounts.map(a => <Card key={a.id}><Section>{a.name}</Section><Txt size={28} bold>{money(balance(data, a))}</Txt><Row><Button label="Edit" onPress={() => open({ name: 'account', key: a.id })} /><Button label="Correct balance" onPress={() => open({ name: 'correct', key: a.id })} /></Row></Card>)}</>; break;
      case 'account': content = <AccountForm item={account} save={a => apply(d => ({ ...d, accounts: replace(d.accounts, a) }), back)} />; break;
      case 'correct': content = account && <><Section>{account.name}</Section><AmountForm label={account.kind === 'Cash' ? 'How much cash do you have now? (₹)' : 'Actual balance (₹)'} initial={balance(data, account)} correction save={(amount, reason) => apply(d => {
        const current = d.accounts.find(a => a.id === account.id);
        if (!current) return d;
        const delta = amount - balance(d, current);
        const adjustment: Entry = { id: id(), kind: 'Adjustment', category: current.kind + ' corrected', amount: delta, account: current.id, mode: current.kind, date: day(), note: reason };
        return { ...d, settings: { ...d.settings, cashCheck: current.kind === 'Cash' ? day() : d.settings.cashCheck }, entries: delta ? [...d.entries, adjustment] : d.entries };
      }, () => { back(); flash('Balance corrected'); })} /></>; break;
      case 'summary': {
        const value = totals(data.entries.filter(e => e.date.startsWith(month)));
        content = <><MonthSelector value={month} set={setMonth} /><Card><MoneyTotals value={value} /><Muted>UPI spent: {money(value.upi)}</Muted></Card><Section>Money out by category</Section>{Object.entries(value.categories).sort((a, b) => b[1] - a[1]).map(([label, cents]) => <Card key={label}><View style={s.inline}><Txt>{label}</Txt><Txt bold>{money(cents)}</Txt></View><View style={{ height: 8, borderRadius: 10, backgroundColor: colors.tint }}><View style={{ width: `${(cents / value.out) * 100}%`, height: 8, borderRadius: 10, backgroundColor: colors.green }} /></View></Card>)}</>; break;
      }
      case 'categories': content = <CategoryForm data={data} save={(kind, values, from, to) => apply(d => ({ ...d, categories: { ...d.categories, [kind]: values }, entries: to ? d.entries.map(e => e.kind === kind && e.category === from && !e.bill ? { ...e, category: to } : e) : d.entries }))} />; break;
      case 'backup': content = backupOptions; break;
      case 'lock': content = <LockForm hasPin={hasPin} fingerprint={fingerprint} onChange={(pin, bio) => { setHasPin(pin); setFingerprint(bio); if (setup === 4) back(); flash('Lock settings saved'); }} />; break;
      case 'settings': content = <>
        <Card><Section>Appearance</Section>
          <Choices values={['System', 'Light', 'Dark']} value={appearance === 'dark' ? 'Dark' : appearance === 'light' ? 'Light' : 'System'}
            set={value => setSettings({ theme: value === 'Dark' ? 'dark' : value === 'Light' ? 'light' : 'system' })} />
          <Muted>System follows your phone’s display setting.</Muted>
        </Card>
        <Card><Section>Reminders and display</Section>
          <DateField label="Bill reminder time" time value={data.settings.time} set={v => setSettings({ time: v })} />
          <Choices values={['Default text', 'Larger text']} value={data.settings.large ? 'Larger text' : 'Default text'} set={v => setSettings({ large: v === 'Larger text' })} />
        </Card>
        <Card><Section>Privacy and backup</Section>
          <Button label="App lock" icon="lock" onPress={() => open({ name: 'lock' })} />
          <Button label="Backup and restore" onPress={() => open({ name: 'backup' })} />
          <Button label="Phone settings" icon="settings" onPress={openPhoneSettings} />
        </Card>
        <Muted>BillSaathi {Constants.expoConfig?.version}</Muted>
      </>; break;
    }
    let title = headings[screen.name];
    if (screen.name === 'bill') title = bill?.name ?? title;
    if (screen.name === 'billForm') title = selectedBill ? 'Edit bill' : 'Add bill';
    if (screen.name === 'note') title = note ? 'Edit note' : 'Add note';
    if (screen.name === 'entryForm') title = entry ? 'Edit money' : 'Add money';
    body = <><Button label="Back" icon="back" onPress={back} /><PageHeader title={title} />{content}</>;
  } else if (setup < 6) {
    body = <SetupPage step={setup} data={data} allowed={allowed} hasLock={hasPin || fingerprint}
      backupOptions={backupOptions} open={open} onContinue={advance} onAllow={() => permit(true)} onPhoneSettings={openPhoneSettings} />;
  } else {
    switch (tab) {
      case 'Home': {
        const reminderMessage = !allowed ? 'Notifications are off. Turn them on to get reminders.' :
          reminderError ? 'Reminders could not be scheduled. Check Alarms & reminders in phone settings.' : undefined;
        body = <HomePage data={data} today={today} reminderMessage={reminderMessage} overdue={overdue} week={week}
          paidCount={paid.length} paidTotal={paidTotal} monthTotals={monthTotals} cashCheckId={cashCheck ? cash[0].id : undefined}
          needsBackup={needsBackup} renderBill={billCard} open={open} onKhata={() => switchTab('Khata')}
          onPhoneSettings={openPhoneSettings} onSkipCash={() => setSettings({ cashCheck: today })} onBackup={backupNow} />;
        break;
      }
      case 'Bills':
        body = <BillsPage overdue={overdue} week={week} upcoming={due.filter(i => status(i, today) === 'Upcoming')} paid={paid}
          skipped={data.instances.filter(i => i.state === 'Skipped')} bills={data.bills} renderBill={billCard}
          onEdit={b => open({ name: 'billForm', key: b.id })}
          onResume={b => apply(d => ({ ...d, bills: replace(d.bills, { ...b, active: true }) }))} />;
        break;
      case 'Khata':
        body = <KhataPage data={data} today={today} filters={filters} onFilters={patch => setFilters(old => ({ ...old, ...patch }))}
          monthTotals={monthTotals} todayTotals={todayTotals} open={open} />;
        break;
      case 'Notes':
        body = <NotesPage notes={data.notes} query={noteQuery} onQuery={setNoteQuery}
          onAdd={() => open({ name: 'note' })} onOpen={key => open({ name: 'note', key })} />;
        break;
    }
  }
  const showTabs = loaded && !locked && setup >= 6 && !screen;
  const header = showTabs && tab === 'Bills' ? <BillsHeader onAdd={() => open({ name: 'billForm' })} /> : undefined;
  const pageKey = !loaded ? 'loading' : locked ? 'lock' :
    screen ? screen.name + ':' + (screen.key ?? screen.template ?? '') : setup < 6 ? 'setup:' + setup : tab;
  const notice = undo && !locked ? {
    message: undo.message,
    onUndo: undo.update ? () => { apply(undo.update!); setUndo(undefined); } : undefined,
  } : undefined;
  return <ThemeContext.Provider value={theme}>
    <Large.Provider value={data.settings.large}>
      <ScreenLayout key={pageKey} pageKey={pageKey} header={header}
        dock={showTabs ? { active: tab, onTab: switchTab } : undefined} notice={notice}>
        {body}
      </ScreenLayout>
    </Large.Provider>
  </ThemeContext.Provider>;
}

function recurrenceChangedFrom(old: Bill | undefined, bill: Bill) {
  return !!old && (old.first !== bill.first || old.days !== bill.days || old.cycle !== bill.cycle);
}

export default function App() {
  return <SafeAreaProvider><AppContent /></SafeAreaProvider>;
}
