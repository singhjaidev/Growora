import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  index,
  uniqueIndex,
  primaryKey,
  foreignKey,
  check,
  jsonb,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { workspace } from '../workspace/schema.ts';
import { user } from '../auth/schema.ts';
import { lead } from '../leads/schema.ts';

const time = (key: string) => timestamp(key, { withTimezone: true });
const dates = () => ({
  createdAt: time('created_at').notNull().defaultNow(),
  updatedAt: time('updated_at').notNull().defaultNow(),
});

export { customFieldTypes, type CustomFieldType } from './validation.ts';
import type { CustomFieldType } from './validation.ts';

export const company = pgTable(
  'company',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    domain: text('domain'),
    website: text('website'),
    industry: text('industry'),
    size: text('size'),
    location: text('location'),
    description: text('description'),
    ...dates(),
  },
  (t) => [
    uniqueIndex('company_workspace_id_unique').on(t.workspaceId, t.id),
    index('company_workspace_name').on(t.workspaceId, t.name),
    index('company_workspace_domain').on(t.workspaceId, t.domain),
  ],
);

export const contact = pgTable(
  'contact',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    companyId: uuid('company_id').references(() => company.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    email: text('email').notNull(),
    emailNormalized: text('email_normalized').notNull(),
    phone: text('phone').notNull().default(''),
    phoneNormalized: text('phone_normalized').notNull().default(''),
    jobTitle: text('job_title'),
    source: text('source'),
    notes: text('notes'),
    ...dates(),
  },
  (t) => [
    uniqueIndex('contact_workspace_id_unique').on(t.workspaceId, t.id),
    index('contact_workspace_email').on(t.workspaceId, t.emailNormalized),
    index('contact_workspace_phone').on(t.workspaceId, t.phoneNormalized),
    index('contact_workspace_company').on(t.workspaceId, t.companyId),
    index('contact_workspace_name').on(t.workspaceId, t.name),
  ],
);

export const crmNote = pgTable(
  'crm_note',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    leadId: uuid('lead_id'),
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'cascade' }),
    companyId: uuid('company_id').references(() => company.id, { onDelete: 'cascade' }),
    authorId: text('author_id')
      .notNull()
      .references(() => user.id, { onDelete: 'set null' }),
    content: text('content').notNull(),
    ...dates(),
  },
  (t) => [
    foreignKey({
      columns: [t.workspaceId, t.leadId],
      foreignColumns: [lead.workspaceId, lead.id],
    }).onDelete('cascade'),
    index('crm_note_workspace_lead').on(t.workspaceId, t.leadId, t.createdAt),
    index('crm_note_workspace_contact').on(t.workspaceId, t.contactId, t.createdAt),
    index('crm_note_workspace_company').on(t.workspaceId, t.companyId, t.createdAt),
  ],
);

export const crmTag = pgTable(
  'crm_tag',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    color: text('color').notNull().default('#3B82F6'),
    ...dates(),
  },
  (t) => [
    uniqueIndex('crm_tag_workspace_name').on(t.workspaceId, t.name),
  ],
);

export const leadTag = pgTable(
  'lead_tag',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    leadId: uuid('lead_id').notNull(),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => crmTag.id, { onDelete: 'cascade' }),
    createdAt: time('created_at').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.leadId, t.tagId] }),
    foreignKey({
      columns: [t.workspaceId, t.leadId],
      foreignColumns: [lead.workspaceId, lead.id],
    }).onDelete('cascade'),
    index('lead_tag_workspace_tag').on(t.workspaceId, t.tagId),
  ],
);

export const customFieldDefinition = pgTable(
  'custom_field_definition',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    key: text('key').notNull(),
    fieldType: text('field_type').$type<CustomFieldType>().notNull(),
    options: jsonb('options').$type<string[]>(),
    required: boolean('required').notNull().default(false),
    ...dates(),
  },
  (t) => [
    uniqueIndex('custom_field_workspace_key').on(t.workspaceId, t.key),
    check(
      'custom_field_type_check',
      sql`${t.fieldType} IN ('TEXT', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT', 'MULTI_SELECT')`,
    ),
  ],
);

export const leadCustomFieldValue = pgTable(
  'lead_custom_field_value',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    leadId: uuid('lead_id').notNull(),
    fieldDefinitionId: uuid('field_definition_id')
      .notNull()
      .references(() => customFieldDefinition.id, { onDelete: 'cascade' }),
    valueText: text('value_text'),
    valueNumber: text('value_number'),
    valueDate: time('value_date'),
    valueBoolean: boolean('value_boolean'),
    valueJson: jsonb('value_json'),
    updatedAt: time('updated_at').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.leadId, t.fieldDefinitionId] }),
    foreignKey({
      columns: [t.workspaceId, t.leadId],
      foreignColumns: [lead.workspaceId, lead.id],
    }).onDelete('cascade'),
    index('lead_custom_field_def_idx').on(t.workspaceId, t.fieldDefinitionId),
  ],
);

export const crmSavedView = pgTable(
  'crm_saved_view',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    filters: jsonb('filters').$type<Record<string, unknown>>().notNull(),
    isShared: boolean('is_shared').notNull().default(false),
    ...dates(),
  },
  (t) => [
    index('crm_saved_view_workspace_user').on(t.workspaceId, t.userId),
  ],
);
