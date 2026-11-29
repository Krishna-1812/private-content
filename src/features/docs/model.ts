import type { MediaRef } from '@/features/photos/model';
import type { VaultItem } from '@/features/vault/repository';

import { daysUntil } from './dates';
import { getTemplate, primaryField, type DocTemplate } from './templates';
import { FORMATS, compact, maskAadhaar, maskTail } from './validators';

export const DOC_ITEM_TYPE = 'doc';

/** An image or PDF attached to a document. Encrypted like photos, with its own key. */
export interface DocAttachment {
  id: string;
  kind: 'image' | 'pdf';
  side: 'front' | 'back' | 'page';
  /** Base64 per-attachment AES-256 key. */
  key: string;
  original: MediaRef;
  /** Images only. */
  display: MediaRef | null;
  thumb: MediaRef | null;
  name: string | null;
  addedAt: number;
}

export interface CustomField {
  label: string;
  value: string;
}

export interface DocData {
  template: string;
  /** Optional name, e.g. "Mum's passport". */
  title: string;
  /** Whose document it is ("Me", "Aarav"…). */
  owner: string;
  fields: Record<string, string>;
  extra: CustomField[];
  attachments: DocAttachment[];
  notes: string;
  remindExpiry: boolean;
}

export type DocItem = VaultItem<DocData>;

export function emptyDoc(template: string): DocData {
  return {
    template,
    title: '',
    owner: '',
    fields: {},
    extra: [],
    attachments: [],
    notes: '',
    remindExpiry: true,
  };
}

export function isDocItem(item: VaultItem): item is DocItem {
  const d = item.data as DocData | undefined;
  return item.type === DOC_ITEM_TYPE && !!d && typeof d.template === 'string' && typeof d.fields === 'object';
}

/** Favourites, then soonest expiring, then newest. */
export function sortDocs(docs: DocItem[]): DocItem[] {
  const exp = (d: DocItem) => daysUntil(d.data.fields.expiryDate) ?? Number.POSITIVE_INFINITY;
  return [...docs].sort(
    (a, b) =>
      Number(!!b.favorite) - Number(!!a.favorite) ||
      exp(a) - exp(b) ||
      b.createdAt - a.createdAt ||
      (a.id < b.id ? -1 : 1),
  );
}

export const selectDocs = (items: VaultItem[]) => sortDocs(items.filter(isDocItem));

/** Cleans up a draft before it's encrypted and saved. */
export function normalizeDoc(draft: DocData): DocData {
  const t = getTemplate(draft.template);
  const fields: Record<string, string> = {};
  for (const [k, raw] of Object.entries(draft.fields)) {
    const spec = t.fields.find((f) => f.key === k);
    let v = (raw ?? '').trim();
    if (!v) continue;
    if (spec?.format) v = FORMATS[spec.format](v);
    else if (spec?.upper) v = v.toUpperCase();
    fields[k] = v;
  }
  return {
    ...draft,
    title: draft.title.trim(),
    owner: draft.owner.trim(),
    notes: draft.notes.trim(),
    fields,
    extra: draft.extra
      .map((e) => ({ label: e.label.trim(), value: e.value.trim() }))
      .filter((e) => e.label || e.value),
  };
}

export type ExpiryState = 'expired' | 'soon' | 'ok' | 'none';

/** "soon" starts at the template's first reminder, at least 60 days out. */
export function docExpiry(data: DocData, now = new Date()): { state: ExpiryState; days: number | null } {
  const days = daysUntil(data.fields.expiryDate, now);
  if (days === null) return { state: 'none', days: null };
  const t = getTemplate(data.template);
  const window = Math.max(60, ...t.leadDays.filter((d) => d <= 180));
  return { state: days < 0 ? 'expired' : days <= window ? 'soon' : 'ok', days };
}

/** The main number, masked the way the template asks. */
export function docNumber(data: DocData, { masked }: { masked: boolean }): string {
  const t = getTemplate(data.template);
  const f = primaryField(t);
  const v = f ? (data.fields[f.key] ?? '') : '';
  if (!v || !masked) return v;
  if (f?.mask === 'aadhaar') return maskAadhaar(v);
  if (f?.mask === 'tail') return maskTail(v);
  if (f?.mask === 'full') return '•'.repeat(8);
  return v;
}

export function maskField(
  spec: { mask?: 'aadhaar' | 'tail' | 'full' } | undefined,
  value: string,
): string | undefined {
  if (!spec?.mask || !value) return undefined;
  if (spec.mask === 'aadhaar') return maskAadhaar(value);
  if (spec.mask === 'tail') return maskTail(value);
  return '•'.repeat(8);
}

/** Words searched when filtering the list (never includes hidden numbers in full). */
export function docSearchText(item: DocItem, templateName: string): string {
  const d = item.data;
  return [
    templateName,
    d.title,
    d.owner,
    d.fields.name,
    d.fields.owner,
    d.fields.insurer,
    d.fields.product,
    d.fields.organisation,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

export const frontImage = (data: DocData) =>
  data.attachments.find((a) => a.kind === 'image' && a.side === 'front') ??
  data.attachments.find((a) => a.kind === 'image') ??
  null;

export const hasNumberLike = (data: DocData) => compact(docNumber(data, { masked: false })).length > 0;

export type { DocTemplate };
