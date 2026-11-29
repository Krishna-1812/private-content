import { useItems } from '@/features/vault/items';

import {
  CONTACT_ITEM_TYPE,
  MEDICAL_ITEM_TYPE,
  normalizeContact,
  normalizeMedical,
  selectContacts,
  type ContactData,
  type ContactItem,
  type MedicalData,
  type MedicalItem,
} from './model';

export async function saveMedical(d: MedicalData, existing?: MedicalItem) {
  const data = normalizeMedical(d);
  return (await useItems
    .getState()
    .put<MedicalData>(existing ? { ...existing, data } : { type: MEDICAL_ITEM_TYPE, data })) as MedicalItem;
}

/** Saves a contact; making one the main contact clears it from the others. */
export async function saveContact(d: ContactData, existing?: ContactItem) {
  const data = normalizeContact(d);
  if (data.primary) {
    for (const c of selectContacts(useItems.getState().items)) {
      if (c.id !== existing?.id && c.data.primary)
        await useItems.getState().put<ContactData>({ ...c, data: { ...c.data, primary: false } });
    }
  }
  return (await useItems
    .getState()
    .put<ContactData>(existing ? { ...existing, data } : { type: CONTACT_ITEM_TYPE, data })) as ContactItem;
}

export const deleteMedicalItem = (id: string) => useItems.getState().remove(id);
