import { requireOptionalNativeModule } from 'expo';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { addDays, cycles, day, validDate, setupDone, type Data } from '../utils/model';

type AndroidModule = {
  addListener(event: 'onReminderResponse', listener: () => void): { remove(): void };
  publish(plan: string): Promise<void>;
  exactAllowed(): Promise<boolean>;
  openExactSettings(): Promise<void>;
  pendingResponse(): Promise<string | null>;
  clearResponse(id: string): Promise<void>;
};
const native = Platform.OS === 'android' ? requireOptionalNativeModule<AndroidModule>('BillSaathiReminders') : null;
let legacyCancelled = false;

export type ReminderResponse = { id: string; action: string; bill?: string; note?: string; backup?: boolean; source: 'native' | 'expo' };

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

export async function publishNativeReminders(data: Data) {
  if (!native) return false;
  const exceptions = new Map<string, { due: string; adjustedDue?: string; closed: boolean; amount: number; snooze?: string }[]>();
  const active = data.bills.filter(bill => bill.active);
  const expectedAmounts = new Map(active.map(bill => [bill.id, bill.amount]));
  for (const cycle of data.instances) {
    const amount = expectedAmounts.get(cycle.bill);
    const anchor = cycle.id.slice(-10);
    const adjustedDue = cycle.id === cycle.bill + ':' + anchor && validDate(anchor) && anchor !== cycle.due ? cycle.due : undefined;
    if (amount === undefined || (!adjustedDue && !cycle.state && !cycle.snooze && cycle.amount === amount)) continue;
    const list = exceptions.get(cycle.bill) ?? [];
    list.push({ due: adjustedDue ? anchor : cycle.due, adjustedDue, closed: !!cycle.state, amount: cycle.amount, snooze: cycle.snooze });
    exceptions.set(cycle.bill, list);
  }
  await native.publish(JSON.stringify({
    version: 1,
    time: minutes(data.settings.time),
    backup: data.settings.setup >= setupDone ? addDays(data.settings.backup ?? data.settings.setupDate ?? day(), 30) : undefined,
    bills: active.map(bill => ({
      id: bill.id, name: bill.name, kind: bill.kind, autoPay: bill.autopay, first: bill.first, amount: bill.amount,
      months: cycles[bill.cycle], days: bill.cycle === 'Custom days' ? bill.days : 0, offsets: bill.offsets,
      exceptions: exceptions.get(bill.id) ?? [],
    })),
    notes: data.notes.flatMap(note => !note.reminder ? [] : [{
      id: note.id, title: note.title || 'Your reminder', body: note.body || 'Open your note.', repeat: note.repeat,
      first: note.reminder.slice(0, 10), time: minutes(note.reminder.slice(11)),
    }]),
  }));
  if (!legacyCancelled) {
    await Notifications.cancelAllScheduledNotificationsAsync();
    legacyCancelled = true;
  }
  return true;
}

export async function exactReminderAccess() { return native?.exactAllowed(); }
export async function openExactReminderSettings() { await native?.openExactSettings(); }

function fromExpo(response: Notifications.NotificationResponse): ReminderResponse {
  const { request, date } = response.notification;
  const payload = request.content.data ?? {};
  return {
    source: 'expo', id: [request.identifier, date, response.actionIdentifier].join(':'), action: response.actionIdentifier,
    bill: typeof payload.bill === 'string' ? payload.bill : undefined,
    note: typeof payload.note === 'string' ? payload.note : undefined,
    backup: !!payload.settings,
  };
}
async function fromNative(): Promise<ReminderResponse | undefined> {
  const raw = await native?.pendingResponse();
  if (!raw) return;
  const { id, action, kind, target } = JSON.parse(raw);
  return { id, action, source: 'native', bill: kind === 'bill' ? target : undefined,
    note: kind === 'note' ? target : undefined, backup: kind === 'backup' };
}
export async function lastReminderResponse() {
  const response = await fromNative();
  if (response) return response;
  const old = Notifications.getLastNotificationResponse();
  return old ? fromExpo(old) : undefined;
}
export function listenForReminderResponse(onResponse: (response: ReminderResponse) => void, onError: (error: unknown) => void) {
  const expoSub = Notifications.addNotificationResponseReceivedListener(response => onResponse(fromExpo(response)));
  const nativeSub = native?.addListener('onReminderResponse', () => {
    void fromNative().then(response => { if (response) onResponse(response); }).catch(onError);
  });
  return () => { expoSub.remove(); nativeSub?.remove(); };
}
export async function clearReminderResponse(response: ReminderResponse) {
  if (response.source === 'native') await native?.clearResponse(response.id);
  else Notifications.clearLastNotificationResponse();
}
