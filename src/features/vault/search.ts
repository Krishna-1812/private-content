import { cardTintKey } from '@/features/cards/brands';
import { NETWORKS, lastFour } from '@/features/cards/cardNumber';
import { cardTitle, isCardItem } from '@/features/cards/model';
import { bankTitle, isBankItem } from '@/features/bank/model';
import { maskAccount } from '@/features/bank/validators';
import { docNumber, isDocItem } from '@/features/docs/model';
import { isContactItem, isMedicalItem } from '@/features/medical/model';
import { isNoteItem, notePreview } from '@/features/notes/model';
import { hostOf, isSecretItem, secretTitle } from '@/features/passwords/model';
import { isAlbumItem } from '@/features/photos/model';

import type { CategoryId } from './categories';
import type { VaultItem } from './repository';

/**
 * One searchable entry per item, built in memory from decrypted items
 * (never written anywhere). Hidden values — full card numbers, passwords,
 * PINs, seed words — are never part of what's searched.
 */
export type Href =
  | {
      pathname:
        | '/cards/[id]'
        | '/docs/[id]'
        | '/passwords/[id]'
        | '/bank/[id]'
        | '/medical/[id]'
        | '/photos/album/[id]';
      params: { id: string };
    }
  | { pathname: '/notes/edit' | '/medical/contact'; params: { id: string } };

export interface SearchEntry {
  id: string;
  section: CategoryId;
  title: string;
  subtitle: string;
  favorite: boolean;
  updatedAt: number;
  href: Href;
  /** Lower-cased, accent-free text to match against. */
  haystack: string;
  tags: string[];
  /** For drawing the right icon (template, secret kind, card theme…). */
  meta: { kind: string; extra?: string };
}

/** Looks up translated labels (template names, kinds…). */
export type Label = (key: string) => string;

export const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

const hay = (...parts: (string | null | undefined | false)[]) => fold(parts.filter(Boolean).join(' '));

