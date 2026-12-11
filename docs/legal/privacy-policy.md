# Privacy Policy

**My Wallet** (on the App Store and Google Play)

_Effective 11 December 2026_

## The short version

My Wallet does not collect any of your data. There is no account, no server, no analytics, no advertising and no tracking (the only exception is the optional cloud copy in the friends test version, described below, which you must turn on yourself). Everything you put in My Wallet is encrypted and stays on your phone unless you decide to export it.

## What stays on your phone

Cards, IDs and documents, passwords, bank details, notes, medical information, photos and videos you add to My Wallet are stored only on your device. They are encrypted with AES-256-GCM before they are saved. The keys are protected by your PIN, your phone's secure hardware (iOS Keychain / Android Keystore) and, if you turn it on, Face ID or fingerprint. The developer of My Wallet never receives any of this information and has no way to read it.

## Encrypted backups

You can create a backup file (`.mywallet`). It is encrypted on your phone and can only be opened by signing in with your Google account. You choose where to keep it — for example the Files app, iCloud Drive, Google Drive or your computer. If you store it with a cloud provider, that provider's privacy policy applies to the (encrypted) file. The developer of My Wallet never receives your backups.

## Optional online features

My Wallet works fully offline. One feature can use the internet, and only if you turn it on:

- **Password breach check.** My Wallet checks whether your passwords appear in known data breaches using the Have I Been Pwned "Pwned Passwords" service (api.pwnedpasswords.com). Only the first 5 characters of a SHA-1 hash of each password are sent; your passwords themselves never leave your phone and the service cannot work out what they are. This is off by default. The service's own privacy policy is at haveibeenpwned.com/Privacy.

- **Your account and cloud copy (friends test version).** You sign in with Google to create your vault, and a copy of your vault is kept on the developer's server from then on, so you can get back in on a new phone or after forgetting your PIN. Your vault is encrypted on your phone before upload. The server keeps a recovery key for your Google account (itself stored encrypted); signing in with that account is what lets your phone open the vault again. The developer (the admin) can see everything you store and how you use the app. The developer also receives your Google name, email and profile photo, and usage information: when you open the app and for how long, which screens and features you use, your device, system and app version, errors, and sync statistics. You can delete your account, your cloud copy and this information at any time from Settings → Cloud copy.

- **AI assistant (friends test version only).** Smart scan, Ask My Wallet and typed questions in Which card? are off unless you turn them on in Settings → AI assistant and sign in with Google. AI only runs when you use one of them. Smart scan sends the photo you choose; Ask My Wallet sends your question and the details your phone looks up to answer it, such as item names, dates and notes; Which card? sends only the question you type, and works out the best card on your phone without sending which cards you have. Passwords, PINs, CVVs, card numbers, account numbers and ID numbers are never sent: when an answer needs one, your phone shows it. This goes to Claude, Anthropic's AI, through the developer's server, which does not keep it; the server records only how much AI each person uses, which the developer can see. Anthropic's handling of what it receives is described in its privacy policy at anthropic.com/legal/privacy. You can turn AI off at any time from Settings → AI assistant.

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


Because nothing is stored anywhere except your phone, deleting My Wallet (or using "erase after wrong PINs") permanently deletes your data. Backup files you saved elsewhere remain where you put them until you delete them.

## Changes to this policy

If this policy changes, the new version will be published at the same address with a new effective date.

## Contact

Questions about privacy can be sent through the support link on the App Store or Google Play listing.
