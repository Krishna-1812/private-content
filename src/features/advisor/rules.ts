import { create } from 'zustand';

import { cloudBaseUrl } from '@/features/cloud/api';

import { readCachedRules, writeCachedRules } from './rulesCache';
import type { RulesFile } from './types';

/**
 * The card rules the advisor computes with. A copy ships inside the app (so it
 * works offline from the first launch); the server's /card-rules.json is
 * checked at most every few hours and, when newer, cached on the phone.
 * Whichever copy was built last wins.
 */
const BUNDLED = require('../../../public/card-rules.json') as RulesFile;

const REFRESH_MS = 6 * 60 * 60 * 1000;

interface RulesState {
  file: RulesFile;
  /** Where the rules in use came from. */
  source: 'bundled' | 'cached' | 'server';
  loaded: boolean;
  /** When the server was last asked (ms). */
  fetchedAt: number;
}

export const useRules = create<RulesState>(() => ({ file: BUNDLED, source: 'bundled', loaded: false, fetchedAt: 0 }));

/** A rules file this app version can use. */
export function isRulesFile(x: unknown): x is RulesFile {
  const f = x as Partial<RulesFile> | null;
  return (
    !!f &&
    typeof f.version === 'string' &&
    typeof f.built === 'string' &&
    Array.isArray(f.cards) &&
    f.cards.length > 0 &&
    Array.isArray(f.categories) &&
    Array.isArray(f.merchants) &&
    Array.isArray(f.portals) &&
    !!f.alternatives &&
    typeof f.alternatives === 'object'
  );
}

/** True when `a` was built after `b` (ISO times compare as text). */
const newer = (a: RulesFile, b: RulesFile) => a.built > b.built;

function parse(text: string | null): RulesFile | null {
  if (!text) return null;
  try {
    const f = JSON.parse(text) as unknown;
    return isRulesFile(f) ? f : null;
  } catch {
    return null;
  }
}

let loading: Promise<void> | null = null;

/** Loads the cached rules (if newer than the bundled copy), then checks the server. */
export function loadRules(): Promise<void> {
  loading ??= (async () => {
    const cached = parse(await readCachedRules());
    if (cached && !newer(BUNDLED, cached)) useRules.setState({ file: cached, source: 'cached' });
    useRules.setState({ loaded: true });
    await refreshRules();
  })().finally(() => {
    loading = null;
  });
  return loading;
}

/** Asks the server for its rules; keeps them when they are newer than what's in use. */
export async function refreshRules(force = false): Promise<void> {
  const base = cloudBaseUrl();
  const { fetchedAt, file } = useRules.getState();
  if (base === null || (!force && Date.now() - fetchedAt < REFRESH_MS)) return;
  useRules.setState({ fetchedAt: Date.now() });
  try {
    const res = await fetch(`${base}/card-rules.json`, { headers: { accept: 'application/json' } });
    if (!res.ok) return;
    const text = await res.text();
    const fresh = parse(text);
    if (!fresh || !newer(fresh, file)) return;
    useRules.setState({ file: fresh, source: 'server' });
    await writeCachedRules(text);
  } catch {
    // Offline: keep what we have.
  }
}
