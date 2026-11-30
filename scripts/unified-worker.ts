#!/usr/bin/env node
/**
 * Unified Background Worker Supervisor for Growora.
 * Orchestrates AI Intelligence, Routing, and Notifications in a single supervised process.
 * Ideal for containerized environments (Docker, Kubernetes, Railway, Render, Fly.io).
 */
import { Pool } from 'pg';
import nextEnv from '@next/env';
import { readFileSync, existsSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { configuration } from '../src/server/intelligence/config.ts';
import { runOnce as runAiOnce } from '../src/server/intelligence/worker.ts';
import { runRoutingOnce } from '../src/server/routing/worker.ts';
import {
  runNotificationDeliveriesOnce,
  runAutomationChecksOnce,
} from '../src/server/notifications/worker.ts';

nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== 'production');

if (!process.env.DATABASE_URL) {
  if (process.env.NODE_ENV === 'production') {
    console.error(JSON.stringify({ event: 'worker.error', error: 'DATABASE_URL is required in production' }));
    process.exit(1);
  }
  const credPath = '.growora-local/credentials.json';
  if (existsSync(credPath)) {
    const local = JSON.parse(readFileSync(credPath, 'utf8'));
    process.env.DATABASE_URL = `postgresql://growora_local:${local.password}@127.0.0.1:55432/postgres`;
    process.env.BETTER_AUTH_SECRET = local.secret;
  }
}

const aiConfig = configuration();
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 6,
  connectionTimeoutMillis: 5000,
});

let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    stopping = true;
    console.log(JSON.stringify({ event: 'worker.stopping', signal }));
  });
}

const onceMode = process.argv.includes('--once');

console.log(
  JSON.stringify({
    event: 'worker.supervisor_started',
    aiConfigured: Boolean(aiConfig),
    mode: onceMode ? 'once' : 'continuous',
  }),
);

try {
  do {
    try {
      await Promise.all([
        runAiOnce(pool, aiConfig).catch((err) => {
          console.error(JSON.stringify({ event: 'worker.ai_error', error: err?.message || String(err) }));
        }),
        runRoutingOnce(pool).catch((err) => {
          console.error(JSON.stringify({ event: 'worker.routing_error', error: err?.message || String(err) }));
        }),
        runNotificationDeliveriesOnce(pool).catch((err) => {
          console.error(JSON.stringify({ event: 'worker.notification_error', error: err?.message || String(err) }));
        }),
        runAutomationChecksOnce(pool).catch((err) => {
          console.error(JSON.stringify({ event: 'worker.automation_error', error: err?.message || String(err) }));
        }),
      ]);
    } catch {
      console.error(JSON.stringify({ event: 'worker.cycle_database_error' }));
      if (onceMode) process.exitCode = 1;
    }

    if (onceMode) break;
    if (!stopping) await delay(2000);
  } while (!stopping);
} finally {
  await pool.end();
  console.log(JSON.stringify({ event: 'worker.supervisor_stopped' }));
}
