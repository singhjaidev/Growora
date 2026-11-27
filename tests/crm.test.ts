import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeCsvCell,
  normalizeEmail,
  normalizePhone,
  extractDomain,
  parseDateRange,
  validateRequiredString,
  validateOptionalString,
  validateFieldType,
} from '../src/server/crm/validation.ts';
import { WorkspaceError } from '../src/server/workspace/error.ts';

test('CSV Formula Injection Sanitization', () => {
  // Test formula triggers: '=', '+', '-', '@', '\t', '\r'
  assert.equal(sanitizeCsvCell('=1+1'), `"'=1+1"`);
  assert.equal(sanitizeCsvCell('=cmd|\' /C calc\'!A0'), `"\'=cmd|\' /C calc\'!A0"`);
  assert.equal(sanitizeCsvCell('+SUM(A1:A10)'), `\"'+SUM(A1:A10)\"`);
  assert.equal(sanitizeCsvCell('-2+5'), `\"'-2+5\"`);
  assert.equal(sanitizeCsvCell('@HYPERLINK("http://evil.test")'), `\"'@HYPERLINK(\"\"http://evil.test\"\")\"`);
  assert.equal(sanitizeCsvCell('\tmalicious'), `\"'\tmalicious\"`);
  assert.equal(sanitizeCsvCell('\rmalicious'), `\"'\rmalicious\"`);

  // Safe standard values
  assert.equal(sanitizeCsvCell('John Doe'), `"John Doe"`);
  assert.equal(sanitizeCsvCell('john@example.com'), `"john@example.com"`);
  assert.equal(sanitizeCsvCell('Regular text, with a comma'), `"Regular text, with a comma"`);
  assert.equal(sanitizeCsvCell('Text with "quotes" inside'), `"Text with ""quotes"" inside"`);
  assert.equal(sanitizeCsvCell(12345), `"12345"`);
  assert.equal(sanitizeCsvCell(null), `""`);
  assert.equal(sanitizeCsvCell(undefined), `""`);
});

test('Email and Phone Normalization', () => {
  assert.equal(normalizeEmail('  John.Doe@Example.COM  '), 'john.doe@example.com');
  assert.equal(normalizeEmail('User+Tag@DOMAIN.co.uk'), 'user+tag@domain.co.uk');

  assert.equal(normalizePhone('+1 (555) 234-5678'), '15552345678');
  assert.equal(normalizePhone('555-0199'), '5550199');
  assert.equal(normalizePhone('not a phone number'), '');
});

test('Domain Extraction', () => {
  assert.equal(extractDomain('user@company.com'), 'company.com');
  assert.equal(extractDomain('https://www.acme.corp/about'), 'acme.corp');
  assert.equal(extractDomain('http://subdomain.example.org:8080'), 'subdomain.example.org');
  assert.equal(extractDomain('growora.io'), 'growora.io');
  assert.equal(extractDomain(''), null);
});

test('Date Range Calculation', () => {
  const range30 = parseDateRange({ rangeDays: 30 });
  const diffDays30 = Math.round((range30.to.getTime() - range30.from.getTime()) / (1000 * 60 * 60 * 24));
  assert.equal(diffDays30, 30);

  const range7 = parseDateRange({ rangeDays: 7 });
  const diffDays7 = Math.round((range7.to.getTime() - range7.from.getTime()) / (1000 * 60 * 60 * 24));
  assert.equal(diffDays7, 7);

  // Custom date bounds
  const custom = parseDateRange({
    from: '2026-01-01T00:00:00Z',
    to: '2026-01-15T00:00:00Z',
  });
  assert.equal(custom.from.toISOString(), '2026-01-01T00:00:00.000Z');
  assert.equal(custom.to.toISOString(), '2026-01-15T00:00:00.000Z');

  // Fallback for invalid bounds
  const fallback = parseDateRange({
    from: 'invalid-date',
    to: '2026-01-15T00:00:00Z',
  });
  assert.ok(fallback.from instanceof Date);
  assert.ok(fallback.to instanceof Date);
});

test('Custom Field Validations', () => {
  assert.equal(validateFieldType('TEXT'), 'TEXT');
  assert.equal(validateFieldType('NUMBER'), 'NUMBER');
  assert.equal(validateFieldType('DATE'), 'DATE');
  assert.equal(validateFieldType('BOOLEAN'), 'BOOLEAN');
  assert.equal(validateFieldType('SELECT'), 'SELECT');
  assert.equal(validateFieldType('MULTI_SELECT'), 'MULTI_SELECT');

  assert.throws(() => validateFieldType('INVALID_TYPE'), (err: unknown) => {
    return err instanceof WorkspaceError && err.status === 400;
  });

  assert.equal(validateRequiredString(' Valid Name ', 'Name'), 'Valid Name');
  assert.throws(() => validateRequiredString('   ', 'Name'), (err: unknown) => {
    return err instanceof WorkspaceError && err.status === 400;
  });

  assert.equal(validateOptionalString('   '), null);
  assert.equal(validateOptionalString('  Some note  '), 'Some note');
});
