import { cardTintKey } from '@/features/cards/brands';
import { expiryEnd, lastFour, parseExpiry } from '@/features/cards/cardNumber';
import { cardTitle, isCardItem } from '@/features/cards/model';
import { daysUntil } from '@/features/docs/dates';
import { docExpiry, isDocItem } from '@/features/docs/model';
import { isSecretItem, secretTitle } from '@/features/passwords/model';

import type { Href, Label } from './search';
import type { VaultItem } from './repository';

export interface ExpiringEntry {
  id: string;
  kind: 'card' | 'doc' | 'licence';
  title: string;
  /** Days left (negative once expired). */
  days: number;
  state: 'expired' | 'soon';
  href: Href;
  /** For the icon: card theme, document template… */
  extra: string;
}

const DAY = 86_400_000;

/** Cards, documents and licences that have expired or expire soon, soonest first. */
export function expiringSoon(
  items: VaultItem[],
  label: Label,
  now = new Date(),
  windowDays = 60,
): ExpiringEntry[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const out: ExpiringEntry[] = [];
  for (const i of items) {
    if (isCardItem(i)) {
      const exp = parseExpiry(i.data.expiry);
      if (!exp) continue;
      const days = Math.floor((expiryEnd(exp).getTime() - today) / DAY);
      if (days > windowDays) continue;
      out.push({
        id: i.id,
        kind: 'card',
        title: `${cardTitle(i.data, label('cards.title'))} •• ${lastFour(i.data.number)}`,
        days,
        state: days < 0 ? 'expired' : 'soon',
        href: { pathname: '/cards/[id]', params: { id: i.id } },
        extra: cardTintKey(i.data),
      });
    } else if (isDocItem(i)) {
      const { state, days } = docExpiry(i.data, now);
      if ((state !== 'soon' && state !== 'expired') || days === null) continue;
      out.push({
        id: i.id,
        kind: 'doc',
        title: i.data.title || label(`docs.templates.${i.data.template}.name`),
        days,
        state,
        href: { pathname: '/docs/[id]', params: { id: i.id } },
        extra: i.data.template,
      });
    } else if (isSecretItem(i) && i.data.kind === 'licence' && i.data.expiryDate) {
      const days = daysUntil(i.data.expiryDate, now);
      if (days === null || days > windowDays) continue;
      out.push({
        id: i.id,
        kind: 'licence',
        title: secretTitle(i.data) || label('passwords.kinds.licence'),
        days,
        state: days < 0 ? 'expired' : 'soon',
        href: { pathname: '/passwords/[id]', params: { id: i.id } },
        extra: 'licence',
      });
    }
  }
  return out.sort((a, b) => a.days - b.days);
}
