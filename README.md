# My Wallet

**Your private life, beautifully kept.**

My Wallet is a calm, beautiful, encrypted vault for iPhone and Android. It keeps your cards, private photos, IDs, passwords, bank details, notes and emergency info in one place. It opens with Face ID in under two seconds, and it's offline by default.

![My Wallet · Liquid Glass](docs/screens/liquid-glass.png)

![My Wallet · Pearl Glass](docs/screens/pearl-glass.png)

![My Wallet · New name, new logo & Share](docs/screens/my-wallet.png)

![My Wallet · Phase 10](docs/screens/phase-10.png)

![My Wallet · Phase 9](docs/screens/phase-9.png)

![My Wallet · Phase 8](docs/screens/phase-8.png)

![My Wallet · Phase 7](docs/screens/phase-7.png)

![My Wallet · Phase 6](docs/screens/phase-6.png)

![My Wallet · Phase 5](docs/screens/phase-5.png)

![My Wallet · Phase 4](docs/screens/phase-4.png)

![My Wallet · Phase 3](docs/screens/phase-3.png)

![My Wallet · Phase 2](docs/screens/phase-2.png)

![My Wallet · Phase 1](docs/screens/phase-1.png)

- 📋 **Plan:** [`docs/PLAN.md`](docs/PLAN.md) covers decisions, features, security architecture and the 10 build phases
- 🔐 **Security:** [`docs/SECURITY.md`](docs/SECURITY.md) covers the key hierarchy, threat model and what the tests prove
- 🚀 **Launch:** [`docs/LAUNCH.md`](docs/LAUNCH.md) covers TestFlight, App Store and Google Play step by step; store text and images are in [`docs/store/`](docs/store/LISTING.md)
- 🔏 **Privacy policy:** [`docs/legal/privacy-policy.md`](docs/legal/privacy-policy.md) (+ a ready-to-host HTML page)
- 🔎 **Research:** [`docs/RESEARCH.md`](docs/RESEARCH.md) covers what people store, existing apps, their failures and platform limits

## Build progress

| Phase | Scope | Status |
|---|---|---|
| 1 | Foundation & My Wallet design system | ✅ Done |
| 2 | Security core: encryption, onboarding, PIN + Face ID, Recovery Kit | ✅ Done |
| 3 | Cards wallet: scan, flip, hold-to-reveal, reminders | ✅ Done |
| 4 | Private Photos & Videos I | ✅ Done |
| 5 | Private Photos & Videos II | ✅ Done |
| 6 | IDs & Documents | ✅ Done |
| 7 | Passwords, Logins & Bank/Finance | ✅ Done |
| 8 | Notes, Medical & Emergency + smart Home | ✅ Done |
| 9 | Stealth & Security Center | ✅ Done |
| 10 | Backup, restore, polish & launch prep | ✅ Done |
| + | Renamed to **My Wallet**, new wallet logo, Share on everything | ✅ Done |
| + | **Pearl Glass** redesign: no gradients, Bricolage Grotesque + Geist, rich card finishes | ✅ Done |
| + | **Liquid Glass**: native iOS 26 glass, ported glass shader elsewhere, tilt light, lifted lenses, morphing dialogs | ✅ Done |
| + | **Friends test**: home-screen web app on Railway, Expo Go and APK sharing, opt-in end-to-end encrypted **cloud copy** with an admin page | ✅ Done |
| + | **Google sign-in** for friends and admin, usage analytics, and a detailed **admin analytics dashboard** (`/admin`) | ✅ Done |

## Run it on your iPhone

### Option A: quick look in Expo Go (no Face ID)

