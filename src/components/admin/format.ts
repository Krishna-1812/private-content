/** Number, size, time and label formatting for the admin dashboard. */
export const fmtInt = (n: number) =>
  n >= 10_000 ? `${(n / 1000).toFixed(n >= 100_000 ? 0 : 1)}K` : n.toLocaleString('en-US');

export function fmtBytes(b: number) {
  if (b < 1024) return `${b} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = b / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v >= 100 ? v.toFixed(0) : v.toFixed(1)} ${units[i]}`;
}

export function fmtDuration(sec: number) {
  if (!sec || sec < 1) return '—';
  if (sec < 60) return `${Math.round(sec)}s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m ${Math.round(sec % 60)}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

export const fmtDate = (at: string | number | null | undefined) =>
  at ? new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export const fmtDay = (day: string) =>
  new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export function fmtAgo(at: string | null | undefined) {
  if (!at) return 'never';
  const s = (Date.now() - new Date(at).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

const EVENT_NAMES: Record<string, string> = {
  app_open: 'Opened the app',
  app_background: 'Left the app',
  screen_view: 'Viewed a screen',
  item_added: 'Added an item',
  item_edited: 'Edited an item',
  item_deleted: 'Deleted an item',
  unlock: 'Unlocked',
  lock: 'Locked',
  export: 'Shared / exported',
  pin_changed: 'Changed PIN',
  kit_rotated: 'New Recovery Kit',
  decoy_created: 'Set up decoy vault',
  decoy_removed: 'Removed decoy vault',
  breach_check: 'Checked passwords',
  locked_out: 'Locked out (wrong PINs)',
  unlock_decoy: 'Opened decoy vault',
  cloud_sync: 'Synced to cloud',
  cloud_sync_failed: 'Sync failed',
  error: 'App error',
};
export const eventLabel = (name: string) =>
  EVENT_NAMES[name] ?? name.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

const SCREEN_NAMES: Record<string, string> = {
  '/': 'Home',
  '/cards': 'Cards',
  '/photos': 'Photos',
  '/settings': 'Settings',
  '/search': 'Search',
  '/add': 'Add',
  '/cloud': 'Cloud copy',
  '/share': 'Share',
  '/backup': 'Backup',
  '/security': 'PIN & Face ID',
  '/security/center': 'Security Center',
  '/passwords': 'Passwords',
  '/bank': 'Bank',
  '/notes': 'Notes',
  '/medical': 'Medical',
  '/docs': 'IDs & documents',
  '/lock': 'Lock screen',
};
export function screenLabel(path: string): string {
  if (SCREEN_NAMES[path]) return SCREEN_NAMES[path];
  const base = path.replace(/\/:id$/, '');
  if (base !== path) return `${SCREEN_NAMES[base] ?? base} · details`;
  return path;
}

export const TYPE_LABELS: Record<string, string> = {
  card: 'Cards',
  doc: 'IDs & documents',
  secret: 'Passwords & logins',
  bank: 'Bank accounts',
  note: 'Notes',
  medical: 'Medical IDs',
  contact: 'Emergency contacts',
  photo: 'Photos & videos',
  album: 'Albums',
};
