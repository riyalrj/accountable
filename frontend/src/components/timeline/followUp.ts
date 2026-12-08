import { formatDate } from '../../lib/format'

/** "Follow up by Dec 12, 2026", "Overdue since Dec 1, 2026" or "Done". */
export function followUpText(date: string, done: boolean, today: string): { text: string; overdue: boolean } {
  if (done) return { text: 'Done', overdue: false }
  if (date < today) return { text: `Overdue since ${formatDate(date)}`, overdue: true }
  return { text: `Follow up by ${formatDate(date)}`, overdue: false }
}
