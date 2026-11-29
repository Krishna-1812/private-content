# My Wallet — Security design

How My Wallet protects what you store. This describes what is **implemented**, not aspirations.

## Threats we design for

| Threat | Protection |
|---|---|
| Someone picks up your unlocked phone | My Wallet locks itself (immediately by default) and needs Face ID or your PIN |
| Someone guesses your PIN | Lockouts escalate after 5 wrong tries: 30 s, 1 min, 5 min, 15 min, then 1 h. The counter lives in the Keychain, so restarting the app doesn't reset it |
| Someone copies the app's files (backup, forensic copy) | Every record is AES-256-GCM ciphertext. The PIN key also needs a **device secret** that never leaves the phone's Keychain/Keystore, so a copied database can't be brute-forced elsewhere |
| Shoulder-surfing / screen sharing | Screenshot and recording protection, a privacy blur in the app switcher, and Recovery Kit words hidden until tapped |
| You forget your PIN / lose your phone | Sign in with the vault's **Google account**: the server holds that account's recovery key (see *Google account recovery* below). Vaults made before this still open with their 12-word Recovery Kit. |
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
- **Biometric items** are invalidated by the OS when biometrics change (for example, a new face is enrolled). My Wallet then turns Face ID off and asks for the PIN.
- **Memory**: key buffers are zeroed when the vault locks (best effort in a JavaScript runtime).
- **iOS Keychain survives reinstall**: on first launch with no vault, My Wallet deletes any stale secrets left by a previous install.

## What's stored where

| Location | Contents |
|---|---|
| Keychain / Keystore (`ThisDeviceOnly`) | Device secret, biometric-protected vault key (optional), lockout counter, preferences |
| SQLite `hush.db` (app sandbox) | Vault header (wrapped keys + KDF params), encrypted records, the encrypted Recovery Kit (so you can view it again while unlocked) |
| SQLite meta (sealed to the log key) | Activity log entries and intruder photos — written while locked, readable only by the real vault |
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
- a scan of **every byte** written to storage, proving no card number, name, CVV, note text or item type appears in plaintext;
- encrypted photo files: wrong key, wrong file, flipped bits, swapped, dropped or duplicated chunks are all rejected, and no photo bytes appear in storage;
- videos are stored encrypted and stream back out chunk by chunk;
- items in Recently Deleted are erased after 30 days, and restoring works;
- document scans and PDFs are stored encrypted, removed attachments and unsaved scans are erased, and document reminders never contain the number, owner or title;
- Aadhaar (Verhoeff), PAN, passport, voter ID and vehicle number checks;
- the password generator, strength estimator and weak/reused/old insights; the breach check sends only a 5-character hash prefix;
- IFSC, SWIFT, IBAN (mod-97) and UPI checks, and shared bank text never containing net banking details or notes;
- global search covering every section while never matching hidden numbers or passwords, the unified expiring list, notes and medical models;
- imports leave no plaintext copies behind and stop cleanly (with nothing half-written) when the vault locks.

## Cards (Phase 3)

- **Everything about a card** (number, CVV, PIN, name, notes, even its type) lives inside one encrypted item. The wallet only exists in memory while the vault is unlocked, and it's dropped the moment My Wallet locks.
- **Masked by default.** Numbers show only the last four digits. The full number, CVV and card PIN appear only while you **press and hold**, and hide again as soon as you let go.
- **Copy with auto-clear.** Copied values are wiped from the clipboard after 1 minute, unless you've copied something else since. On Android, copies are flagged *sensitive*, so the keyboard and system don't preview them.
- **Card scanning is on-device.** The camera frames are read by Apple Vision (iOS) / ML Kit (Android) on the phone, then each image file is deleted immediately. Nothing is uploaded and no photo is kept. A number is only accepted if it passes the Luhn check. The CVV is never scanned.
- **Reminders stay private.** Expiry and bill reminders are local notifications (no push server, and remote-notification capability is turned off). Their text mentions only the last 4 digits, never the bank, nickname or number.

## Private photos (Phase 4)