1. Install **Expo Go** from the App Store.
2. On a computer with [Node.js 22+](https://nodejs.org):

   ```bash
   git clone https://github.com/Krishna-1812/private-content.git
   ```

   ```bash
   cd private-content && git checkout claude/optimistic-planck-85rfeq && npm install
   ```

   ```bash
   npx expo start --go
   ```

3. Scan the QR code with the iPhone **Camera**. Everything works except Face ID and card scanning, which need the native My Wallet build (My Wallet tells you so: it uses your PIN, and you type card details).

### Option B: the real My Wallet app on your iPhone (development build, with Face ID)

This installs a private build of My Wallet, signed with your Apple Developer account. You only need to do it once. After that, code changes load instantly. You don't need a Mac: Expo builds the app in the cloud.

1. Create a free account at [expo.dev](https://expo.dev/signup), then log in from the project folder:

   ```bash
   npx eas-cli@latest login
   ```

2. Link the project to your Expo account (this adds a project ID to `app.json`; commit it):

   ```bash
   npx eas-cli@latest init
   ```

3. Register your iPhone. Open the link it prints **on your iPhone** and install the profile:

   ```bash
   npx eas-cli@latest device:create
   ```

4. On the iPhone, turn on **Settings → Privacy & Security → Developer Mode**, then restart when asked.
5. Build My Wallet. When asked, sign in with your Apple Developer account and let Expo manage the certificates:

   ```bash
   npx eas-cli@latest build --profile development --platform ios
   ```

6. When the build finishes (~10–20 min), scan the QR code it shows with your iPhone camera to install **My Wallet**.
7. Start the dev server and open My Wallet on your phone. It connects automatically (use `--tunnel` if you're on different networks):

   ```bash
   npx expo start
   ```

You only need to rebuild (step 5) when a phase adds new native modules. Every phase summary will say so.

> **The My Wallet update needs a rebuild, and installs as a new app.** The name, icon and app ID changed (`com.mywallet.vault`), so run step 5 again and install from the new QR code. The old "Hush" test app stays on your phone as a separate app with its own data: back it up first (Settings → Encrypted backup) if you want to restore that data into My Wallet, then delete the old app.
>
> **Phase 10 needed a rebuild** (it changes app config: encryption declaration, privacy manifest, blocked Android permissions). Run step 5 again. Backup, restore and the new screens also work after a plain reload.
>
> **Phase 9 needed a rebuild.** It adds alternate app icons (the Calculator, Notes and Weather disguises). Run step 5 again, then reinstall My Wallet from the new QR code. Everything else in Phase 9 also works after a plain reload.
>
> **Phase 8 needed no rebuild** — restart the dev server and reload My Wallet.
>
> **Phase 7 needed no rebuild.** It adds no new native modules — just restart the dev server (`npx expo start`) and reload My Wallet.
>
> **Phase 6 needed a rebuild.** It adds the system document scanner (edge detection and straightening), screen brightness for Show mode and keep-awake. Run step 5 again, then reinstall My Wallet from the new QR code.
>
> **Phase 5 needed a rebuild.** It adds video playback and video thumbnails, and turns on the microphone for private video recording. Run step 5 again, then reinstall My Wallet from the new QR code.
>
> **Phase 4 needed a rebuild.** It adds the photo picker, image resizing, fast image display and photo-library access (used only to remove originals you move into My Wallet). Run step 5 again, then reinstall My Wallet from the new QR code.
>
> **Phase 3 needed a rebuild.** It adds the camera, on-device text recognition (card scanning), notifications (reminders) and the clipboard. Run step 5 again, then reinstall My Wallet from the new QR code.

## Share it with testers

**Free, no Apple Developer account:** see [`docs/SHARING.md`](docs/SHARING.md) and, for Google sign-in, [`docs/GOOGLE_SIGN_IN.md`](docs/GOOGLE_SIGN_IN.md). It covers a home-screen web app for everyone (hosted on Railway), an Expo Go link for iPhone, and an APK link for Android.

**With the Apple Developer Program:**

- **iPhone (TestFlight):** with the Apple Developer Program ($99/year), build and upload:

  ```bash
  npx eas-cli@latest build --profile production --platform ios --auto-submit
  ```

  Then, in App Store Connect → TestFlight, add an **External testers** group, turn on its **public link** and share it. The first build goes through Apple's beta review (usually under a day). Testers install the free **TestFlight** app, open your link and tap Install. Their screenshots and comments arrive under TestFlight → Feedback.
- **Android (APK link):** no Google account needed:

  ```bash
  npx eas-cli@latest build --profile preview --platform android
  ```

  Share the install page link it prints. Testers open it on their phone, download the APK and allow "Install unknown apps" once.
- Ask testers to use sample data, not their real cards or IDs, while it's a test build.

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Start the Expo dev server |
| `npm run typecheck` | TypeScript strict check |
| `npm run lint` | ESLint (Expo config) |
| `npm test` | Unit tests (Jest) |
| `npm run format` | Prettier |
| `npm run export:web` | Web build (used for visual review; run `npm run web:skia` once first so the glass shader loads) |
| `node scripts/generate-icons.mjs` | Re-render the app icon set from SVG |

## Project structure

```
src/
  app/                 Expo Router screens (file-based routes)
    (onboarding)/      Welcome → PIN → Face ID → Recovery Kit → quiz → ready
    (tabs)/            Home · Cards · Photos · Settings
    lock.tsx           Lock screen · recover.tsx / recover-pin.tsx (forgot PIN)
    security/          PIN & Face ID settings, change PIN, Recovery Kit
    add.tsx            "Add to My Wallet" sheet
    category/[id].tsx  Category screens
    design-kit.tsx     Living style guide
  components/
    ui/                Design-system primitives (glass, buttons, tab bar…)
    home/              Home dashboard pieces
    cards/             Card art
    brand/             My Wallet logo
  features/security/   Crypto engine, vault service, lock/auto-lock, adapters
  features/vault/      Vault domain (categories, encrypted item repository)
  theme/               Design tokens (tokens.ts) and motion presets (motion.ts)
  i18n/                i18next setup + locale files
  lib/                 Small utilities (haptics, colour, greeting)
docs/                  Plan and research
scripts/               Tooling (icon generation)
```
