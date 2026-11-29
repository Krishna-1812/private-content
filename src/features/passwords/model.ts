import { validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';

import type { VaultItem } from '@/features/vault/repository';

import { estimateStrength } from './strength';

export const SECRET_ITEM_TYPE = 'secret';

export const SECRET_KINDS = ['login', 'wifi', 'codes', 'seed', 'licence'] as const;
export type SecretKind = (typeof SECRET_KINDS)[number];

export interface RecoveryCode {
  code: string;
  used: boolean;
}

/** Everything in the Passwords section. Fields not used by a kind stay empty. */
export interface SecretData {
  kind: SecretKind;
  title: string;
  // Logins
  username: string;
  password: string;
  url: string;
  /** When the password last changed (for "old password" insights). */
  passwordChangedAt: number | null;
  /** Previous passwords, newest first (kept so a change can be undone). */
  history: { password: string; changedAt: number }[];
  // Wi-Fi
  security: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
  // 2FA recovery codes
  codes: RecoveryCode[];
  // Seed phrases
  words: string[];
  passphrase: string;
  // Licences
  licenseKey: string;
  email: string;
  expiryDate: string;
  notes: string;
  /** Last opt-in breach check result for this password. */
  breach: { checkedAt: number; count: number } | null;
}

export type SecretItem = VaultItem<SecretData>;

export function emptySecret(kind: SecretKind): SecretData {
  return {
    kind,
    title: '',
    username: '',
    password: '',
    url: '',
    passwordChangedAt: null,
    history: [],
    security: 'WPA',
    hidden: false,
    codes: [],
    words: [],
    passphrase: '',
    licenseKey: '',
    email: '',
    expiryDate: '',
    notes: '',
    breach: null,
  };
}

export function isSecretItem(item: VaultItem): item is SecretItem {
  const d = item.data as SecretData | undefined;
  return item.type === SECRET_ITEM_TYPE && !!d && (SECRET_KINDS as readonly string[]).includes(d.kind);
}

const nameOf = (s: SecretItem) => (s.data.title || hostOf(s.data.url) || s.data.username).toLowerCase();

/** Favourites first, then A–Z. */
export function sortSecrets(list: SecretItem[]): SecretItem[] {
  return [...list].sort(
    (a, b) => Number(!!b.favorite) - Number(!!a.favorite) || nameOf(a).localeCompare(nameOf(b)),
  );
}

export const selectSecrets = (items: VaultItem[]) => sortSecrets(items.filter(isSecretItem));

/** "https://www.amazon.in/login" → "amazon.in". */
export function hostOf(url: string): string {
  const s = url.trim();
  if (!s) return '';
  const m = /^(?:[a-z][a-z0-9+.-]*:\/\/)?([^/?#:@]+@)?([^/?#:]+)/i.exec(s);
  return (m?.[2] ?? '').replace(/^www\./i, '').toLowerCase();
}

/** Adds https:// when someone types "amazon.in". */
export function normalizeUrl(url: string): string {
  const s = url.trim();
  if (!s) return '';
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`;
}

export function secretTitle(d: SecretData): string {
  if (d.title) return d.title;
  const host = hostOf(d.url);
  if (host) return host.split('.')[0]!.replace(/^./, (c) => c.toUpperCase());
  return '';
}

/** Splits pasted recovery codes ("abcd-efgh 1234 5678\n…") into separate codes. */
export function parseCodes(text: string): RecoveryCode[] {
  const parts = text
    .split(/[\n,;]+/)
    .flatMap((line) => {
      const t = line.trim();
      // "1234 5678" style codes keep their inner space; lists separated by spaces split.
      return /^\S+(\s\S+)?$/.test(t) && t.length <= 20 ? [t] : t.split(/\s+/);
    })
    .map((c) => c.trim())
    .filter(Boolean);
  return [...new Set(parts)].map((code) => ({ code, used: false }));
}

/** "Abandon  ability\nable…" → lower-case words. */
export const parseWords = (text: string) =>
  text
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean);

export type SeedCheck = 'ok' | 'checksum' | 'length' | 'unknownWord' | 'empty';

/** Validates a BIP39 recovery phrase (12/15/18/21/24 English words with checksum). */
export function checkSeed(words: string[]): { result: SeedCheck; unknown: string[] } {
  if (!words.length) return { result: 'empty', unknown: [] };
  const unknown = words.filter((w) => !wordlist.includes(w));
  if (unknown.length) return { result: 'unknownWord', unknown };
  if (![12, 15, 18, 21, 24].includes(words.length)) return { result: 'length', unknown: [] };
  return { result: validateMnemonic(words.join(' '), wordlist) ? 'ok' : 'checksum', unknown: [] };
}

/** Wi-Fi QR payload understood by iPhone and Android cameras. */
export function wifiQrPayload(d: Pick<SecretData, 'title' | 'password' | 'security' | 'hidden'>): string {
  const esc = (s: string) => s.replace(/([\;,:"])/g, '\\$1');
  const parts = [`T:${d.security}`, `S:${esc(d.title)}`];
  if (d.security !== 'nopass') parts.push(`P:${esc(d.password)}`);
  if (d.hidden) parts.push('H:true');
  return `WIFI:${parts.join(';')};;`;
}

/** Prepares a draft for saving; records a password change. */
export function normalizeSecret(draft: SecretData, previous?: SecretData, now = Date.now()): SecretData {
  const d: SecretData = {
    ...draft,
    title: draft.title.trim(),
    username: draft.username.trim(),
    url: normalizeUrl(draft.url),
    email: draft.email.trim(),
    licenseKey: draft.licenseKey.trim(),
    notes: draft.notes.trim(),
    passphrase: draft.passphrase,
    words: draft.kind === 'seed' ? draft.words.map((w) => w.trim().toLowerCase()).filter(Boolean) : [],
    codes: draft.kind === 'codes' ? draft.codes.filter((c) => c.code.trim()) : [],
  };
  if (!previous) {
    d.passwordChangedAt = d.password ? now : null;
  } else if (previous.password !== d.password) {
    d.passwordChangedAt = d.password ? now : null;
    d.breach = null;
    if (previous.password) {
      d.history = [
        { password: previous.password, changedAt: previous.passwordChangedAt ?? now },
        ...previous.history,
      ].slice(0, 5);
    }
  }
  return d;
}

export interface Insights {
  weak: SecretItem[];
  reused: SecretItem[][];
  old: SecretItem[];
  breached: SecretItem[];
  checked: number;
}

const YEAR = 365 * 24 * 3600 * 1000;
const hasPassword = (s: SecretItem) =>
  (s.data.kind === 'login' || s.data.kind === 'wifi') && !!s.data.password;

/** Weak, reused, old and breached passwords across logins and Wi-Fi. */
export function passwordInsights(secrets: SecretItem[], now = Date.now()): Insights {
  const withPw = secrets.filter(hasPassword);
  const groups = new Map<string, SecretItem[]>();
  for (const s of withPw.filter((s) => s.data.kind === 'login')) {
    const list = groups.get(s.data.password) ?? [];
    list.push(s);
    groups.set(s.data.password, list);
  }
  return {
    weak: withPw.filter((s) => estimateStrength(s.data.password).score <= 1),
    reused: [...groups.values()].filter((g) => g.length > 1),
    old: withPw.filter(
      (s) => s.data.kind === 'login' && s.data.passwordChangedAt && now - s.data.passwordChangedAt > YEAR,
    ),
    breached: withPw.filter((s) => (s.data.breach?.count ?? 0) > 0),
    checked: withPw.filter((s) => s.data.breach).length,
  };
}

/** 0–100: share of logins with no issue. */
export function healthScore(secrets: SecretItem[], insights = passwordInsights(secrets)): number | null {
  const logins = secrets.filter((s) => hasPassword(s));
  if (!logins.length) return null;
  const bad = new Set<string>([
    ...insights.weak.map((s) => s.id),
    ...insights.reused.flat().map((s) => s.id),
    ...insights.breached.map((s) => s.id),
  ]);
  const oldOnly = insights.old.filter((s) => !bad.has(s.id)).length;
  return Math.round(((logins.length - bad.size - oldOnly * 0.5) / logins.length) * 100);
}

/** A friendly colour for a site's monogram, stable per name. */
export function monogramHue(name: string): number {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}
