import type { CardThemeName } from '@/components/cards/cardThemes';
import type { VaultItem } from '@/features/vault/repository';

import { detectNetwork, digitsOnly, type NetworkId } from './cardNumber';

export const CARD_ITEM_TYPE = 'card';

export const CARD_KINDS = ['credit', 'debit', 'prepaid', 'forex', 'other'] as const;
export type CardKind = (typeof CARD_KINDS)[number];

/** Everything My Wallet stores for a card. Lives only inside encrypted vault items. */
export interface CardData {
  kind: CardKind;
  number: string; // digits only
  holder: string;
  expiry: string; // "MM/YY", may be empty
  cvv: string;
  pin: string;
  issuer: string;
  nickname: string;
  network: NetworkId | null;
  theme: CardThemeName;
  /** Credit cards: day of month the bill is due (1–31). */
  billDueDay: number | null;
  creditLimit: string;
  supportPhone: string;
  notes: string;
  remindExpiry: boolean;
  remindBill: boolean;
  /** The real card it is (a catalogue id, e.g. "idfc-hello-cashback"). */
  variant?: string;
  /** That card's picture as a data: URI, kept inside the vault so it shows offline. */
  art?: string;
  /** The person picked `theme` themselves, so it wins over the bank's colours. */
  ownFinish?: boolean;
}

export type CardItem = VaultItem<CardData>;

export function emptyCard(): CardData {
  return {
    kind: 'credit',
    number: '',
    holder: '',
    expiry: '',
    cvv: '',
    pin: '',
    issuer: '',
    nickname: '',
    network: null,
    theme: 'sky',
    billDueDay: null,
    creditLimit: '',
    supportPhone: '',
    notes: '',
    remindExpiry: true,
    remindBill: false,
  };
}

/** Normalises a draft before it is encrypted and saved. */
export function normalizeCard(draft: CardData): CardData {
  const number = digitsOnly(draft.number);
  const isCredit = draft.kind === 'credit';
  return {
    ...draft,
    number,
    network: detectNetwork(number) ?? draft.network,
    holder: draft.holder.trim().replace(/\s+/g, ' ').toUpperCase(),
    issuer: draft.issuer.trim(),
    nickname: draft.nickname.trim(),
    cvv: draft.cvv.replace(/\D/g, ''),
    pin: draft.pin.replace(/\D/g, ''),
    supportPhone: draft.supportPhone.trim(),
    creditLimit: draft.creditLimit.trim(),
    notes: draft.notes.trim(),
    billDueDay: isCredit ? draft.billDueDay : null,
    remindBill: isCredit && draft.billDueDay != null && draft.remindBill,
  };
}

export function isCardItem(item: VaultItem): item is CardItem {
  return item.type === CARD_ITEM_TYPE;
}

/** Favourites first, then most recently added. */
export function sortCards(cards: CardItem[]): CardItem[] {
  return [...cards].sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || b.createdAt - a.createdAt);
}

export function selectCards(items: VaultItem[]): CardItem[] {
  return sortCards(items.filter(isCardItem));
}

/** The name shown in lists: nickname, else issuer, else the network. */
export function cardTitle(card: CardData, fallback: string): string {
  return card.nickname || card.issuer || fallback;
}

/** Popular issuers offered as one-tap suggestions (India first, then global). */
export const ISSUER_SUGGESTIONS = [
  'HDFC Bank',
  'ICICI Bank',
  'SBI',
  'Axis Bank',
  'Kotak',
  'IDFC FIRST',
  'Yes Bank',
  'AU Bank',
  'IndusInd',
  'Bank of Baroda',
  'PNB',
  'Amex',
  'Chase',
  'Citi',
  'Capital One',
  'HSBC',
  'Barclays',
  'Revolut',
  'Wise',
] as const;
