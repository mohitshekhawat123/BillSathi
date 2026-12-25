import { at } from './model';
export const shortDate = (date: string, weekday = false) => at(date).toLocaleDateString('en-IN',
  { weekday: weekday ? 'short' : undefined, day: 'numeric', month: 'short' });
export const clockLabel = (time: string) => {
  const [hour, minute] = time.split(':');
  return (+hour % 12 || 12) + ':' + minute + (+hour < 12 ? ' AM' : ' PM');
};
