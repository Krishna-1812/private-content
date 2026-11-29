# My Wallet — Market & Technical Research

Research done before planning (Nov 2026). Notes on what people actually keep on their phones, what existing apps do, where they fail, and the platform limits we must design around.

---

## 1. What normal people keep on their phones

| Category | Evidence | Examples |
|---|---|---|
| **Photos of ID documents** | ~1 in 3 UK adults keep a photo/scan of official ID (passport, licence) on their phone; 1 in 5 keep scans of *family members'* IDs (Thales consumer survey, 2025). | Passport, driving licence, Aadhaar, PAN, voter ID, national ID, residence permit |
| **Bank details in plain sight** | 23% store bank account details in **non-encrypted** folders — 37% among 16–24 year olds (same survey). | Account numbers, IFSC/SWIFT, UPI IDs, net-banking customer IDs |
| **Insurance & health cards** | ~40% store health insurance cards in digital wallets, ~36% vaccine cards (PYMNTS / ACI Worldwide). | Health insurance, vehicle insurance, life policies, vaccination certificates |
| **Warranties & receipts** | Majority prefer storing warranties, insurance docs and receipts digitally — but mostly scattered across email/cloud (iScanner, 2026). | Warranty cards, invoices, property papers |
| **Payment cards** | A whole category of "card vault" apps exists (Holder, CardFolio, Cards Wallet, Wallet: Secure Card Manager…) used as a backup when a wallet is lost. | Debit, credit, forex, prepaid, metro/transit, gift cards |
| **Passwords & recovery codes** | Password managers (1Password, Bitwarden, Proton Pass) — item types include logins, Wi-Fi routers, servers, passports, licences, bank accounts. | Logins, Wi-Fi, 2FA backup codes, crypto seed phrases |
| **Private photos & videos** | Huge "photo vault" category (Keepsafe, Private Photo Vault, LockMyPix, Calculator vaults). | Personal photos, screenshots of sensitive info |
| **Emergency info** | Digital-legacy / emergency-access features are a 2026 trend in password managers. | Blood group, allergies, medications, emergency contacts |

**India-specific:** DigiLocker (govt.) holds *issued* documents (Aadhaar, PAN, DL, RC, marksheets) — but it is online, account-based, and not a general private vault. People still keep photos of these docs in their gallery. My Wallet complements DigiLocker; it doesn't compete with it.

---

## 2. Existing solutions — what they do

### Photo vaults (Keepsafe, Private Photo Vault, LockMyPix, Calculator vaults)
- PIN / pattern / biometric lock, albums, private camera.
- **Decoy / fake PIN** vault (LockMyPix, Keepsafe Premium).
- **Break-in alerts** with intruder photo + time (+ GPS in some).
- **Disguised icon** (calculator-looking app).
- "Military-grade encryption" marketing, optional private cloud.
- Increasingly: decoy *lock screens* and document storage for IDs (Privara).

### Card vaults (Holder, CardFolio, Cards Wallet, Wallet: Secure Card Manager)
- Store number, expiry, CVV, PIN, bank phone numbers.
- Unlock with Face ID / Touch ID; "show/copy only after unlock".
- Offline storage in Keychain, some with iCloud sync.

### Password managers (1Password, Bitwarden, Proton Pass)
- Rich item templates (login, card, identity, passport, licence, bank, Wi-Fi, server, secure note).
- Strong, audited zero-knowledge crypto, emergency access (Bitwarden, Proton Pass paid).
- But: complex, subscription-based, not designed for *private photos* or quick "show my licence" use.

### Built-in OS options
- **iOS Hidden album**: locked with Face ID since iOS 16, but it **syncs to iCloud Photos with no opt-out** and is **not end-to-end encrypted** (unless Advanced Data Protection is on).
- **Google Photos Locked Folder**: uses device screen lock (no separate PIN), local by default, backup **not end-to-end encrypted**.
- **Samsung Secure Folder**: Samsung-only.

---

## 3. Where existing apps fail (our opportunities)

