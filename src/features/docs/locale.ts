import { getLocales } from 'expo-localization';

import { dateOrderForRegion, type DateOrder } from './dates';

function region(): string | null {
  try {
    return getLocales()[0]?.regionCode ?? null;
  } catch {
    return null;
  }
}

export const localDateOrder = (): DateOrder => dateOrderForRegion(region());

/** Indian templates come first for people in India. */
export const prefersIndia = () => (region() ?? '').toUpperCase() === 'IN';
