import { useTranslation } from 'react-i18next';

import { formatIsoDate } from '@/features/docs/dates';
import { docExpiry, type DocData, type ExpiryState } from '@/features/docs/model';

/** A friendly expiry line: "Expires in 23 days", "Expired 3 days ago", "Valid until 4 Mar 2031". */
export function useDocExpiryLabel() {
  const { t } = useTranslation();
  return (data: DocData): { state: ExpiryState; label: string } | null => {
    const { state, days } = docExpiry(data);
    if (state === 'none' || days === null) return null;
    const date = formatIsoDate(data.fields.expiryDate);
    if (state === 'expired') return { state, label: t('docs.detail.expiredAgo', { count: -days }) };
    if (state === 'soon') return { state, label: days === 0 ? t('docs.detail.expiresToday') : t('docs.detail.expiresIn', { count: days }) };
    return { state, label: t('docs.detail.valid', { date }) };
  };
}
