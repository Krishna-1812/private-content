/** The Security Center checklist: what's done, what's left, and a 0–100 score. */

export type SecurityCheckId =
  | 'pin'
  | 'biometrics'
  | 'autoLock'
  | 'account'
  | 'passwords'
  | 'expired'
  | 'intruder'
  | 'decoy'
  | 'wipe'
  | 'backup';

export interface SecurityCheck {
  id: SecurityCheckId;
  done: boolean;
  weight: number;
}

export interface SecurityInputs {
  /** The vault is tied to a Google account and kept in the cloud. */
  accountLinked: boolean;
  biometricsEnabled: boolean;
  /** Biometrics can't be turned on (no hardware / not enrolled / web). */
  biometricsUnavailable: boolean;
  autoLockMs: number;
  /** Password health 0–100, or null when there are no passwords yet. */
  passwordScore: number | null;
  expiredCount: number;
  intruderSelfie: boolean;
  hasDecoy: boolean;
  wipeAfter: number;
  /** Epoch ms of the last backup (0 = never). */
  lastBackupAt: number;
  now?: number;
}

const WEIGHTS: Record<SecurityCheckId, number> = {
  pin: 10,
  account: 10,
  biometrics: 15,
  autoLock: 15,
  passwords: 15,
  expired: 10,
  intruder: 10,
  decoy: 10,
  wipe: 5,
  backup: 15,
};

/** A backup counts as recent for 30 days. */
export const BACKUP_FRESH_MS = 30 * 86_400_000;

/** Auto-lock of one minute or less counts as "tight". */
export const TIGHT_AUTO_LOCK_MS = 60_000;

export function securityChecks(input: SecurityInputs): SecurityCheck[] {
  const done: Record<SecurityCheckId, boolean> = {
    // A PIN is required to create a vault.
    pin: true,
    account: input.accountLinked,
    biometrics: input.biometricsEnabled,
    autoLock: input.autoLockMs <= TIGHT_AUTO_LOCK_MS,
    passwords: input.passwordScore === null || input.passwordScore >= 80,
    expired: input.expiredCount === 0,
    intruder: input.intruderSelfie,
    decoy: input.hasDecoy,
    wipe: input.wipeAfter > 0,
    backup: input.lastBackupAt > 0 && (input.now ?? Date.now()) - input.lastBackupAt <= BACKUP_FRESH_MS,
  };
  return (
    (Object.keys(WEIGHTS) as SecurityCheckId[])
      // A phone without biometrics shouldn't be marked down for it.
      .filter((id) => !(id === 'biometrics' && input.biometricsUnavailable && !input.biometricsEnabled))
      .map((id) => ({ id, done: done[id], weight: WEIGHTS[id] }))
  );
}

/** Weighted share of finished checks, 0–100. */
export function securityScore(checks: SecurityCheck[]): number {
  const total = checks.reduce((s, c) => s + c.weight, 0);
  if (!total) return 0;
  const got = checks.reduce((s, c) => s + (c.done ? c.weight : 0), 0);
  return Math.round((got / total) * 100);
}

export type ScoreBand = 'strong' | 'good' | 'weak';

export const scoreBand = (score: number): ScoreBand =>
  score >= 85 ? 'strong' : score >= 60 ? 'good' : 'weak';

/** Unfinished checks first (heaviest first), then finished ones. */
export function sortChecks(checks: SecurityCheck[]): SecurityCheck[] {
  return [...checks].sort((a, b) => Number(a.done) - Number(b.done) || b.weight - a.weight);
}
