import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useItems } from './items';
import { buildSearchEntries, type SearchEntry } from './search';

/** Search entries for the unlocked vault, rebuilt when items change. In memory only. */
export function useSearchIndex(): SearchEntry[] {
  const { t } = useTranslation();
  const items = useItems((s) => s.items);
  return useMemo(() => buildSearchEntries(items, (k) => t(k as never) as string), [items, t]);
}
