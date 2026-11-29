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
  await sql`DELETE FROM sessions WHERE expires_at < now()`;
}
