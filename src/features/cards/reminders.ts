/**
 * Plans on-device reminders for card expiry and credit-card bills.
 * Pure (no Expo imports) so it can be unit-tested; `reminderSync.ts`
 * hands the plan to expo-notifications.
 *
 * Privacy: reminder text never includes the issuer, nickname or number —
 * only the last four digits, which banks print on every receipt.
 */
import { lastFour, parseExpiry } from './cardNumber';
import type { CardItem } from './model';

export const REMINDER_PREFIX = 'hush-card-';
export const REMINDER_HOUR = 10;
export const BILL_LEAD_DAYS = 3;

export type ReminderTrigger =
  | { kind: 'date'; date: Date }
  | { kind: 'monthly'; day: number; hour: number; minute: number };

export interface PlannedReminder {
  id: string;
  trigger: ReminderTrigger;
  /** i18n key + params, resolved by the caller. */
  titleKey: string;
  bodyKey: string;
  params: Record<string, string | number>;
}

/** Day of the month to remind, BILL_LEAD_DAYS before the due day (kept within 1–28). */
export function billReminderDay(dueDay: number): number {
  const due = Math.min(Math.max(Math.round(dueDay), 1), 31);
  const day = due - BILL_LEAD_DAYS;
  if (day >= 1) return Math.min(day, 28);
  return 28 + day; // wraps into the end of the previous month
}

export function planCardReminders(cards: CardItem[], now = new Date()): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  for (const card of cards) {
    const { data } = card;
    const last4 = lastFour(data.number) || '••••';

    if (data.remindExpiry) {
      const expiry = parseExpiry(data.expiry);
      if (expiry) {
        // A month ahead, then on the 1st of the expiry month.
        const monthBefore = new Date(expiry.year, expiry.month - 2, 1, REMINDER_HOUR);
        const monthOf = new Date(expiry.year, expiry.month - 1, 1, REMINDER_HOUR);
        if (monthBefore > now) {
          out.push({
            id: `${REMINDER_PREFIX}${card.id}-exp-1`,
            trigger: { kind: 'date', date: monthBefore },
            titleKey: 'reminders.expiryTitle',
            bodyKey: 'reminders.expiryNextMonth',
            params: { last4 },
          });
        }
        if (monthOf > now) {
          out.push({
            id: `${REMINDER_PREFIX}${card.id}-exp-0`,
            trigger: { kind: 'date', date: monthOf },
            titleKey: 'reminders.expiryTitle',
            bodyKey: 'reminders.expiryThisMonth',
            params: { last4 },
          });
        }
      }
    }

    if (data.kind === 'credit' && data.remindBill && data.billDueDay) {
      out.push({
        id: `${REMINDER_PREFIX}${card.id}-bill`,
        trigger: { kind: 'monthly', day: billReminderDay(data.billDueDay), hour: REMINDER_HOUR, minute: 0 },
        titleKey: 'reminders.billTitle',
        bodyKey: 'reminders.billBody',
        params: { last4, days: BILL_LEAD_DAYS },
      });
    }
  }
  // iOS keeps at most 64 pending local notifications per app.
  return out.slice(0, 60);
}
