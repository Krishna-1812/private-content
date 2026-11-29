import { NETWORKS, formatCardNumber } from '@/features/cards/cardNumber';
import { isCardItem, type CardData } from '@/features/cards/model';
import { formatIsoDate } from '@/features/docs/dates';
import { isDocItem, type DocAttachment, type DocData } from '@/features/docs/model';
import { getTemplate } from '@/features/docs/templates';
import { isContactItem, isMedicalItem, type ContactData, type MedicalData } from '@/features/medical/model';
import { isNoteItem, type NoteData } from '@/features/notes/model';
import type { VaultItem } from '@/features/vault/repository';

/**
 * What a record looks like when it's shared: a list of fields the person can
 * switch on and off, plus (for documents) its scans and PDFs. Secrets that
 * should never leave — a card's CVV and PIN — are simply never listed.
 */
export type ShareKind = 'card' | 'doc' | 'note' | 'medical';

export interface ShareField {
  key: string;
  label: string;
  value: string;
  /** Included unless the person switches it off. */
  on: boolean;
  /** Worth a second thought (full card number, ID numbers…). */
  sensitive?: boolean;
  /** Printed without its label (a note's text). */
  bare?: boolean;
  /** Only one of a group can be on at a time (masked vs full card number). */
  group?: string;
}

export interface ShareSpec {
  kind: ShareKind;
  title: string;
  subtitle: string;
  fields: ShareField[];
  attachments: DocAttachment[];
}

type T = (key: string, opts?: Record<string, unknown>) => string;

const list = (xs: string[]) => xs.filter(Boolean).join(', ');

function cardSpec(d: CardData, t: T): ShareSpec {
  const network = d.network ? NETWORKS[d.network].label : '';
  const last4 = d.number.slice(-4);
  const title = d.nickname || [d.issuer, network].filter(Boolean).join(' ') || t('share.kinds.card');
  const fields: ShareField[] = [
    { key: 'issuer', label: t('cards.fieldIssuer'), value: d.issuer, on: true },
    { key: 'network', label: t('share.network'), value: network, on: true },
    { key: 'kind', label: t('cards.fieldKind'), value: t(`cards.kind.${d.kind}`), on: true },
    { key: 'holder', label: t('cards.fieldHolder'), value: d.holder, on: true },
    {
      key: 'last4',
      label: t('share.cardEnding'),
      value: last4 ? `•••• ${last4}` : '',
      on: true,
      group: 'number',
    },
    {
      key: 'number',
      label: t('cards.fieldNumber'),
      value: d.number ? formatCardNumber(d.number, d.network) : '',
      on: false,
      sensitive: true,
      group: 'number',
    },
    { key: 'expiry', label: t('cards.fieldExpiry'), value: d.expiry, on: false, sensitive: true },
    { key: 'phone', label: t('cards.fieldPhone'), value: d.supportPhone, on: true },
    { key: 'limit', label: t('cards.fieldLimit'), value: d.creditLimit, on: false },
    { key: 'notes', label: t('cards.fieldNotes'), value: d.notes, on: false },
  ];
  return {
    kind: 'card',
    title,
    subtitle: [t(`cards.kind.${d.kind}`), t('share.kinds.card')].join(' · '),
    fields: fields.filter((f) => f.value),
    attachments: [],
  };
}

function docSpec(d: DocData, t: T): ShareSpec {
  const tpl = getTemplate(d.template);
  const templateName = t(`docs.templates.${tpl.id}.name`);
  const fields: ShareField[] = [];
  if (d.owner) fields.push({ key: 'owner', label: t('share.owner'), value: d.owner, on: true });
  for (const f of tpl.fields) {
    const raw = d.fields[f.key];
    if (!raw) continue;
    const value =
      f.kind === 'date' ? formatIsoDate(raw) : f.kind === 'select' ? t(`docs.options.${raw}`) : raw;
    fields.push({
      key: `f:${f.key}`,
      label: t(`docs.fields.${f.key}`),
      value,
      on: true,
      ...(f.mask ? { sensitive: true } : {}),
    });
  }
  d.extra.forEach((x, i) => {
    if (x.label && x.value) fields.push({ key: `x:${i}`, label: x.label, value: x.value, on: true });
  });
  if (d.notes) fields.push({ key: 'notes', label: t('share.notes'), value: d.notes, on: false });
  return {
    kind: 'doc',
    title: d.title || templateName,
    subtitle: d.title ? templateName : t('share.kinds.doc'),
    fields,
    attachments: d.attachments,
  };
}

