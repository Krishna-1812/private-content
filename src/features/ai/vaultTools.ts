import { NETWORKS, expiryEnd, lastFour, parseExpiry } from '@/features/cards/cardNumber';
import { cardTitle, isCardItem } from '@/features/cards/model';
import { bankTitle, isBankItem } from '@/features/bank/model';
import { maskAccount } from '@/features/bank/validators';
import { daysUntil } from '@/features/docs/dates';
import { isDocItem, maskField } from '@/features/docs/model';
import { getTemplate } from '@/features/docs/templates';
import { isContactItem, isMedicalItem } from '@/features/medical/model';
import { isNoteItem } from '@/features/notes/model';
import { hostOf, isSecretItem, secretTitle } from '@/features/passwords/model';
import { isAlbumItem, isPhotoItem } from '@/features/photos/model';
import type { CategoryId } from '@/features/vault/categories';
import type { VaultItem } from '@/features/vault/repository';
import { fold, searchEntries, type Label, type SearchEntry } from '@/features/vault/search';

/**
 * The tools Ask My Wallet's AI calls. They run here on the phone, over the
 * decrypted items in memory, and return only what's safe to send: anything
 * the app hides behind press-and-hold (passwords, PINs, CVVs, full card,
 * account and ID numbers, recovery words) goes out as "[hidden]" with a field
 * key. The AI writes [[secret:ID:FIELD]] and the phone shows the value itself.
 */
export const AI_SECTIONS = ['all', 'cards', 'ids', 'passwords', 'bank', 'notes', 'medical', 'photos'] as const;
export type AiSection = (typeof AI_SECTIONS)[number];

export const HIDDEN = '[hidden]';

export interface ToolContext {
  items: VaultItem[];
  entries: SearchEntry[];
  label: Label;
  now?: Date;
}

/** What the phone is doing, for the status line under the question. */
export type ToolActivity =
  | { kind: 'search'; query: string }
  | { kind: 'list'; section: AiSection }
  | { kind: 'open'; title: string }
  | { kind: 'expiring'; days: number };

export interface ToolRun {
  content: string;
  isError: boolean;
  activity: ToolActivity;
}

const brief = (e: SearchEntry) => ({ id: e.id, section: e.section, title: e.title, subtitle: e.subtitle });
const asSection = (s: unknown): AiSection =>
  (AI_SECTIONS as readonly string[]).includes(String(s)) ? (s as AiSection) : 'all';
const inSection = (entries: SearchEntry[], section: AiSection) =>
  section === 'all' ? entries : entries.filter((e) => e.section === (section as CategoryId));

/**
 * Like the search screen (every word must match), but when that finds
 * nothing it falls back to items matching any word, most matches first:
 * the AI often adds words such as "expiry" that aren't in an item's name.
 */
