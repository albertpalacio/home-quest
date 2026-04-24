import { format } from 'date-fns';

export function formatShortDate(date: Date | string) {
  return format(new Date(date), 'MMM d, yyyy');
}
