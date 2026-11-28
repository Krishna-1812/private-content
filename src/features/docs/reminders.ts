/**
 * Plans expiry reminders for documents (pure; see cards/reminderSync for scheduling).
 * Privacy: the text names only the kind of document ("Passport"), never the
 * number, the owner or your own title for it.
 */
import type { PlannedReminder } from '@/features/cards/reminders';
import { REMINDER_HOUR } from '@/features/cards/reminders';

import { isoToDate } from './dates';
import type { DocItem } from './model';
import { getTemplate } from './templates';

export const DOC_REMINDER_PREFIX = 'hush-doc-';

export function planDocReminders(docs: DocItem[], now = new Date()): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  for (const doc of docs) {
    const { data } = doc;
    if (!data.remindExpiry) continue;
    const expiry = isoToDate(data.fields.expiryDate);
    if (!expiry) continue;
    const t = getTemplate(data.template);
    const docKey = `docs.templates.${t.id}.name`;
    for (const lead of [...new Set([...t.leadDays, 0])].sort((a, b) => b - a)) {
      const date = new Date(expiry.getFullYear(), expiry.getMonth(), expiry.getDate() - lead, REMINDER_HOUR);
      if (date <= now) continue;
      out.push({
        id: `${DOC_REMINDER_PREFIX}${doc.id}-${lead}`,
        trigger: { kind: 'date', date },
        titleKey: 'reminders.docTitle',
        bodyKey: lead === 0 ? 'reminders.docToday' : 'reminders.docSoon',
        params: { docKey, days: lead, count: lead },
      });
    }
  }
  return out;
}
