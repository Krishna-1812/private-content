# My Wallet cloud

One Node 22 service (no build step: Node runs the TypeScript directly) that serves the web app and the end-to-end encrypted cloud copy API, backed by Postgres. See `docs/SHARING.md` for Railway setup and `docs/SECURITY.md` → Cloud copy for the design.

```bash
npm install
DATABASE_URL=postgres://… ACCOUNT_KEY_SECRET=… ADMIN_EMAIL=… STATIC_DIR=../dist node src/main.ts
```

Tests (need a Postgres they can wipe):

```bash
TEST_DATABASE_URL=postgres://wallet:wallet@localhost:5432/wallet_test npm test
```
