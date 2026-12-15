import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { buildPoolConfig } from '../config/databasePoolConfig.js';
import { assertMutationTarget, runOperation } from './databaseOperations.js';

const allowedMigrations = new Set([
  '20261210_vehicle_inventory_details.sql',
  '20261212_export_operations.sql',
  '20261214_public_storefront.sql',
  '20261214_pm_branding.sql',
]);
const migrationName = process.argv[2];
const { database } = assertMutationTarget(process.env, process.argv.slice(3));
if (!migrationName) {
  console.error(JSON.stringify({ success: false, code: 'MISSING_MIGRATION_ARGUMENT' }));
  process.exitCode = 1;
} else if (!allowedMigrations.has(migrationName)) {
  console.error(JSON.stringify({ success: false, code: 'MIGRATION_NOT_ALLOWLISTED' }));
  process.exitCode = 1;
} else {
  const config = buildPoolConfig();
  const pool = new pg.Pool(config);
  const migrationPath = fileURLToPath(new URL(`../migrations/${migrationName}`, import.meta.url));

async function checkTargetDatabase(client, expected) {
  const result = await client.query('SELECT current_database() AS name');
  const actual = result.rows[0]?.name;
  if (actual !== expected) {
    throw Object.assign(new Error(`DATABASE_TARGET_MISMATCH: connected to '${actual}', expected '${expected}'`), {
      code: 'DATABASE_TARGET_MISMATCH',
    });
  }
}

const advisoryLockKey = `panda-motors-migration:${database}`;

await runOperation(async () => {
  const client = await pool.connect();
  try {
    await checkTargetDatabase(client, database);
    await client.query('SELECT pg_advisory_lock(hashtext($1))', [advisoryLockKey]);
    const sql = await readFile(migrationPath, 'utf8');
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
    return { success: true, database, migration: migrationName };
  } finally {
    try { await client.query('SELECT pg_advisory_unlock(hashtext($1))', [advisoryLockKey]); } catch { /* Connection close releases the lock. */ }
    client.release();
  }
}, () => pool.end());
}