- **Every photo has its own key.** Each photo gets a random 256-bit key, stored only inside its encrypted vault record. Its files (original, a screen-sized copy and a thumbnail) are encrypted with AES-256-GCM using the phone's built-in crypto (CryptoKit on iPhone). A self-test at startup proves the native engine and the JavaScript fallback read and write exactly the same format.
- **Chunked files.** Files are split into 768 KB chunks, each sealed on its own. Every chunk is bound to its file, its position and whether it's the last one, so swapping, reordering, dropping or truncating chunks makes decryption fail. File names are random and reveal nothing.
- **Plaintext never sits on disk.** The picker's copy and the resized copies are deleted the moment they're encrypted. Any leftovers from an interrupted import are swept at startup and after every import. Decrypted images are shown from memory only (never cached to disk) and are wiped the instant My Wallet locks.
- **Safe interruptions.** A file is written under a temporary name and only renamed once complete. If My Wallet locks mid-import, the import stops and the photo in progress is discarded; photos already secured stay safe.
- **Removing originals.** My Wallet asks for photo-library access only when you choose to remove the originals, and the OS asks you to confirm. On iPhone, removed photos stay in "Recently Deleted" for 30 days; My Wallet shows how to empty it.
- **Backups.** Encrypted photos live in the app's Documents folder, so an iCloud/device backup includes them, still encrypted. They can only be opened with your PIN on this phone or with your Recovery Kit.

## Videos, camera, Trash and export (Phase 5)

- **Private camera.** Photos and videos taken in My Wallet's camera go straight into the encrypted vault, never into the gallery or iCloud Photos. The camera's own temporary file is encrypted, then deleted at once. Anything left over from a crash is swept the next time My Wallet starts. The microphone is used only while recording a video.
- **Videos** use the same chunked, per-item-key encryption as photos, so even long videos are never held in memory whole.
- **Playing a video** needs a real file, so My Wallet decrypts it to a temporary file in its private cache. That file is deleted as soon as you swipe to another item, close the viewer or My Wallet locks, and the whole folder is wiped at startup. Picture-in-picture and background playback are turned off so a video can't keep playing outside the vault.
- **Recently Deleted.** Deleting moves items there for 30 days (still encrypted). After 30 days they're erased (record and files) the next time the vault opens. "Delete forever" and "Empty" erase straight away.
- **Exporting is deliberate.** Saving to Photos or sharing always asks first and explains that the copy won't be encrypted. The decrypted copy used for sharing is deleted right afterwards.

## IDs & documents (Phase 6)

- **Document details and scans are encrypted** like everything else: the record (fields, notes, custom fields) with the records key, each scan or PDF with its own random key in chunked AES-256-GCM.
- **The document scanner never writes the image to disk.** The system scanner (VisionKit on iPhone, ML Kit on Android) finds the edges and straightens the page on the phone, and My Wallet asks it for the image in memory (base64), so no plaintext copy is left in the app's Documents folder. Photos and PDFs picked from elsewhere are copied, encrypted, and the copy is deleted.
- **Masked by default.** Aadhaar numbers show the officially recommended masked form (XXXX XXXX 1234); other numbers keep only their last 4 characters until you press and hold. Copied numbers clear from the clipboard after a minute.
- **Opening a PDF** needs a real file for the system viewer (Quick Look), so a decrypted copy is made in My Wallet's private cache. It's deleted when you leave the document, when My Wallet locks, and at every start. On Android the PDF opens in another app, which then sees that copy.
- **Show mode** turns the brightness up only while it's open and puts it back afterwards. It shows the document as it is, so use it only when you mean to show it.
- **Reminders** name only the kind of document ("Your Passport expires in 30 days"), never its number, the owner or your own name for it.
- **Leftover files are collected.** Scans added to a document that was never saved (or left by a crash) are erased the next time the vault opens.

## Passwords & bank details (Phase 7)

- **Generated passwords** use the OS's cryptographically secure random source, with unbiased selection. Memorable passphrases come from the 2048-word BIP39 list (11 bits per word).
- **Strength and health are worked out on the phone.** Weak, reused and old passwords are found locally; nothing is sent anywhere.
- **The breach check is off until you turn it on**, and it only runs when you tap "Check now". It uses Have I Been Pwned's k-anonymity range API: My Wallet sends only the first 5 characters of each password's SHA-1 hash (with response padding on), and compares the rest on the phone. The password, its full hash, your usernames and the sites are never sent. It's the only feature in My Wallet that uses the internet.
- **Seed phrases are never copied to the clipboard.** The words are hidden until you press and hold, and are checked against the BIP39 word list and checksum when you add them.
- **2FA backup codes** can be copied one at a time (auto-cleared after a minute) and marked as used.
- **Wi-Fi QR codes** are drawn on the phone and never leave it.
- **Sharing bank details** sends only the fields you tick, as plain text, and always asks first. Net banking IDs, passwords, customer IDs and notes are never included. The UPI "pay me" QR contains only your UPI ID and name.
- the decoy vault: a separate vault with its own key and Recovery Kit, PIN clashes refused both ways, a PIN change keeps both working, biometrics always open the real vault, and the decoy can't read the activity log;
- erase-after-N wipes every vault and Keychain item on the Nth wrong PIN;
- the sealed box (X25519 + AES-GCM): only the vault's log key opens what was written while locked; tampering is rejected;
- the Security Center score and checklist;
- backups: full round trip onto an empty phone (records, files byte for byte, preferences), wrong Recovery Kit refused, no readable vault data in the file, and tampering, truncation, reordering, dropped chunks or an edited preamble all rejected before anything is restored.
- **Previous passwords** (the last 5) stay inside the encrypted item, so a change can be undone.

