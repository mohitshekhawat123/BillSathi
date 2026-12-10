import * as SQLite from 'expo-sqlite';
import * as Notifications from 'expo-notifications';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { File, Directory, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { addDays, at, day, daysBetween, empty, id, isBackupData, money, reminderDay, type Data } from '../utils/model';

const connection = async () => {
  const db = await SQLite.openDatabaseAsync('billsaathi.db');
  await db.execAsync('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);');
  return db;
};
let database: ReturnType<typeof connection> | undefined;
const db = () => database ??= connection().catch(error => { database = undefined; throw error; });
export async function loadData(): Promise<Data> {
  const row = await (await db()).getFirstAsync<{ data: string }>('SELECT data FROM app_state WHERE id = 1');
  return row ? JSON.parse(row.data) : empty;
}
export async function saveData(data: Data) {
  await (await db()).runAsync('INSERT OR REPLACE INTO app_state (id, data) VALUES (1, ?)', JSON.stringify(data));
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
const attachments = (data: Data) => new Set([...data.entries.map(e => e.photo), ...data.instances.map(i => i.receipt), ...data.notes.flatMap(n => [n.photo, n.voice])].filter((s): s is string => !!s));
export async function exportBackup(data: Data, onReady: (size: number) => void) {
  const files: Record<string, string> = {};
  for (const name of attachments(data)) files[name] = await mediaFile(name).base64();
  const file = new File(Paths.cache, 'BillSaathi-' + day() + '.json');
  file.write(JSON.stringify({ format: 'BillSaathi', version: 1, data, files }));
  onReady(file.size);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save or share your backup' });
}
export async function importBackup(): Promise<Data | undefined> {
  const result = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
  if (result.canceled) return;
  const backup = JSON.parse(await new File(result.assets[0].uri).text());
  if (backup?.format !== 'BillSaathi' || backup.version !== 1) throw new Error('Choose a BillSaathi backup file.');
  const data: unknown = backup.data;
  if (!isBackupData(data)) throw new Error('This backup is damaged.');
  const attachmentsToRestore = [...attachments(data)];
  if (attachmentsToRestore.some(name => typeof backup.files?.[name] !== 'string')) throw new Error('An attachment is missing or damaged.');
  const names = new Map<string, string>();
  for (const name of attachmentsToRestore) {
    const replacement = id() + '.' + name.split('.').pop();
    media.create({ idempotent: true });
    mediaFile(replacement).write(backup.files[name], { encoding: 'base64' });
    names.set(name, replacement);
  }
  const renamed = (name?: string) => name ? names.get(name) : undefined;
  return { ...data, entries: data.entries.map(e => ({ ...e, photo: renamed(e.photo) })), instances: data.instances.map(i => ({ ...i, receipt: renamed(i.receipt) })), notes: data.notes.map(n => ({ ...n, photo: renamed(n.photo), voice: renamed(n.voice) })) };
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
      const automatic = bill.autopay && !i.manualOnly;
      if (!automatic && i === unresolved[0] && i.due < today && (!i.snooze || i.snooze <= today)) {
        pending.set(i.id + ':overdue', {
          trigger: { type: types.DAILY, hour: billHour, minute: billMinute, channelId },
          content: { title: bill.name, body: bill.kind === 'Prepaid' ? 'Your plan has ended. Recharge needed.' : money(i.amount) + ' is overdue.', data: { bill: i.id }, categoryIdentifier: 'bill' },
        });
        continue;
      }
      if (!automatic && i === unresolved[0]) {
        for (let date = i.due < today ? today : i.due; date <= horizon; date = addDays(date, 1)) days.add(date);
      }
      if (i.snooze) days.add(i.snooze);
      for (const date of days) {
        if (date < today || (i.snooze && date < i.snooze)) continue;
        const left = daysBetween(date, i.due);
        const when = left === 0 ? 'today' : left === 1 ? 'tomorrow' : left > 0 ? 'in ' + left + ' days' : 'overdue by ' + -left + ' days';
        const body = automatic ? 'Auto-pay on ' + i.due + '. Keep your balance ready.' :
          bill.kind === 'Prepaid' ? (left < 0 ? 'Your plan has ended.' : 'Your plan ends ' + when + '.') + ' Recharge needed.' :
          money(i.amount) + (left < 0 ? ' ' : ' due ') + when + '.';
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
  const backupDue = firstBackupDue < today ? addDays(firstBackupDue, 7 * Math.ceil(daysBetween(firstBackupDue, today) / 7)) : firstBackupDue;
  if (data.settings.setup >= 6) add('backup:' + backupDue, at(backupDue, data.settings.time), { title: 'Back up BillSaathi', body: 'Save a copy of your bills, money and notes.', data: { settings: true } });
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
