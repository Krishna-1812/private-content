# Google sign-in: setup (about 10 minutes)

Friends sign in to the cloud copy with Google, and you sign in to `/admin` with your Google account alone. One Google OAuth client covers the website, the Android app and Expo Go, because sign-in always runs through your Railway server.

Your Railway link is `https://pvtwallet.up.railway.app`; the steps below use it.

## 1. Create the project

1. Open **https://console.cloud.google.com** and sign in.
2. Top bar → project picker → **New project**. Name it `My Wallet` → **Create**, then select it.

## 2. Consent screen (what people see when they sign in)

1. Menu ☰ → **APIs & Services → OAuth consent screen** (Google may call this **Google Auth Platform**) → **Get started**.
2. **App information:** App name `My Wallet`; User support email: your Gmail.
3. **Audience:** **External**.
4. **Contact information:** your Gmail → agree to the policy → **Create**.
5. **Branding** (left menu), optional but nice:
   - Application home page: `https://pvtwallet.up.railway.app`
   - Privacy policy link: `https://pvtwallet.up.railway.app/privacy-policy.html`
   - Save.
6. **Data access** (left menu) → **Add or remove scopes** → tick `openid`, `.../auth/userinfo.email` and `.../auth/userinfo.profile` → **Update** → **Save**. These are basic scopes, so Google doesn't need to review the app.
7. **Audience** (left menu) → **Publishing status** → **Publish app** → Confirm. This lets **any Google account** sign in. In "Testing" mode, only the test users you list can.

## 3. Create the OAuth client

1. **Clients** (left menu) → **Create client**.
2. Application type **Web application**, name `My Wallet web`.
3. **Authorized JavaScript origins** → Add URI → `https://pvtwallet.up.railway.app`
4. **Authorized redirect URIs** → Add URI → `https://pvtwallet.up.railway.app/api/auth/google/callback`
5. **Create**. Copy the **Client ID** and the **Client secret** (download the JSON too; Google only shows the secret once).

If you later add your own domain in Railway, add its two URIs here as well and update `PUBLIC_URL`.

## 4. Railway variables

On the app service → **Variables**, set:

| Variable | Value |
|---|---|
| `DATABASE_URL` | **Add Reference → Postgres → DATABASE_URL** |
| `PUBLIC_URL` | `https://pvtwallet.up.railway.app` (no slash at the end) |
| `GOOGLE_CLIENT_ID` | the Client ID |
| `GOOGLE_CLIENT_SECRET` | the Client secret |
| `ADMIN_EMAIL` | the Gmail address you'll use as admin (the only account allowed into `/admin`) |
| `ACCOUNT_KEY_SECRET` | **required for sign-up**: a long random secret (40+ letters and digits). It seals each account's recovery key. Never change or lose it: that would lock everyone out of recovery. |
| `ANTHROPIC_API_KEY` | optional: turns on the AI assistant (see [`docs/AI.md`](AI.md)) |

Railway redeploys by itself.

## 5. Open the admin page

On a computer, open `https://pvtwallet.up.railway.app/admin` → **Continue with Google** → choose your admin Gmail (`ADMIN_EMAIL`). That's it: no setup code and no admin password. The server made the admin key when it started and keeps it sealed with `ACCOUNT_KEY_SECRET`.

If you set up an admin password before this change, the page asks for it **one last time** to move your key over. Forgot it? Tap **I don't remember it** → **Start over**: a new admin key is made, and each friend's vault shows up again the next time they open My Wallet.

## 6. Friends

- **Website / home-screen app:** send them `https://pvtwallet.up.railway.app`. They tap **Create my vault** → **Continue with Google** → choose a PIN. Their vault is kept in the cloud from the start.
- **Android APK and Expo Go:** `app.json` already points at `https://pvtwallet.up.railway.app` (`expo.extra.cloudUrl`); build or publish again to ship it (see `docs/SHARING.md`).
- **New phone:** welcome screen → **Restore from the cloud** → Google → a new PIN. Forgot PIN works the same way from the lock screen.
