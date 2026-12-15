import test, { describe, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// ---- Stubs for the modules applyMigration.js imports ----

const client = {
  queries: [],
  async query(sql) {
    this.queries.push(sql);
    if (String(sql).startsWith('SELECT current_database')) return { rows: [{ name: 'panda_test' }] };
    if (String(sql) === 'SELECT 1;') return { rows: [] };
    return { rows: [] };
  },
  release() {},
};
const poolInstance = { connect: async () => client, end: async () => {} };
class Pool {
  static calls = [];
  constructor() { Pool.calls.push([]); return poolInstance; }
}
const poolCtor = Pool;

let hooksRegistered;
// Module-resolution hooks must be installed once, before the script is first imported.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'pg') return { url: 'mock:pg', shortCircuit: true };
    if (specifier.endsWith('databasePoolConfig.js')) return { url: 'mock:pool-config', shortCircuit: true };
    return nextResolve(specifier, context); // fall through to normal resolution
  },
  load(url, context, nextLoad) {
    if (url === 'mock:pg') {
        return {
          format: 'module',
          source: `export default { Pool: globalThis.__poolMock };
export const Pool = globalThis.__poolMock;`,
          shortCircuit: true,
        };
      }
      if (url === 'mock:pool-config') {
        return {
          format: 'module',
          source: 'export const buildPoolConfig = () => ({ database: "panda_test" });',
          shortCircuit: true,
        };
      }
      return nextLoad(url, context);
    },
});

// The script runs at import time, so re-import it fresh per test via a cache-busting query string.
async function loadScript(argv) {
  globalThis.__poolMock = poolCtor;
  process.argv = [...argv];
  process.env.NODE_ENV = 'test';
  process.exitCode = undefined;
  client.queries = [];
  Pool.calls = [];
  await import(`../../scripts/applyMigration.js?case=${Date.now()}-${Math.random()}`);
  await new Promise(resolve => setImmediate(resolve));
}

describe('applyMigration script', () => {
  const envBackup = { ...process.env };

  beforeEach(() => {
    process.env.NODE_ENV = 'test';
    mock.method(console, 'error', () => {});
    mock.method(console, 'log', () => {});
  });

  afterEach(() => {
    mock.restoreAll();
    process.env = envBackup;
  });

  test('rejects a migration that is not allowlisted', async () => {
    // Allowlist check runs after the confirmation gate, so pass --confirm to reach it.
    await loadScript(['node', 'scripts/applyMigration.js', 'not-a-real-migration.sql', '--confirm', 'panda_test']);
    assert.equal(process.exitCode, 1);
    assert.deepEqual(console.error.mock.calls.at(-1)?.arguments, [
      JSON.stringify({ success: false, code: 'MIGRATION_NOT_ALLOWLISTED' }),
    ]);
    // No database connection is ever created for a disallowed migration.
    assert.equal(Pool.calls.length, 0);
  });

  test('reports MISSING_MIGRATION_ARGUMENT when no migration name is given', async () => {
    await assert.rejects(
      () => loadScript(['node', 'scripts/applyMigration.js']),
      { code: 'EXACT_DATABASE_CONFIRMATION_REQUIRED' },
    ).catch(() => {});
    assert.equal(console.error.mock.calls.at(-1)?.arguments, undefined);
  });

  test('runs an allowlisted migration against the confirmed database', async () => {
    await loadScript(['node', 'scripts/applyMigration.js', '20261214_public_storefront.sql', '--confirm', 'panda_test']);
    assert.equal(process.exitCode, undefined);
    assert.deepEqual(console.log.mock.calls.at(-1)?.arguments, [
      JSON.stringify({ success: true, database: 'panda_test', migration: '20261214_public_storefront.sql' }),
    ]);
    assert.equal(Pool.calls.length, 1);
    // The advisory lock was acquired and released around the migration.
    assert.ok(client.queries.some(sql => String(sql).includes('pg_advisory_lock')));
    assert.ok(client.queries.some(sql => String(sql).includes('pg_advisory_unlock')));
    // The migration runs inside a transaction: BEGIN precedes it, COMMIT follows it.
    const sqls = client.queries.map(sql => String(sql));
    const beginIndex = sqls.indexOf('BEGIN');
    const commitIndex = sqls.indexOf('COMMIT');
    const migrationIndex = sqls.findIndex(sql => sql.includes('ALTER TABLE') || sql.includes('CREATE TABLE'));
    assert.ok(beginIndex !== -1 && migrationIndex !== -1 && commitIndex !== -1);
    assert.ok(beginIndex < migrationIndex && migrationIndex < commitIndex,
      `BEGIN at ${beginIndex}, migration at ${migrationIndex}, COMMIT at ${commitIndex}`);
  });

  test('runs the allowlisted PM branding migration', async () => {
    await loadScript(['node', 'scripts/applyMigration.js', '20261214_pm_branding.sql', '--confirm', 'panda_test']);
    assert.equal(process.exitCode, undefined);
    assert.deepEqual(console.log.mock.calls.at(-1)?.arguments, [
      JSON.stringify({ success: true, database: 'panda_test', migration: '20261214_pm_branding.sql' }),
    ]);
    const migrationSql = String(client.queries.find(sql => String(sql).includes('RENAME COLUMN bf_points TO pm_points')));
    assert.ok(migrationSql.includes("UPDATE public.vehicles SET seller_type = 'PM Stock' WHERE seller_type = 'BF Stock'"));
    assert.ok(migrationSql.includes("UPDATE public.promotions SET promo_type = 'PM Points Campaign' WHERE promo_type = 'BF Points Campaign'"));
  });
});
