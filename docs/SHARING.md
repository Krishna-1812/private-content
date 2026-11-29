# Share My Wallet with friends — for free

No App Store, no Apple Developer Program, no money. Pick any mix of the three:

| | Who | What they get | Cost |
|---|---|---|---|
| **A. Web app** | iPhone, Android, computers | A **My Wallet icon on the home screen**, full screen, works offline | Free (Netlify or Cloudflare Pages) |
| **B. Expo Go link** | iPhone (and Android) | The **real native app**, opened inside the free Expo Go app | Free (Expo free plan) |
| **C. Android APK** | Android | The **real native app** with its own icon | Free (Expo free plan) |

Tell testers to **use sample data, not their real cards or IDs**. It's a test version.

---

## A. The web app: one link for everyone

You host the web version once, then send friends a link. They add it to their home screen and it behaves like an app.

### Put it online (once, about 5 minutes)

**Netlify** (free plan):
1. Sign up at **netlify.com** with your GitHub account.
2. **Add new site → Import an existing project → GitHub**, then pick `private-content`. Netlify can read private repos.
3. Set **Branch to deploy** to `claude/optimistic-planck-85rfeq`. The build settings come from `netlify.toml` (`npm run build:web`, publish `dist`), so leave them as they are.
4. Press **Deploy**. You get a link like `https://my-wallet-xyz.netlify.app`; you can rename it under **Site configuration → Change site name**.

Every push to that branch redeploys automatically, and friends get the new version the next time they open the app.

**Cloudflare Pages** (also free) works the same way:
1. Go to **Workers & Pages → Create → Pages → Connect to Git**.
2. Set the build command to `npm run build:web`, the output directory to `dist`, and the environment variable `NODE_VERSION` to `22`.

### What your friends do

- **iPhone:** open the link in **Safari** → tap **Share** → **Add to Home Screen** → **Add**. My Wallet now has its own icon.
- **Android:** open the link in **Chrome** → tap **Install app** (on the welcome screen, or in Chrome's ⋮ menu).

The welcome screen shows these steps too.

### Good to know

- Each friend's vault is encrypted and stays in their own browser on their own phone. Nothing is uploaded.
- A browser has no secure chip, so on the web only the PIN protects the vault. Hence "sample data only". See `docs/SECURITY.md` → Web test version.
- No Face ID. Card scanning isn't available. The glass uses blur and the glass shader rather than Apple's native glass.
- On iPhone, data kept by a home-screen app isn't cleared by Safari's 7-day clean-up. Deleting the app from the home screen deletes its data.

---

## B. Expo Go: the real app on iPhone, no developer account

Friends install **Expo Go**, free on the App Store (and Google Play), and open your link. They get the real native My Wallet: secure storage and Apple's Liquid Glass on iOS 26.

### Publish (first time about 10 minutes, on a computer with Node.js 22)

1. Create a free account at **expo.dev**, then from the project folder sign in:

   ```bash
   npx eas-cli@latest login
   ```

2. Link the project to your account (adds the project ID to `app.json`):

   ```bash
   npx eas-cli@latest init
   ```

3. Turn on publishing (adds the update URL to `app.json`; `expo-updates` is already installed). Commit the changes it makes:

   ```bash
   npx eas-cli@latest update:configure
   ```

4. Publish the app:

   ```bash
   npx eas-cli@latest update --branch friends --message "First test" --environment preview
   ```

5. Open the link it prints (or **expo.dev → your project → Updates**) and select the update. The page shows a **QR code** and a link for Expo Go. Share either one.

To publish a new version later, commit your changes (the command needs a clean git tree) and run step 4 again with a new message.

### What your friends do

1. Install **Expo Go** from the App Store.
2. Scan your QR code with the iPhone Camera, or open your link. My Wallet opens inside Expo Go.
3. Next time, it's under **Recently opened** in Expo Go.

### Good to know

- **No home-screen icon of its own:** it lives inside Expo Go.
- **PIN only:** Face ID only works in a signed build.
- **Not in Expo Go:** card scanning, the document scanner and the disguise icons are hidden.
- **Expo Go version:** it only opens apps built for its own Expo SDK version (this one is SDK 58). When Expo Go updates to a newer SDK, the link stops working until the project is upgraded and republished.
- **Free plan limit:** 1,000 people a month, plenty for friends.

---

## C. Android: the real app as a download link

1. From the project folder (after steps 1–2 of B):

   ```bash
   npx eas-cli@latest build --profile preview --platform android
   ```

2. When it finishes (10–20 minutes in Expo's cloud), it prints a link to an install page. Anyone with the link can install; no Expo account is needed.
3. Friends open the link on their Android phone → **Install** → allow "Install unknown apps" for their browser once.

This is the full app: its own icon, fingerprint unlock, real glass blur and card scanning. For a new version, build again and share the new link. The free plan includes 15 Android builds.
