# My Wallet — Product & Build Plan

> **My Wallet** — *your private life, beautifully kept.*
> One calm, gorgeous, encrypted vault for your cards, private photos, IDs, passwords, bank details, notes and emergency info. Opens with Face ID in under two seconds. Offline by default.

See [`RESEARCH.md`](./RESEARCH.md) for the research behind this plan.

---

## 1. Decisions (agreed with the product owner)

| Topic | Decision |
|---|---|
| Name | **My Wallet** |
| Platforms | iOS + Android, **phones only** (iPhone is the primary test device) |
| Tech | **Expo (SDK 58) / React Native**, TypeScript, Expo Router |
| Storage | **On-device, encrypted** + user-owned **encrypted backup file** (`.mywallet`) |
| Forgotten PIN | **Recovery Kit** — a secret recovery key (words + QR) generated at setup |
| Unlock | **6-digit PIN + Face ID / fingerprint** |
| Market | **Global, with India templates** (Aadhaar, PAN, Voter ID, UPI, IFSC, RuPay…) |
| Sections | Cards · Private Photos & Videos · IDs & Documents · Passwords & Logins · Bank & Finance · Notes · Medical & Emergency |
| Stealth | **Decoy vault** (fake PIN) · **Disguised app icon** · **Intruder selfie** |
| Always-on protection | Auto-lock, app-switcher privacy cover, screenshot protection |
| Gallery originals | After a successful encrypted import, **offer to delete** the originals (default yes) + guide to empty "Recently Deleted" |
| Internet | **Offline by default**; *optional, opt-in* extras only (e.g. privacy-preserving password breach check) |
| Monetization | **Decide later** — build everything free, but behind a feature-entitlement layer so a Pro tier can be added without rework. Backup & recovery will never be paywalled. |
| Design | **Pearl Glass** — warm pearl, frosted glass, muted solid tints, no gradients (redesigned after Phase 10) |
| Languages | **English**, i18n-ready (all strings in translation files) |
| Workflow | Built in **10 phases**; after each phase we stop, review, and continue only on approval |

---

## 2. Feature catalogue

### 🪪 Cards
- Debit, credit, prepaid, forex, gift, transit/metro, membership & loyalty cards.
- Fields: cardholder, number, expiry, CVV, card PIN, network, bank/issuer, card type, billing cycle/due date (credit), customer-care numbers, notes, card colour/theme, front/back photos.
- Auto-detect network (Visa, Mastercard, RuPay, Amex, Discover, Diners, JCB, UnionPay, Maestro) + Luhn validation.
- **Scan card with camera** (on-device text recognition) → auto-fill number & expiry.
- Gorgeous rendered card art; **stacked wallet** with spring physics; **3D flip** to the back (CVV).
- Number masked by default; **press-and-hold to reveal**; tap to copy with **auto-clearing clipboard** (30 s).
- Expiry & bill-due reminders (local notifications, no server).

