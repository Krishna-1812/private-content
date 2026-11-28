/* eslint-disable @typescript-eslint/no-require-imports */
// Unit tests run in Node: back expo-crypto's RNG with Node's CSPRNG.
jest.mock('expo-crypto', () => {
  const { randomBytes } = require('node:crypto');
  return {
    getRandomBytes: (n: number) => new Uint8Array(randomBytes(n)),
  };
});
