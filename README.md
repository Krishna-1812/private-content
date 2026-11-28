# Hush

**Your private life, beautifully kept.**

Hush is a calm, beautiful, encrypted vault for iPhone and Android. It keeps your cards, private photos, IDs, passwords, bank details, notes and emergency info in one place. It opens with Face ID in under two seconds, and it's offline by default.

![Hush · Phase 1](docs/screens/phase-1.png)

- 📋 **Plan:** [`docs/PLAN.md`](docs/PLAN.md) covers decisions, features, security architecture and the 10 build phases
- 🔎 **Research:** [`docs/RESEARCH.md`](docs/RESEARCH.md) covers what people store, existing apps, their failures and platform limits

## Build progress

| Phase | Scope | Status |
|---|---|---|
| 1 | Foundation & Hush design system | ✅ Done |
| 2 | Security core: encryption, onboarding, PIN + Face ID, Recovery Kit | ⏳ Next |
| 3 | Cards wallet | |
| 4 | Private Photos & Videos I | |
| 5 | Private Photos & Videos II | |
| 6 | IDs & Documents | |
| 7 | Passwords, Logins & Bank/Finance | |
| 8 | Notes, Medical & Emergency + smart Home | |
| 9 | Stealth & Security Center | |
| 10 | Backup, restore, polish & launch prep | |

## Run it on your iPhone (Phase 1, with Expo Go)

1. Install **Expo Go** from the App Store on your iPhone.
2. On your computer (macOS, Windows or Linux) with [Node.js 22+](https://nodejs.org) installed:

   ```bash
   git clone https://github.com/Krishna-1812/private-content.git
   ```

   ```bash
   cd private-content && git checkout claude/optimistic-planck-85rfeq && npm install
   ```

   ```bash
   npx expo start
   ```

3. Scan the QR code with the iPhone **Camera** app. Hush opens in Expo Go.
   *If your phone and computer are on different networks, use `npx expo start --tunnel`.*

From Phase 2 on, Face ID and secure storage need a **development build**. Setup instructions come with that phase.

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Start the Expo dev server |
| `npm run typecheck` | TypeScript strict check |
| `npm run lint` | ESLint (Expo config) |
| `npm test` | Unit tests (Jest) |
| `npm run format` | Prettier |
| `npm run export:web` | Web build (used for visual review) |
| `node scripts/generate-icons.mjs` | Re-render the app icon set from SVG |

## Project structure

```
src/
  app/                 Expo Router screens (file-based routes)
    (tabs)/            Home · Cards · Photos · Settings
    add.tsx            "Add to Hush" sheet
    category/[id].tsx  Category screens
    design-kit.tsx     Living style guide
  components/
    ui/                Design-system primitives (glass, buttons, tab bar…)
    home/              Home dashboard pieces
    cards/             Card art
    brand/             Hush logo
  features/vault/      Vault domain (categories; later: items, crypto, storage)
  theme/               Design tokens (tokens.ts) and motion presets (motion.ts)
  i18n/                i18next setup + locale files
  lib/                 Small utilities (haptics, colour, greeting)
docs/                  Plan and research
scripts/               Tooling (icon generation)
```
