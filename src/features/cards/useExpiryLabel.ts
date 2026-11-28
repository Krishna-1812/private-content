import { useTranslation } from 'react-i18next';

import { expiryStatus, monthsUntilExpiry } from './cardNumber';
import type { CardData } from './model';

/** "Expires in 3 months" / "Expired", with a chip tone. */
export function useExpiryLabel() {
  const { t } = useTranslation();
  return (card: CardData) => {
    const status = expiryStatus(card.expiry);
    if (status === 'invalid') return null;
    if (status === 'expired') return { label: t('cards.expired'), tone: 'warning' as const, status };
    const months = monthsUntilExpiry(card.expiry) ?? 0;
    const label =
      months <= 0 ? t('cards.expiresThisMonth') : t('cards.expiresInMonths', { count: months });
    return { label, tone: status === 'soon' ? ('warning' as const) : ('positive' as const), status };
  };
}
