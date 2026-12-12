# Privacy Policy

**My Wallet** (on the App Store and Google Play)

_Effective 13 December 2026_

## The short version

You sign in with Google, and everything you put in My Wallet is encrypted on your phone before it is saved or sent anywhere. An encrypted copy of your vault is kept on the developer's server so you can get it back on a new phone or after forgetting your PIN; the developer (the admin) can open that copy. The app also sends usage information (screens, features, device and errors) to the developer. There is no advertising and there are no third-party trackers. The AI assistant and the password breach check use the internet only if you turn them on. Each of these is described below.

## What's on your phone

Cards, IDs and documents, passwords, bank details, notes, medical information, photos and videos you add to My Wallet are stored on your device, encrypted with AES-256-GCM before they are saved. The keys are protected by your PIN, your phone's secure hardware (iOS Keychain / Android Keystore) and, if you turn it on, Face ID or fingerprint. The encrypted copy kept on the developer's server is described under "Your account and cloud copy" below.

## Encrypted backups

You can create a backup file (`.mywallet`). It is encrypted on your phone and can only be opened by signing in with your Google account. You choose where to keep it — for example the Files app, iCloud Drive, Google Drive or your computer. If you store it with a cloud provider, that provider's privacy policy applies to the (encrypted) file. The developer of My Wallet never receives your backups.

## What uses the internet

These are the only things My Wallet sends over the internet:

- **Password breach check.** My Wallet checks whether your passwords appear in known data breaches using the Have I Been Pwned "Pwned Passwords" service (api.pwnedpasswords.com). Only the first 5 characters of a SHA-1 hash of each password are sent; your passwords themselves never leave your phone and the service cannot work out what they are. This is off by default. The service's own privacy policy is at haveibeenpwned.com/Privacy.

- **Your account and cloud copy.** You sign in with Google to create your vault, and a copy of your vault is kept on the developer's server from then on, so you can get back in on a new phone or after forgetting your PIN. Your vault is encrypted on your phone before upload. The server keeps a recovery key for your Google account (itself stored encrypted); signing in with that account is what lets your phone open the vault again. The developer (the admin) can see everything you store and how you use the app. The developer also receives your Google name, email and profile photo, and usage information: when you open the app and for how long, which screens and features you use, your device, system and app version, errors, and sync statistics. You can delete your account, your cloud copy and this information at any time from Settings → Cloud copy.

- **AI assistant (off unless you turn it on).** Smart scan, Ask My Wallet and typed questions in Which card? are off unless you turn them on in Settings → AI assistant and sign in with Google. AI only runs when you use one of them. Smart scan sends the photo you choose; Ask My Wallet sends your question and the details your phone looks up to answer it, such as item names, dates and notes; Which card? sends only the question you type, and works out the best card on your phone without sending which cards you have. Passwords, PINs, CVVs, card numbers, account numbers and ID numbers are never sent: when an answer needs one, your phone shows it. This goes to Claude, Anthropic's AI, through the developer's server, which does not keep it; the server records only how much AI each person uses, which the developer can see. Anthropic's handling of what it receives is described in its privacy policy at anthropic.com/legal/privacy. You can turn AI off at any time from Settings → AI assistant.

- **Card pictures.** If you pick which real card a card is ("Which card is it?" when adding a card), My Wallet downloads that card's picture from the developer's server once and keeps it inside the encrypted card. The download names the card, not you.

My Wallet makes no other network requests.

## Permissions

My Wallet asks for these permissions only when you use the related feature. Everything they capture stays on your device, encrypted.

- **Camera** — to scan cards and documents, take private photos and videos, and (only if you turn it on) take an "intruder selfie" after wrong PIN attempts.
- **Microphone** — only while you record a private video.
- **Photos** — to import photos and videos you choose, remove the originals from your gallery if you ask, and save items back to your library when you export them.
- **Face ID / fingerprint** — to unlock My Wallet. Biometric data is handled by your phone's operating system and is never available to My Wallet.
- **Motion** (no permission needed) — the glass highlights follow how you tilt your phone. The readings are used live for that effect and are never stored or sent anywhere.
- **Notifications** — for reminders you set (for example a card or passport expiring). They are scheduled on your phone; nothing is sent to a server.

## Activity log and intruder photos

If you use them, the activity log (unlocks, wrong PIN attempts, exports) and intruder photos are stored encrypted on your phone only and can be deleted at any time from the Security Center.

## Children

My Wallet is not directed at children under 13 and does not knowingly collect information from anyone — including children.

## Deleting your data

Delete your account from Settings → Cloud copy → Delete my cloud copy. That erases your account, its recovery key and everything stored on the server.
 Deleting the app (or using "erase after wrong PINs") removes your data from that phone, but your cloud copy stays until you delete it as above. Backup files you saved elsewhere remain where you put them until you delete them.

## Changes to this policy

If this policy changes, the new version will be published at the same address with a new effective date.

## Contact

Questions about privacy can be sent through the support link on the App Store or Google Play listing.
