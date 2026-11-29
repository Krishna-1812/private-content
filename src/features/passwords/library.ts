import { useItems } from '@/features/vault/items';

import { SECRET_ITEM_TYPE, normalizeSecret, type SecretData, type SecretItem } from './model';

export async function saveSecret(draft: SecretData, existing?: SecretItem): Promise<SecretItem> {
  const data = normalizeSecret(draft, existing?.data);
  return (await useItems
    .getState()
    .put<SecretData>(existing ? { ...existing, data } : { type: SECRET_ITEM_TYPE, data })) as SecretItem;
}

export const deleteSecret = (s: SecretItem) => useItems.getState().remove(s.id);

export const setSecretFavorite = (s: SecretItem, favorite: boolean) =>
  useItems.getState().put<SecretData>({ ...s, favorite });

/** Marks a 2FA backup code used / unused. */
export function toggleCode(s: SecretItem, index: number) {
  const codes = s.data.codes.map((c, i) => (i === index ? { ...c, used: !c.used } : c));
  return useItems.getState().put<SecretData>({ ...s, data: { ...s.data, codes } });
}
