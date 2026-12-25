export const paymentModes = ['Cash', 'UPI', 'Bank', 'Card'] as const;
export type Mode = typeof paymentModes[number];
export type Payment = { amount: number; date: string; mode?: Mode; receipt?: string };
export type Bill = { id: string; name: string; category: string; kind: 'Linked' | 'Manual' | 'Prepaid'; provider: string; consumer: string; amount: number; fixed: boolean; first: string; cycle: string; days: number; offsets: number[]; autopay: boolean; link: string; note: string; active: boolean };
export type Instance = { id: string; bill: string; due: string; amount: number; state?: 'Paid' | 'Skipped'; snooze?: string; payment?: Payment; legacyAssumed?: true };
export type Repeat = 'Once' | 'Daily' | 'Weekly' | 'Monthly' | 'Yearly';
export type Note = { id: string; title: string; body: string; photo?: string; voice?: string; pinned: boolean; date: string; reminder?: string; repeat: Repeat };
export type ThemePreference = 'system' | 'light' | 'dark';
export type Data = { bills: Bill[]; instances: Instance[]; notes: Note[]; settings: { setup: number; time: string; large: boolean; theme?: ThemePreference; backup?: string; setupDate?: string } };
export const setupDone = 5;
export const backupVersion = 2;
export const empty: Data = {
  bills: [], instances: [], notes: [],
  settings: { setup: 0, time: '09:00', large: false },
};
export const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 11);
const pad = (n: number) => String(n).padStart(2, '0');
export const day = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const at = (date: string, time = '00:00') => new Date(date + 'T' + time + ':00');
export const addDays = (date: string, n: number) => {
  const d = at(date);
  d.setDate(d.getDate() + n);
  return day(d);
};
export const addMonths = (date: string, n: number) => {
  const d = at(date);
  const month = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  month.setDate(Math.min(d.getDate(), last));
  return day(month);
};
export const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86400000;
export const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && day(at(value)) === value;
export const validTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
export const money = (amount: number) => '₹' + (amount / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const amountOf = (s: string) => /^-?(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(s.trim()) && Math.abs(Number(s)) <= 1e10 ? Math.round(Number(s) * 100) : NaN;
export function status(i: Instance, today = day()) {
  if (i.state) return i.state;
  const days = daysBetween(today, i.due);
  if (days < 0) return 'Overdue';
  if (days === 0) return 'Due today';
  if (days <= 7) return 'Due soon';
  return 'Upcoming';
}
export const cycles: Record<string, number> = { Monthly: 1, 'Every 2 months': 2, Quarterly: 3, 'Half-yearly': 6, Yearly: 12, 'Custom days': 0 };
export function billDueDate(bill: Bill, cycle: number) {
  const months = cycles[bill.cycle];
  return months ? addMonths(bill.first, cycle * months) : addDays(bill.first, cycle * bill.days);
}

export function reminderInstance(data: Data, key: string): Instance | undefined {
  const existing = data.instances.find(instance => instance.id === key);
  const billId = existing?.bill ?? key.slice(0, -11);
  const bill = data.bills.find(item => item.id === billId && item.active);
  if (!bill || existing) return bill ? existing : undefined;

  const due = key.slice(-10);
  if (!validDate(due) || key !== bill.id + ':' + due || due < bill.first) return;
  const months = cycles[bill.cycle];
  const yearMonths = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
  const index = months ? (yearMonths(due) - yearMonths(bill.first)) / months : daysBetween(bill.first, due) / bill.days;
  if (Number.isInteger(index) && billDueDate(bill, index) === due) return { id: key, bill: bill.id, due, amount: bill.amount };
}

export function reminderDay(note: Note, n: number) {
  const first = note.reminder!.slice(0, 10);
  switch (note.repeat) {
    case 'Daily': return addDays(first, n);
    case 'Weekly': return addDays(first, n * 7);
    case 'Monthly': return addMonths(first, n);
    case 'Yearly': return addMonths(first, n * 12);
    default: return first;
  }
}
export function refresh(data: Data, today = day()): Data {
  const instances = [...data.instances];
  const existing = new Map(instances.map(i => [i.id, i.due]));
  const closed = new Set(instances.filter(i => i.state).map(i => i.id));
  for (const bill of data.bills.filter(b => b.active)) {
    for (let n = 0; ; n++) {
      const due = billDueDate(bill, n);
      const key = bill.id + ':' + due;
      if (!existing.has(key)) instances.push({ id: key, bill: bill.id, due, amount: bill.amount });
      if (due > today && !closed.has(key) && (existing.get(key) ?? due) > today) break;
    }
  }
  return instances.length === data.instances.length ? data : { ...data, instances };
}
export function applyQuote(data: Data, key: string, quote: { amountPaise: number; dueDate: string }): Data {
  const current = data.instances.find(i => i.id === key);
  if (!current || current.state || !validDate(quote.dueDate) ||
      !Number.isSafeInteger(quote.amountPaise) || quote.amountPaise < 0) return data;
  // Keep the recurrence key stable for native notifications and payment history.
  return { ...data, instances: replace(data.instances, {
    ...current, amount: quote.amountPaise, due: quote.dueDate, snooze: undefined,
  }) };
}
export function recordPayment(data: Data, key: string, payment: Payment): Data {
  const instance = data.instances.find(i => i.id === key);
  if (!instance || instance.state) return data;
  return { ...data, instances: replace(data.instances, { ...instance, state: 'Paid', payment, snooze: undefined }) };
}
export function unpay(data: Data, key: string): Data {
  const instance = data.instances.find(i => i.id === key && i.state === 'Paid');
  if (!instance) return data;
  return { ...data, instances: replace(data.instances, { ...instance, state: undefined, payment: undefined, legacyAssumed: undefined }) };
}
export function setBillSkipped(data: Data, key: string, skipped: boolean): Data {
  const instance = data.instances.find(i => i.id === key && i.state === (skipped ? undefined : 'Skipped'));
  if (!instance) return data;
  return { ...data, instances: replace(data.instances, { ...instance, state: skipped ? 'Skipped' : undefined }) };
}
export const validPaymentLink = (value: string) => /^(https:\/\/[^\s/]+(?:\/[^\s]*)?|upi:\/\/pay\?[^\s]+)$/i.test(value);
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string';
const integer = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value);
const choice = (value: unknown, ...options: string[]) => text(value) && options.includes(value);
const date = (value: unknown): value is string => text(value) && validDate(value);
const optional = (value: unknown, check: (v: unknown) => boolean) => value === undefined || check(value);
const flag = (value: unknown) => typeof value === 'boolean';
const file = (value: unknown) => text(value) && /^[a-z0-9]+\.(jpg|m4a)$/.test(value);
function records(value: unknown, check: (v: Record<string, unknown>) => boolean) {
  if (!Array.isArray(value)) return false;
  const seen = new Set<string>();
  return value.every(item => {
    if (!record(item) || !text(item.id) || !item.id || seen.has(item.id) || !check(item)) return false;
    seen.add(item.id);
    return true;
  });
}
export function isBackupData(value: unknown): value is Data {
  if (!record(value) || !record(value.settings)) return false;
  const { settings } = value;
  if (!integer(settings.setup) || settings.setup < 0 || settings.setup > setupDone || !text(settings.time) || !validTime(settings.time) || !flag(settings.large)) return false;
  if (!optional(settings.theme, v => choice(v, 'system', 'light', 'dark'))) return false;
  if (![settings.backup, settings.setupDate].every(v => optional(v, date))) return false;
  if (!records(value.bills, b => [b.name, b.category, b.provider, b.consumer, b.note, b.link].every(text)
    && choice(b.kind, 'Linked', 'Manual', 'Prepaid') && choice(b.cycle, ...Object.keys(cycles)) && date(b.first)
    && typeof b.days === 'number' && Number.isFinite(b.days)
    && (b.cycle !== 'Custom days' || (integer(b.days) && b.days >= 1 && b.days <= 3650))
    && integer(b.amount) && b.amount >= 0
    && [b.fixed, b.active, b.autopay].every(flag) && Array.isArray(b.offsets) && b.offsets.every(n => integer(n) && n >= 0 && n <= 365))) return false;
  const bills = new Set((value.bills as Bill[]).map(b => b.id));
  return records(value.instances, i => text(i.bill) && bills.has(i.bill) && date(i.due) && integer(i.amount) && i.amount >= 0
    && optional(i.state, v => choice(v, 'Paid', 'Skipped')) && optional(i.snooze, date)
    && (i.state === 'Paid' ? record(i.payment) && integer(i.payment.amount) && i.payment.amount >= 0 && date(i.payment.date)
      && optional(i.payment.mode, v => choice(v, ...paymentModes)) && optional(i.payment.receipt, file)
      && optional(i.legacyAssumed, v => v === true) : i.payment === undefined && i.legacyAssumed === undefined))
    && records(value.notes, n => text(n.title) && text(n.body) && flag(n.pinned) && date(n.date)
      && optional(n.photo, file) && optional(n.voice, file) && choice(n.repeat, 'Once', 'Daily', 'Weekly', 'Monthly', 'Yearly')
      && optional(n.reminder, v => text(v) && v.length === 16 && v[10] === 'T' && validDate(v.slice(0, 10)) && validTime(v.slice(11))));
}

export function migrateLegacyData(value: unknown): Data {
  if (!record(value) || !record(value.settings) || !Array.isArray(value.entries) || !Array.isArray(value.instances)) {
    throw new Error('Could not read the older BillSaathi data.');
  }
  const settings = value.settings;
  if (!integer(settings.setup) || settings.setup < 0 || settings.setup > 6) throw new Error('Could not read the older setup step.');
  const entries = value.entries.filter(record);
  const byBill = new Map(entries.filter(e => text(e.bill)).map(e => [e.bill, e]));
  const byId = new Map(entries.filter(e => text(e.id)).map(e => [e.id, e]));
  const instances = value.instances.map((i: unknown) => {
    if (!record(i)) return i;
    const { id: key, bill, due, amount, state, snooze } = i;
    const payment = byBill.get(key) ?? (text(key) ? byId.get('payment:' + key) : undefined);
    return {
      id: key, bill, due, amount, state, snooze,
      payment: state === 'Paid' ? {
        amount: integer(payment?.amount) && payment.amount >= 0 ? payment.amount : amount,
        date: date(i.paid) ? i.paid : date(payment?.date) ? payment.date : due,
        mode: choice(payment?.mode, ...paymentModes) ? payment?.mode : undefined,
        receipt: file(i.receipt) ? i.receipt : file(payment?.photo) ? payment?.photo : undefined,
      } : undefined,
      legacyAssumed: state === 'Paid' && i.automatic === true ? true : undefined,
    };
  });
  const migrated = {
    bills: value.bills, instances, notes: value.notes,
    settings: { setup: [0, 1, 1, 2, 3, 4, setupDone][settings.setup], time: settings.time,
      large: settings.large, theme: settings.theme, backup: settings.backup, setupDate: settings.setupDate },
  };
  if (!isBackupData(migrated)) throw new Error('Could not migrate the older BillSaathi data.');
  return migrated;
}

export function backupAttachments(data: Data) {
  return new Set([...data.instances.map(i => i.payment?.receipt), ...data.notes.flatMap(n => [n.photo, n.voice])].filter((name): name is string => !!name));
}

export function readBackup(backup: unknown): { data: Data; files: Record<string, string> } {
  if (!record(backup) || backup.format !== 'BillSaathi' || (backup.version !== 1 && backup.version !== backupVersion)) {
    throw new Error('Choose a BillSaathi backup file.');
  }
  const data = backup.version === 1 ? migrateLegacyData(backup.data) : backup.data;
  if (!isBackupData(data) || !record(backup.files)) throw new Error('This backup is damaged.');
  const files: Record<string, string> = {};
  for (const name of backupAttachments(data)) {
    const content = backup.files[name];
    if (!text(content) || content.length === 0 || content.length % 4 !== 0 || /[^A-Za-z0-9+/=]|=[^=]|={3}/.test(content)) {
      throw new Error('An attachment is missing or damaged.');
    }
    files[name] = content;
  }
  return { data, files };
}
export const replace = <T extends { id: string }>(items: T[], item: T) => items.some(i => i.id === item.id) ? items.map(i => i.id === item.id ? item : i) : [...items, item];