## Notes, medical & search (Phase 8)

- **Notes save as you type**, each save encrypted like every other item. Nothing is ever written in plain text, including drafts.
- **Medical IDs and emergency contacts** are ordinary encrypted items. The emergency card is shown only from inside the unlocked app; because My Wallet is locked when your phone is, My Wallet suggests also filling in the iPhone Health app's Medical ID, which first responders can see from the lock screen.
- **Search runs on the phone**, over the unlocked vault, in memory. The index is never stored. Hidden values — full card numbers, CVVs, PINs, passwords, seed words, full ID and account numbers — are deliberately left out of what's searched.
- **Recently opened** is a short list of item ids, encrypted with the vault's meta key and dropped from memory on lock.

## Stealth & Security Center (Phase 9)

- **Decoy vault.** A second, complete vault with its own random key, header and Recovery Kit. Both PIN wrappings share one salt, so a single scrypt run (~1 s) tries the real vault and then the decoy. The lock screen takes the same time and gives the same feedback either way, so nothing hints at which PIN was used. Inside the decoy there is no Security Center entry for decoy, intruder, wipe or the log; reminders are never rescheduled from it, and biometrics never open it.
- **Activity log written while locked.** The first time the real vault opens, My Wallet makes an X25519 key pair. The secret half is encrypted with the vault's meta key; the public half sits in the Keychain. While locked, events (wrong PINs, lockouts) and intruder photos are **sealed** to that public key with an ephemeral key (a sealed box) — they can be written but not read. Only the unlocked real vault can open them. The log keeps the newest 300 entries; photos no entry refers to are deleted.
- **Intruder selfie.** Opt-in, and only once camera access has been granted. From the 2nd wrong PIN (at most once every 20 s) a hidden front camera takes one small photo. It is resized to 640 px, sealed as above, and the temporary file is deleted at once.
- **Erase after N wrong PINs** (10, 15 or 20 — off by default). The count lives in the Keychain alongside the lockout. On the Nth wrong PIN in a row, My Wallet deletes every vault, every Keychain item and every encrypted file. Lockouts still apply between attempts, so reaching 10 takes well over an hour of waiting.
- **Disguised icon.** iOS and Android only change the picture: the name under the icon stays "My Wallet", and iOS shows a brief system notice when the icon changes.
- **Discreet reminders.** Notifications say only "You have a reminder" — no card, document or bank name appears on the lock screen.

## Encrypted backups (Phase 10)

