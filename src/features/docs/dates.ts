/**
 * Calendar dates for documents (issue, expiry, birth…) are stored as
 * "YYYY-MM-DD" with no time zone, and typed in the person's local order.
 */
export type DateOrder = 'DMY' | 'MDY' | 'YMD';

/** Regions that write month first. */
const MDY = new Set(['US', 'PH', 'FM', 'MH', 'PW', 'GU', 'AS', 'MP', 'PR', 'VI', 'UM', 'BZ']);
const YMD = new Set(['CN', 'JP', 'KR', 'TW', 'HU', 'LT', 'MN', 'IR']);

export function dateOrderForRegion(region: string | null | undefined): DateOrder {
  const r = (region ?? '').toUpperCase();
  if (MDY.has(r)) return 'MDY';
  if (YMD.has(r)) return 'YMD';
  return 'DMY';
}

export const datePlaceholder = (order: DateOrder) =>
  order === 'MDY' ? 'MM/DD/YYYY' : order === 'YMD' ? 'YYYY/MM/DD' : 'DD/MM/YYYY';

/** Inserts slashes while typing digits. */
export function formatDateInput(raw: string, order: DateOrder): string {
  const d = raw.replace(/\D/g, '').slice(0, 8);
  const cuts = order === 'YMD' ? [4, 6] : [2, 4];
  let out = '';
  for (let i = 0; i < d.length; i++) {
    if (i === cuts[0] || i === cuts[1]) out += '/';
    out += d[i];
  }
  return out;
}

function valid(y: number, m: number, d: number) {
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** "31/12/2030" → "2030-12-31"; null if incomplete or impossible. */
export function parseDateInput(text: string, order: DateOrder): string | null {
  const d = text.replace(/\D/g, '');
  if (d.length !== 8) return null;
  const [y, m, day] =
    order === 'YMD'
      ? [+d.slice(0, 4), +d.slice(4, 6), +d.slice(6, 8)]
      : order === 'MDY'
        ? [+d.slice(4, 8), +d.slice(0, 2), +d.slice(2, 4)]
        : [+d.slice(4, 8), +d.slice(2, 4), +d.slice(0, 2)];
  return valid(y, m, day) ? `${y}-${pad(m)}-${pad(day)}` : null;
}

/** "2030-12-31" → "31/12/2030" for editing. */
export function isoToInput(iso: string | null | undefined, order: DateOrder): string {
  const p = parseIso(iso);
  if (!p) return '';
  const { y, m, d } = p;
  return order === 'YMD'
    ? `${y}/${pad(m)}/${pad(d)}`
    : order === 'MDY'
      ? `${pad(m)}/${pad(d)}/${y}`
      : `${pad(d)}/${pad(m)}/${y}`;
}

export function parseIso(iso: string | null | undefined): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!m) return null;
  const [y, mo, d] = [+m[1]!, +m[2]!, +m[3]!];
  return valid(y, mo, d) ? { y, m: mo, d } : null;
}

/** Local midnight of the date. */
export function isoToDate(iso: string | null | undefined): Date | null {
  const p = parseIso(iso);
  return p ? new Date(p.y, p.m - 1, p.d) : null;
}

/** Whole days from today to the date (negative if past). */
export function daysUntil(iso: string | null | undefined, now = new Date()): number | null {
  const date = isoToDate(iso);
  if (!date) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((date.getTime() - today.getTime()) / 86_400_000);
}

export function formatIsoDate(iso: string | null | undefined, locale?: string): string {
  const date = isoToDate(iso);
  return date ? date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}