export function buildSearchEntries(items: VaultItem[], label: Label): SearchEntry[] {
  const out: SearchEntry[] = [];
  const base = (i: VaultItem) => ({
    id: i.id,
    favorite: !!i.favorite,
    updatedAt: i.updatedAt,
    tags: [] as string[],
  });
  for (const i of items) {
    if (isCardItem(i)) {
      const d = i.data;
      const network = d.network ? NETWORKS[d.network].label : '';
      const title = cardTitle(d, network || label('cards.title'));
      out.push({
        ...base(i),
        section: 'cards',
        title,
        subtitle: `${label(`cards.kind.${d.kind}`)} •• ${lastFour(d.number)}`,
        href: { pathname: '/cards/[id]', params: { id: i.id } },
        haystack: hay(
          title,
          d.issuer,
          d.nickname,
          d.holder,
          network,
          label(`cards.kind.${d.kind}`),
          lastFour(d.number),
        ),
        meta: { kind: 'card', extra: cardTintKey(d) },
      });
    } else if (isDocItem(i)) {
      const d = i.data;
      const name = label(`docs.templates.${d.template}.name`);
      out.push({
        ...base(i),
        section: 'ids',
        title: d.title || name,
        subtitle: [d.title ? name : null, d.owner || d.fields.name, docNumber(d, { masked: true })]
          .filter(Boolean)
          .join(' · '),
        href: { pathname: '/docs/[id]', params: { id: i.id } },
        haystack: hay(
          name,
          d.title,
          d.owner,
          d.fields.name,
          d.fields.insurer,
          d.fields.product,
          d.fields.organisation,
          d.fields.owner,
        ),
        meta: { kind: 'doc', extra: d.template },
      });
    } else if (isSecretItem(i)) {
      const d = i.data;
      const title = secretTitle(d) || label(`passwords.kinds.${d.kind}`);
      out.push({
        ...base(i),
        section: 'passwords',
        title,
        subtitle:
          d.kind === 'login'
            ? [d.username, hostOf(d.url)].filter(Boolean).join(' · ')
            : label(`passwords.kinds.${d.kind}`),
        href: { pathname: '/passwords/[id]', params: { id: i.id } },
        haystack: hay(title, d.username, hostOf(d.url), label(`passwords.kinds.${d.kind}`), d.email),
        meta: { kind: 'secret', extra: d.kind },
      });
    } else if (isBankItem(i)) {
      const d = i.data;
      out.push({
        ...base(i),
        section: 'bank',
        title: bankTitle(d),
        subtitle: [maskAccount(d.accountNumber), d.ifsc].filter(Boolean).join(' · '),
        href: { pathname: '/bank/[id]', params: { id: i.id } },
        haystack: hay(
          d.bank,
          d.nickname,
          d.holder,
          d.ifsc,
          d.branch,
          ...d.upiIds,
          label(`bank.types.${d.accountType}`),
        ),
        meta: { kind: 'bank', extra: d.theme },
      });
    } else if (isNoteItem(i)) {
      const d = i.data;
      const firstLine = (d.kind === 'text' ? d.body : (d.items[0]?.text ?? '')).split('\n')[0]!.slice(0, 60);
      out.push({
        ...base(i),
        section: 'notes',
        title: d.title || firstLine || label('notes.untitled'),
        subtitle: d.tags.length ? d.tags.map((t) => `#${t}`).join(' ') : notePreview(d, 60).split('\n')[0]!,
        href: { pathname: '/notes/edit', params: { id: i.id } },
        haystack: hay(d.title, d.body, ...d.items.map((x) => x.text), ...d.tags),
        tags: d.tags,
        meta: { kind: 'note', extra: d.theme },
      });
    } else if (isMedicalItem(i)) {
      const d = i.data;
      out.push({
        ...base(i),
        section: 'medical',
        title: d.person || label('medical.me'),
        subtitle:
          [d.bloodGroup, ...d.allergies.slice(0, 2)].filter(Boolean).join(' · ') ||
          label('medical.medicalId'),
        href: { pathname: '/medical/[id]', params: { id: i.id } },
        haystack: hay(
          d.person,
          label('medical.medicalId'),
          d.bloodGroup,
          ...d.allergies,
          ...d.conditions,
          ...d.medications.map((m) => m.name),
          ...d.doctors.map((x) => x.name),
        ),
        meta: { kind: 'medical' },
      });
    } else if (isContactItem(i)) {
      const d = i.data;
      out.push({
        ...base(i),
        section: 'medical',
        title: d.name,
        subtitle: [d.relation, d.phone].filter(Boolean).join(' · '),
        href: { pathname: '/medical/contact', params: { id: i.id } },
        haystack: hay(d.name, d.relation, d.phone, label('medical.contact')),
        meta: { kind: 'contact' },
      });
    } else if (isAlbumItem(i)) {
      out.push({
        ...base(i),
        section: 'photos',
        title: i.data.name,
        subtitle: label('photos.albums'),
        href: { pathname: '/photos/album/[id]', params: { id: i.id } },
        haystack: hay(i.data.name, label('photos.albums')),
        meta: { kind: 'album', extra: i.data.theme },
      });
    }
  }
  return out;
}

/**
 * Every word must match. "#travel" matches the tag exactly. Results are
 * ranked: title starts with the query, then title contains it, then the rest.
 */
export function searchEntries(entries: SearchEntry[], query: string, limit = 60): SearchEntry[] {
  const raw = query.trim();
  if (!raw) return [];
  const words = fold(raw).split(/\s+/).filter(Boolean);
  const tags = words.filter((w) => w.startsWith('#') && w.length > 1).map((w) => w.slice(1));
  const terms = words.filter((w) => !w.startsWith('#'));
  const q = terms.join(' ');
  const scored: { e: SearchEntry; score: number }[] = [];
  for (const e of entries) {
    if (tags.length && !tags.every((t) => e.tags.includes(t))) continue;
    if (!terms.every((w) => e.haystack.includes(w) || fold(e.title).includes(w))) continue;
    const title = fold(e.title);
    let score = 0;
    if (q && title.startsWith(q)) score += 100;
    else if (q && title.includes(q)) score += 60;
    if (terms.some((w) => title.split(/\s+/).some((tw) => tw.startsWith(w)))) score += 20;
    if (e.favorite) score += 5;
    scored.push({ e, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || b.e.updatedAt - a.e.updatedAt)
    .slice(0, limit)
    .map((s) => s.e);
}
