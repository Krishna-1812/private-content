import postgres from 'postgres';

/**
 * The cloud copy's database. It only ever holds what friends' phones send:
 * vault headers (keys inside are wrapped), AES-256-GCM ciphertext, and the
 * vault key sealed to the admin's public key. Nothing here is readable
 * without a friend's account password or the admin password.
 */
export type Sql = ReturnType<typeof postgres>;

export function connect(url: string): Sql {
  return postgres(url, {
    max: 10,
    idle_timeout: 30,
    // Railway's internal network doesn't use TLS; public URLs do.
    ssl: /sslmode=require|\.proxy\.rlwy\.net/.test(url) ? 'require' : false,
    onnotice: () => {},
  });
}

export async function migrate(sql: Sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      username text NOT NULL UNIQUE,
      auth_salt bytea NOT NULL,
      auth_hash bytea NOT NULL,
      consent_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      last_sync_at timestamptz
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash bytea PRIMARY KEY,
      user_id uuid REFERENCES users(id) ON DELETE CASCADE,
      is_admin boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      expires_at timestamptz NOT NULL
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS vaults (
      user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      vault_id text NOT NULL,
      header text NOT NULL,
      cloud_slot text NOT NULL,
      admin_slot text NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS items (
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      item_id text NOT NULL,
      blob bytea NOT NULL,
      created_at bigint NOT NULL,
      updated_at bigint NOT NULL,
      PRIMARY KEY (user_id, item_id)
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS meta (
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      key text NOT NULL,
      value bytea NOT NULL,
      PRIMARY KEY (user_id, key)
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS media (
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name text NOT NULL,
      size bigint NOT NULL DEFAULT 0,
      chunks integer NOT NULL DEFAULT 0,
      complete boolean NOT NULL DEFAULT false,
      updated_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, name)
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS media_chunks (
      user_id uuid NOT NULL,
      name text NOT NULL,
      idx integer NOT NULL,
      data bytea NOT NULL,
      PRIMARY KEY (user_id, name, idx),
      FOREIGN KEY (user_id, name) REFERENCES media(user_id, name) ON DELETE CASCADE
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS admin (
      id integer PRIMARY KEY CHECK (id = 1),
      public_key text NOT NULL,
      wrapped_private_key text NOT NULL,
      kdf jsonb NOT NULL,
      auth_salt bytea NOT NULL,
      auth_hash bytea NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`;
  // Google accounts (passwords are gone; Google proves who someone is).
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub text UNIQUE`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS email text`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS name text`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS picture text`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at timestamptz`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS consent_version integer`;
  await sql`ALTER TABLE users ALTER COLUMN username DROP NOT NULL`;
  await sql`ALTER TABLE users ALTER COLUMN auth_salt DROP NOT NULL`;
  await sql`ALTER TABLE users ALTER COLUMN auth_hash DROP NOT NULL`;
  await sql`ALTER TABLE users ALTER COLUMN consent_at DROP NOT NULL`;
  await sql`ALTER TABLE vaults ALTER COLUMN cloud_slot DROP NOT NULL`;
  await sql`ALTER TABLE sessions ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'user'`;
  await sql`UPDATE sessions SET kind = 'admin' WHERE is_admin AND kind = 'user'`;

  // Usage analytics (only from friends who agreed to it).
  await sql`
    CREATE TABLE IF NOT EXISTS devices (
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      device_id text NOT NULL,
      platform text,
      os text,
      os_version text,
      model text,
      app_version text,
      browser text,
      screen text,
      locale text,
      timezone text,
      first_seen timestamptz NOT NULL DEFAULT now(),
      last_seen timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, device_id)
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS events (
      id bigserial PRIMARY KEY,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      device_id text,
      session_id text,
      name text NOT NULL,
      screen text,
      props jsonb,
      at timestamptz NOT NULL
    )`;
  await sql`CREATE INDEX IF NOT EXISTS events_at ON events (at)`;
  await sql`CREATE INDEX IF NOT EXISTS events_user_at ON events (user_id, at)`;

  // AI (Smart scan, Ask My Wallet): who turned it on, and token counts only.
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS ai_consent_version integer`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS ai_consent_at timestamptz`;
  await sql`
    CREATE TABLE IF NOT EXISTS ai_usage (
      id bigserial PRIMARY KEY,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      feature text NOT NULL,
      input_tokens integer NOT NULL DEFAULT 0,
      output_tokens integer NOT NULL DEFAULT 0,
      cache_read_tokens integer NOT NULL DEFAULT 0,
      cache_write_tokens integer NOT NULL DEFAULT 0,
      at timestamptz NOT NULL DEFAULT now()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS ai_usage_at ON ai_usage (at)`;

  // Account recovery secret (sealed with ACCOUNT_KEY_SECRET); replaces the Recovery Kit.
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS account_secret bytea`;
  // The admin key is kept by the server (sealed); the admin password is optional.
  await sql`ALTER TABLE admin ADD COLUMN IF NOT EXISTS sealed_private_key bytea`;
  await sql`ALTER TABLE admin ALTER COLUMN wrapped_private_key DROP NOT NULL`;
  await sql`ALTER TABLE admin ALTER COLUMN kdf DROP NOT NULL`;
  await sql`ALTER TABLE admin ALTER COLUMN auth_salt DROP NOT NULL`;
  await sql`ALTER TABLE admin ALTER COLUMN auth_hash DROP NOT NULL`;

  await sql`DELETE FROM sessions WHERE expires_at < now()`;
}
