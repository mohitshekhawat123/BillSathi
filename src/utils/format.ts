import { at, reminderDay, type Note } from './model';

export const dateLabel = (value: string) => at(value).toLocaleDateString('en-IN', { dateStyle: 'medium' });

export function isReminderToday(note: Note, today: string) {
  if (!note.reminder || note.reminder.slice(0, 10) > today) return false;
  for (let n = 0; ; n++) {
    const date = reminderDay(note, n);
    if (date === today) return true;
    if (date > today || note.repeat === 'Once') return false;
  }
}