### 🖼️ Private Photos & Videos
- Import from gallery → encrypt → **offer to delete originals** → tip to empty Recently Deleted.
- **Private camera**: photos/videos captured straight into the vault, never touching the gallery.
- Albums, favourites, grid with encrypted thumbnails, full-screen viewer (pinch-zoom, swipe), video player.
- Export / share back out (with confirmation), multi-select, move between albums.
- **Trash with 30-day restore** (answering the #1 "I lost my photos" complaint).

### 📄 IDs & Documents
- Templates: Passport, Driving licence, National ID, Aadhaar, PAN, Voter ID, Vehicle RC, PUC, Insurance (health/vehicle/life), Vaccination, Birth/Marriage certificate, Property docs, Warranty/Receipts, Education certificates, Custom.
- **Document scanner** (edge detection & perspective correction), front/back images, PDF import + viewer.
- Expiry reminders (passport, licence, insurance, PUC).
- **Show mode**: full-screen, max brightness, large type — for counters, police checks, hotels.

### 🔑 Passwords & Logins
- Logins (username, password, URL, notes), Wi-Fi networks (**share via QR**), 2FA backup/recovery codes, crypto seed phrases, software licences, server/SSH notes.
- Password generator (random & memorable), strength meter, reused/weak password insights.
- Optional opt-in breach check (k-anonymity; only first 5 chars of a hash ever leave the phone).

### 🏦 Bank & Finance
- Bank accounts (account no., IFSC/SWIFT/IBAN/routing, branch, UPI IDs, customer ID, net-banking user ID), lockers, demat/investment accounts, loans, nominees.
- Copy-ready "share bank details" card (choose which fields to share).

### 📝 Notes · ⛑️ Medical & Emergency
- Secure notes & checklists.
- **Medical profile**: blood group, allergies, conditions, medications, doctors, insurance link.
- **Emergency contacts** with one-tap call.

### 🏠 Home & everyday
- Greeting, vault status, global search across everything, favourites, recents, **"Expiring soon"**, category tiles with counts, quick add.
- Long-press app icon quick actions (Add card, Private camera).

### 🛡️ Security Center & Stealth
- **Decoy vault**: second PIN opens a fully functional, separate fake vault.
- **Disguised icon**: Calculator, Notes and Weather (the icon changes; the name under it stays "My Wallet").
- **Intruder selfie** after N wrong attempts, shown on next successful unlock with time & attempts.
- Screenshot/recording protection, app-switcher blur, auto-lock timer, escalating lockouts, optional wipe after N failures.
- Security score & checklist (backup age, Recovery Kit verified, weak passwords, expiring docs).

### 💾 Backup & Restore
- Export a single encrypted `.mywallet` file via the share sheet (Files / iCloud Drive / Google Drive / AirDrop / USB).
- Restore on a new phone with the **Recovery Kit**.
- Backup reminders ("Last backup 34 days ago").

---

## 3. Security architecture

```
                 ┌────────────────────────────┐
  6-digit PIN ──▶│ scrypt(PIN, salt) ⊕ HKDF   │──┐
                 └────────────────────────────┘  │   KEK_pin
  Device Secret ─(Keychain / Keystore, ThisDeviceOnly, never backed up)─┘
                                                  ▼
                                        ┌──────────────────┐
  Recovery Key (128-bit, words+QR) ──▶  │  wraps VAULT KEY  │  ◀── Face ID / fingerprint
                                        │ (256-bit random)  │      (Keychain item with
                                        └──────────────────┘       biometric access control)
                                                  │ HKDF sub-keys
                        ┌─────────────────────────┼──────────────────────────┐
                        ▼                         ▼                          ▼
                 Records (AES-256-GCM)   Files: per-file keys,       Search index (in memory
                 in SQLite              chunked AES-256-GCM          only, never on disk)
```

- **Vault Key** — random 256-bit; everything is encrypted under keys derived from it.
- **PIN path** — `KEK = HKDF(scrypt(PIN, salt) ‖ DeviceSecret)`. The Device Secret lives in the Secure Enclave-backed Keychain / Android Keystore with *this-device-only* access, so a copied database **cannot be brute-forced off the phone**. On-device guessing is limited by escalating lockouts.
- **Biometric path** — a copy of the Vault Key in a Keychain/Keystore item that requires Face ID / fingerprint and is invalidated when biometrics change.
- **Recovery path** — Vault Key also wrapped by a high-entropy Recovery Key (shown once as words + QR; user confirms they saved it). Works on a new phone with a backup file.
- **Encryption** — AES-256-GCM (native, via `expo-crypto`). Records are encrypted individually; files use per-file keys and chunked encryption so large videos never need to fit in memory.
- **Decoy vault** — an independent vault (own key, own database) unlocked by the decoy PIN; indistinguishable in structure.
- **Hygiene** — keys wiped from memory on lock; decrypted temp files (video playback/export) live in the app cache and are deleted on lock; no analytics, no network calls (unless the user opts into an extra).
- **Proof** — automated tests assert that nothing written to disk contains plaintext.

---

## 4. Design system — "Pearl Glass"

Redesigned after the 10 phases: the first look (sky→mint gradients) read as generic, so the app moved to a richer, quieter style.

- **Mood**: light iOS-style glassmorphism on warm paper. Calm, rich, classy; nothing shouts.
- **Background**: warm pearl `#F2EFE9` with a few soft, slowly drifting pools of muted sage, clay and slate light for the glass to catch.
- **Surfaces**: content cards are calm pearl panels lit like glass (bright rim on top, faint shaded rim below, warm shadow). The floating layer is **liquid glass** (below).
- **No gradients** anywhere: buttons and selected chips are solid ink `#1A1916`; the accent is a deep sage `#3F6656`, used sparingly.
- **Category colours**: muted solid tints (Cards = slate, Photos = plum, IDs = sage, Passwords = teal, Bank = olive, Notes = ochre, Medical = clay), drawn as a soft wash with the icon in the tint.
- **Cards**: rich solid finishes (navy, forest, graphite, burgundy, terracotta, midnight, black, champagne, ivory) with a fine grain like printed card stock and a metallic chip.
- **Type**: Bricolage Grotesque for the brand and large titles; Geist for everything else; DM Mono for card numbers and codes.
- **Motion**: spring-based (Reanimated), 60/120 fps; press-scale on every tappable; staggered entrances; cards and tiles that fly into their pages, living lists and sheets that follow your finger (see Motion below); a crisp haptic language (see Haptics below).
- **Icons**: Lucide line icons, rounded.

### Liquid Glass

Built from a study of [liquid_glass_widgets](https://github.com/sdegenaar/liquid_glass_widgets) (Flutter) and [liquidGL](https://github.com/naughtyduk/liquidGL) (WebGL). Neither runs in React Native, so their ideas were ported (credits in `THIRD_PARTY_NOTICES.md`).

- **Where**: Apple's rule. Liquid glass is for the floating layer (tab bar, round header buttons, search, segmented controls, toasts, the photo selection bar, dialogs and sheets) plus the hero surfaces (Home's "vault is sealed" slab in forest glass, the Security score). Content (tiles, lists, fields) sits on lighter clear glass, below.
- **Engine** (`src/components/glass`):
  - iOS 26+: Apple's real Liquid Glass (`expo-glass-effect`), with true refraction and the system's touch response.
  - Android, older iOS and web: a real backdrop blur, a warm frost, and our GPU shader on top (Skia SkSL, `shader.ts`).
  - Android (12+) blurs for real everywhere: each screen's background is a blur target that the glass on that screen finds through its route, the tab bar blurs the tab screens, and dialogs, sheets and toasts are drawn inside the app window (not a separate `Modal` window) so they blur the page beneath. Android 11 and older get a denser frost instead, since their blur is too slow. The shader draws a hairline rim lit from the top, a dual-lobe specular, a darker meniscus edge on the shadow side, a bevel band and two soft specular pools.
- **Light that moves**: one gravity-sensor reading, smoothed on the UI thread, steers the light on every pane and the glare on payment, bank, medical and document cards as you tilt the phone. It's static with Reduce Motion and never stored.
- **Liquid interactions**:
  - Every tappable squashes, follows your finger a little and wobbles back into shape.
  - Glass buttons swell rather than sink.
  - The tab bar, switches and segmented controls lift into a clear lens that magnifies what's under it and can be dragged.
  - Dialogs and sheets grow out of the button that opened them and shrink back into it.

### Clear glass (the Apple-style look)

Screenshot: `docs/screens/apple-glass.png`. Content sits on clear glass too, like iOS 26, so the colour of each section shows through everything.

- **Clear panes** (`ClearGlass`, and `GlassCard` on top of it): Home tiles, grouped lists and cards. A real blur of the page behind (CSS backdrop blur on web, the system's thinnest material on iOS, the screen's blur target on Android 12+), a mostly see-through fill, a bright lit top edge, softer side and bottom rims and a faint inner glow. No shader, so a screen can hold many. Android 11 and older get a denser frost.
- **Small surfaces** (`glassFace()`): chips, buttons, text fields, search rows and pills share the same rims and fill as a plain style, with a real blur on web.
- **Background light**: each section's three colour pools are a step deeper and the white veil is thinner, so the glass has colour to catch.
- **Icons**: solid squircles in the section's tint with a light icon, like the iOS Settings app.
- **Home**: clear tiles, each with its solid icon; the Cards tile fans your real card pictures.
- **Tab bar**: the iOS 26 split, a glass capsule for Home, Cards, Photos and Settings with the active tab in a lifted lens, and a separate round + button for adding.

---

## 5. Tech stack

| Concern | Choice |
|---|---|
| Framework | Expo SDK 58, React Native 0.88, React 19, TypeScript (strict) |
| Navigation | Expo Router (file-based, typed routes) |
| Animation | react-native-reanimated 4 + gesture-handler |
| Visuals | expo-glass-effect (iOS 26 Liquid Glass), @shopify/react-native-skia (glass shader), expo-blur, react-native-svg |
| Crypto | expo-crypto (AES-GCM, random), @noble/hashes (scrypt/HKDF) |
| Secrets | expo-secure-store (Keychain / Keystore, biometric-protected items) |
| Biometrics | expo-local-authentication |
| Database | expo-sqlite (records stored as ciphertext) |
| Files | expo-file-system (encrypted blobs in app sandbox) |
| Media | expo-media-library, expo-image-picker, expo-camera, expo-video, expo-image |
| Docs | Document scanner (VisionKit / ML Kit), PDF viewer |
| Notifications | expo-notifications (local only) |
| Protection | expo-screen-capture, privacy cover on app-state change |
| State | zustand |
| i18n | i18next + react-i18next + expo-localization |
| Tests | jest-expo (unit), web render + Playwright screenshots (visual review) |
| Builds | EAS Build (development / preview / production), TestFlight |

---

## 6. The 10 phases

Each phase ends with: working code on the branch, tests/typecheck/lint passing, screenshots, and a written summary. **We stop after each phase and continue only on approval.**

### Phase 1 — Foundation & the My Wallet design system
- Expo SDK 58 project, TypeScript strict, Expo Router, path aliases, lint, Jest, CI workflow.
- Design tokens (colour, type, spacing, radii, shadows, motion), fonts, i18n setup.
- Component library: aurora background, glass card, buttons, icon buttons, chips, inputs, section headers, category tiles, empty states, floating glass tab bar, add-sheet.
- App shell: Home dashboard, Cards, Photos, Settings tabs, "+" add menu, category screens with beautiful empty states, Design Kit screen.
- My Wallet app icon & splash. EAS config. **Testable in Expo Go.**

### Phase 2 — Security core: encryption, onboarding, lock
- Crypto engine (vault key, PIN/biometric/recovery wrapping, AES-GCM records) with tests.
- Onboarding: welcome story → create 6-digit PIN → confirm → enable Face ID → **Recovery Kit** (generate, save/share/print, verify).
- Lock screen with custom animated PIN pad, Face ID, escalating lockouts.
- Auto-lock timer, app-switcher privacy cover, screenshot protection.
- Encrypted SQLite store + repository layer.
- **First EAS development build on your iPhone.**

### Phase 3 — Cards wallet ✅
- Card templates & types, add/edit flow with live 3D card preview, network detection + Luhn.
- Stacked wallet with spring physics, card detail with 3D flip, hold-to-reveal, copy + auto-clear.
- Camera card scanning (on-device OCR). Expiry & due-date reminders.

### Phase 4 — Private Photos & Videos I ✅
- Chunked encrypted media store, encrypted thumbnails.
- Import from gallery with progress → **offer to delete originals** → Recently Deleted guide.
- Albums, grid, full-screen viewer with gestures.

### Phase 5 — Private Photos & Videos II ✅
- Private in-vault camera (photo + video), video playback, slideshow.
- Multi-select, move, favourites, export/share out, **30-day Trash**, storage stats.

### Phase 6 — IDs & Documents ✅
- Global + India templates, document scanner, front/back, PDF import & viewer.
- Expiry reminders, **Show mode**.

### Phase 7 — Passwords, Logins & Bank/Finance ✅
- Logins, Wi-Fi (QR share), 2FA recovery codes, seed phrases, licences.
- Generator, strength meter, weak/reused insights, opt-in breach check.
- Bank accounts with IFSC/SWIFT/UPI, "share bank details" composer.

### Phase 8 — Notes, Medical & Emergency + smart Home ✅
- Secure notes & checklists, Medical profile, emergency contacts.
- Global search, favourites, recents, tags, "Expiring soon", home quick actions.

### Phase 9 — Stealth & Security Center ✅
- Decoy vault, disguised app icons, intruder selfie.
- Security score & checklist, activity log, optional wipe-after-N, discreet reminders.

### Phase 10 — Backup, restore, polish & launch prep ✅
- Encrypted `.mywallet` backup export/import, restore with Recovery Kit, backup reminders.
- Accessibility (Dynamic Type, VoiceOver), performance, final icon/splash, settings polish.
- App Store / Play listing assets, privacy policy, production build → **TestFlight**.

---

### After the plan — My Wallet ✅

- Renamed to **My Wallet** everywhere (name under the icon, every screen, permissions, store listing, privacy policy, docs). App ID `com.mywallet.vault`; backups are `.mywallet` files (old `.hush` backups still restore).
- New logo: a frosted-glass wallet holding navy and forest cards with an ink keyhole clasp, on pearl. App icon, Android adaptive + monochrome icons, splash and favicon regenerated.
- **Pocket logo** (replaces the wallet): a geometric ink pocket with pearl stitching and a champagne keyhole, holding a sage card, on plain pearl. Chosen from five options. App icon, Android adaptive + monochrome, splash, favicon and the web app's home-screen icons all come from `scripts/generate-icons.mjs`.
- **Bento Pearl redesign** (screenshot: `docs/screens/bento-pearl.png`):
  - **Home**: a big greeting, a live "Sealed · N things" pill, and a bento of solid section tiles with live glimpses (your real card finishes fanned, password health, the next ID to renew, your latest note, your blood group). Shortcuts are glass pills.
  - **Dark mode** that follows the phone, with Automatic / Light / Dark in Settings → Appearance. Stylesheets are built once at launch, so when the phone switches, My Wallet restarts quietly the next time it's in the background or locked (choosing in Settings offers "Restart now").
  - **Colour worlds**: each section's background light takes its tint (Passwords teal, Notes ochre, Medical clay…).
  - **Playful motion**: tiles pop in, numbers count up, a band of light crosses the tiles, titles drift with parallax, and a burst of sparkles (with a success haptic) celebrates the vault being sealed, the Recovery Kit check, a backup and a new card. Everything respects Reduce Motion.
  - **Illustrated empty states**: a notebook, a keyring, a first-aid pouch, a stack of prints and a shield log, drawn in solid colours.
  - **New welcome** (redone as **Card fan**, screenshot: `docs/screens/welcome.png`): three solid cards fan out and drift gently, then "My Wallet", one line and one button. "I already have a vault" opens a small sheet: from a backup file, or from the cloud. No promises card and no test-version note.
  - **Haptics** (screenshot: `docs/screens/haptics.png`): a crisp, Apple-like haptic language (`src/lib/hapticPatterns.ts`). Light, precise ticks for taps, PIN keys, chips and tabs; a rigid detent when a drag snaps (the tab bar lens, segmented controls, photo and document pages, the point where a swipe-down will close a photo); toggles click on and off; a long press lands firmer. Big moments get a pattern of their own: unlock (rising taps into a success), lock (a latch, then the door), copy (click-clack), reveal (a soft lift), delete (a firm double), a wrong PIN, and celebrations (success with a light sparkle trail). Only one big moment plays at a time, so a copy isn't followed by its toast's buzz, and a button's own tick becomes the first beat of its pattern. **Settings → Haptics** has Off / Soft / Full (Soft plays one lighter beat; kept outside the vault, like Appearance) and tiles to feel each pattern. Native apps use the Taptic Engine on iPhone and Android's own haptic engine (by API level, falling back to the vibrator); the web app vibrates on Android and, on iPhone (iOS 18+), ticks through a hidden system switch (`src/lib/haptics.web.ts`), where usually only the first beat of a pattern can play.
  - **Motion** (frames: `docs/screens/motion.png`): fluid, Apple-like springs (`src/theme/motion.ts`: quick, critically damped, picking up from wherever they are when interrupted). A card in the wallet lifts and flies to its place on the detail page, and flies home when the page closes; a Home tile grows to fill the screen with its icon riding along, opens its section underneath, and the page shrinks back into the tile on the way out (`src/components/motion/Hero.tsx`). Page titles collapse into a small glass bar as you scroll (`CollapsingBar`). Lists live: rows rise in, fade out when removed, and the rows around them glide into place on add, delete, filter and search (`src/components/motion/Living.tsx`). Sheets follow your finger when pulled down by their grip, with a detent tick at the point where letting go closes them (`SheetGrip`). On the web, pushed pages drift in from the right, and screens no longer replay their entrance each time you come back to them (`src/lib/settleAnimations.web.ts`). Going back on the web is instant: the screen underneath keeps its glass canvases (and their WebGL contexts) while it is hidden instead of tearing them down and rebuilding them, which used to freeze the first ~0.4 s after Back; a canvas the browser evicts on a deep stack is rebuilt when it comes back into view (`GlassOptics.web.tsx`). Everything follows the phone's Reduce Motion setting: with it on, pages simply open and lists simply change.
- **Admin with Google only**: `/admin` opens with the `ADMIN_EMAIL` Google account alone. The server makes the admin key on first start and keeps it sealed with `ACCOUNT_KEY_SECRET`; no setup code, no admin password. An older password-locked key moves over once (or starts over; apps re-seal their vault to the new key when next opened).
- **Google sign-up, no Recovery Kit** (setup: `ACCOUNT_KEY_SECRET` in `docs/GOOGLE_SIGN_IN.md`; design: `docs/SECURITY.md` → Google account recovery): sign-up is Google → PIN → Face ID, and every vault is kept in the cloud from the start. Forgot PIN, a new phone and backup files all open by signing in with the same Google account; the server holds a sealed recovery key per account. Signing up again with an account that has a vault offers to restore it. Older vaults get a one-time "Connect your Google account" card on Home. The Recovery Kit screens, PDF, quiz and Settings rows are gone.
- **AI assistant** (friends test version; screenshot: `docs/screens/ai.png`; setup in `docs/AI.md`): on Claude Sonnet 5.5 through the Railway server, which holds the Anthropic key. One-time opt-in per vault with Google, no spending cap (a 40-calls-a-minute loop guard only), spend per person on `/admin`.
  - **Smart scan**: Add document → Smart scan → photo (front, and back if wanted) → AI picks the template and fills the editor, marked "Filled in by AI. Check every field before you save."
  - **Ask My Wallet**: Home pill, or from Search. The AI's tools run on the phone and never return passwords, PINs, CVVs or full card/account/ID numbers; answers link to items and show hidden values as a locked chip revealed on the phone. The conversation ends when the vault locks.
- **Real card pictures** (screenshot: `docs/screens/card-designs.png`; details in `docs/CARD_ART.md`): "Which card is it?" in the card editor is optional. Pick the bank, then the card (or search, e.g. "hello cashback"), and the card shows the bank's own picture of it, like Apple Wallet: the picture with a small "•• 4242" tag on the front, the picture's colours on the back, and in the wallet stack, Home fan and search. 146 cards from 13 Indian banks and 8 US/UK ones. The picture is downloaded from the Railway server and kept inside the encrypted card. The earlier drawn look-alike designs are gone.
- **Debit cards and bank colours** (screenshot: `docs/screens/debit-cards.png`; details in `docs/CARD_ART.md`): 51 debit card pictures (SBI, IDFC FIRST, Bank of Baroda, ICICI, Axis, Kotak, IndusInd), so the catalogue has 197 cards. Choosing Debit (or Credit) in the editor now asks "Which bank is it from?" and shows that bank's cards as thumbnails right there; a saved card without a picture offers the same strip on its page. A card whose bank is known but whose picture isn't available gets the bank's own colours (SBI blue, Bank of Baroda orange, IDFC maroon…) instead of the plain default finish.
- **Which card?** (screenshot: `docs/screens/advisor.png`; details in `docs/CARD_ADVISOR.md`): a Home pill opens a screen that tells you which of your cards gives back the most for a spend, such as ₹1,000 of PVR tickets. Pick an example or category, or type it with AI on. The best card is shown big with what you get back, and the rest are ranked below; sheets explain each step and list the card's benefits. The answer comes from hand-researched rules for 132 cards (from each bank's own pages), worked out on the phone. AI only reads a typed question into a spend. Rules ship with the app and update from the server without an app release.
- **Pearl Glass redesign**: see §4. No gradients; Bricolage Grotesque + Geist; muted category tints; rich solid card finishes.
- Share on everything: photos and videos (one or many), every scan and PDF, IDs & documents (as text, a tidy PDF with the scans, or the original files), cards (no CVV/PIN, ever), notes and Medical IDs.
- **Liquid Glass**: see §4. Apple's native glass on iOS 26 and a ported glass shader elsewhere, tilt-reactive light, jelly presses, lifted lenses and morphing dialogs.
- **Clear glass** (screenshot: `docs/screens/apple-glass.png`): see §4. Every tile, list, field and chip is now see-through glass over deeper section colours, icons are solid iOS-style squircles, and the tab bar is the iOS 26 split with a separate + button.

## 7. How you'll test on your iPhone

- **Phase 1**: install **Expo Go** from the App Store; run the dev server and scan the QR code.
- **Phase 2 onward** (Face ID, Keychain biometrics, native modules): an **EAS development build** — a private build of My Wallet installed on your iPhone, signed with your Apple Developer account. Step-by-step instructions come with Phase 2.
- **Phase 10**: TestFlight build, then App Store.

---

## 8. Risks & mitigations

| Risk | Mitigation |
|---|---|
| User loses phone without a backup | Backup reminders, Security Center nudges, Recovery Kit verification |
| User forgets PIN and loses Recovery Kit | Clear, repeated onboarding messaging; Face ID path keeps working; kit can be re-generated while unlocked |
| Large video encryption performance | Chunked native AES-GCM, background queue with progress |
| OS limits (photo deletion, screenshots, icon names) | Honest UX copy explaining each limit (see RESEARCH §4) |
| App Store review of "vault/disguise" apps | Disguise is opt-in; no misleading claims; accurate privacy nutrition label |