| Pain point (from reviews & forums) | How My Wallet answers it |
|---|---|
| **Lost everything after an update, reinstall or new phone** — the #1 complaint across Keepsafe, PV, "Vault" app reviews. Data lived only on the device. | **Encrypted backup file** (`.mywallet`) the user owns, plus a **Recovery Kit**. Backup reminders. Never-silent-delete design, 30-day in-app Trash. |
| **Features hidden behind aggressive subscriptions**; backup paywalled after an update. | Monetization deferred; core safety features (backup, recovery) will never be paywalled. |
| **"Hiding" ≠ encrypting** — many vaults just move raw JPEGs to a hidden folder. An academic study found only 7 of the decoy apps tested actually implemented decoy functionality correctly. | Real AES-256-GCM encryption of every record and file, keys protected by the Secure Enclave / Android Keystore. Test suite proves files on disk are ciphertext. |
| **Vault data leaks into iCloud/Google backups** in plaintext. | Files are ciphertext at rest; key material is `ThisDeviceOnly` and never backed up by the OS. |
| **Apps do one thing**: photos *or* cards *or* passwords. People juggle 3–4 apps. | One beautiful vault for cards, photos, IDs, passwords, bank, notes, medical & emergency. |
| **Ugly, cluttered, ad-filled UIs**. | A premium, calm, "Soft Light" design with fluid motion and haptics. No ads, ever. |
| **Slow access when you actually need it** (at a counter, airport, hospital). | Face ID → card/ID in under 2 seconds. "Show mode" (full-brightness, large type, auto-flip). |
| **CVV storage is risky** (PCI DSS discourages it). | CVV/PIN are stored as extra-sensitive fields: hidden by default, reveal requires press-and-hold, auto-clear clipboard. |

---

## 4. Platform constraints we must design around (honest limits)

1. **Neither iOS nor Android lets an app silently delete gallery photos.** The system always shows its own "Allow delete?" dialog. On iOS, deleted photos then sit in **Recently Deleted for ~30 days**; apps **cannot** read or empty that album. → My Wallet will guide the user to empty it.
2. **iCloud Photos / Google Photos may already have uploaded** a photo before it was moved. → My Wallet explains this during import.
3. **iOS can't fully block screenshots** (Android can, via `FLAG_SECURE`). iOS can detect screenshots/recording; we blur sensitive content during recording and in the app switcher.
4. **iOS alternate icons** can change the *icon* only, not the app's *name* under the icon, and iOS shows a system alert when it changes. Android can change both icon and label.
5. **Clipboard**: we can clear what we copied after a timeout only while the app is running; we use timed clearing + "local only / expires" clipboard options where the OS supports them.
6. **Face ID in Expo Go is not supported on iOS** → from Phase 2 we use an EAS *development build* (a private version of the app installed on your iPhone).

---

## Sources
- [Thales consumer survey via SecurityBrief UK](https://securitybrief.co.uk/story/concerns-rise-over-digital-id-storage-on-phones-in-the-uk)
- [PYMNTS — consumers storing health insurance cards in digital wallets](https://www.pymnts.com/?p=1623252)
- [iScanner 2026 survey](https://iscanner.com/?p=10265)
- [GOV.UK Wallet user survey](https://www.gov.uk/government/publications/govuk-wallet-user-survey/govuk-wallet-user-survey)
- [Keepsafe App Store listing](https://apps.apple.com/US/app/id510873505) · [Keepsafe reviews](https://justuseapp.com/en/app/510873505/secret-photo-vault-keepsafe/reviews) · [Keepsafe on Product Hunt](https://producthunt.com/r/86ab912e165890)
- [Private Photo Vault reviews](https://justuseapp.com/en/app/867586326/pv-secret-photo-album/reviews) · [Apple Community: photo vault app removed](https://discussions.apple.com/thread/8491850?page=1)
- [LockMyPix listing](https://apps.apple.com/app/id1491039513) · [Decoy apps academic study (NSF PAR)](https://par.nsf.gov/servlets/purl/10411994)
- [Privara listing](https://apps.apple.com/us/app/-/id6760231829) · [2026 vault apps guide](https://thelinuxcode.com/best-vault-apps-for-android-and-ios-a-practical-2026-guide-to-real-privacy-boundaries/)
- [Holder: A Secure Card Vault](https://apps.apple.com/us/app/holder-a-secure-card-vault/id6475649492?uo=4) · [CardFolio](https://apps.apple.com/us/app/cardfolio/id916400058)
- [MacRumors — locked Hidden album](https://www.macrumors.com/how-to/lock-hidden-recently-deleted-photo-albums-ios/) · [Proton — Google Photos Locked Folder](https://proton.me/blog/locked-folder-google-photos)
- [DigiLocker App Store](https://apps.apple.com/us/app/digilocker/id1320618078)
- [Apple PhotoKit — PHAssetChangeRequest](https://developer.apple.com/documentation/photos/phassetchangerequest.md) · [Apple forums — no API for Recently Deleted](https://developer.apple.com/forums/thread/719540)
- [Password manager emergency access (2026)](https://www.techbuzz.ai/articles/password-managers-now-handle-your-digital-legacy-after-death)
- [Expo Crypto (AES-GCM)](https://docs.expo.dev/versions/latest/sdk/crypto.md) · [op-sqlite / SQLCipher notes](https://getstream.io/chat/docs/sdk/react-native/basics/encrypting-the-offline-database/)
