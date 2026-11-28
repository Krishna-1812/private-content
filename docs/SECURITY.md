# Hush — Security design

How Hush protects what you store. This describes what is **implemented**, not aspirations.

## Threats we design for

| Threat | Protection |
|---|---|
| Someone picks up your unlocked phone | Hush locks itself (immediately by default) and needs Face ID or your PIN |
| Someone guesses your PIN | Lockouts escalate after 5 wrong tries: 30 s, 1 min, 5 min, 15 min, then 1 h. The counter lives in the Keychain, so restarting the app doesn't reset it |
| Someone copies the app's files (backup, forensic copy) | Every record is AES-256-GCM ciphertext. The PIN key also needs a **device secret** that never leaves the phone's Keychain/Keystore, so a copied database can't be brute-forced elsewhere |
| Shoulder-surfing / screen sharing | Screenshot and recording protection, a privacy blur in the app switcher, and Recovery Kit words hidden until tapped |
| You forget your PIN / lose your phone | The 12-word **Recovery Kit** (shown at setup, verified by a quiz, exportable as a PDF) |
| Tampering with stored data | GCM authentication tags, plus each ciphertext bound to its slot through associated data. Altered or moved rows are rejected |

## Key hierarchy

```
 PIN ──scrypt (N=2^14, r=8)──┐
                             ├─ HKDF-SHA256 ─▶ PIN key ────────wraps──┐
 Device secret (Keychain, ───┘                                        │
   this-device-only)                                                  ▼
 Recovery Kit (128-bit, 12 BIP-39 words) ─ HKDF ─▶ Recovery key ─▶ VAULT KEY (random 256-bit)
                                                                      ▲      │
 Face ID / fingerprint ─▶ Keychain item (biometric access control) ───┘      ├─ HKDF ▶ records key
                                                                             └─ HKDF ▶ meta key
```

- **Vault key**: 256 random bits from the OS CSPRNG. Never written anywhere unencrypted, except inside the biometric-protected Keychain item (only if Face ID is enabled).
- **Sealed box format**: `0x01 ‖ 12-byte random nonce ‖ AES-256-GCM(ciphertext ‖ tag)`, with associated data such as `item:<id>|<vaultId>`.
- **Records**: each item's type *and* contents are encrypted together, so the database doesn't reveal what kind of item a row is.
- **Biometric items** are invalidated by the OS when biometrics change (for example, a new face is enrolled). Hush then turns Face ID off and asks for the PIN.
- **Memory**: key buffers are zeroed when the vault locks (best effort in a JavaScript runtime).
- **iOS Keychain survives reinstall**: on first launch with no vault, Hush deletes any stale secrets left by a previous install.

## What's stored where

| Location | Contents |
|---|---|
| Keychain / Keystore (`ThisDeviceOnly`) | Device secret, biometric-protected vault key (optional), lockout counter, preferences |
| SQLite `hush.db` (app sandbox) | Vault header (wrapped keys + KDF params), encrypted records, the encrypted Recovery Kit (so you can view it again while unlocked) |
| Nowhere | Your PIN, the unwrapped vault key at rest, and anything in plaintext |

## Libraries

- [`@noble/ciphers`](https://github.com/paulmillr/noble-ciphers) (AES-GCM), [`@noble/hashes`](https://github.com/paulmillr/noble-hashes) (scrypt, HKDF, SHA-256), [`@scure/bip39`](https://github.com/paulmillr/scure-bip39) (Recovery Kit words). These are audited, dependency-free, and widely used.
- `expo-crypto` for OS randomness, `expo-secure-store` for Keychain/Keystore, `expo-local-authentication` for biometrics, `expo-screen-capture` for capture protection.

## Verified by tests

`npm test` covers:
- wrong PIN, wrong device secret, wrong Recovery Kit and tampered ciphertext are all rejected;
- recovery works without the device secret (new phone);
- the lockout schedule;
- biometric invalidation;
- key wiping on lock;
- a scan of **every byte** written to storage, proving no card number, name, CVV, note text or item type appears in plaintext.

## Cards (Phase 3)

- **Everything about a card** (number, CVV, PIN, name, notes, even its type) lives inside one encrypted item. The wallet only exists in memory while the vault is unlocked, and it's dropped the moment Hush locks.
- **Masked by default.** Numbers show only the last four digits. The full number, CVV and card PIN appear only while you **press and hold**, and hide again as soon as you let go.
- **Copy with auto-clear.** Copied values are wiped from the clipboard after 1 minute, unless you've copied something else since. On Android, copies are flagged *sensitive*, so the keyboard and system don't preview them.
- **Card scanning is on-device.** The camera frames are read by Apple Vision (iOS) / ML Kit (Android) on the phone, then each image file is deleted immediately. Nothing is uploaded and no photo is kept. A number is only accepted if it passes the Luhn check. The CVV is never scanned.
- **Reminders stay private.** Expiry and bill reminders are local notifications (no push server, and remote-notification capability is turned off). Their text mentions only the last 4 digits, never the bank, nickname or number.

## Known limits

- iOS can't block screenshots the way Android's `FLAG_SECURE` does. Hush hides content in the app switcher and protects against screen recording where the OS allows it.
- A 6-digit PIN has 1,000,000 combinations. Its strength comes from the device-bound key and the on-device lockouts, not the PIN alone.
- iOS doesn't let apps set an expiry on clipboard items, and pauses timers in the background. If you copy a number and leave Hush, it's cleared the next time you return (or after a minute in Hush). Avoid copying while Universal Clipboard is on.
- The lockout timer uses the device clock. Changing the clock could shorten a lockout, but it doesn't help with offline attacks, because those also need the device secret.
