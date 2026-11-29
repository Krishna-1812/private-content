import type { VaultItem } from '@/features/vault/repository';

import { bankFromIfsc, compactUpper, formatIban, maskAccount } from './validators';

export const BANK_ITEM_TYPE = 'bank';

export const ACCOUNT_TYPES = ['savings', 'current', 'salary', 'nre', 'nro', 'joint', 'other'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const BANK_THEMES = {
  ocean: ['#2B4566', '#2B4566'],
  teal: ['#2F5E5C', '#2F5E5C'],
  plum: ['#4E3A57', '#4E3A57'],
  ruby: ['#6B2A35', '#6B2A35'],
  amber: ['#86602F', '#86602F'],
  forest: ['#2F4A3A', '#2F4A3A'],
  graphite: ['#3E4148', '#3E4148'],
} as const satisfies Record<string, readonly [string, string]>;
export type BankTheme = keyof typeof BANK_THEMES;
export const BANK_THEME_NAMES = Object.keys(BANK_THEMES) as BankTheme[];

export interface BankData {
  bank: string;
  nickname: string;
  holder: string;
  accountNumber: string;
  accountType: AccountType;
  ifsc: string;
  micr: string;
  branch: string;
  swift: string;
  iban: string;
  upiIds: string[];
  customerId: string;
  netBankingId: string;
  /** Kept like a password: hidden until you hold. */
  netBankingPassword: string;
  phone: string;
  notes: string;
  theme: BankTheme;
}

export type BankItem = VaultItem<BankData>;

export function emptyBank(): BankData {
  return {
    bank: '',
    nickname: '',
    holder: '',
    accountNumber: '',
    accountType: 'savings',
    ifsc: '',
    micr: '',
    branch: '',
    swift: '',
    iban: '',
    upiIds: [],
    customerId: '',
    netBankingId: '',
    netBankingPassword: '',
    phone: '',
    notes: '',
    theme: 'ocean',
  };
}

export function isBankItem(item: VaultItem): item is BankItem {
  const d = item.data as BankData | undefined;
  return item.type === BANK_ITEM_TYPE && !!d && typeof d.accountNumber === 'string';
}

export const selectBanks = (items: VaultItem[]) =>
  items
    .filter(isBankItem)
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || a.createdAt - b.createdAt);

export function normalizeBank(d: BankData): BankData {
  const ifsc = compactUpper(d.ifsc);
  return {
    ...d,
    bank: d.bank.trim() || bankFromIfsc(ifsc) || '',
    nickname: d.nickname.trim(),
    holder: d.holder.trim(),
    accountNumber: d.accountNumber.replace(/\s/g, ''),
    ifsc,
    micr: d.micr.replace(/\s/g, ''),
    branch: d.branch.trim(),
    swift: compactUpper(d.swift),
    iban: d.iban ? formatIban(d.iban) : '',
    upiIds: [...new Set(d.upiIds.map((u) => u.trim()).filter(Boolean))],
    customerId: d.customerId.trim(),
    netBankingId: d.netBankingId.trim(),
    phone: d.phone.trim(),
    notes: d.notes.trim(),
  };
}

export const bankTitle = (d: BankData) => d.nickname || d.bank || 'Bank account';
export const bankSubtitle = (d: BankData) =>
  [maskAccount(d.accountNumber), d.ifsc].filter(Boolean).join(' · ');

/** Fields you can include when sharing details to receive money. */
export const SHARE_FIELDS = [
  'holder',
  'bank',
  'accountNumber',
  'ifsc',
  'accountType',
  'branch',
  'swift',
  'iban',
  'upi',
] as const;
export type ShareField = (typeof SHARE_FIELDS)[number];

export function availableShareFields(d: BankData): ShareField[] {
  return SHARE_FIELDS.filter((f) =>
    f === 'upi' ? d.upiIds.length > 0 : f === 'accountType' ? true : !!d[f],
  );
}

/** Sensible defaults: what someone needs to pay you in India, plus SWIFT/IBAN if you have them. */
export const defaultShareFields = (d: BankData): ShareField[] =>
  availableShareFields(d).filter((f) => f !== 'branch' && f !== 'accountType');

/**
 * Plain text for WhatsApp / email. Labels come from the caller (translated);
 * never includes net banking IDs, passwords, customer ID or notes.
 */
export function composeShareText(
  d: BankData,
  fields: ShareField[],
  labels: Record<ShareField, string>,
  typeLabel: string,
): string {
  const lines: string[] = [];
  for (const f of SHARE_FIELDS) {
    if (!fields.includes(f)) continue;
    const value =
      f === 'upi'
        ? d.upiIds.join(', ')
        : f === 'accountType'
          ? typeLabel
          : f === 'accountNumber'
            ? d.accountNumber
            : d[f];
    if (value) lines.push(`${labels[f]}: ${value}`);
  }
  return lines.join('\n');
}

/** UPI intent for a "pay me" QR code (amount left for the payer). */
export function upiPayUri(vpa: string, name: string): string {
  const q = new URLSearchParams({ pa: vpa.trim(), pn: name.trim(), cu: 'INR' });
  return `upi://pay?${q.toString().replace(/\+/g, '%20')}`;
}

/** Stable theme from the bank name, for new accounts. */
export function themeForBank(name: string): BankTheme {
  let h = 0;
  for (const c of name.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 997;
  return BANK_THEME_NAMES[h % BANK_THEME_NAMES.length]!;
}
