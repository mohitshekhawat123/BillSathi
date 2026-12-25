import { OnlineSetup } from './src/components/BillLookup';
import { configured } from './src/services/billApi';
import { DesignIcon } from './src/icons/DesignIcon';
import { IconButton, Row, Txt, ActionRow, Group } from './src/components/ui';
import { useFonts, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans';
import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, AppState, BackHandler, Linking, Pressable, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';
import Constants from 'expo-constants';
import { loadData, saveData, schedule, notificationSetup, exportBackup, importBackup } from './src/services/device';
import { clearReminderResponse, exactReminderAccess, lastReminderResponse, listenForReminderResponse, openExactReminderSettings, type ReminderResponse } from './src/services/nativeReminders';
import { BillCard } from './src/components/BillCard';
import { DateField } from './src/components/FormFields';

import { ScreenLayout } from './src/components/ScreenLayout';
import { Button, Card, Choices, Field, IconTile, Large, Muted, Title } from './src/components/ui';
import { ThemeContext, useAppTheme } from './src/components/theme';
import { BillDetailsPage } from './src/pages/BillDetailsPage';

import { BillsPage } from './src/pages/BillsPage';
import { HomePage } from './src/pages/HomePage';

import { NotesPage } from './src/pages/NotesPage';
import { Delivery, SetupPage } from './src/pages/SetupPage';
import { BillForm } from './src/pages/forms/BillForm';

import { PaymentForm } from './src/pages/forms/PaymentForm';
import { NoteForm } from './src/pages/forms/NoteForm';
import { AmountForm, LockForm, pinKey, biometricKey } from './src/pages/forms/SettingsForms';
import { report } from './src/utils/errors';
import { dateLabel } from './src/utils/format';
import { applyQuote, addDays, day, daysBetween, empty, recordPayment, refresh, reminderInstance, replace, setBillSkipped, setupDone, status, unpay, validPaymentLink, type Bill, type Data, type Instance } from './src/utils/model';
import type { Screen, Tab } from './src/utils/navigation';

type Mutation = (d: Data) => Data;
const headings: Record<Screen['name'], string> = {
  add: 'What would you like to add?', settings: 'Settings', bill: 'Bill details', billForm: 'Bill details',
  paid: 'Mark as paid', amount: 'Change this bill amount', note: 'Note', backup: 'Backup and restore', lock: 'App lock',
};
function AppContent() {
  const [data, showData] = useState<Data>(empty);
  const appearance = data.settings.theme ?? 'system';
  const theme = useAppTheme(appearance);
  const latest = useRef(empty);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const reminders = useRef<Promise<unknown>>(Promise.resolve());
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [allowed, setAllowed] = useState(false);
  const [exactAccess, setExactAccess] = useState<boolean>();
  const [reminderError, setReminderError] = useState(false);
  const [tab, setTab] = useState<Tab>('Home');
  const [stack, setStack] = useState<Screen[]>([]);
  const screen = stack.at(-1);
  const open = (value: Screen) => setStack(old => [...old, value]);
  const back = () => setStack(old => old.slice(0, -1));
  const close = () => setStack([]);
  const [today, setToday] = useState(day());
  const [searchBills, setSearchBills] = useState(false);
  const [noteQuery, setNoteQuery] = useState('');
  const [undo, setUndo] = useState<{ message: string; update?: Mutation }>();
  const [locked, setLocked] = useState(true);
  const [hasPin, setHasPin] = useState(false);
  const [fingerprint, setFingerprint] = useState(false);
  const [pass, setPass] = useState('');
  const [pending, setPending] = useState<ReminderResponse>();
  const handled = useRef<string | undefined>(undefined);

  function sync(value: Data) {
    reminders.current = reminders.current.then(() => schedule(value)).then(() => setReminderError(false)).catch(() => setReminderError(true));
    return reminders.current;
  }
  function commit(update: Mutation) {
    const task = queue.current.then(async () => {
      const before = latest.current;
      const result = refresh(update(before));
      if (JSON.stringify(before) !== JSON.stringify(result)) await saveData(result);
      latest.current = result;
      showData(result);
      await sync(result);
    });
    queue.current = task.catch(() => {});
    return task;
  }
  function apply(update: Mutation, after?: () => void) {
    void commit(update).then(after).catch(report);
  }
  function flash(message: string, update?: Mutation) { setUndo({ message, update }); }
  function permit(request = false) {
    void Promise.all([notificationSetup(request), exactReminderAccess()]).then(([value, exact]) => {
      setAllowed(value);
      setExactAccess(exact);
      if (value) sync(latest.current);
    }).catch(report);
  }
  function unlock() { setLocked(false); setPass(''); }

  useEffect(() => {
    let active = true;
    let ready = false;
    void Promise.all([loadData(), SecureStore.getItemAsync(pinKey), SecureStore.getItemAsync(biometricKey)]).then(async ([saved, pin, bio]) => {
      if (!active) return;
      latest.current = saved;
      await commit(d => d);
      if (!active) return;
      ready = true;
      setHasPin(!!pin);
      setFingerprint(bio === 'yes');
      if (!pin && bio !== 'yes') unlock();
      setLoaded(true);
      permit();
      const response = await lastReminderResponse();
      if (response) setPending(response);
    }).catch(() => { if (active) setLoadError(true); });
    const unsubscribe = listenForReminderResponse(setPending, report);
    const state = AppState.addEventListener('change', visibility => {
      if (visibility === 'active' && active && ready) {
        setToday(day());
        if (latest.current.settings.setup >= 2) permit();
        apply(d => d);
      }
    });
    return () => { active = false; unsubscribe(); state.remove(); };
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
    const token = pending.id;
    if (handled.current === token) return;
    handled.current = token;
    void clearReminderResponse(pending).catch(report);
    if (pending.bill) {
      const key = pending.bill;
      const instance = reminderInstance(latest.current, key);
      if (!instance) return;
      if (pending.action === 'snooze' && !instance.state) {
        apply(d => {
          const current = reminderInstance(d, key);
          return current && !current.state ? {
            ...d, instances: replace(d.instances, { ...current, snooze: addDays(day(), 1) }),
          } : d;
        }, () => flash('Reminder moved to tomorrow'));
      } else {
        const openInstance = () => {
          const current = latest.current.instances.find(i => i.id === key);
          if (current) setStack([{ name: pending.action === 'paid' && !current.state ? 'paid' : 'bill', key }]);
        };
        if (latest.current.instances.some(i => i.id === key)) openInstance();
        else apply(d => {
          const current = reminderInstance(d, key);
          return current ? { ...d, instances: replace(d.instances, current) } : d;
        }, openInstance);
      }
    } else if (pending.note) setStack([{ name: 'note', key: pending.note }]);
    else if (pending.backup) setStack([{ name: 'backup' }]);
  }, [loaded, locked, pending]);

  useEffect(() => {
    if (screen?.name === 'note' && !locked) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (!screen) return false; back(); return true; });
    return () => sub.remove();
  }, [screen, locked]);
  useEffect(() => {
    if (!undo) return;
    const timeout = setTimeout(() => setUndo(undefined), 8500);
    return () => clearTimeout(timeout);
  }, [undo]);

  const setSettings = (patch: Partial<Data['settings']>) => apply(d => ({ ...d, settings: { ...d.settings, ...patch } }));
  const switchTab = (next: Tab) => {
    setTab(next);
    setSearchBills(false);
    setNoteQuery('');
    close();
  };
  const openPhoneSettings = () => void Linking.openSettings().catch(report);
  const openAlarmSettings = () => void openExactReminderSettings().catch(report);
  const billOf = (i: Instance) => data.bills.find(b => b.id === i.bill);
  const due = [...data.instances].filter(i => !i.state && billOf(i)?.active).sort((a, b) => a.due.localeCompare(b.due));
  const paid = data.instances.filter(i => i.state === 'Paid' && i.payment?.date.startsWith(today.slice(0, 7)));
  const paidTotal = paid.reduce((sum, i) => sum + (i.payment?.amount ?? 0), 0);
  const week = due.filter(i => ['Due today', 'Due soon'].includes(status(i, today)));
  const overdue = due.filter(i => status(i, today) === 'Overdue');
  const needsBackup = daysBetween(data.settings.backup ?? data.settings.setupDate ?? today, today) >= 30;
  const selectedBill = screen?.name === 'billForm' ? data.bills.find(b => b.id === screen.key) : undefined;
  const instance = data.instances.find(i => i.id === screen?.key);
  const bill = instance && billOf(instance);
  const note = data.notes.find(n => n.id === screen?.key);

  function toggleSkip(i: Instance) {
    apply(d => setBillSkipped(d, i.id, true), () => {
      back();
      flash('Bill skipped', d => setBillSkipped(d, i.id, false));
    });
  }
  function saveBill(b: Bill, startLookup = false) {
    apply(d => {
      const old = d.bills.find(v => v.id === b.id);
      const recurrenceChanged = old && (old.first !== b.first || old.days !== b.days || old.cycle !== b.cycle);
      const instances = d.instances.filter(i => i.bill !== b.id || i.state || !recurrenceChanged).map(i => i.bill === b.id && !i.state && i.amount === old?.amount ? { ...i, amount: b.amount } : i);
      return { ...d, bills: replace(d.bills, b), instances };
    }, () => {
      if (setup <= 1 && screen?.name === 'billForm' && screen.template && stack.length === 1) advance();
      if (startLookup) {
        const current = latest.current.instances.find(i => i.bill === b.id && !i.state);
        if (current) return setStack([{ name: 'bill', key: current.id, startLookup: true }]);
      }
      if (recurrenceChangedFrom(selectedBill, b)) close();
      else back();
    });
  }
  function payLink(link: string) {
    if (!validPaymentLink(link)) return Alert.alert('Check the payment link');
    void Linking.openURL(link).catch(() => Alert.alert('Could not open the payment link'));
  }
  function billCard(i: Instance) {
    const b = billOf(i);
    if (!b) return null;
    return <BillCard key={i.id} instance={i} bill={b} today={today}
      amount={i.payment?.amount ?? i.amount}
      onDetails={() => open({ name: 'bill', key: i.id })}
      onPaid={() => open({ name: 'paid', key: i.id })}
      onPay={b.link ? () => payLink(b.link) : undefined} />;
  }
  const setup = data.settings.setup;
  function advance() {
    setSettings({ setup: Math.max(setup, 1) + 1, ...(setup === setupDone - 1 ? { setupDate: today } : {}) });
  }
  function backupNow() {
    void exportBackup(latest.current, size => flash('Backup ready · ' + (size / 1024 / 1024).toFixed(2) + ' MB')).then(() => setSettings({ backup: day() })).catch(report);
  }
  const backupOptions = <><Muted>Last backup: {data.settings.backup ? dateLabel(data.settings.backup) : 'None yet'}</Muted>
    <Muted>The backup file contains readable household data. Keep it private.</Muted>
    <Button solid label="Back up now" onPress={backupNow} /><Button label="Restore from file" onPress={() => Alert.alert('Replace the data on this phone?', 'Restoring a backup replaces the current bills and notes.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Choose backup', onPress: () => void importBackup().then(restored => {
    if (restored) apply(() => restored, () => { close(); flash('Backup restored'); });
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
        <Button label="Add Note" icon="notes" onPress={() => open({ name: 'note' })} />
      </Card>; break;
      case 'billForm': content = <BillForm allowLookup={configured && setup >= setupDone} item={selectedBill} category={screen.template} save={saveBill} />; break;
      case 'paid':
      case 'bill': content = instance && bill && <><BillDetailsPage startLookup={screen.startLookup}
        onQuote={quote => apply(d => applyQuote(d, instance.id, quote), () => flash('Bill cycle updated'))}
        back={back} time={data.settings.time}
        onAuto={() => apply(d => ({ ...d, bills: replace(d.bills, { ...bill, autopay: !bill.autopay }) }))}
        bill={bill} instance={instance} instances={data.instances} today={today}
        onPay={bill.link ? () => payLink(bill.link) : undefined}
        onPaid={() => open({ name: 'paid', key: instance.id })}
        onAmount={() => open({ name: 'amount', key: instance.id })}
        onSnooze={() => apply(d => ({ ...d, instances: d.instances.map(i => i.id === instance.id ? { ...i, snooze: addDays(day(), 1) } : i) }), () => flash('Reminder moved to tomorrow'))}
        onSkip={() => toggleSkip(instance)}
        onUndoPayment={() => apply(d => unpay(d, instance.id), () => flash('Payment undone'))}
        onRestore={() => apply(d => setBillSkipped(d, instance.id, false))}
        onEdit={() => open({ name: 'billForm', key: bill.id })}
        onTogglePause={() => apply(d => ({ ...d, bills: replace(d.bills, { ...bill, active: !bill.active }) }))}
      />
      {screen.name === 'paid' && !instance.state && <PaymentForm close={back}
        description={[bill.name, bill.provider, 'due ' + dateLabel(instance.due)].filter(Boolean).join(' · ')}
        amount={instance.amount} save={payment => apply(d => recordPayment(d, instance.id, payment), () => {
          close();
          flash('Bill paid', d => unpay(d, instance.id));
        })} />}
      </>; break;
      case 'amount': content = instance && <AmountForm label="Bill amount (₹)" initial={instance.amount} save={amount => apply(d => ({ ...d, instances: d.instances.map(i => i.id === instance.id && !i.state ? { ...i, amount } : i) }), back)} />; break;
      case 'note': content = <NoteForm item={note} back={back}
        save={n => apply(d => ({ ...d, notes: replace(d.notes, n) }), () => { close(); flash('Note saved'); })}
        remove={note ? () => apply(d => ({ ...d, notes: d.notes.filter(n => n.id !== note.id) }), () => {
          close();
          flash('Note deleted', d => ({ ...d, notes: replace(d.notes, note) }));
        }) : undefined} />; break;
      case 'backup': content = <Card>{backupOptions}</Card>; break;
      case 'lock': content = <LockForm hasPin={hasPin} fingerprint={fingerprint} onChange={(pin, bio) => { setHasPin(pin); setFingerprint(bio); if (setup === 3) back(); flash('Lock settings saved'); }} />; break;
      case 'settings': content = <>
        <Muted>Appearance</Muted>
        <Card>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {([['system', 'System', '125SmartphoneIcon'], ['light', 'Light', '125SunIcon'], ['dark', 'Dark', '125MoonIcon']] as const).map(([value, label, icon]) =>
              <Pressable key={value} accessibilityRole="button" onPress={() => setSettings({ theme: value })} accessibilityState={{ selected: value === appearance }}
                style={{ flex: 1, borderRadius: 14, borderWidth: 1, paddingVertical: 10, paddingHorizontal: 3, alignItems: 'center', gap: 6,
                  backgroundColor: value === appearance ? theme.colors.tint : theme.colors.paper, borderColor: value === appearance ? theme.colors.accent : theme.colors.line }}>
                <DesignIcon asset={icon} stroke={value === appearance ? theme.colors.accent : theme.colors.ink} />
                <Txt size={13} bold>{label}</Txt>
              </Pressable>)}
          </View>
          <Muted>System follows your phone’s display setting.</Muted>
          <Choices values={['Default text', 'Larger text']} value={data.settings.large ? 'Larger text' : 'Default text'} set={v => setSettings({ large: v === 'Larger text' })} />
        </Card>
        <Muted>Reminders</Muted>
        <Card style={{ gap: 6 }}>
          <DateField label="Reminder time" time value={data.settings.time} set={v => setSettings({ time: v })} />
          <Muted>Edit reminder days in each bill’s options.</Muted>
        </Card>
        <Delivery allowed={allowed} exact={exactAccess} notify={() => permit(true)} alarm={openAlarmSettings} settings={openPhoneSettings} />
        <OnlineSetup />
        <Muted>Privacy and backup</Muted>
        <Group>
          <ActionRow label="App lock" detail={hasPin || fingerprint ? 'On' : 'Off'} icon="lock" onPress={() => open({ name: 'lock' })} />
          <ActionRow label="Backup and restore" icon="archive" onPress={() => open({ name: 'backup' })} />
          <ActionRow label="Phone settings" icon="settings" onPress={openPhoneSettings} />
        </Group>
        <Muted>BillSaathi {Constants.expoConfig?.version} · Notes and backups stay on this phone</Muted>
      </>; break;
    }
    let title = headings[screen.name];
    if (screen.name === 'bill') title = bill?.name ?? title;
    if (screen.name === 'billForm') title = selectedBill ? 'Edit bill' : 'Add bill';
    body = screen.name === 'bill' || screen.name === 'paid' || screen.name === 'note' ? content :
      <><Row><IconButton label="Back" icon="back" onPress={back} /><View style={{ flex: 1 }}><Txt size={20} bold>{title}</Txt></View></Row>{content}</>;
  } else if (setup < setupDone) {
    body = <SetupPage step={setup} data={data} allowed={allowed} hasLock={hasPin || fingerprint}
      exact={exactAccess} onBack={() => setSettings({ setup: setup - 1 })} onTime={time => setSettings({ time })}
      onPick={items => setStack([...items].reverse().map(template => ({ name: 'billForm', template })))}
      onDays={(from, offsets) => apply(d => ({ ...d, bills: d.bills.map(b => b.offsets.join() === from.join() ? { ...b, offsets } : b) }))}
      backupOptions={backupOptions} open={open} onContinue={advance} onAllow={() => permit(true)} onPhoneSettings={openPhoneSettings}
      onAlarmSettings={exactAccess === false ? openAlarmSettings : undefined} />;
  } else {
    switch (tab) {
      case 'Home': {
        const reminderMessage = !allowed ? 'Notifications are off. Turn them on to get reminders.' :
          reminderError ? 'Reminders could not be scheduled. Check Alarms & reminders in phone settings.' :
          exactAccess === false ? 'Reminders may be late. Allow Alarms & reminders to get them on time.' : undefined;
        body = <HomePage showBills={search => { switchTab('Bills'); setSearchBills(search); }} data={data} today={today} reminderMessage={reminderMessage} overdue={overdue} week={week}
          paidCount={paid.length} paidTotal={paidTotal}
          needsBackup={needsBackup} renderBill={billCard} open={open}
          onPhoneSettings={allowed && exactAccess === false ? openAlarmSettings : openPhoneSettings} onBackup={backupNow} />;
        break;
      }
      case 'Bills':
        body = <BillsPage search={searchBills} overdue={overdue} week={week} upcoming={due.filter(i => status(i, today) === 'Upcoming')} paid={paid}
          skipped={data.instances.filter(i => i.state === 'Skipped')} bills={data.bills} renderBill={billCard}
          onEdit={b => open({ name: 'billForm', key: b.id })}
          onResume={b => apply(d => ({ ...d, bills: replace(d.bills, { ...b, active: true }) }))} />;
        break;
      case 'Notes':
        body = <NotesPage today={today} notes={data.notes} query={noteQuery} onQuery={setNoteQuery}
          onOpen={key => open({ name: 'note', key })} />;
        break;
    }
  }
  const showTabs = loaded && !locked && setup >= setupDone && !screen;
  const pageKey = !loaded ? 'loading' : locked ? 'lock' :
    screen ? screen.name + ':' + (screen.key ?? screen.template ?? '') : setup < setupDone ? 'setup:' + setup : tab;
  const notice = undo && !locked ? {
    message: undo.message,
    onUndo: undo.update ? () => { apply(undo.update!); setUndo(undefined); } : undefined,
  } : undefined;
  return <ThemeContext.Provider value={theme}>
    <Large.Provider value={data.settings.large}>
      <ScreenLayout key={pageKey} editor={loaded && !locked && screen?.name === 'note'} footer={!locked && loaded && screen?.name === 'bill' && bill && instance && !instance.state ? <>
        {!!bill.link && <Muted>After paying, come back and tap Mark as paid.</Muted>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}><Button label="Mark as paid" icon="check" solid={!bill.link} onPress={() => open({ name: 'paid', key: instance.id })} /></View>
          {!!bill.link && <View style={{ flex: 1 }}><Button label="Pay now" solid icon="external" onPress={() => payLink(bill.link)} /></View>}
        </View>
      </> : undefined}
        dock={showTabs ? { active: tab, onTab: switchTab, addNote: () => open({ name: 'note' }), addBill: () => open({ name: 'billForm' }) } : undefined} notice={notice}>
        {body}
      </ScreenLayout>
    </Large.Provider>
  </ThemeContext.Provider>;
}

function recurrenceChangedFrom(old: Bill | undefined, bill: Bill) {
  return !!old && (old.first !== bill.first || old.days !== bill.days || old.cycle !== bill.cycle);
}

export default function App() {
  const [ready, error] = useFonts({ Jakarta: PlusJakartaSans_500Medium, JakartaSemi: PlusJakartaSans_600SemiBold,
    JakartaBold: PlusJakartaSans_700Bold, JakartaExtra: PlusJakartaSans_800ExtraBold });
  if (!ready && !error) return null;
  return <SafeAreaProvider><AppContent /></SafeAreaProvider>;
}
