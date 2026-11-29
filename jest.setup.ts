/* eslint-disable @typescript-eslint/no-require-imports */
// Unit tests run in Node: back expo-crypto's RNG with Node's CSPRNG.
jest.mock('expo-crypto', () => {
  const { randomBytes } = require('node:crypto');
  return {
    getRandomBytes: (n: number) => new Uint8Array(randomBytes(n)),
  };
});

// The appearance choice is read at launch from a tiny key-value store; in
// tests an in-memory one stands in.
jest.mock('expo-sqlite/kv-store', () => {
  const data = new Map<string, string>();
  const Storage = {
    getItemSync: (k: string) => data.get(k) ?? null,
    setItemSync: (k: string, v: string) => void data.set(k, v),
  };
  return { __esModule: true, default: Storage, Storage };
});
