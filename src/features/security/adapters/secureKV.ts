import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { idbBackend, type KVBackend } from '@/lib/webStorage';

/**
 * Small-secret storage backed by the iOS Keychain / Android Keystore.
 * Items are `ThisDeviceOnly`: never synced to iCloud, never restored onto
 * another phone from a backup.
 */
export interface SecureKV {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
  /** Stores a value that can only be read after Face ID / fingerprint. */
  setBiometric(key: string, value: string): Promise<void>;
  /**
   * Reads a biometric-protected value, showing the system prompt.
   * Resolves `null` if the item is missing or was invalidated (biometrics
   * changed). Rejects with {@link BiometricPromptError} if the user cancels.
   */
  getBiometric(key: string, prompt: string): Promise<string | null>;
}

export class BiometricPromptError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BiometricPromptError';
  }
}

export const KV_KEYS = {
  deviceSecret: 'hush.device-secret.v1',
  biometricVaultKey: 'hush.bio-vault-key.v1',
  lockout: 'hush.lockout.v1',
  prefs: 'hush.prefs.v1',
  /** Public half of the activity-log key (not secret). */
  logPublicKey: 'hush.log-pubkey.v1',
  /** Cloud copy account (session token, vault id and its sealed key slots). */
  cloud: 'mywallet.cloud.v1',
  /** AI sign-ins, one per vault (session tokens only). */
  ai: 'mywallet.ai.v1',
} as const;

const baseOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export const nativeSecureKV: SecureKV = {
  get: (key) => SecureStore.getItemAsync(key, baseOptions),
  set: (key, value) => SecureStore.setItemAsync(key, value, baseOptions),
  remove: (key) => SecureStore.deleteItemAsync(key, baseOptions),
  setBiometric: (key, value) =>
    SecureStore.setItemAsync(key, value, { ...baseOptions, requireAuthentication: true }),
  async getBiometric(key, prompt) {
    try {
      return await SecureStore.getItemAsync(key, {
        ...baseOptions,
        requireAuthentication: true,
        authenticationPrompt: prompt,
      });
    } catch (e) {
      throw new BiometricPromptError(e instanceof Error ? e.message : String(e));
    }
  },
};

/** In-memory implementation for tests and the web design preview. */
export function createMemorySecureKV(): SecureKV & { dump(): Record<string, string> } {
  const store = new Map<string, string>();
  return {
    get: async (k) => store.get(k) ?? null,
    set: async (k, v) => void store.set(k, v),
    remove: async (k) => void store.delete(k),
    setBiometric: async (k, v) => void store.set(k, v),
    getBiometric: async (k) => store.get(k) ?? null,
    dump: () => Object.fromEntries(store),
  };
}

/**
 * The web app's KV: written through to IndexedDB. A browser has no Keychain,
 * so these values sit beside the encrypted vault and only the PIN protects
 * it there (see docs/SECURITY.md). Biometric items behave as plain items; the
 * web app never offers biometrics.
 */
export function createPersistentSecureKV(backend: KVBackend<string>): SecureKV {
  let loaded: Promise<Map<string, string>> | null = null;
  const cache = () => (loaded ??= backend.getAll().catch(() => new Map<string, string>()));
  const set = async (k: string, v: string) => {
    (await cache()).set(k, v);
    await backend.put(k, v);
  };
  return {
    get: async (k) => (await cache()).get(k) ?? null,
    set,
    async remove(k) {
      (await cache()).delete(k);
      await backend.del(k);
    },
    setBiometric: set,
    getBiometric: async (k) => (await cache()).get(k) ?? null,
  };
}

export const secureKV: SecureKV =
  Platform.OS === 'web' ? createPersistentSecureKV(idbBackend('kv')) : nativeSecureKV;
