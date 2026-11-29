import { useItems } from '@/features/vault/items';

import { BANK_ITEM_TYPE, normalizeBank, type BankData, type BankItem } from './model';

export async function saveBank(draft: BankData, existing?: BankItem): Promise<BankItem> {
  const data = normalizeBank(draft);
  return (await useItems
    .getState()
    .put<BankData>(existing ? { ...existing, data } : { type: BANK_ITEM_TYPE, data })) as BankItem;
}

export const deleteBank = (b: BankItem) => useItems.getState().remove(b.id);
