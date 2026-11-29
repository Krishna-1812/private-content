import * as SQLite from 'expo-sqlite';

import type { StoredItem, VaultDb } from './vaultDb';

const SCHEMA_VERSION = 1;

export async function openSqliteVaultDb(): Promise<VaultDb> {
  const db = await SQLite.openDatabaseAsync('hush.db');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((row?.user_version ?? 0) < SCHEMA_VERSION) {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA secure_delete = ON;
      CREATE TABLE IF NOT EXISTS vaults (
        id TEXT PRIMARY KEY NOT NULL,
        header TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS meta (
        vault_id TEXT NOT NULL,
        key TEXT NOT NULL,
        value BLOB NOT NULL,
        PRIMARY KEY (vault_id, key)
      );
      CREATE TABLE IF NOT EXISTS items (
        vault_id TEXT NOT NULL,
        id TEXT NOT NULL,
        blob BLOB NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (vault_id, id)
      );
      PRAGMA user_version = ${SCHEMA_VERSION};
    `);
  } else {
    // secure_delete is per-connection: overwrite deleted content with zeros.
    await db.execAsync('PRAGMA secure_delete = ON;');
  }

  return {
    listVaults: () => db.getAllAsync<{ id: string; header: string }>('SELECT id, header FROM vaults'),
    saveVault: async (id, header) => {
      await db.runAsync('INSERT OR REPLACE INTO vaults (id, header) VALUES (?, ?)', id, header);
    },
    deleteVault: async (id) => {
      await db.withTransactionAsync(async () => {
        await db.runAsync('DELETE FROM items WHERE vault_id = ?', id);
        await db.runAsync('DELETE FROM meta WHERE vault_id = ?', id);
        await db.runAsync('DELETE FROM vaults WHERE id = ?', id);
      });
    },
    getMeta: async (vaultId, key) => {
      const r = await db.getFirstAsync<{ value: Uint8Array }>(
        'SELECT value FROM meta WHERE vault_id = ? AND key = ?',
        vaultId,
        key,
      );
      return r?.value ?? null;
    },
    setMeta: async (vaultId, key, value) => {
      await db.runAsync(
        'INSERT OR REPLACE INTO meta (vault_id, key, value) VALUES (?, ?, ?)',
        vaultId,
        key,
        value,
      );
    },
    listMeta: async (vaultId, prefix) => {
      const rows = await db.getAllAsync<{ key: string }>(
        'SELECT key FROM meta WHERE vault_id = ? AND substr(key, 1, ?) = ? ORDER BY key',
        vaultId,
        prefix.length,
        prefix,
      );
      return rows.map((r) => r.key);
    },
    deleteMeta: async (vaultId, key) => {
      await db.runAsync('DELETE FROM meta WHERE vault_id = ? AND key = ?', vaultId, key);
    },
    putItem: async (vaultId, item) => {
      await db.runAsync(
        'INSERT OR REPLACE INTO items (vault_id, id, blob, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
        vaultId,
        item.id,
        item.blob,
        item.createdAt,
        item.updatedAt,
      );
    },
    listItems: async (vaultId) => {
      const rows = await db.getAllAsync<{
        id: string;
        blob: Uint8Array;
        created_at: number;
        updated_at: number;
      }>(
        'SELECT id, blob, created_at, updated_at FROM items WHERE vault_id = ? ORDER BY created_at',
        vaultId,
      );
      return rows.map<StoredItem>((r) => ({
        id: r.id,
        blob: r.blob,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));
    },
    deleteItem: async (vaultId, id) => {
      await db.runAsync('DELETE FROM items WHERE vault_id = ? AND id = ?', vaultId, id);
    },
  };
}
