export type Account = { id: string; name: string; kind: 'Cash' | 'Bank'; opening: number };
export type Mode = 'Cash' | 'UPI' | 'Bank' | 'Card';
export type Entry = { id: string; kind: 'Money In' | 'Money Out' | 'Transfer' | 'Adjustment'; amount: number; account: string; to?: string; category: string; mode: Mode; date: string; note: string; photo?: string; bill?: string; repeat?: boolean };
export type Bill = { id: string; name: string; category: string; kind: 'Linked' | 'Manual' | 'Prepaid'; provider: string; consumer: string; amount: number; fixed: boolean; first: string; cycle: string; days: number; offsets: number[]; autopay: boolean; link: string; note: string; active: boolean };
export type Instance = { id: string; bill: string; due: string; amount: number; state?: 'Paid' | 'Skipped'; snooze?: string; paid?: string; receipt?: string; automatic?: boolean; manualOnly?: boolean };
export type Repeat = 'Once' | 'Daily' | 'Weekly' | 'Monthly' | 'Yearly';
export type Note = { id: string; title: string; body: string; photo?: string; voice?: string; pinned: boolean; date: string; reminder?: string; repeat: Repeat };
export type ThemePreference = 'system' | 'light' | 'dark';
export type Data = { accounts: Account[]; entries: Entry[]; bills: Bill[]; instances: Instance[]; notes: Note[]; excludedEntries?: string[]; categories: Record<'Money In' | 'Money Out', string[]>; settings: { setup: number; time: string; large: boolean; theme?: ThemePreference; backup?: string; setupDate?: string; cashCheck?: string; lastAccount?: string } };
export const empty: Data = {
  accounts: [{ id: 'cash', name: 'Cash', kind: 'Cash', opening: 0 }], entries: [], bills: [], instances: [], notes: [],
  categories: { 'Money In': ['Salary', 'Pension', 'Rent received', 'Other'], 'Money Out': ['Grocery', 'Vegetables', 'Milk', 'Petrol', 'Medicine', 'Bills', 'Travel', 'Food', 'House Help', 'Other'] },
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
export const balance = (data: Data, account: Account) => data.entries.reduce((sum, e) => {
  if (e.kind === 'Transfer' && e.to === account.id) return sum + e.amount;
  if (e.account !== account.id) return sum;
  return sum + (e.kind === 'Money Out' || e.kind === 'Transfer' ? -e.amount : e.amount);
}, account.opening);
export function status(i: Instance, today = day()) {
  if (i.state) return i.state;
  const days = daysBetween(today, i.due);
  if (days < 0) return 'Overdue';
  if (days === 0) return 'Due today';
  if (days <= 7) return 'Due soon';
  return 'Upcoming';
}
export const cycles: Record<string, number> = { Monthly: 1, 'Every 2 months': 2, Quarterly: 3, 'Half-yearly': 6, Yearly: 12, 'Custom days': 0 };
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
  const existing = new Set(instances.map(i => i.id));
  const closed = new Set(instances.filter(i => i.state).map(i => i.id));
  for (const bill of data.bills.filter(b => b.active)) {
    for (let n = 0; ; n++) {
      const months = cycles[bill.cycle];
      const due = months ? addMonths(bill.first, n * months) : addDays(bill.first, n * bill.days);
      const key = bill.id + ':' + due;
      if (!existing.has(key)) instances.push({ id: key, bill: bill.id, due, amount: bill.amount });
      if (due > today && !closed.has(key)) break;
    }
  }
  const entries = [...data.entries];
  const entryIds = new Set([...entries.map(e => e.id), ...(data.excludedEntries ?? [])]);
  for (const entry of data.entries.filter(e => e.kind === 'Money In' && e.repeat)) {
    for (let n = 1; ; n++) {
      const date = addMonths(entry.date, n);
      if (date > today) break;
      const key = entry.id + ':' + date;
      if (!entryIds.has(key)) entries.push({ ...entry, id: key, date, repeat: false });
    }
  }
  let next = { ...data, instances, entries };
  const bank = data.accounts.find(a => a.kind === 'Bank');
  if (bank) for (const i of instances) {
    if (i.due > today || i.state || i.manualOnly || !data.bills.find(b => b.id === i.bill && b.active)?.autopay) continue;
    next = recordPayment(next, i.id, i.amount, i.due, 'Bank', bank.id, undefined, true);
  }
  return next;
}
export function recordPayment(data: Data, key: string, amount: number, date: string, mode: Mode, account: string, receipt?: string, automatic = false): Data {
  const instance = data.instances.find(i => i.id === key);
  if (!instance || instance.state) return data;
  const bill = data.bills.find(b => b.id === instance.bill);
  const entry: Entry = { id: 'payment:' + key, kind: 'Money Out', amount, account, category: 'Bills', mode, date, note: bill?.name ?? 'Bill', photo: receipt, bill: key };
  return { ...data, entries: [...data.entries, entry], instances: data.instances.map(i => i.id === key ? { ...i, state: 'Paid', paid: date, receipt, automatic } : i) };
}
export function unpay(data: Data, key: string): Data {
  return { ...data, entries: data.entries.filter(e => e.bill !== key), instances: data.instances.map(i => i.id === key ? { ...i, state: undefined, paid: undefined, receipt: undefined, automatic: false, manualOnly: true } : i) };
}
export function deleteEntry(data: Data, entry: Entry): Data {
  if (entry.bill) return unpay(data, entry.bill);
  return { ...data, entries: data.entries.filter(e => e.id !== entry.id), excludedEntries: entry.id.includes(':') ? [...new Set([...(data.excludedEntries ?? []), entry.id])] : data.excludedEntries };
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
  if (!record(value) || !record(value.settings) || !record(value.categories)) return false;
  const { settings, categories } = value;
  if (!integer(settings.setup) || settings.setup < 0 || settings.setup > 6 || !text(settings.time) || !validTime(settings.time) || !flag(settings.large)) return false;
  if (!optional(settings.theme, v => choice(v, 'system', 'light', 'dark'))) return false;
  if (![settings.backup, settings.setupDate, settings.cashCheck].every(v => optional(v, date)) || !optional(settings.lastAccount, text)) return false;
  if (!['Money In', 'Money Out'].every(kind => Array.isArray(categories[kind]) && (categories[kind] as unknown[]).every(text))) return false;
  if (!optional(value.excludedEntries, v => Array.isArray(v) && v.every(text))) return false;
  if (!records(value.accounts, a => text(a.name) && choice(a.kind, 'Cash', 'Bank') && integer(a.opening)) || !(value.accounts as unknown[]).length) return false;
  if (!records(value.bills, b => [b.name, b.category, b.provider, b.consumer, b.note, b.link].every(text)
    && choice(b.kind, 'Linked', 'Manual', 'Prepaid') && choice(b.cycle, ...Object.keys(cycles)) && date(b.first)
    && integer(b.days) && b.days >= 1 && b.days <= 3650 && integer(b.amount) && b.amount >= 0
    && [b.fixed, b.active, b.autopay].every(flag) && Array.isArray(b.offsets) && b.offsets.every(n => integer(n) && n >= 0 && n <= 365))) return false;
  const accounts = new Set((value.accounts as Account[]).map(a => a.id));
  const bills = new Set((value.bills as Bill[]).map(b => b.id));
  if (!records(value.instances, i => text(i.bill) && bills.has(i.bill) && date(i.due) && integer(i.amount) && i.amount >= 0
    && optional(i.state, v => choice(v, 'Paid', 'Skipped')) && optional(i.snooze, date) && optional(i.paid, date)
    && optional(i.receipt, file) && optional(i.automatic, flag) && optional(i.manualOnly, flag))) return false;
  const instances = new Set((value.instances as Instance[]).map(i => i.id));
  return records(value.entries, e => choice(e.kind, 'Money In', 'Money Out', 'Transfer', 'Adjustment') && integer(e.amount)
    && text(e.account) && accounts.has(e.account) && optional(e.to, v => text(v) && accounts.has(v))
    && text(e.category) && text(e.note) && date(e.date) && choice(e.mode, 'Cash', 'UPI', 'Bank', 'Card')
    && optional(e.photo, file) && optional(e.bill, v => text(v) && instances.has(v)) && optional(e.repeat, flag))
    && records(value.notes, n => text(n.title) && text(n.body) && flag(n.pinned) && date(n.date)
      && optional(n.photo, file) && optional(n.voice, file) && choice(n.repeat, 'Once', 'Daily', 'Weekly', 'Monthly', 'Yearly')
      && optional(n.reminder, v => text(v) && v.length === 16 && v[10] === 'T' && validDate(v.slice(0, 10)) && validTime(v.slice(11))));
}
export const replace = <T extends { id: string }>(items: T[], item: T) => items.some(i => i.id === item.id) ? items.map(i => i.id === item.id ? item : i) : [...items, item];
