import type { VaultItem } from '@/features/vault/repository';

export const MEDICAL_ITEM_TYPE = 'medical';
export const CONTACT_ITEM_TYPE = 'contact';

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export interface Medication {
  name: string;
  dose: string;
  schedule: string;
}

export interface Doctor {
  name: string;
  specialty: string;
  phone: string;
}

/** A Medical ID for one person (you, a parent, a child…). */
export interface MedicalData {
  person: string;
  dob: string;
  bloodGroup: BloodGroup | '';
  heightCm: string;
  weightKg: string;
  allergies: string[];
  conditions: string[];
  medications: Medication[];
  doctors: Doctor[];
  organDonor: boolean;
  /** e.g. health ID / ABHA number. */
  healthId: string;
  notes: string;
}

export type MedicalItem = VaultItem<MedicalData>;

export interface ContactData {
  name: string;
  relation: string;
  phone: string;
  altPhone: string;
  notes: string;
  /** Shown first and on the emergency card. */
  primary: boolean;
}

export type ContactItem = VaultItem<ContactData>;

export const emptyMedical = (person = ''): MedicalData => ({
  person,
  dob: '',
  bloodGroup: '',
  heightCm: '',
  weightKg: '',
  allergies: [],
  conditions: [],
  medications: [],
  doctors: [],
  organDonor: false,
  healthId: '',
  notes: '',
});

export const emptyContact = (): ContactData => ({
  name: '',
  relation: '',
  phone: '',
  altPhone: '',
  notes: '',
  primary: false,
});

export const isMedicalItem = (i: VaultItem): i is MedicalItem =>
  i.type === MEDICAL_ITEM_TYPE && typeof (i.data as MedicalData | undefined)?.person === 'string';
export const isContactItem = (i: VaultItem): i is ContactItem =>
  i.type === CONTACT_ITEM_TYPE && typeof (i.data as ContactData | undefined)?.phone === 'string';

export const selectMedical = (items: VaultItem[]) =>
  items.filter(isMedicalItem).sort((a, b) => a.createdAt - b.createdAt);
export const selectContacts = (items: VaultItem[]) =>
  items
    .filter(isContactItem)
    .sort(
      (a, b) => Number(b.data.primary) - Number(a.data.primary) || a.data.name.localeCompare(b.data.name),
    );

/** "Peanuts, penicillin\nDust" → ["Peanuts", "penicillin", "Dust"]. */
export const parseList = (text: string) => [
  ...new Set(
    text
      .split(/[,\n;]+/)
      .map((s) => s.trim())
      .filter(Boolean),
  ),
];

export function normalizeMedical(d: MedicalData): MedicalData {
  return {
    ...d,
    person: d.person.trim(),
    heightCm: d.heightCm.trim(),
    weightKg: d.weightKg.trim(),
    healthId: d.healthId.trim(),
    notes: d.notes.trim(),
    allergies: [...new Set(d.allergies.map((s) => s.trim()).filter(Boolean))],
    conditions: [...new Set(d.conditions.map((s) => s.trim()).filter(Boolean))],
    medications: d.medications
      .filter((m) => m.name.trim())
      .map((m) => ({ name: m.name.trim(), dose: m.dose.trim(), schedule: m.schedule.trim() })),
    doctors: d.doctors
      .filter((x) => x.name.trim() || x.phone.trim())
      .map((x) => ({ name: x.name.trim(), specialty: x.specialty.trim(), phone: x.phone.trim() })),
  };
}

export const normalizeContact = (d: ContactData): ContactData => ({
  ...d,
  name: d.name.trim(),
  relation: d.relation.trim(),
  phone: d.phone.trim(),
  altPhone: d.altPhone.trim(),
  notes: d.notes.trim(),
});

/** Body-mass index, or null when height/weight are missing. */
export function bmi(heightCm: string, weightKg: string): number | null {
  const h = Number(heightCm) / 100;
  const w = Number(weightKg);
  if (!h || !w || h < 0.5 || h > 2.6 || w < 2 || w > 400) return null;
  return Math.round((w / (h * h)) * 10) / 10;
}

/** Whole years old on `now`. */
export function ageFrom(dobIso: string, now = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobIso);
  if (!m) return null;
  const [y, mo, d] = [+m[1]!, +m[2]!, +m[3]!];
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < mo || (now.getMonth() + 1 === mo && now.getDate() < d)) age--;
  return age >= 0 && age < 150 ? age : null;
}

export const telUri = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
