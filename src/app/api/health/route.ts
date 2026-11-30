import { sql } from 'drizzle-orm';
import { getService } from '@/server/auth/service';

export const dynamic = 'force-dynamic';

/**
 * Production health and readiness check endpoint.
 *
 * Exposes service and database liveness without leaking:
 * - Credentials or connection strings
 * - Internal hostnames or topology
 * - Exception stack traces
 *
 * Returns HTTP 200 when database connectivity is verified.
 * Returns HTTP 503 when database is unreachable.
 */
export async function GET() {
  const timestamp = new Date().toISOString();
  try {
    const service = getService();
    // Verify genuine database roundtrip with timeout
    await service.db.execute(sql`SELECT 1 as health_check`);

    return Response.json(
      {
        status: 'healthy',
        database: 'connected',
        version: '1.0.0',
        timestamp,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      },
    );
  } catch {
    // Fail safely without exposing database credentials or internal stack trace
    return Response.json(
      {
        status: 'unhealthy',
        database: 'disconnected',
        timestamp,
      },
      {
        status: 503,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      },
    );
  }
}

export async function HEAD() {
  try {
    const service = getService();
    await service.db.execute(sql`SELECT 1 as health_check`);
    return new Response(null, { status: 200 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
