import { at, reminderDay, type Entry, type Note } from './model';

export const dateLabel = (value: string) => at(value).toLocaleDateString('en-IN', { dateStyle: 'medium' });

export function totals(entries: Entry[]) {
  return entries.reduce((value, entry) => {
    if (entry.kind === 'Money In') value.in += entry.amount;
    if (entry.kind === 'Money Out') {
      value.out += entry.amount;
      if (entry.mode === 'UPI') value.upi += entry.amount;
      value.categories[entry.category] = (value.categories[entry.category] ?? 0) + entry.amount;
    }
    return value;
  }, { in: 0, out: 0, upi: 0, categories: Object.create(null) as Record<string, number> });
}

export function isReminderToday(note: Note, today: string) {
  if (!note.reminder || note.reminder.slice(0, 10) > today) return false;
  for (let n = 0; ; n++) {
    const date = reminderDay(note, n);
    if (date === today) return true;
    if (date > today || note.repeat === 'Once') return false;
  }
}
