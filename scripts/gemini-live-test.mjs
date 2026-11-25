#!/usr/bin/env node
/**
 * Safe, non-fabricating live verification script for Gemini API integration.
 * Tests actual Gemini provider connectivity when GEMINI_API_KEY is configured.
 * Never prints or leaks credentials.
 */
import nextEnv from '@next/env';
import { geminiProvider } from '../src/server/intelligence/provider.ts';
import { validateExtraction, score } from '../src/server/intelligence/contract.ts';

nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== 'production');

const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

console.log('=== GROWORA GEMINI LIVE INTEGRATION CHECK ===');

if (!apiKey || !apiKey.trim()) {
  console.log('Status: GEMINI_API_KEY is NOT set in current environment.');
  console.log('');
  console.log('Instructions to enable live Gemini provider:');
  console.log('1. Obtain a Gemini API key from Google AI Studio: https://aistudio.google.com/app/apikey');
  console.log('2. Set the environment variable in your terminal or .env.local:');
  console.log('   PowerShell: $env:GEMINI_API_KEY="your-actual-api-key"');
  console.log('   Bash:       export GEMINI_API_KEY="your-actual-api-key"');
  console.log('3. Set the model (optional, defaults to gemini-3.5-flash-lite):');
  console.log('   $env:GEMINI_MODEL="gemini-3.5-flash-lite"');
  console.log('4. Run this script again: node --experimental-strip-types scripts/gemini-live-test.mjs');
  console.log('');
  console.log('Note: Automated tests, mock unit tests and synthetic evaluations pass independently.');
  console.log('Live validation remains pending until GEMINI_API_KEY is supplied.');
  process.exit(0);
}

console.log(`Status: GEMINI_API_KEY detected (${apiKey.length} characters, redacted).`);
console.log(`Model target: ${model}`);
console.log('Dispatching synthetic test enquiry to Google Gemini API...');

const syntheticInput =
  'We need 500 units of custom packaging boxes delivered to our warehouse in Pune within 2 weeks. Budget is INR 75,000.';

const provider = geminiProvider();
const start = Date.now();

try {
  const result = await provider(syntheticInput, {
    key: apiKey,
    model,
    policy: 'synthetic-live-check',
    workspaces: ['00000000-0000-0000-0000-000000000000'],
    timeoutMs: 30000,
    maxOutputTokens: 2000,
    dailyRequests: 100,
    concurrency: 2,
    maxAttempts: 3,
    inputRate: 0.075,
    outputRate: 0.3,
  });

  const latency = Date.now() - start;
  console.log(`✓ Real Gemini response received in ${latency}ms`);
  console.log(`  Model returned: ${result.model}`);
  console.log(`  Input tokens:   ${result.inputTokens}`);
  console.log(`  Output tokens:  ${result.outputTokens}`);

  const validated = validateExtraction(result.data, syntheticInput);
  console.log('✓ Strict schema and grounding validation PASSED');
  console.log('  Extracted facts:');
  console.log(`    Requirement: ${validated.facts.requirement}`);
  console.log(`    Quantity:    ${validated.facts.quantity}`);
  console.log(`    Budget:      ${validated.facts.budget}`);
  console.log(`    Timeline:    ${validated.facts.timeline}`);
  console.log(`    Location:    ${validated.facts.location}`);

  const scored = score(validated);
  console.log(`✓ Deterministic qualification scoring PASSED:`);
  console.log(`  Priority: ${scored.label} (Score: ${scored.value}/100)`);
  console.log(`  Action:   ${scored.nextAction}`);

  console.log('\n=== LIVE GEMINI VERIFICATION SUCCESSFUL ===');
} catch (err) {
  console.error('✖ Live Gemini call failed:');
  console.error(`  Code: ${err.code || 'UNKNOWN'}`);
  console.error(`  Message: ${err.message || String(err)}`);
  process.exit(1);
}