- **One `.mywallet` file holds the whole vault**: header, every encrypted record, portable preferences and every encrypted photo, video and document file. The vault's existing ciphertext goes in unchanged, then the whole stream is encrypted again.
- **Outer layer.** A readable preamble holds only the vault id, the date, the app version, the stream parameters and the vault key *wrapped by the Recovery Kit* (exactly as in the vault header). Everything else is a chunked AES-256-GCM stream (768 KiB chunks) keyed by `HKDF(vaultKey, "hush/backup/v1|<backupId>")`. Each chunk's associated data binds the backup id, vault id, date, chunk size, chunk index and a "last chunk" flag, so editing the preamble, reordering, dropping, swapping or truncating anything fails to decrypt.
- **Nothing readable.** Item ids, types, meta key names and file names are inside the encrypted stream; tests scan the file for vault text.
- **Device-only data stays behind**: the activity log, its key and intruder photos are never included. Biometric unlock is switched off in a restored vault (it's tied to the old phone).
- **Restore checks first.** The whole backup is decrypted and verified before anything on the phone is touched; only then is the current vault erased and replaced. The restored vault asks for a new PIN, which binds it to the new phone's device secret.
- **Restore is never available from the decoy vault.** Otherwise someone in the decoy could erase the real vault.
- The backup's strength is the Recovery Kit's 128-bit entropy (stretched with scrypt). A backup made before you generate a new kit still opens with the kit that was current when it was made.

## Sharing

- **Nothing leaves unless you tap Share and confirm.** Every share shows a "Share outside My Wallet?" check first, and the activity log records it (card, document, note, Medical ID, file, or how many photos).
- **You choose the fields.** The share screen lists each detail as a switch. Sensitive ones (a full card number, masked ID numbers, a health ID) are off or marked with a lock. **A card's CVV and PIN are never offered**, and tests check they can't appear in shared text, even with every switch on. A card goes out as "•••• 4242" unless you choose the full number, and never both.
- **Files are decrypted only for the share sheet.** A scan, PDF, photo or video is decrypted to a short-lived file in the app's private cache, handed to the system share sheet, and deleted as soon as the sheet closes (and the folder is wiped on lock and at start, as before). Several photos share one after another, so only one decrypted copy exists at a time. A PDF summary is rendered on the phone with the system print engine; its scans are embedded from memory, and the finished PDF is a temporary file deleted after sharing.
- **What you share is no longer protected.** The app you share with gets a readable copy; My Wallet can't control what happens to it after that, and says so on screen.
- Internal crypto labels still begin with `hush/` (the app's working name). They're domain-separation strings, never shown, and changing them would break existing vaults and backups.

## Web test version

The web build (shared with friends as a home-screen web app, see `docs/SHARING.md`) uses the same encryption, but a browser has no Keychain, Keystore or secure chip:

- Vault records, the activity log and media stay AES-256-GCM ciphertext, stored in the browser's IndexedDB on that device. Nothing is uploaded.
- The small secrets the phone keeps in its secure chip (the device secret, the wrapped vault key) sit in the same IndexedDB on the web. So the PIN alone protects a copied browser profile, and a 6-digit PIN can be brute-forced offline.
- No biometrics, and the screenshot blocking and app-switcher cover are weaker.

**So the web version is for testing with sample data.** Real data belongs in the native app. The service worker caches only the app's own code, never vault data.

Native builds include `expo-updates` (so the app can be published to Expo Go) with automatic checks off (`checkAutomatically: NEVER`). An installed My Wallet never contacts an update server.

## Google account recovery (replaces the Recovery Kit)

Sign-up is Google, then a PIN, then Face ID. There are no words to write down.

```
 Google sign-in ─▶ server ─▶ account recovery key (128-bit, one per Google account)
                              stored sealed: AES-256-GCM with ACCOUNT_KEY_SECRET (a Railway variable)
 account recovery key ─HKDF─▶ the vault header's recovery slot ─▶ VAULT KEY
```

- **Same slot, new owner.** The recovery slot and its key derivation are unchanged; its 128-bit secret now comes from the server for the signed-in Google account instead of being shown as 12 words. The header records `recoveryVia: "account"`.
- **What it opens:** a forgotten PIN (Forgot PIN? → Google → new PIN), a new phone (Restore from the cloud → Google → new PIN) and backup files (Restore with Google). Signing up again with an account that already has a vault offers to restore it.
- **Trust:** this is custodial by design. Anyone who controls the server *and* `ACCOUNT_KEY_SECRET` can fetch a person's recovery key, and with their synced ciphertext open the vault. A copy of the database alone can't. Two-factor sign-in on Railway, GitHub and Google matters, and `ACCOUNT_KEY_SECRET` must never change (changing it locks everyone out of recovery).
- **Older vaults** keep working with their PIN. Home shows "Connect your Google account" until they sign in; that re-wraps the recovery slot with the account's key (the old words stop working) and starts the cloud copy. Restore screens still accept a 12-word kit for a vault or backup made before the change.
- Every vault is kept in the cloud from sign-up; the cloud copy can't be switched off, only deleted with the account.

## Cloud copy (friends test)

Friends can turn on a cloud copy kept on the admin's (Krishna's) Railway server. It is opt-in: the consent screen states plainly that the admin can see everything stored *and* how the app is used. Nothing uploads, and no usage is recorded, before the friend agrees. Consent is versioned on the server; uploads are refused without the current version.

```
 Google sign-in ──▶ identity only (Google sub, email, name, photo): it never unlocks anything
 account recovery key ───▶ the vault header's recovery slot ─▶ VAULT KEY   (restore on a new device)
 admin public key (X25519) ────────────────────────────────────────▶ admin slot = sealed box(VAULT KEY)
 admin private key ─▶ stored sealed with ACCOUNT_KEY_SECRET (AES-256-GCM), made by the server on first start
 ADMIN_EMAIL's Google sign-in ─▶ admin session ─▶ the admin private key, handed to the admin's browser
```

- **What the server stores:** the vault header (its keys are wrapped), records and files exactly as stored on the phone (AES-256-GCM ciphertext), the admin slot, and the sealed admin key. A copy of the database alone can't read it; the server with `ACCOUNT_KEY_SECRET` can.
- **Who can read it:** the friend, by signing in with Google on a new device (then a new PIN binds it to that device), and the admin. The admin page needs only the admin's Google account (`ADMIN_EMAIL`). The server then hands the admin private key to the browser, which opens each admin slot and decrypts records and files there. The admin private key lives only in that tab's memory.
- **Google sign-in:** an OAuth authorization-code flow with PKCE through one Web client. The server exchanges the code itself and trusts the ID token only after checking audience, issuer, expiry and a verified email. Codes return only to this site, `mywallet://` or Expo Go, as a one-time code valid for 2 minutes. Sessions are random tokens stored hashed (friends 180 days, admin 12 hours). Only `ADMIN_EMAIL`'s Google account gets an admin session; while an older password-locked admin key is being moved over, its Google step alone grants 15 minutes and can't read data.
- **Usage analytics:** consented friends send events in batches: app opens, sessions, screen views (record ids are removed from routes), features used with the item *type*, unlock method, sync results and error messages. They also send device facts (platform, OS and version, model, browser, app version, screen size, language, time zone). Never vault contents. The admin sees these on `/admin`.
- **Sync:** a change marks that record or file pending, and a background loop uploads ciphertext in batches (files in 4 MB chunks). Only the real vault syncs: the decoy vault never leaves the device.
- **Trust in the admin key:** a friend's app fetches the admin public key from the server when the copy is turned on, and shows its fingerprint under Settings → Cloud copy; `/admin` shows the same fingerprint. Someone who controlled the server at that moment could swap the key, which is why the Railway, GitHub and Google accounts need two-factor sign-in.
- **Deleting:** a friend can delete their copy from the app. This erases their account, vault rows, files, events and devices, cascaded. The admin can delete anyone's copy from `/admin`.
- **Still a test:** the data is as safe as the server (with `ACCOUNT_KEY_SECRET`), the friend's Google account and the admin's Google account. Sample data is recommended. Holding other people's personal data may carry legal duties (for example India's DPDP Act 2023).

