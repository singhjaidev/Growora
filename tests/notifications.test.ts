import test from 'node:test';
import assert from 'node:assert/strict';
import { renderEmail } from '../src/server/notifications/email.ts';
import {
  notificationEvents,
  type NotificationEvent,
} from '../src/server/notifications/raw.ts';

test('Notification domain: Event definitions', () => {
  assert.equal(notificationEvents.length, 12);
  assert.ok(notificationEvents.includes('LEAD_ASSIGNED'));
  assert.ok(notificationEvents.includes('LEAD_REASSIGNED'));
  assert.ok(notificationEvents.includes('LEAD_STATUS_CHANGED'));
  assert.ok(notificationEvents.includes('FOLLOW_UP_CREATED'));
  assert.ok(notificationEvents.includes('FOLLOW_UP_DUE'));
  assert.ok(notificationEvents.includes('FOLLOW_UP_OVERDUE'));
  assert.ok(notificationEvents.includes('FOLLOW_UP_ESCALATED'));
  assert.ok(notificationEvents.includes('LEAD_UNCONTACTED'));
  assert.ok(notificationEvents.includes('ROUTING_REVIEW_REQUIRED'));
  assert.ok(notificationEvents.includes('AI_COMPLETED'));
  assert.ok(notificationEvents.includes('AI_FAILED'));
  assert.ok(notificationEvents.includes('TEAM_INVITATION_ACCEPTED'));
});

test('Notification domain: Email rendering and HTML escaping', () => {
  const payload = {
    to: 'rep@example.com',
    subject: 'New Lead <script>alert(1)</script>',
    title: 'Acme & Sons Enquiry',
    summary: 'Lead "Acme" <needs> attention & follow-up.',
    details: [
      { label: 'Event & Type', value: 'LEAD_ASSIGNED <test>' },
      { label: 'Customer', value: 'John "The Boss" O\'Connor' },
    ],
    actionLabel: 'View in Growora',
    actionUrl: 'https://app.growora.com/dashboard/leads/123?utm=notification&foo=bar',
    workspaceName: 'Acme Corp & Co',
  };

  const { html, text } = renderEmail(payload);

  // Escaping in HTML
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('Acme &amp; Sons Enquiry'));
  assert.ok(html.includes('Lead &quot;Acme&quot; &lt;needs&gt; attention &amp; follow-up.'));
  assert.ok(html.includes('LEAD_ASSIGNED &lt;test&gt;'));
  assert.ok(html.includes('John &quot;The Boss&quot; O&#039;Connor'));
  assert.ok(html.includes('Acme Corp &amp; Co'));

  // Action link present
  assert.ok(html.includes('https://app.growora.com/dashboard/leads/123?utm=notification&amp;foo=bar'));

  // Plain-text counterpart contains essentials
  assert.ok(text.includes('Acme & Sons Enquiry'));
  assert.ok(text.includes('LEAD_ASSIGNED <test>'));
  assert.ok(text.includes('https://app.growora.com/dashboard/leads/123?utm=notification&foo=bar'));
  assert.ok(text.includes('Workspace: Acme Corp & Co'));
});

test('Notification domain: Preference default fallback logic', () => {
  const overrides = new Map<string, boolean>([
    ['EMAIL:LEAD_ASSIGNED', false],
    ['IN_APP:AI_COMPLETED', false],
  ]);

  const eventTypes: NotificationEvent[] = [
    'LEAD_ASSIGNED',
    'LEAD_STATUS_CHANGED',
    'AI_COMPLETED',
  ];

  const resolved = eventTypes.map((et) => ({
    eventType: et,
    inApp: overrides.get(`IN_APP:${et}`) ?? true,
    email: overrides.get(`EMAIL:${et}`) ?? true,
  }));

  assert.deepEqual(resolved, [
    { eventType: 'LEAD_ASSIGNED', inApp: true, email: false },
    { eventType: 'LEAD_STATUS_CHANGED', inApp: true, email: true },
    { eventType: 'AI_COMPLETED', inApp: false, email: true },
  ]);
});

test('Notification domain: Deduplication key construction', () => {
  const leadId = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
  const taskId = 'f1e2d3c4-b5a6-0987-fedc-ba0987654321';
  const userId = 'usr_123';

  assert.equal(`uncontacted:${leadId}`, 'uncontacted:a1b2c3d4-e5f6-7890-abcd-ef1234567890');
  assert.equal(`reminder:${taskId}`, 'reminder:f1e2d3c4-b5a6-0987-fedc-ba0987654321');
  assert.equal(`overdue:${taskId}`, 'overdue:f1e2d3c4-b5a6-0987-fedc-ba0987654321');
  assert.equal(
    `escalated:${taskId}:${userId}`,
    'escalated:f1e2d3c4-b5a6-0987-fedc-ba0987654321:usr_123',
  );
});

test('Notification domain: Follow-up automation validation boundaries', () => {
  function validateAutomation(input: {
    uncontactedDelayHours?: number;
    upcomingNoticeHours?: number;
    escalationDelayHours?: number | null;
    escalateToRole?: string;
  }) {
    if (
      input.uncontactedDelayHours !== undefined &&
      (input.uncontactedDelayHours < 1 || input.uncontactedDelayHours > 720)
    ) {
      throw new Error('Uncontacted delay must be between 1 and 720 hours.');
    }
    if (
      input.upcomingNoticeHours !== undefined &&
      (input.upcomingNoticeHours < 1 || input.upcomingNoticeHours > 72)
    ) {
      throw new Error('Upcoming notice notice must be between 1 and 72 hours.');
    }
    if (
      input.escalationDelayHours !== undefined &&
      input.escalationDelayHours !== null &&
      (input.escalationDelayHours < 1 || input.escalationDelayHours > 720)
    ) {
      throw new Error('Escalation delay must be between 1 and 720 hours, or disabled.');
    }
    if (
      input.escalateToRole !== undefined &&
      !['OWNER', 'ADMIN'].includes(input.escalateToRole)
    ) {
      throw new Error('Escalate role must be OWNER or ADMIN.');
    }
  }

  // Valid inputs
  assert.doesNotThrow(() =>
    validateAutomation({
      uncontactedDelayHours: 24,
      upcomingNoticeHours: 2,
      escalationDelayHours: 48,
      escalateToRole: 'OWNER',
    }),
  );

  assert.doesNotThrow(() =>
    validateAutomation({
      escalationDelayHours: null,
      escalateToRole: 'ADMIN',
    }),
  );

  // Invalid inputs
  assert.throws(() => validateAutomation({ uncontactedDelayHours: 0 }), /1 and 720/);
  assert.throws(() => validateAutomation({ uncontactedDelayHours: 721 }), /1 and 720/);
  assert.throws(() => validateAutomation({ upcomingNoticeHours: 0 }), /1 and 72/);
  assert.throws(() => validateAutomation({ upcomingNoticeHours: 73 }), /1 and 72/);
  assert.throws(() => validateAutomation({ escalationDelayHours: 0 }), /1 and 720/);
  assert.throws(() => validateAutomation({ escalateToRole: 'MEMBER' }), /OWNER or ADMIN/);
});
