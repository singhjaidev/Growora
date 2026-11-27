-- Phase 11: Advanced CRM & Analytics Schema Migration
CREATE TABLE IF NOT EXISTS "company" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "domain" text,
  "website" text,
  "industry" text,
  "size" text,
  "location" text,
  "description" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "company_workspace_id_unique" ON "company" ("workspace_id", "id");
CREATE INDEX IF NOT EXISTS "company_workspace_name" ON "company" ("workspace_id", "name");
CREATE INDEX IF NOT EXISTS "company_workspace_domain" ON "company" ("workspace_id", "domain");

CREATE TABLE IF NOT EXISTS "contact" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
  "company_id" uuid REFERENCES "company"("id") ON DELETE SET NULL,
  "name" text NOT NULL,
  "email" text NOT NULL,
  "email_normalized" text NOT NULL,
  "phone" text DEFAULT '' NOT NULL,
  "phone_normalized" text DEFAULT '' NOT NULL,
  "job_title" text,
  "source" text,
  "notes" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "contact_workspace_id_unique" ON "contact" ("workspace_id", "id");
CREATE INDEX IF NOT EXISTS "contact_workspace_email" ON "contact" ("workspace_id", "email_normalized");
CREATE INDEX IF NOT EXISTS "contact_workspace_phone" ON "contact" ("workspace_id", "phone_normalized");
CREATE INDEX IF NOT EXISTS "contact_workspace_company" ON "contact" ("workspace_id", "company_id");
CREATE INDEX IF NOT EXISTS "contact_workspace_name" ON "contact" ("workspace_id", "name");

ALTER TABLE "lead" ADD COLUMN IF NOT EXISTS "contact_id" uuid REFERENCES "contact"("id") ON DELETE SET NULL;
ALTER TABLE "lead" ADD COLUMN IF NOT EXISTS "company_id" uuid REFERENCES "company"("id") ON DELETE SET NULL;
ALTER TABLE "lead" ADD COLUMN IF NOT EXISTS "merged_into_lead_id" uuid REFERENCES "lead"("id") ON DELETE SET NULL;
ALTER TABLE "lead" ADD COLUMN IF NOT EXISTS "merged_at" timestamp with time zone;

CREATE INDEX IF NOT EXISTS "lead_workspace_contact_idx" ON "lead" ("workspace_id", "contact_id");
CREATE INDEX IF NOT EXISTS "lead_workspace_company_idx" ON "lead" ("workspace_id", "company_id");
CREATE INDEX IF NOT EXISTS "lead_workspace_merged_idx" ON "lead" ("workspace_id", "merged_into_lead_id");

CREATE TABLE IF NOT EXISTS "crm_note" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
  "lead_id" uuid,
  "contact_id" uuid REFERENCES "contact"("id") ON DELETE CASCADE,
  "company_id" uuid REFERENCES "company"("id") ON DELETE CASCADE,
  "author_id" text NOT NULL REFERENCES "auth_user"("id") ON DELETE SET NULL,
  "content" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "crm_note_lead_fk" FOREIGN KEY ("workspace_id", "lead_id") REFERENCES "lead"("workspace_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "crm_note_workspace_lead" ON "crm_note" ("workspace_id", "lead_id", "created_at");
CREATE INDEX IF NOT EXISTS "crm_note_workspace_contact" ON "crm_note" ("workspace_id", "contact_id", "created_at");
CREATE INDEX IF NOT EXISTS "crm_note_workspace_company" ON "crm_note" ("workspace_id", "company_id", "created_at");

CREATE TABLE IF NOT EXISTS "crm_tag" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "color" text DEFAULT '#3B82F6' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "crm_tag_workspace_name" ON "crm_tag" ("workspace_id", "name");

CREATE TABLE IF NOT EXISTS "lead_tag" (
  "workspace_id" uuid NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
  "lead_id" uuid NOT NULL,
  "tag_id" uuid NOT NULL REFERENCES "crm_tag"("id") ON DELETE CASCADE,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "lead_tag_pkey" PRIMARY KEY ("workspace_id", "lead_id", "tag_id"),
  CONSTRAINT "lead_tag_lead_fk" FOREIGN KEY ("workspace_id", "lead_id") REFERENCES "lead"("workspace_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "lead_tag_workspace_tag" ON "lead_tag" ("workspace_id", "tag_id");

CREATE TABLE IF NOT EXISTS "custom_field_definition" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "key" text NOT NULL,
  "field_type" text NOT NULL,
  "options" jsonb,
  "required" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "custom_field_type_check" CHECK ("field_type" IN ('TEXT', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT', 'MULTI_SELECT'))
);

CREATE UNIQUE INDEX IF NOT EXISTS "custom_field_workspace_key" ON "custom_field_definition" ("workspace_id", "key");

CREATE TABLE IF NOT EXISTS "lead_custom_field_value" (
  "workspace_id" uuid NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
  "lead_id" uuid NOT NULL,
  "field_definition_id" uuid NOT NULL REFERENCES "custom_field_definition"("id") ON DELETE CASCADE,
  "value_text" text,
  "value_number" text,
  "value_date" timestamp with time zone,
  "value_boolean" boolean,
  "value_json" jsonb,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "lead_custom_field_value_pkey" PRIMARY KEY ("workspace_id", "lead_id", "field_definition_id"),
  CONSTRAINT "lead_custom_field_value_lead_fk" FOREIGN KEY ("workspace_id", "lead_id") REFERENCES "lead"("workspace_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "lead_custom_field_def_idx" ON "lead_custom_field_value" ("workspace_id", "field_definition_id");

CREATE TABLE IF NOT EXISTS "crm_saved_view" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL REFERENCES "auth_user"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "filters" jsonb NOT NULL,
  "is_shared" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "crm_saved_view_workspace_user" ON "crm_saved_view" ("workspace_id", "user_id");
