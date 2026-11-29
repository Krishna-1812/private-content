import { cloudFor, type CloudConfig } from '../sync';

const config = {
  vaultId: 'real',
  email: 'a@example.com',
  name: 'Anaya Sharma',
  token: 't',
} as unknown as CloudConfig;

describe('cloud account per session', () => {
  it('shows the account in the vault it belongs to', () => {
    expect(cloudFor(config, { vaultId: 'real' })).toBe(config);
  });

  it('hides it in a decoy vault, so the decoy never shows a name or "cloud copy on"', () => {
    expect(cloudFor(config, { vaultId: 'real', decoy: true })).toBeNull();
    expect(cloudFor(config, { vaultId: 'decoy', decoy: true })).toBeNull();
  });

  it('hides it for any other vault, or when locked', () => {
    expect(cloudFor(config, { vaultId: 'other' })).toBeNull();
    expect(cloudFor(config, null)).toBeNull();
    expect(cloudFor(null, { vaultId: 'real' })).toBeNull();
  });
});
