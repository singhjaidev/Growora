#!/usr/bin/env node
/**
 * Production database migration runner.
 * Applies SQL schema migrations using drizzle-orm without requiring drizzle-kit at runtime.
 */
import { Pool } from 'pg';
import nextEnv from '@next/env';
import { readFileSync, existsSync } from 'node:fs';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== 'production');

if (!process.env.DATABASE_URL) {
  if (process.env.NODE_ENV === 'production') {
    console.error(JSON.stringify({ event: 'db.migration_error', error: 'DATABASE_URL is required in production' }));
    process.exit(1);
  }
  const credPath = '.growora-local/credentials.json';
  if (existsSync(credPath)) {
    const local = JSON.parse(readFileSync(credPath, 'utf8'));
    process.env.DATABASE_URL = `postgresql://growora_local:${local.password}@127.0.0.1:55432/postgres`;
  } else {
    console.error(JSON.stringify({ event: 'db.migration_error', error: 'No DATABASE_URL or local credentials found' }));
    process.exit(1);
  }
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 1,
  connectionTimeoutMillis: 10000,
});

console.log(JSON.stringify({ event: 'db.migration_started', folder: 'migrations' }));

try {
  const db = drizzle(pool);
  await migrate(db, { migrationsFolder: 'migrations' });
  console.log(JSON.stringify({ event: 'db.migration_completed', status: 'success' }));
  process.exit(0);
} catch (err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(JSON.stringify({ event: 'db.migration_failed', error: message }));
  process.exit(1);
} finally {
  await pool.end();
}
