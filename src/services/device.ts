import * as SQLite from 'expo-sqlite';
import * as Notifications from 'expo-notifications';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { File, Directory, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { addDays, at, backupAttachments, backupVersion, day, daysBetween, empty, id, isBackupData, migrateLegacyData, money, readBackup, reminderDay, setupDone, type Data } from '../utils/model';
import { publishNativeReminders } from './nativeReminders';

const connection = async () => {
  const db = await SQLite.openDatabaseAsync('billsaathi.db');
  await db.execAsync(`PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS app_state_v2 (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);`);
  return db;
};
let database: ReturnType<typeof connection> | undefined;
const db = () => database ??= connection().catch(error => { database = undefined; throw error; });
export async function loadData(): Promise<Data> {
  const database = await db();
  let result = empty;
  await database.withExclusiveTransactionAsync(async tx => {
    const row = await tx.getFirstAsync<{ data: string }>('SELECT data FROM app_state_v2 WHERE id = 1');
    if (row) {
      const value: unknown = JSON.parse(row.data);
      if (!isBackupData(value)) throw new Error('Could not read your saved bills and notes.');
      result = value;
      return;
    }
    const legacyTable = await tx.getFirstAsync("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'app_state'");
    if (!legacyTable) return;
    const legacy = await tx.getFirstAsync<{ data: string }>('SELECT data FROM app_state WHERE id = 1');
    if (!legacy) return;
    result = migrateLegacyData(JSON.parse(legacy.data));
    await tx.runAsync('INSERT INTO app_state_v2 (id, data) VALUES (1, ?)', JSON.stringify(result));
  });
  return result;
}
export async function saveData(data: Data) {
  await (await db()).runAsync('INSERT OR REPLACE INTO app_state_v2 (id, data) VALUES (1, ?)', JSON.stringify(data));
}
const media = new Directory(Paths.document, 'media');
export const mediaFile = (name: string) => new File(media, name);
export function keepMedia(uri: string, extension: string) {
  media.create({ idempotent: true });
  const name = id() + '.' + extension;
  new File(uri).copy(mediaFile(name));
  return name;
}
export async function pickPhoto(camera: boolean) {
  if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error('Allow camera access in your phone settings.');
  const result = camera ? await ImagePicker.launchCameraAsync({ quality: 0.8 }) : await ImagePicker.launchImageLibraryAsync({ quality: 0.8 });
  if (result.canceled) return undefined;
  const asset = result.assets[0];
  const actions = Math.max(asset.width, asset.height) > 1600 ? [{ resize: asset.width > asset.height ? { width: 1600 } : { height: 1600 } }] : [];
  const compressed = await manipulateAsync(asset.uri, actions, { compress: 0.75, format: SaveFormat.JPEG });
  return keepMedia(compressed.uri, 'jpg');
}
export async function exportBackup(data: Data, onReady: (size: number) => void) {
  const files: Record<string, string> = {};
  for (const name of backupAttachments(data)) files[name] = await mediaFile(name).base64();
  const file = new File(Paths.cache, 'BillSaathi-' + day() + '.json');
  file.write(JSON.stringify({ format: 'BillSaathi', version: backupVersion, data, files }));
  onReady(file.size);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save or share your backup' });
}
export async function importBackup(): Promise<Data | undefined> {
  const result = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
  if (result.canceled) return;
  const { data, files } = readBackup(JSON.parse(await new File(result.assets[0].uri).text()));
  const names = new Map<string, string>();
  for (const [name, content] of Object.entries(files)) {
    const replacement = id() + '.' + name.split('.').pop();
    media.create({ idempotent: true });
    mediaFile(replacement).write(content, { encoding: 'base64' });
    names.set(name, replacement);
  }
  const renamed = (name?: string) => name ? names.get(name) : undefined;
  return { ...data, instances: data.instances.map(i => i.payment ? { ...i, payment: { ...i.payment, receipt: renamed(i.payment.receipt) } } : i),
    notes: data.notes.map(n => ({ ...n, photo: renamed(n.photo), voice: renamed(n.voice) })) };
}

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
const channelId = 'reminders';
export async function notificationSetup(request = false) {
  await Notifications.setNotificationChannelAsync(channelId, { name: 'Bill and note reminders', importance: Notifications.AndroidImportance.HIGH });
  await Notifications.setNotificationCategoryAsync('bill', [
    { identifier: 'paid', buttonTitle: 'Paid', options: { opensAppToForeground: true } },
    { identifier: 'snooze', buttonTitle: 'Remind Tomorrow', options: { opensAppToForeground: true } },
  ]);
  return (request ? await Notifications.requestPermissionsAsync() : await Notifications.getPermissionsAsync()).granted;
}
export async function schedule(data: Data) {
  if (await publishNativeReminders(data)) return;
  if (!(await notificationSetup())) return;
  const today = day();
  const horizon = addDays(today, 90);
  const types = Notifications.SchedulableTriggerInputTypes;
  const pending = new Map<string, { trigger: Notifications.SchedulableNotificationTriggerInput; content: Notifications.NotificationContentInput }>();
  function add(key: string, date: Date, content: Notifications.NotificationContentInput) {
    if (+date > Date.now()) pending.set(key, { trigger: { type: types.DATE, date, channelId }, content });
  }
  const [billHour, billMinute] = data.settings.time.split(':').map(Number);
  for (const bill of data.bills.filter(b => b.active)) {
    const unresolved = data.instances.filter(i => i.bill === bill.id && !i.state).sort((a, b) => a.due.localeCompare(b.due));
    for (const i of unresolved) {
      const days = new Set(bill.offsets.map(offset => addDays(i.due, -offset)));
      if (bill.autopay) days.add(i.due);
      if (i === unresolved[0] && i.due < today && (!i.snooze || i.snooze <= today)) {
        pending.set(i.id + ':overdue', {
          trigger: { type: types.DAILY, hour: billHour, minute: billMinute, channelId },
          content: { title: bill.name, body: billReminder(bill.kind, bill.autopay, i.amount, i.due, daysBetween(today, i.due)), data: { bill: i.id }, categoryIdentifier: 'bill' },
        });
        continue;
      }
      if (i === unresolved[0]) {
        for (let date = i.due < today ? today : i.due; date <= horizon; date = addDays(date, 1)) days.add(date);
      }
      if (i.snooze) days.add(i.snooze);
      for (const date of days) {
        if (date < today || (i.snooze && date < i.snooze)) continue;
        const left = daysBetween(date, i.due);
        const body = billReminder(bill.kind, bill.autopay, i.amount, i.due, left);
        add(i.id + ':' + date, at(date, data.settings.time), { title: bill.name, body, data: { bill: i.id }, categoryIdentifier: 'bill' });
      }
    }
  }
  for (const note of data.notes.filter(n => n.reminder)) {
    const first = at(note.reminder!.slice(0, 10), note.reminder!.slice(11));
    const time = { hour: first.getHours(), minute: first.getMinutes(), channelId };
    const content = { title: note.title || 'Your reminder', body: note.body || 'Open your note.', data: { note: note.id } };
    let repeated: Notifications.SchedulableNotificationTriggerInput | undefined;
    if (note.repeat === 'Daily') repeated = { type: types.DAILY, ...time };
    if (note.repeat === 'Weekly') repeated = { type: types.WEEKLY, weekday: first.getDay() + 1, ...time };
    if (note.repeat === 'Monthly' && first.getDate() <= 28) repeated = { type: types.MONTHLY, day: first.getDate(), ...time };
    if (note.repeat === 'Yearly' && !(first.getMonth() === 1 && first.getDate() === 29)) repeated = { type: types.YEARLY, day: first.getDate(), month: first.getMonth(), ...time };
    if (repeated) {
      const next = await Notifications.getNextTriggerDateAsync(repeated);
      if (next !== null && next >= +first) {
        pending.set('note:' + note.id + ':repeat', { trigger: repeated, content });
        continue;
      }
    }
    for (let n = 0; ; n++) {
      const date = reminderDay(note, n);
      if (date >= today) add('note:' + note.id + ':' + date, at(date, note.reminder!.slice(11)), content);
      if (note.repeat === 'Once' || date >= horizon) break;
    }
  }
  const firstBackupDue = addDays(data.settings.backup ?? data.settings.setupDate ?? today, 30);
  const nextBackup = firstBackupDue < today ? addDays(firstBackupDue, 7 * Math.ceil(daysBetween(firstBackupDue, today) / 7)) : firstBackupDue;
  const backupDue = +at(nextBackup, data.settings.time) <= Date.now() ? addDays(nextBackup, 7) : nextBackup;
  if (data.settings.setup >= setupDone) add('backup:' + backupDue, at(backupDue, data.settings.time), { title: 'Back up BillSaathi', body: 'Save a copy of your bills and notes.', data: { settings: true } });
  const current = await Notifications.getAllScheduledNotificationsAsync();
  for (const item of current) {
    const expected = pending.get(item.identifier);
    if (expected && item.content.data?.signature === JSON.stringify(expected)) pending.delete(item.identifier);
    else await Notifications.cancelScheduledNotificationAsync(item.identifier);
  }
  for (const [identifier, request] of pending) {
    await Notifications.scheduleNotificationAsync({ identifier, content: { ...request.content, data: { ...request.content.data, signature: JSON.stringify(request) } }, trigger: request.trigger });
  }
}

function billReminder(kind: Data['bills'][number]['kind'], autoPay: boolean, amount: number, due: string, left: number) {
  if (autoPay) {
    if (left === 0) return 'Auto-pay due today. Keep balance ready.';
    if (left > 0) return 'Auto-pay on ' + due + '. Keep balance ready.';
    return 'Check whether the auto-pay went through.';
  }
  const when = left === 0 ? 'today' : left === 1 ? 'tomorrow' : 'in ' + left + ' days';
  if (kind === 'Prepaid') return left < 0 ? 'Your plan has ended. Recharge needed.' : 'Your plan ends ' + when + '. Recharge needed.';
  return money(amount) + (left < 0 ? ' is overdue.' : ' due ' + when + '.');
}
