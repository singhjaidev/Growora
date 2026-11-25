import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  timestamp,
  index,
  uniqueIndex,
  primaryKey,
  foreignKey,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { workspace } from '../workspace/schema.ts';
import { user } from '../auth/schema.ts';
import { lead } from '../leads/schema.ts';

const time = (key: string) => timestamp(key, { withTimezone: true });

export { notificationEvents, type NotificationEvent } from './raw.ts';
import { notificationEvents, type NotificationEvent } from './raw.ts';

export const notification = pgTable(
  'notification',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    eventType: text('event_type').$type<NotificationEvent>().notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    resourceType: text('resource_type').notNull().default('LEAD'),
    resourceId: text('resource_id'),
    link: text('link').notNull(),
    dedupeKey: text('dedupe_key'),
    readAt: time('read_at'),
    createdAt: time('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('notification_user_unread').on(t.workspaceId, t.userId, t.readAt),
    index('notification_user_created').on(t.workspaceId, t.userId, t.createdAt),
    uniqueIndex('notification_dedupe_unique')
      .on(t.workspaceId, t.dedupeKey)
      .where(sql`${t.dedupeKey} IS NOT NULL`),
  ],
);

export const notificationDelivery = pgTable(
  'notification_delivery',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    notificationId: uuid('notification_id')
      .notNull()
      .references(() => notification.id, { onDelete: 'cascade' }),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    channel: text('channel').$type<'IN_APP' | 'EMAIL'>().notNull().default('IN_APP'),
    status: text('status')
      .$type<'PENDING' | 'PROCESSING' | 'SENT' | 'FAILED' | 'SKIPPED'>()
      .notNull()
      .default('PENDING'),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(3),
    leaseToken: text('lease_token'),
    leaseUntil: time('lease_until'),
    availableAt: time('available_at').notNull().defaultNow(),
    sentAt: time('sent_at'),
    lastError: text('last_error'),
    createdAt: time('created_at').notNull().defaultNow(),
    updatedAt: time('updated_at').notNull().defaultNow(),
  },
  (t) => [
    index('delivery_pending_available').on(t.status, t.availableAt),
    check('delivery_channel_check', sql`${t.channel} IN ('IN_APP', 'EMAIL')`),
    check(
      'delivery_status_check',
      sql`${t.status} IN ('PENDING', 'PROCESSING', 'SENT', 'FAILED', 'SKIPPED')`,
    ),
  ],
);

export const notificationPreference = pgTable(
  'notification_preference',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    channel: text('channel').$type<'IN_APP' | 'EMAIL'>().notNull(),
    eventType: text('event_type').$type<NotificationEvent>().notNull(),
    enabled: boolean('enabled').notNull().default(true),
    updatedAt: time('updated_at').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.userId, t.channel, t.eventType] }),
    check('pref_channel_check', sql`${t.channel} IN ('IN_APP', 'EMAIL')`),
  ],
);

export const followUpTask = pgTable(
  'follow_up_task',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    leadId: uuid('lead_id').notNull(),
    assignedToUserId: text('assigned_to_user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdByUserId: text('created_by_user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    dueAt: time('due_at').notNull(),
    notes: text('notes').notNull().default(''),
    status: text('status')
      .$type<'PENDING' | 'COMPLETED' | 'CANCELLED'>()
      .notNull()
      .default('PENDING'),
    completedAt: time('completed_at'),
    completedByUserId: text('completed_by_user_id').references(() => user.id, {
      onDelete: 'set null',
    }),
    reminderSentAt: time('reminder_sent_at'),
    overdueSentAt: time('overdue_sent_at'),
    escalatedAt: time('escalated_at'),
    version: integer('version').notNull().default(1),
    createdAt: time('created_at').notNull().defaultNow(),
    updatedAt: time('updated_at').notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      columns: [t.workspaceId, t.leadId],
      foreignColumns: [lead.workspaceId, lead.id],
    }).onDelete('cascade'),
    index('task_workspace_status_due').on(t.workspaceId, t.status, t.dueAt),
    index('task_assignee_status_due').on(t.workspaceId, t.assignedToUserId, t.status, t.dueAt),
    index('task_lead_id').on(t.workspaceId, t.leadId),
    check('task_status_check', sql`${t.status} IN ('PENDING', 'COMPLETED', 'CANCELLED')`),
  ],
);

export const followUpAutomation = pgTable('follow_up_automation', {
  workspaceId: uuid('workspace_id')
    .primaryKey()
    .references(() => workspace.id, { onDelete: 'cascade' }),
  enabled: boolean('enabled').notNull().default(false),
  uncontactedDelayHours: integer('uncontacted_delay_hours').notNull().default(24),
  upcomingNoticeHours: integer('upcoming_notice_hours').notNull().default(2),
  overdueReminderEnabled: boolean('overdue_reminder_enabled').notNull().default(true),
  escalationDelayHours: integer('escalation_delay_hours'),
  escalateToRole: text('escalate_to_role').notNull().default('OWNER'),
  version: integer('version').notNull().default(1),
  updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
  updatedAt: time('updated_at').notNull().defaultNow(),
});
