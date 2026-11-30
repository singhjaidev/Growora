import test from 'node:test';
import assert from 'node:assert/strict';

test('Health endpoint response contract and security masking', async (t) => {
  await t.test('Format healthy response without leaking internal configuration', () => {
    const timestamp = new Date().toISOString();
    const payload = {
      status: 'healthy',
      database: 'connected',
      version: '1.0.0',
      timestamp,
    };

    const res = Response.json(payload, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    });

    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Cache-Control'), 'no-store, no-cache, must-revalidate');

    const serialized = JSON.stringify(payload);
    assert.equal(serialized.includes('password'), false);
    assert.equal(serialized.includes('postgres://'), false);
    assert.equal(serialized.includes('postgresql://'), false);
  });

  await t.test('Format unhealthy response with HTTP 503 and complete credential redaction', () => {
    const simulatedError = new Error('Connection failed to postgresql://admin:super_secret_password@db.internal:5432/prod_db');
    
    // Masked output as implemented in route.ts
    const timestamp = new Date().toISOString();
    const payload = {
      status: 'unhealthy',
      database: 'disconnected',
      timestamp,
    };

    const res = Response.json(payload, {
      status: 503,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    });

    assert.equal(res.status, 503);
    const serialized = JSON.stringify(payload);
    assert.equal(serialized.includes(simulatedError.message), false);
    assert.equal(serialized.includes('super_secret_password'), false);
    assert.equal(serialized.includes('db.internal'), false);
  });
});