export function aiSearch(entries: SearchEntry[], query: string, limit = 20): SearchEntry[] {
  const strict = searchEntries(entries, query, limit);
  if (strict.length) return strict;
  const words = fold(query)
    .split(/\s+/)
    .map((w) => w.replace(/^#/, ''))
    .filter((w) => w.length > 1);
  return entries
    .map((e) => ({ e, n: words.filter((w) => e.haystack.includes(w) || fold(e.title).includes(w)).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || b.e.updatedAt - a.e.updatedAt)
    .slice(0, limit)
    .map((x) => x.e);
}

interface Hidden {
  field: string;
  label: string;
  /** A safe hint, such as the last four digits. */
  preview?: string;
}

interface Described {
  id: string;
  section: CategoryId;
  type: string;
  title: string;
  details: Record<string, unknown>;
  hidden: Hidden[];
}

const clean = (o: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) => v !== '' && v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0),
    ),
  );

const isoDay = (ms: number | null | undefined) => (ms ? new Date(ms).toISOString().slice(0, 10) : undefined);

/** The safe-to-send view of one item, or null for things Ask doesn't read (single photos). */
export function describeItem(item: VaultItem, ctx: Pick<ToolContext, 'items' | 'label'>): Described | null {
  const { label } = ctx;
  const base = { id: item.id, favorite: !!item.favorite, updated: isoDay(item.updatedAt) };

  if (isCardItem(item)) {
    const d = item.data;
    const network = d.network ? NETWORKS[d.network].label : '';
    const hidden: Hidden[] = [];
    if (d.number) hidden.push({ field: 'number', label: 'Card number', preview: `•• ${lastFour(d.number)}` });
    if (d.cvv) hidden.push({ field: 'cvv', label: 'CVV' });
    if (d.pin) hidden.push({ field: 'pin', label: 'PIN' });
    return {
      id: item.id,
      section: 'cards',
      type: `${label(`cards.kind.${d.kind}`)} card`,
      title: cardTitle(d, network || label('cards.title')),
      details: clean({
        ...base,
        network,
        issuer: d.issuer,
        nickname: d.nickname,
        holder: d.holder,
        lastFour: d.number ? lastFour(d.number) : '',
        expires: d.expiry,
        billDueDay: d.billDueDay,
        creditLimit: d.creditLimit,
        supportPhone: d.supportPhone,
        notes: d.notes,
      }),
      hidden,
    };
  }

  if (isDocItem(item)) {
    const d = item.data;
    const t = getTemplate(d.template);
    const name = label(`docs.templates.${d.template}.name`);
    const fields: Record<string, string> = {};
    const hidden: Hidden[] = [];
    for (const spec of t.fields) {
      const v = d.fields[spec.key];
      if (!v) continue;
      const fieldLabel = label(`docs.fields.${spec.key}`);
      const masked = maskField(spec, v);
      if (masked !== undefined) {
        hidden.push({ field: `fields.${spec.key}`, label: fieldLabel, preview: masked });
      } else {
        fields[fieldLabel] = spec.kind === 'select' ? label(`docs.options.${v}`) : v;
      }
    }
    for (const e of d.extra) if (e.label || e.value) fields[e.label || 'Extra'] = e.value;
    const days = daysUntil(d.fields.expiryDate);
    return {
      id: item.id,
      section: 'ids',
      type: name,
      title: d.title || name,
      details: clean({
        ...base,
        owner: d.owner,
        fields,
        daysUntilExpiry: days,
        notes: d.notes,
        attachments: d.attachments.length || undefined,
      }),
      hidden,
    };
  }

  if (isSecretItem(item)) {
    const d = item.data;
    const hidden: Hidden[] = [];
    if (d.password) hidden.push({ field: 'password', label: d.kind === 'wifi' ? 'Wi-Fi password' : 'Password' });
    if (d.codes.length) hidden.push({ field: 'codes', label: 'Backup codes' });
    if (d.words.length) hidden.push({ field: 'words', label: 'Recovery words' });
    if (d.passphrase) hidden.push({ field: 'passphrase', label: 'Passphrase' });
    if (d.licenseKey) hidden.push({ field: 'licenseKey', label: 'Licence key' });
    if (d.notes) hidden.push({ field: 'notes', label: 'Notes' });
    return {
      id: item.id,
      section: 'passwords',
      type: label(`passwords.kinds.${d.kind}`),
      title: secretTitle(d) || label(`passwords.kinds.${d.kind}`),
      details: clean({
        ...base,
        username: d.username,
        website: hostOf(d.url),
        email: d.email,
        wifiSecurity: d.kind === 'wifi' ? d.security : undefined,
        hiddenNetwork: d.kind === 'wifi' && d.hidden ? true : undefined,
        passwordChanged: isoDay(d.passwordChangedAt),
        expires: d.expiryDate,
        codesLeft: d.codes.length ? d.codes.filter((c) => !c.used).length : undefined,
        foundInBreaches: d.breach ? d.breach.count : undefined,
      }),
      hidden,
    };
  }

  if (isBankItem(item)) {
    const d = item.data;
    const hidden: Hidden[] = [];
    if (d.accountNumber)
      hidden.push({ field: 'accountNumber', label: 'Account number', preview: maskAccount(d.accountNumber) });
    if (d.iban) hidden.push({ field: 'iban', label: 'IBAN', preview: maskAccount(d.iban) });
    if (d.customerId) hidden.push({ field: 'customerId', label: 'Customer ID' });
    if (d.netBankingId) hidden.push({ field: 'netBankingId', label: 'Net banking ID' });
    if (d.netBankingPassword) hidden.push({ field: 'netBankingPassword', label: 'Net banking password' });
    return {
      id: item.id,
      section: 'bank',
      type: `${label(`bank.types.${d.accountType}`)} account`,
      title: bankTitle(d),
      details: clean({
        ...base,
        bank: d.bank,
        nickname: d.nickname,
        holder: d.holder,
        ifsc: d.ifsc,
        micr: d.micr,
        branch: d.branch,
        swift: d.swift,
        upiIds: d.upiIds,
        phone: d.phone,
        notes: d.notes,
      }),
      hidden,
    };
  }

  if (isNoteItem(item)) {
    const d = item.data;
    return {
      id: item.id,
      section: 'notes',
      type: d.kind === 'checklist' ? 'Checklist' : 'Note',
      title: d.title || label('notes.untitled'),
      details: clean({
        ...base,
        body: d.kind === 'text' ? d.body : undefined,
        checklist: d.kind === 'checklist' ? d.items.map((x) => `${x.done ? '[x]' : '[ ]'} ${x.text}`) : undefined,
        tags: d.tags,
      }),
      hidden: [],
    };
  }

  if (isMedicalItem(item)) {
    const d = item.data;
    return {
      id: item.id,
      section: 'medical',
      type: 'Medical ID',
      title: d.person || label('medical.me'),
      details: clean({
        ...base,
        dateOfBirth: d.dob,
        bloodGroup: d.bloodGroup,
        heightCm: d.heightCm,
        weightKg: d.weightKg,
        allergies: d.allergies,
        conditions: d.conditions,
        medications: d.medications.map((m) => [m.name, m.dose, m.schedule].filter(Boolean).join(', ')),
        doctors: d.doctors.map((x) => [x.name, x.specialty, x.phone].filter(Boolean).join(', ')),
        organDonor: d.organDonor || undefined,
        notes: d.notes,
      }),
      hidden: d.healthId ? [{ field: 'healthId', label: 'Health ID', preview: `••••${d.healthId.slice(-4)}` }] : [],
    };
  }

  if (isContactItem(item)) {
    const d = item.data;
    return {
      id: item.id,
      section: 'medical',
      type: 'Emergency contact',
      title: d.name,
      details: clean({
        ...base,
        relation: d.relation,
        phone: d.phone,
        altPhone: d.altPhone,
        primary: d.primary || undefined,
        notes: d.notes,
      }),
      hidden: [],
    };
  }

  if (isAlbumItem(item)) {
    const photos = ctx.items.filter((p) => isPhotoItem(p) && p.data.albumIds.includes(item.id)).length;
    return {
      id: item.id,
      section: 'photos',
      type: 'Photo album',
      title: item.data.name,
      details: clean({ ...base, photos }),
      hidden: [],
    };
  }
  return null;
}

/** The real value behind [[secret:ID:FIELD]], read on the phone only. */
export function secretValue(item: VaultItem | undefined, field: string): string | null {
  if (!item) return null;
  const pick = (v: unknown) => (typeof v === 'string' && v ? v : null);
  if (isCardItem(item)) {
    if (field === 'number' || field === 'cvv' || field === 'pin') return pick(item.data[field]);
  } else if (isDocItem(item)) {
    if (field.startsWith('fields.')) return pick(item.data.fields[field.slice(7)]);
  } else if (isSecretItem(item)) {
    const d = item.data;
    if (field === 'password' || field === 'passphrase' || field === 'licenseKey' || field === 'notes')
      return pick(d[field]);
    if (field === 'words') return d.words.length ? d.words.join(' ') : null;
    if (field === 'codes') return d.codes.filter((c) => !c.used).map((c) => c.code).join('\n') || null;
  } else if (isBankItem(item)) {
    if (['accountNumber', 'iban', 'customerId', 'netBankingId', 'netBankingPassword'].includes(field))
      return pick(item.data[field as 'accountNumber']);
  } else if (isMedicalItem(item)) {
    if (field === 'healthId') return pick(item.data.healthId);
  }
  return null;
}

/** A readable name for a hidden field, for the reveal chip. */
export function secretLabel(item: VaultItem | undefined, field: string, ctx: Pick<ToolContext, 'items' | 'label'>) {
  if (!item) return null;
  return describeItem(item, ctx)?.hidden.find((h) => h.field === field)?.label ?? null;
}

/** Cards, documents and licences expiring (or expired) within `days`. */
export function upcomingExpiries(items: VaultItem[], label: Label, days: number, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const out: { id: string; section: CategoryId; title: string; expires: string; daysLeft: number }[] = [];
  for (const i of items) {
    if (isCardItem(i)) {
      const exp = parseExpiry(i.data.expiry);
      if (!exp) continue;
      const left = Math.floor((expiryEnd(exp).getTime() - today) / 86_400_000);
      if (left <= days)
        out.push({
          id: i.id,
          section: 'cards',
          title: `${cardTitle(i.data, label('cards.title'))} •• ${lastFour(i.data.number)}`,
          expires: i.data.expiry,
          daysLeft: left,
        });
    } else if (isDocItem(i) && i.data.fields.expiryDate) {
      const left = daysUntil(i.data.fields.expiryDate, now);
      if (left !== null && left <= days)
        out.push({
          id: i.id,
          section: 'ids',
          title: i.data.title || label(`docs.templates.${i.data.template}.name`),
          expires: i.data.fields.expiryDate,
          daysLeft: left,
        });
    } else if (isSecretItem(i) && i.data.expiryDate) {
      const left = daysUntil(i.data.expiryDate, now);
      if (left !== null && left <= days)
        out.push({
          id: i.id,
          section: 'passwords',
          title: secretTitle(i.data) || label('passwords.kinds.licence'),
          expires: i.data.expiryDate,
          daysLeft: left,
        });
    }
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}

/** Runs one tool call from the AI. Never throws: errors go back to the AI as text. */
export function runVaultTool(name: string, input: Record<string, unknown>, ctx: ToolContext): ToolRun {
  const json = (v: unknown) => JSON.stringify(v);
  switch (name) {
    case 'search_vault': {
      const query = String(input.query ?? '').slice(0, 200);
      const section = asSection(input.section);
      const found = aiSearch(inSection(ctx.entries, section), query).map(brief);
      return { content: json({ results: found }), isError: false, activity: { kind: 'search', query } };
    }
    case 'list_section': {
      const section = asSection(input.section);
      const list = inSection(ctx.entries, section);
      return {
        content: json({ total: list.length, items: list.slice(0, 100).map(brief) }),
        isError: false,
        activity: { kind: 'list', section },
      };
    }
    case 'get_item': {
      const item = ctx.items.find((i) => i.id === String(input.id ?? ''));
      const described = item ? describeItem(item, ctx) : null;
      if (!described)
        return { content: json({ error: 'No item with that id' }), isError: true, activity: { kind: 'open', title: '' } };
      return { content: json(described), isError: false, activity: { kind: 'open', title: described.title } };
    }
    case 'upcoming_expiries': {
      const days = Math.max(0, Math.min(3650, Math.round(Number(input.within_days) || 60)));
      return {
        content: json({ today: (ctx.now ?? new Date()).toISOString().slice(0, 10), items: upcomingExpiries(ctx.items, ctx.label, days, ctx.now) }),
        isError: false,
        activity: { kind: 'expiring', days },
      };
    }
    default:
      return {
        content: json({ error: `Unknown tool ${name}. Use search_vault, list_section, get_item or upcoming_expiries.` }),
        isError: true,
        activity: { kind: 'search', query: '' },
      };
  }
}
