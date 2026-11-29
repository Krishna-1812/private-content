import { create } from 'zustand';

import { CloudError, cloudAvailable, cloudJson } from '@/features/cloud/api';
import { signInWithGoogle } from '@/features/cloud/account';
import { cloudFor, useCloud } from '@/features/cloud/sync';
import { KV_KEYS, secureKV } from '@/features/security/adapters/secureKV';
import { useSession } from '@/features/security/session';

/**
 * AI (Smart scan and Ask My Wallet) runs through the My Wallet server, which
 * holds the Anthropic key. Each vault turns it on once: the friend signs in
 * with Google (or reuses the cloud copy's sign-in) and agrees to the
 * explanation. The sign-in is kept per vault, so a decoy vault never shows
 * the real vault's Google account.
 */
export const AI_CONSENT_VERSION = 1;

export interface AiAccount {
  vaultId: string;
  email: string;
  name: string | null;
  /** Own sign-in token; unused when it rides on the vault's cloud copy. */
  token: string | null;
  /** Uses the cloud copy's Google sign-in (always the fresh token). */
  viaCloud: boolean;
  enabledAt: number;
}

interface AiState {
  loaded: boolean;
  accounts: Record<string, AiAccount>;
  /** Whether the server has AI turned on (null until asked). */
  serverReady: boolean | null;
  /** Set when the server says the sign-in has expired. */
  signedOut: boolean;
}

export const useAi = create<AiState>(() => ({ loaded: false, accounts: {}, serverReady: null, signedOut: false }));

export async function loadAi() {
  try {
    const raw = await secureKV.get(KV_KEYS.ai);
    useAi.setState({ loaded: true, accounts: raw ? (JSON.parse(raw) as Record<string, AiAccount>) : {} });
  } catch {
    useAi.setState({ loaded: true, accounts: {} });
  }
}

async function saveAccounts(accounts: Record<string, AiAccount>) {
  if (Object.keys(accounts).length) await secureKV.set(KV_KEYS.ai, JSON.stringify(accounts));
  else await secureKV.remove(KV_KEYS.ai);
  useAi.setState({ accounts, signedOut: false });
}

/** The AI account of the vault that's open, if AI is on for it. */
export function aiFor(
  accounts: Record<string, AiAccount>,
  session: { vaultId: string } | null | undefined,
): AiAccount | null {
  return session ? (accounts[session.vaultId] ?? null) : null;
}

export function useSessionAi(): AiAccount | null {
  const session = useSession((s) => s.session);
  const accounts = useAi((s) => s.accounts);
  return aiFor(accounts, session);
}

/** Asks the server whether AI is set up there (the Anthropic key is in place). */
export async function checkServerAi(): Promise<boolean> {
  if (!cloudAvailable()) {
    useAi.setState({ serverReady: false });
    return false;
  }
  try {
    const { ai } = await cloudJson<{ ai?: boolean }>('GET', 'config');
    useAi.setState({ serverReady: !!ai });
    return !!ai;
  } catch {
    // Offline: don't claim it's missing.
    return useAi.getState().serverReady ?? false;
  }
}

function openSession() {
  const { session, status } = useSession.getState();
  if (!session || status !== 'unlocked') throw new Error('Unlock My Wallet first');
  return session;
}

/** The token to send with AI requests for the open vault. */
export function aiToken(): string {
  const session = openSession();
  const account = aiFor(useAi.getState().accounts, session);
  if (!account) throw new CloudError('Turn on AI in Settings first', 403);
  if (account.viaCloud) {
    const cloud = cloudFor(useCloud.getState().config, session);
    if (cloud) return cloud.token;
  }
  if (!account.token) throw new CloudError('Sign in again to use AI', 401);
  return account.token;
}

/** Called when an AI request comes back 401: the sign-in needs renewing. */
export const markAiSignedOut = () => useAi.setState({ signedOut: true });

/**
 * Turns AI on for the open vault. Reuses the cloud copy's Google sign-in
 * when this vault has one; otherwise opens Google sign-in.
 */
export async function enableAi(): Promise<AiAccount> {
  const session = openSession();
  const cloud = cloudFor(useCloud.getState().config, session);
  let account: AiAccount;
  if (cloud) {
    account = {
      vaultId: session.vaultId,
      email: cloud.email,
      name: cloud.name,
      token: null,
      viaCloud: true,
      enabledAt: Date.now(),
    };
  } else {
    const google = await signInWithGoogle();
    account = {
      vaultId: session.vaultId,
      email: google.profile.email,
      name: google.profile.name,
      token: google.token,
      viaCloud: false,
      enabledAt: Date.now(),
    };
  }
  const token = account.viaCloud ? cloud!.token : account.token!;
  await cloudJson('POST', 'ai/consent', { token, json: { version: AI_CONSENT_VERSION } });
  await saveAccounts({ ...useAi.getState().accounts, [session.vaultId]: account });
  return account;
}

/** Signs in again after the AI sign-in expired (own sign-in only). */
export async function reconnectAi(): Promise<void> {
  const session = openSession();
  const current = aiFor(useAi.getState().accounts, session);
  if (!current) throw new Error('AI is off');
  if (current.viaCloud && cloudFor(useCloud.getState().config, session)) {
    // The cloud copy's own "Sign in again" renews the token AI uses.
    useAi.setState({ signedOut: false });
    return;
  }
  await enableAi();
}

/** Turns AI off for the open vault, and tells the server. */
export async function disableAi(): Promise<void> {
  const session = openSession();
  const account = aiFor(useAi.getState().accounts, session);
  if (!account) return;
  try {
    const token = aiToken();
    await cloudJson('DELETE', 'ai/consent', { token });
    if (!account.viaCloud) await cloudJson('POST', 'logout', { token });
  } catch {
    // Offline or already signed out: forgetting it here is what matters.
  }
  const { [session.vaultId]: _gone, ...rest } = useAi.getState().accounts;
  await saveAccounts(rest);
}
