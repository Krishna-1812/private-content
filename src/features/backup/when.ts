const DAY = 86_400_000;

/** Whole calendar days between `at` and `now` (0 = today). */
export function daysSince(at: number, now = Date.now()): number {
  const start = (t: number) => {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  return Math.max(0, Math.round((start(now) - start(at)) / DAY));
}

/** i18n key + count for "today" / "yesterday" / "N days ago". */
export function agoKey(at: number, now = Date.now()): { key: 'today' | 'yesterday' | 'days'; count: number } {
  const days = daysSince(at, now);
  return { key: days === 0 ? 'today' : days === 1 ? 'yesterday' : 'days', count: days };
}
