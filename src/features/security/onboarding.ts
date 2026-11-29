import { create } from 'zustand';

import type { GoogleAccount } from '@/features/cloud/account';
import { cloudAvailable } from '@/features/cloud/api';

import { generateRecoveryPhrase } from './crypto/recovery';

/**
 * Choices collected during sign-up. Nothing is persisted until the vault is
 * created. `words` is the recovery key: the Google account's (never shown),
 * or, on a build with no server, a random one.
 */
interface OnboardingState {
  account: GoogleAccount | null;
  pin: string | null;
  words: string[] | null;
  enableBiometrics: boolean;
  setAccount(account: GoogleAccount | null, words: string[] | null): void;
  setPin(pin: string | null): void;
  ensureWords(): string[];
  setEnableBiometrics(v: boolean): void;
  reset(): void;
}

export const useOnboarding = create<OnboardingState>((set, get) => ({
  account: null,
  pin: null,
  words: null,
  enableBiometrics: false,
  setAccount: (account, words) => set({ account, words }),
  setPin: (pin) => set({ pin }),
  ensureWords() {
    const existing = get().words;
    if (existing) return existing;
    const words = generateRecoveryPhrase();
    set({ words });
    return words;
  },
  setEnableBiometrics: (enableBiometrics) => set({ enableBiometrics }),
  reset: () => set({ account: null, pin: null, words: null, enableBiometrics: false }),
}));

/** Google, PIN, confirm, Face ID (no Google step on a build with no server). */
export const onboardingTotal = () => (cloudAvailable() ? 4 : 3);
/** Step number for the steps after Google. */
export const onboardingStep = (n: number) => n + (cloudAvailable() ? 1 : 0);
