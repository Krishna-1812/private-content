# Store listing — "My Wallet"

The app is called **My Wallet** everywhere: on the stores, under the icon and inside the app.

## App Store (iOS)

| Field | Text | Limit |
|---|---|---|
| Name | My Wallet | 9 / 30 |
| Subtitle | Private vault for cards & IDs | 29 / 30 |
| Category | Productivity (secondary: Utilities) | |
| Age rating | 4+ (no objectionable content) | |
| Price | Free | |

**Promotional text** (154 / 170)

> Cards, IDs, passwords, bank details, notes, medical info and private photos — encrypted on your phone, opened with Face ID. No account. No tracking. Ever.

**Keywords** (97 / 100)

```
vault,password,card,id,documents,private photos,locker,secure,encrypted,notes,aadhaar,pan,offline
```

**Description**

```
Your private life, beautifully kept.

My Wallet is one calm, beautiful place for everything you can't afford to lose — and don't want anyone else to see. Everything is encrypted on your phone and opens with Face ID or your PIN in under two seconds.

CARDS
• Debit, credit, prepaid and forex cards, with every detail
• Scan a card with the camera — number, expiry and name filled in for you
• Hold to reveal the number, flip for the CVV, copy with auto-clearing clipboard
• Expiry and bill reminders

PRIVATE PHOTOS & VIDEOS
• Move photos and videos out of your gallery into an encrypted vault
• Albums, favourites, slideshow, Recently Deleted
• A private camera that saves straight into the vault — never your camera roll

IDs & DOCUMENTS
• Passport, driving licence, Aadhaar, PAN, voter ID, insurance and more
• Scan documents with edge detection, attach PDFs
• Show mode for counters and check-ins, renewal reminders

PASSWORDS & BANK DETAILS
• Logins, Wi-Fi (with QR), 2FA backup codes, licence keys
• Password generator and health check (weak, reused, old)
• Optional breach check that never sends your password
• Bank accounts with IFSC, SWIFT, IBAN and UPI checks and a safe "share details" card

NOTES, MEDICAL & EMERGENCY
• Secure notes and checklists
• Medical ID, allergies, medications and emergency contacts, with a full-screen emergency card

STEALTH & SECURITY
• Decoy vault: a second PIN opens a separate, harmless vault
• Disguise the app icon as a calculator, notes or weather app
• Intruder selfie after wrong PIN attempts, and a sealed activity log
• Optional erase after too many wrong PINs
• Screenshot and app-switcher protection, auto-lock, escalating lockouts
• Security score with a simple checklist

SHARE WHEN YOU CHOOSE
• A Share button on every card, document, note, photo, video and file
• Pick exactly which details go — as text, a neat PDF, or the original scans
• A card's CVV and PIN never leave, and the original stays encrypted

ENCRYPTED BACKUP
• Your whole vault — including photos and videos — in one encrypted file
• Keep it in Files, iCloud Drive, Google Drive or on your computer
• Restore on a new phone with your 12-word Recovery Kit

PRIVATE BY DESIGN
• AES-256 encryption with keys protected by your phone's secure hardware
• No account, no servers, no analytics, no ads, no tracking
• Works completely offline

Made with care. No ads. No trackers. Ever.
```

**URLs** (you host these)

- Privacy policy URL: where you upload `docs/legal/privacy-policy.html`
- Support URL: any page or email form where people can reach you

**App Privacy ("nutrition label")**: choose **Data Not Collected**. My Wallet collects nothing; the optional breach check sends an anonymous 5-character hash prefix to a third party that you don't receive.

**Screenshots**: `docs/store/ios-6.9/01.png` – `08.png` (1290 × 2796, accepted for the 6.9" and 6.7" iPhone sizes; App Store Connect scales them down for smaller iPhones).

In order: Home (the Bento), Cards, Private Photos, Password health, Security Center, Encrypted backup, Share, and Home in dark mode. All use sample data.

**Notes for App Review** (paste into "App Review Information → Notes")

```
My Wallet is an offline, encrypted personal vault. There is no account or login: on first launch the reviewer creates a 6-digit PIN and is shown a 12-word Recovery Kit (needed only to restore a backup or recover a forgotten PIN).

Optional privacy features, all off by default and clearly explained in Settings → Security Center:
• Alternate app icons (Calculator, Notes, Weather) let people keep the vault discreet on their home screen. They only change the icon; the app's name and behaviour stay the same.
• A "decoy vault" opened by a second PIN, for people who may be pressured to unlock their phone.
• "Intruder selfie": after 2 or more wrong PIN attempts, the front camera takes one photo, which is encrypted and shown only to the owner. It is opt-in and only works after the user grants camera permission.

Camera access is used for card/document scanning, the private camera and the optional intruder selfie. Photo library access is used to import photos the user picks and, if they choose, delete the originals. All data stays on the device.
```

## Google Play (Android)

| Field | Text | Limit |
|---|---|---|
| App name | My Wallet | 9 / 30 |
| Short description | Cards, IDs, passwords & private photos — encrypted, offline, yours. | 67 / 80 |
| Full description | Same as the App Store description above | 4000 |
| Category | Productivity | |
| Content rating | Everyone (complete the IARC questionnaire: no violence, no user-generated sharing, no location) | |

**Graphics**: icon 512 × 512 (export `assets/icon.png`), feature graphic `docs/store/android/feature-graphic.png` (1024 × 500), phone screenshots `docs/store/android/01.png` – `08.png` (1290 × 2580).

**Data safety form**

- Does your app collect or share any of the required user data types? **No.**
- Is all user data encrypted in transit? My Wallet sends no user data. (The optional breach check uses HTTPS.)
- Do you provide a way for users to request that their data be deleted? **Yes** — all data is on the device; uninstalling My Wallet deletes it.

**Permissions declarations**: Camera, Microphone (video only), Photos & videos (READ_MEDIA_IMAGES / READ_MEDIA_VIDEO — Play may ask you to justify these: "users import photos and videos into an encrypted vault and can delete the originals"), Biometric, Notifications.