## AI assistant (optional, friends test)

Design and setup in [`docs/AI.md`](AI.md). In short:

- **The key never leaves the server.** `ANTHROPIC_API_KEY` is a Railway variable; apps call `/api/ai/*` with their Google session, and only after that person agreed to the AI explanation (`ai_consent_version`).
- **Secrets stay on the phone.** Ask My Wallet's tools run on the device and send anything the app masks as `[hidden]`; the phone fills in `[[secret:ID:FIELD]]` itself. A unit test checks that no tool output ever contains a password, PIN, CVV or full card, account or ID number, and the end-to-end test watches every request to the AI for them.
- **Smart scan sends only the chosen photo**, resized to 1,600 px, and the list of document types. The result only fills the editor.
- **Nothing is kept.** The server stores token counts per person (for the admin's spend view), never questions, photos or answers. The conversation is in memory on the phone and dropped on lock.
- **Per vault.** The AI sign-in is stored per vault, so a decoy vault never shows the real vault's Google account.
- What reaches Anthropic is covered by Anthropic's own policies; that is stated in the app and the privacy policy.

## Known limits

- iOS can't block screenshots the way Android's `FLAG_SECURE` does. My Wallet hides content in the app switcher and protects against screen recording where the OS allows it.
- A 6-digit PIN has 1,000,000 combinations. Its strength comes from the device-bound key and the on-device lockouts, not the PIN alone.
- iOS doesn't let apps set an expiry on clipboard items, and pauses timers in the background. If you copy a number and leave My Wallet, it's cleared the next time you return (or after a minute in My Wallet). Avoid copying while Universal Clipboard is on.
- My Wallet can't stop other apps or the OS from keeping their own copies (e.g. a photo shared in a chat, or iCloud Photos copies on other devices). Removing the original from this phone's gallery also removes it from iCloud Photos if that's on.
- My Wallet can't fill passwords into other apps yet (iOS Password AutoFill needs a separate app extension, planned for later). Copy and paste uses the auto-clearing clipboard.
- A decoy vault protects against someone watching you unlock, not against forensic analysis: storage shows that two vaults exist (their contents stay encrypted).
- The lockout timer uses the device clock. Changing the clock could shorten a lockout, but it doesn't help with offline attacks, because those also need the device secret.