function noteSpec(d: NoteData, t: T): ShareSpec {
  const body =
    d.kind === 'checklist' ? d.items.map((i) => `${i.done ? '☑' : '☐'} ${i.text}`).join('\n') : d.body;
  const fields: ShareField[] = [
    { key: 'title', label: t('share.noteTitle'), value: d.title, on: true, bare: true },
    { key: 'body', label: t('share.noteBody'), value: body, on: true, bare: true },
    {
      key: 'tags',
      label: t('share.tags'),
      value: d.tags.map((x) => `#${x}`).join(' '),
      on: false,
      bare: true,
    },
  ];
  return {
    kind: 'note',
    title: d.title || t('share.kinds.note'),
    subtitle: t('share.kinds.note'),
    fields: fields.filter((f) => f.value),
    attachments: [],
  };
}

function medicalSpec(d: MedicalData, contacts: ContactData[], t: T): ShareSpec {
  const f = (k: string) => t(`medical.fields.${k}`);
  const fields: ShareField[] = [
    { key: 'person', label: f('name'), value: d.person, on: true },
    { key: 'dob', label: f('dob'), value: d.dob ? formatIsoDate(d.dob) : '', on: true },
    { key: 'blood', label: f('bloodGroup'), value: d.bloodGroup, on: true },
    { key: 'allergies', label: f('allergies'), value: list(d.allergies), on: true },
    { key: 'conditions', label: f('conditions'), value: list(d.conditions), on: true },
    {
      key: 'meds',
      label: f('medications'),
      value: d.medications
        .filter((m) => m.name)
        .map((m) => [m.name, m.dose, m.schedule].filter(Boolean).join(' · '))
        .join('\n'),
      on: true,
    },
    { key: 'donor', label: f('organDonor'), value: d.organDonor ? t('common.yes') : '', on: true },
    { key: 'height', label: f('height'), value: d.heightCm, on: false },
    { key: 'weight', label: f('weight'), value: d.weightKg, on: false },
    {
      key: 'doctors',
      label: f('doctors'),
      value: d.doctors
        .filter((x) => x.name)
        .map((x) => [x.name, x.specialty, x.phone].filter(Boolean).join(' · '))
        .join('\n'),
      on: false,
    },
    {
      key: 'contacts',
      label: t('medical.card.contacts'),
      value: [...contacts]
        .sort((a, b) => Number(b.primary) - Number(a.primary))
        .map((c) => [c.name, c.relation, c.phone].filter(Boolean).join(' · '))
        .join('\n'),
      on: true,
    },
    { key: 'healthId', label: f('healthId'), value: d.healthId, on: false, sensitive: true },
    { key: 'notes', label: f('notes'), value: d.notes, on: false },
  ];
  return {
    kind: 'medical',
    title: d.person || t('medical.medicalId'),
    subtitle: t('medical.medicalId'),
    fields: fields.filter((x) => x.value),
    attachments: [],
  };
}

/** The share spec for any shareable record, or null if this kind can't be shared. */
export function shareSpecFor(item: VaultItem, all: VaultItem[], t: T): ShareSpec | null {
  if (isCardItem(item)) return cardSpec(item.data, t);
  if (isDocItem(item)) return docSpec(item.data, t);
  if (isNoteItem(item)) return noteSpec(item.data, t);
  if (isMedicalItem(item))
    return medicalSpec(
      item.data,
      all.filter(isContactItem).map((c) => c.data),
      t,
    );
  return null;
}

/** The fields switched on by default. */
export const defaultSelection = (spec: ShareSpec) =>
  new Set(spec.fields.filter((f) => f.on).map((f) => f.key));

/** Switches a field, keeping at most one field per group on. */
export function toggleField(spec: ShareSpec, selected: Set<string>, key: string): Set<string> {
  const next = new Set(selected);
  if (next.has(key)) {
    next.delete(key);
    return next;
  }
  const group = spec.fields.find((f) => f.key === key)?.group;
  if (group) for (const f of spec.fields) if (f.group === group) next.delete(f.key);
  next.add(key);
  return next;
}

/** The chosen fields, in order. */
export const chosenFields = (spec: ShareSpec, selected: Set<string>) =>
  spec.fields.filter((f) => selected.has(f.key));

/** Plain text for messages and email. */
export function composeShareText(spec: ShareSpec, selected: Set<string>): string {
  const fields = chosenFields(spec, selected);
  if (!fields.length) return '';
  const lines: string[] = [];
  const labelled = fields.filter((f) => !f.bare);
  if (spec.kind !== 'note') lines.push(spec.title, '');
  for (const f of fields) {
    if (f.bare) {
      lines.push(f.value, '');
      continue;
    }
    lines.push(f.value.includes('\n') ? `${f.label}:\n${f.value}` : `${f.label}: ${f.value}`);
  }
  if (!labelled.length) while (lines.at(-1) === '') lines.pop();
  return lines.join('\n').trim();
}
