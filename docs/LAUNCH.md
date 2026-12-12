# Launching My Wallet

A step-by-step guide from this repo to **TestFlight** and the **App Store**, plus **Google Play**. You run these steps yourself, because they need your Apple and Google accounts. Store text and images are in [`store/LISTING.md`](store/LISTING.md).

---

## 0. Before you start

- [ ] Apple Developer Program membership (you have it) and an [Expo account](https://expo.dev/signup).
- [ ] Upload `docs/legal/privacy-policy.html` somewhere public (your website, GitHub Pages, Notion, Google Sites…) and note the URL. Regenerate it after editing the Markdown with `node scripts/build-legal.mjs`.
- [ ] A support URL or email page.
- [ ] Test the **development build** on your iPhone (README → "Run it on your iPhone"): Face ID, a backup + restore with real photos and videos, disguised icons, intruder selfie and reminders.

## 1. Create the app in App Store Connect

1. [appstoreconnect.apple.com](https://appstoreconnect.apple.com) → **Apps** → **+** → **New App**.
2. Platform **iOS** · Name **My Wallet** (if it's taken, try *My Wallet: Private Vault*) · Primary language **English** · Bundle ID **com.mywallet.vault** (if it isn't in the list yet, run step 2 first — EAS registers it) · SKU `my-wallet`.
3. Note the **Apple ID** number shown under *App Information* — EAS may ask for it.

## 2. Build for the App Store

```bash
npx eas-cli@latest login
```

```bash
npx eas-cli@latest build --platform ios --profile production
```

EAS asks you to sign in to Apple once and creates the distribution certificate and provisioning profile for you. The build runs in the cloud (~15–25 min); no Mac needed. Build numbers go up automatically (`autoIncrement` in `eas.json`); raise `version` in `app.json` for each new App Store release.

## 3. Send it to TestFlight

```bash
npx eas-cli@latest submit --platform ios --latest
```

After Apple finishes processing (often 10–30 min), open **TestFlight** in App Store Connect:

- **Export compliance.** `app.json` declares that My Wallet uses non-exempt encryption (`ios.config.usesNonExemptEncryption: true`), because protecting data with encryption is its main purpose. App Store Connect then asks follow-up questions. My Wallet uses only standard, published algorithms (AES-256-GCM, scrypt, HKDF-SHA-256, X25519) — nothing proprietary. Depending on your answers and where you distribute (for example France), Apple may ask you to upload documentation. This is not legal advice: read Apple's *Complying with Encryption Export Regulations* and, if in doubt, ask a professional. Once Apple approves your compliance answers it gives you a code that can be added to `app.json` so future builds don't ask again.
- Add yourself under **Internal Testing**, install the **TestFlight** app on your iPhone and open the invite.

## 4. Submit for review

In App Store Connect → your app → the version page:

1. Paste the subtitle, promotional text, description and keywords from [`store/LISTING.md`](store/LISTING.md).
2. Upload screenshots from `docs/store/ios-6.9/` (01–08).
3. **Privacy Policy URL** and **Support URL**.
4. **App Privacy** → *Data Not Collected*.
5. **App Review Information** → paste the review notes from LISTING.md. Sign-in is with Google, so give the reviewer a test Google account in the review notes.
6. Age rating 4+, price Free, then **Add for Review** → **Submit**.

Review usually takes 1–3 days. The review notes explain the opt-in disguise icons, decoy vault and intruder selfie up front. If a reviewer objects to anything (most likely the look-alike icons), it can be changed or removed and resubmitted.

## 5. Google Play (optional)

1. A Google Play developer account (one-time fee) → **Create app** → name **My Wallet**, free, app.
2. Build an Android App Bundle:

   ```bash
   npx eas-cli@latest build --platform android --profile production
   ```

3. Upload the first `.aab` **by hand** in Play Console → *Testing → Internal testing* (Google requires the first upload to be manual). Later uploads can use `npx eas-cli@latest submit --platform android --latest` with a Google service-account key.
4. Fill in the store listing, graphics (`docs/store/android/`), content rating, **Data safety** (answers in LISTING.md) and the photo/video permission declaration.

## 6. Updating later

- JavaScript-only fixes: rebuild with the same steps (or set up EAS Update later).
- New native modules (like the Phase 9 icon switcher) always need a new build.
- Bump `version` in `app.json` for every release you submit.

## Release checklist

- [ ] `npm test`, `npx tsc --noEmit`, `npx expo lint`, `npx expo-doctor` all pass
- [ ] Tested on a real iPhone: unlock, Face ID, add & edit in every section, photos/videos import, backup → restore on a second phone (or after deleting the app)
- [ ] Privacy policy hosted and linked
- [ ] Screenshots and listing text uploaded
- [ ] Export compliance answered
