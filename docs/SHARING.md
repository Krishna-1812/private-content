# Share My Wallet with friends — for free

No App Store, no Apple Developer Program, no money. Pick any mix of the three:

| | Who | What they get | Cost |
|---|---|---|---|
| **A. Web app** | iPhone, Android, computers | A **My Wallet icon on the home screen**, full screen, works offline | Your Railway plan (or free on Cloudflare Pages / Netlify) |
| **B. Expo Go link** | iPhone (and Android) | The **real native app**, opened inside the free Expo Go app | Free (Expo free plan) |
| **C. Android APK** | Android | The **real native app** with its own icon | Free (Expo free plan) |

Tell testers to **use sample data, not their real cards or IDs**. It's a test version.

---

## A. The web app: one link for everyone

You host the web version once, then send friends a link. They add it to their home screen and it behaves like an app.

### Put it online (once, about 5 minutes)

**Railway** (your plan). The project includes `Dockerfile` and `railway.json`; the service serves the app **and** the cloud copy API.
1. In Railway: **New Project → Deploy from GitHub repo** → pick `private-content` (allow Railway access to it if asked).
2. Open the new service → **Settings → Source** → set **Branch** to `claude/optimistic-planck-85rfeq`. Railway builds with the Dockerfile.
3. **Add the database:** in the same project, **New → Database → PostgreSQL**. Size the volume as you like (for example 50 GB).
4. Open the app service → **Variables** and add:
   - `DATABASE_URL` → choose **Add Reference → Postgres → DATABASE_URL**, so the app reaches it over Railway's private network.
   - `INVITE_CODE` → a code you give your friends, for example `wallet-friends-7342`. Nobody can create an account without it.
   - `ADMIN_SETUP_TOKEN` → a long random one-time code, used only to create your admin key. Change or delete it after setup.
5. **Settings → Networking → Generate Domain**. You get a link like `https://my-wallet-production.up.railway.app`.
6. **Set up your admin key:** on a computer, open `https://<your link>/admin`, enter the setup code and choose your **admin password** (at least 12 characters). It can't be recovered: if you lose it, you lose admin access to friends' copies (their own copies keep working). Then remove `ADMIN_SETUP_TOKEN` from the variables.
7. Every push to the branch redeploys automatically.

The server sends strict security headers (a Content-Security-Policy so only this site's code runs, HTTPS-only, no framing). It stores only what friends' phones send, already encrypted.

**Free alternatives** (same app, already configured): **Cloudflare Pages** (Workers & Pages → Create → Pages → Connect to Git; build command `npm run build:web`, output `dist`, variable `NODE_VERSION=22`) or **Netlify** (import the repo; it reads `netlify.toml`; the free plan allows about 20 deploys a month).

**Turn on two-factor sign-in** for Railway and GitHub. Whoever controls those accounts controls the code your friends run.

### Cloud copy and your admin page

Friends can turn on **Settings → Cloud copy** in any version of the app.
1. They're shown, in plain words, that **you can see everything they store**.
2. They tick "I agree", then create an account with a username, a password and your invite code.
3. From then on, every change is encrypted on their phone and uploaded.
4. On a new phone or browser, the welcome screen's **Restore from the cloud** brings everything back.

You open **`/admin`** on a computer, type your admin password, and see every friend: their cards, IDs, passwords, notes, medical info, and photos and scans (decrypted only in your browser). You can also delete a friend's cloud copy there.

Native apps (Expo Go and the APK) need the server address: put your Railway link in `app.json` → `expo.extra.cloudUrl`, then publish or build again. The web app finds it automatically.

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
