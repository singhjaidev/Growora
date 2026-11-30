# GROWORA — COMPLETE BACKEND TECHNICAL REPORT
## Comprehensive Engineering Documentation, Architecture, Schema, Security, and Verification

---

## SECTION A: PROJECT OVERVIEW

### 1. What is Growora?
Growora is a multi-tenant B2B lead generation, intelligence, and customer relationship management (CRM) SaaS platform designed for modern business teams. It bridges the gap between public marketing website lead capture and internal sales pipeline execution by providing automated qualification, intelligent team routing, follow-up workflow automation, unified contact/company entity graphs, and database-backed analytics.

### 2. The Core Problems It Solves
1. **Lead Intake Leakage**: Inbound leads submitted through web forms often get delayed, lost in spreadsheets, or forgotten without immediate confirmation and tracking.
2. **Slow Response Times**: Unqualified leads sit in generic sales inboxes. Growora introduces automated qualification and deterministic scoring, paired with an intelligent routing engine that dispatches enquiries to the optimal team member based on capacity, skills, or workload.
3. **Multi-Tenant Data Leaks**: Growing B2B organizations need ironclad tenant isolation to prevent accidental cross-tenant data leakage or privilege escalation across different business workspaces.
4. **Disjointed CRM Systems**: Follow-up tasks, internal notes, tags, communication history, and audit trails are traditionally scattered. Growora unifies them into a chronological timeline with integrated duplicate detection and merge capabilities.
5. **Spreadsheet Formula Exploitation**: Unsanitized CRM data exports frequently expose operators to CSV injection attacks (CWE-1236). Growora incorporates strict cell sanitization at the database export boundary.

### 3. SaaS Multi-Tenant Architecture
Growora implements a shared-database, tenant-isolated architecture. Every business entity (leads, forms, contacts, companies, notes, tags, custom fields, routing policies, AI configurations, notifications, follow-ups) is bound to an immutable `workspace_id`. Cross-tenant queries are blocked at both the HTTP session level and the SQL query execution layer.

---

## SECTION B: TECHNOLOGY STACK

All technologies listed below are verified in the repository:

- **Framework & Web Server**: Next.js 16.4.6 (App Router, Turbopack, dynamic API route handlers).
- **Runtime Environment**: Node.js (ESM modules, `--experimental-strip-types` for TypeScript execution).
- **Primary Language**: TypeScript 6.0.3 (Strict mode, zero compilation warnings).
- **Database Engine**: PostgreSQL (v14+ / v16+, hosted or embedded via `embedded-postgres` for isolated automated testing).
- **ORM & Query Layer**: Drizzle ORM (`drizzle-orm` v0.45.4, `drizzle-kit` v0.31.11, raw parameterized queries via `pg.Pool`).
- **Authentication & Sessions**: Better-Auth (`better-auth` v1.7.15) with PostgreSQL drizzle adapter, secure HTTP-only cookies, and argon2/scrypt password hashing.
- **AI Intelligence & SDK**: `@google/genai` (v3.6.1) targeting Google Gemini Developer API (`gemini-3.5-flash-lite`).
- **Email Delivery**: Nodemailer (`nodemailer` v10.3.1) supporting STARTTLS/SSL SMTP relays and local file-based inbox redirection in development.
- **Validation**: Schema-level validators, regex normalization, and strict runtime JSON parsers.
- **Background Processing**: Durable PostgreSQL-backed queues with atomic lease claiming, exponential backoff, and retry limits.
- **Testing Framework**: Node.js native test runner (`node:test`, `node:assert/strict`) with disposable PostgreSQL clusters.

---

## SECTION C: COMPLETE FEATURE INVENTORY ACROSS ALL 12 PHASES

### Phase 1 — Authentication and Account Lifecycle
- Email and password registration with automatic session issuance.
- Database-backed session tokens with configurable expiration (7 days) and rotation.
- Secure HTTP-only cookies with `Secure`, `SameSite=Lax`, and client IP validation support.
- Password reset workflow with time-limited (15 min) cryptographic reset tokens delivered via email.
- Account rate limiting and brute-force protection.

### Phase 2 — Dashboard Foundation
- Authenticated dashboard layout with responsive navigation shell and workspace switch controls.
- Personal account profile management (display name updates).
- Security center: password changes requiring current password verification; active session tracking with selective revocation ("Revoke other sessions").

### Phase 3 — Multi-Workspace and Team Management
- Multi-tenancy with dynamic workspace creation.
- 3-tier Role-Based Access Control (`OWNER`, `ADMIN`, `MEMBER`).
- Workspace invitations with email dispatch, expiring cryptographic tokens, and mailbox binding.
- Member removal and voluntary departure with automatic lead unassignment to review queue.
- Workspace-level audit event logging (`workspace_audit`).

### Phase 4 — Lead Management
- Inbound enquiry form builder (`lead_form`) with public identifiers, privacy notices, and retention policies.
- Public enquiry ingestion endpoint (`/api/enquiry/[publicFormId]`) with honeypot field, origin check, payload size bounding, and UUID idempotency keys.
- Lead status state machine (`NEW`, `CONTACTED`, `QUALIFIED`, `PROPOSAL`, `NEGOTIATION`, `WON`, `LOST`).
- Lead search, server-side pagination, assignment tracking, and chronological activity logging (`lead_activity`).

### Phase 5 — AI Intelligence Foundations
- Asynchronous AI job processing (`lead_ai_job`) with concurrency limits and leasing.
- Grounded extraction schema parsing requirements, quantities, budgets, timelines, and locations.
- Deterministic qualification scoring (0–100) with explainable positive and negative factor breakdown.
- Human review override with immutable generation history.

### Phase 6 — Intelligent Routing
- Five distinct routing strategies:
  1. `MANUAL`: Preserves unassigned leads for operator triage.
  2. `ROUND_ROBIN`: Deterministic fairness based on oldest last-assignment timestamp.
  3. `LEAST_LOADED`: Dispatches to member with lowest active lead volume.
  4. `SKILL_BASED`: Matches lead tags/requirements against member specialties.
  5. `HYBRID`: Balanced multi-factor scoring combining capacity, workload, and skills.
- Team member capacity caps and availability toggle (`isActive`).
- Non-destructive simulation preview endpoint (`/api/routing/preview`).

### Phase 7 — System Audit & Hardening
- Tenant isolation audit across private endpoints.
- Resource leak prevention (HTTP response body cancellation, database pool lifecycle management).
- High-volume bounded performance verification (1,000+ lead queries).

### Phase 8 — Marketing Website & Backend Integration
- Integration of public marketing website enquiry form (`/solutions`) into target workspace.
- Owner-controlled destination settings (`/dashboard/settings/marketing`).
- Serialized destination disconnect protection preventing race conditions during in-flight submissions.
- Upgrade to Next.js 16.4.6 with Turbopack build optimization.

### Phase 9 — Live AI Configuration & Evaluation
- Google Gemini Developer API integration via `@google/genai`.
- Upgraded model target: `gemini-3.5-flash-lite`.
- Owner-controlled workspace AI opt-in policy with lawful basis and data minimization agreement.
- 32-case synthetic evaluation suite covering diverse business enquiry scenarios.
- Per-workspace daily request and token usage accounting.

### Phase 10 — Notifications & Follow-up Automation
- Transactional outbox pattern ensuring notifications are committed in the same database transaction as the triggering event.
- Real-time unread notification bell badge in dashboard navigation.
- Dedicated Notification Center (`/dashboard/notifications`) with filter controls.
- User-level notification channel preferences (in-app vs email).
- Follow-up task management board (`/dashboard/follow-ups`) with status tracking.
- Four automated follow-up rules:
  - Rule A: Uncontacted lead SLA alert.
  - Rule B: Upcoming task reminder.
  - Rule C: Overdue task reminder.
  - Rule D: Escalation of overdue high-priority tasks to workspace leadership.

### Phase 11 — Advanced CRM & Analytics
- Unified CRM data model: Organizations (`company`) and People (`contact`) with automatic domain and email extraction.
- Internal collaboration notes (`crm_note`) with RBAC deletion rules.
- Color-coded workspace tag taxonomy (`crm_tag`, `lead_tag`).
- Strongly-typed custom fields across 6 types (`TEXT`, `NUMBER`, `BOOLEAN`, `DATE`, `SINGLE_SELECT`, `MULTI_SELECT`).
- Personal and shared saved filter views (`crm_saved_view`).
- Bulk operations: atomic multi-lead assignments, status transitions, and tag additions.
- Duplicate detection: collision detection based on normalized email/phone and safe transactional merging.
- Database-backed business analytics: lead volume trends, conversion funnels, response SLAs, and team workload distribution.
- Formula-injection-sanitized streaming CSV exports (CWE-1236 defense).

### Phase 12 — Reliability, Deployment & Operations
- Production health check endpoint (`/api/health`) supporting `GET` and `HEAD` probes with zero secret leakage.
- Unified worker supervisor (`scripts/unified-worker.ts`) managing AI, routing, and notifications concurrently.
- Lightweight standalone production migration runner (`scripts/migrate.ts`).
- Disposable PostgreSQL integration tests verifying clean migration from 0000 to 0008, idempotency, and full backup/restore data integrity.
- Audited `.env.example` and deployment documentation (`docs/DEPLOYMENT_GUIDE.md`).

---

## SECTION D: ARCHITECTURE & REQUEST LIFECYCLE

### 1. Inbound Lead Ingestion & Async Processing Flow

```mermaid
flowchart TD
    A["Public Visitor (Web Form)"] -->|"POST /api/enquiry/[formId]"| B["Ingress & Rate Limiter"]
    B --> C["Validation & Honeypot Check"]
    C --> D["Idempotency Claim Check"]
    D -->|"Atomic Transaction"| E["Insert 'lead' & 'lead_activity'"]
    E --> F["Auto-associate Contact & Company"]
    E --> G["Schedule AI Job (if opted-in)"]
    E --> H["Schedule Routing Job (if auto-routing)"]
    E --> I["Stage Notification in Outbox"]
    I --> J["Return 200 OK with UUID receipt"]

    subgraph "Background Workers"
        G -.-> K["AI Worker: Gemini 3.5 Flash Lite"]
        K -.-> L["Store Extraction & Score"]
        H -.-> M["Routing Worker: 5 Strategies"]
        M -.-> N["Assign Lead to Team Member"]
        I -.-> O["Notification Worker: SMTP / In-App"]
        O -.-> P["Deliver to Assignee"]
    end
```

### 2. Multi-Tenant Authorization Flow

```mermaid
flowchart LR
    Client["Client Request"] --> Cookie["Session Cookie Check"]
    Cookie --> Auth["Better-Auth Session Resolution"]
    Auth --> Tenant["Workspace Header / Route Parameter"]
    Tenant --> Membership["Membership Table Query"]
    Membership --> RoleCheck{"Role Check (OWNER / ADMIN / MEMBER)"}
    RoleCheck -->|"Authorized"| Query["Execute Scoped DB Query (workspace_id = ?)"]
    RoleCheck -->|"Unauthorized"| Forbidden["HTTP 403 / 404"]
```

---

## SECTION E: DATABASE SCHEMA & MIGRATIONS

Growora maintains 28 core database tables across 9 sequential migrations (`0000` to `0008`).

```mermaid
erDiagram
    auth_user ||--o{ workspace_membership : has
    workspace ||--o{ workspace_membership : contains
    workspace ||--o{ lead_form : defines
    workspace ||--o{ company : contains
    workspace ||--o{ contact : contains
    company ||--o{ contact : employs
    workspace ||--o{ lead : owns
    lead_form ||--o{ lead : captures
    contact ||--o{ lead : contacts
    company ||--o{ lead : represents
    lead ||--o{ lead_activity : logs
    lead ||--o{ crm_note : contains
    workspace ||--o{ crm_tag : defines
    lead ||--o{ lead_tag : tagged_with
    workspace ||--o{ notification : generates
    workspace ||--o{ follow_up_task : schedules
```

### Migration Journal Overview
1. `0000_authentication.sql`: Auth tables (`auth_user`, `auth_session`, `auth_account`, `auth_verification`, `auth_throttle`).
2. `0001_business_workspaces.sql`: Multi-tenancy (`workspace`, `workspace_membership`, `workspace_invitation`, `workspace_audit`).
3. `0002_lead_enquiries.sql`: Forms and leads (`lead_form`, `lead`, `lead_activity`, `lead_receipt`).
4. `0003_lead_intelligence.sql`: AI jobs and scoring (`lead_intelligence`, `lead_ai_job`, `lead_ai_usage`).
5. `0004_team_routing.sql`: Routing profiles and policies (`member_routing_profile`, `routing_policy`, `routing_decision`, `routing_job`).
6. `0005_marketing_destination.sql`: Marketing website destinations (`marketing_destination`).
7. `0006_workspace_ai_policy.sql`: Tenant AI opt-in and quotas (`workspace_ai_policy`, `workspace_ai_usage`).
8. `0007_notifications_and_follow_ups.sql`: Outbox, preferences, and tasks (`notification`, `notification_delivery`, `notification_preference`, `follow_up_task`, `follow_up_automation`).
9. `0008_crm_and_analytics.sql`: CRM entities and analytics views (`company`, `contact`, `crm_note`, `crm_tag`, `lead_tag`, `custom_field_definition`, `lead_custom_field_value`, `crm_saved_view`).

---

## SECTION F: COMPLETE API INVENTORY

### 1. System & Operations
- `GET /api/health`: Database connectivity and application readiness check.
- `HEAD /api/health`: Lightweight ping probe for load balancer health monitors.

### 2. Authentication & Account (`/api/auth/*` & `/api/account/*`)
- `GET /api/auth/me`: Retrieves current session profile.
- `POST /api/auth/signup`: Registers new account with email/password.
- `POST /api/auth/login`: Authenticates user credentials.
- `POST /api/auth/logout`: Invalidates active session cookie.
- `POST /api/auth/forgot`: Dispatches password reset link.
- `POST /api/auth/reset`: Applies new password via reset token.
- `POST /api/account/profile`: Updates display name.
- `POST /api/account/password`: Updates password with current password verification.
- `POST /api/account/revoke`: Revokes specific session ID.
- `POST /api/account/revoke-others`: Invalidates all other sessions.

### 3. Workspaces & Teams (`/api/workspaces/*`)
- `GET /api/workspaces/list`: Lists user's workspaces.
- `GET /api/workspaces/details`: Details for selected workspace.
- `GET /api/workspaces/team`: Workspace member list and pending invitations.
- `POST /api/workspaces/create`: Creates a new workspace (caller becomes `OWNER`).
- `POST /api/workspaces/switch`: Switches user's active workspace cookie.
- `POST /api/workspaces/settings`: Updates workspace name (`OWNER`/`ADMIN`).
- `POST /api/workspaces/invite`: Sends team invitation (`OWNER`/`ADMIN`).
- `POST /api/workspaces/cancel`: Revokes pending invitation (`OWNER`/`ADMIN`).
- `POST /api/workspaces/role`: Updates member role (`OWNER`/`ADMIN`).
- `POST /api/workspaces/remove`: Removes member and reassigns leads (`OWNER`/`ADMIN`).
- `POST /api/workspaces/leave`: Voluntarily leaves workspace.

### 4. Lead Capture & Management (`/api/leads/*` & `/api/enquiry/*`)
- `GET /api/enquiry/[publicFormId]`: Public form definition.
- `POST /api/enquiry/[publicFormId]`: Anonymous validated lead capture.
- `GET /api/leads/list`: Paginated leads with filters and search.
- `GET /api/leads/detail`: Lead detail with activity and CRM linkages.
- `GET /api/leads/stats`: Summary counts by status.
- `POST /api/leads/form-create`: Creates new published form.
- `POST /api/leads/form-update`: Updates form settings.
- `POST /api/leads/status`: Transitions lead status with version lock.
- `POST /api/leads/assign`: Assigns lead to team member.
- `POST /api/leads/delete`: Confirmed deletion under retention policy.

### 5. Intelligence & AI (`/api/intelligence/*`)
- `GET /api/intelligence/detail`: Retrieves lead extraction and score.
- `GET /api/intelligence/settings`: Workspace AI opt-in and quota status.
- `POST /api/intelligence/analyze`: Enqueues lead for AI processing.
- `POST /api/intelligence/review`: Human review acceptance/override.
- `POST /api/intelligence/policy`: Accepts workspace data processing agreement (`OWNER`).

### 6. Routing Engine (`/api/routing/*`)
- `GET /api/routing/settings`: Strategy settings and member capacities.
- `GET /api/routing/preview`: Non-destructive simulation of next lead assignment.
- `GET /api/routing/history`: Audit log of assignment decisions.
- `POST /api/routing/policy`: Configures active strategy (`OWNER`/`ADMIN`).
- `POST /api/routing/profile`: Updates member capacity/availability.
- `POST /api/routing/reroute`: Triggers manual reroute of existing lead.

### 7. Marketing Intake Integration (`/api/marketing/*`)
- `GET /api/marketing/settings`: Current marketing destination form.
- `POST /api/marketing/settings`: Connects/disconnects website enquiry routing (`OWNER`).
- `POST /api/marketing/enquiry`: Ingests enquiry from public `/solutions` form.

### 8. Notifications & Follow-ups (`/api/notifications/*` & `/api/follow-ups/*`)
- `GET /api/notifications/list`: Workspace notification feed.
- `GET /api/notifications/unread-count`: Badge counter.
- `GET /api/notifications/preferences`: User notification preferences.
- `POST /api/notifications/read`: Marks notification as read.
- `POST /api/notifications/read-all`: Marks all notifications as read.
- `POST /api/notifications/preferences`: Updates email/in-app delivery channels.
- `GET /api/follow-ups/tasks`: Follow-up task list with status filters.
- `POST /api/follow-ups/create`: Creates scheduled follow-up task.
- `POST /api/follow-ups/update`: Marks task completed or rescheduled.
- `POST /api/follow-ups/cancel`: Cancels follow-up task.
- `GET /api/follow-ups/automation`: Automation rules configuration.
- `POST /api/follow-ups/automation`: Updates automated follow-up rules (`OWNER`).

### 9. Advanced CRM & Analytics (`/api/crm/*`)
- `GET /api/crm/contacts`: Contacts directory with pagination and search.
- `GET /api/crm/contact`: Single contact profile with associated enquiries.
- `POST /api/crm/contact-create`: Creates contact.
- `POST /api/crm/contact-update`: Updates contact.
- `POST /api/crm/contact-delete`: Deletes contact.
- `GET /api/crm/companies`: Companies directory.
- `GET /api/crm/company`: Company profile with contacts and enquiries.
- `POST /api/crm/company-create`: Creates company.
- `POST /api/crm/company-update`: Updates company.
- `POST /api/crm/company-delete`: Deletes company.
- `GET /api/crm/notes`: Internal notes for lead/contact/company.
- `POST /api/crm/note-create`: Authors internal note.
- `POST /api/crm/note-delete`: Removes note (author or `OWNER`/`ADMIN`).
- `GET /api/crm/tags`: Workspace tag list.
- `POST /api/crm/tag-create`: Creates workspace tag.
- `POST /api/crm/tag-delete`: Removes tag.
- `POST /api/crm/tag-set-lead`: Sets tags on a lead.
- `GET /api/crm/custom-fields`: Custom field definitions.
- `POST /api/crm/custom-field-create`: Creates strongly-typed field definition.
- `POST /api/crm/custom-field-delete`: Deletes field definition.
- `POST /api/crm/custom-field-set-lead`: Sets custom field value.
- `GET /api/crm/saved-views`: Personal and shared filter views.
- `POST /api/crm/saved-view-create`: Saves view configuration.
- `POST /api/crm/saved-view-delete`: Deletes saved view.
- `GET /api/crm/timeline`: Chronological unified audit timeline.
- `POST /api/crm/bulk`: Transactional bulk assign, status update, or tag.
- `GET /api/crm/duplicates`: Identifies collision clusters.
- `POST /api/crm/merge`: Safe transactional lead merge.
- `GET /api/crm/analytics`: Computed KPI metrics, funnels, SLAs, and workload.
- `GET /api/crm/export`: Formula-injection-sanitized streaming CSV exports.

---

## SECTION G: SECURITY & TENANT ISOLATION ASSESSMENT

### 1. Authentication & Session Security
- Better-Auth handles credential storage with high-entropy salted hashes (scrypt/argon2).
- Sessions are stored in PostgreSQL (`auth_session`) with server-side validation.
- Session cookies use `HttpOnly`, `SameSite=Lax`, and `Secure` (in production).
- Password reset tokens expire in 15 minutes and invalidate active sessions upon consumption.

### 2. Authorization & Tenant Isolation
- **No Direct ID References**: Accessing a lead, contact, or note by UUID alone is impossible. Queries always enforce `WHERE id = $1 AND workspace_id = $2`.
- **RBAC Hierarchy**: `OWNER` controls workspace deletion, billing, AI policy, marketing destination, and automation; `ADMIN` manages team members, lead routing, and forms; `MEMBER` manages assigned leads, contacts, and notes.
- **Cross-Workspace IDOR Defense**: Verified by automated test suites. Changing the workspace parameter or entity ID returns HTTP 404 or 403.

### 3. CSV Formula Injection Defense (CWE-1236)
- Spreadsheet programs (Excel, Google Sheets, Calc) interpret cells beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` as executable macros or formulas.
- Growora sanitizes every cell value at the CSV serialization boundary (`sanitizeCsvCell` in `src/server/crm/validation.ts`) by prepending a single quote `'` to neutralize formula execution.

### 4. Input Validation & SQL Injection Protection
- All database queries use parameterized SQL via Drizzle ORM or Node `pg` parameterized statements (`$1, $2, ...`). Zero string concatenation is permitted in SQL queries.
- Public forms enforce payload length limits (10 KB max body, 128-char names, 255-char emails, 2000-char messages).

### 5. Dependency Audit
- `npm audit --omit=dev` confirms **0 vulnerabilities** across all production runtime dependencies.
- A single moderate vulnerability in `minimatch` exists exclusively within developer linter dependencies (`@typescript-eslint`), isolated from production builds.

---

## SECTION H: RELIABILITY & FAULT TOLERANCE

### 1. Background Worker Architecture
- **AI Worker**: Durable background queue (`lead_ai_job`) with status tracking (`QUEUED`, `PROCESSING`, `COMPLETED`, `FAILED`). Concurrency is bounded (default 2), with exponential backoff on retries and lease expiration (5 min) to recover orphaned jobs.
- **Routing Worker**: Persistent queue (`routing_job`) applying locks during assignment claiming.
- **Notification Worker**: Transactional outbox pattern commits notification jobs in the same transaction as state changes. Failed deliveries back off across 5 retry attempts.
- **Unified Supervisor**: `scripts/unified-worker.ts` supervises all three engines concurrently with graceful termination on `SIGINT` / `SIGTERM`.

### 2. Idempotency Guarantees
- Public enquiry submissions accept a client-generated `Idempotency-Key` UUID. Concurrent or repeated submissions with identical keys return the original receipt without creating duplicate leads.

### 3. Database Migration & Recovery
- Migration files `0000` through `0008` are strictly additive and idempotent.
- Verified in `tests/migration-backup.integration.ts` against clean disposable PostgreSQL databases with zero errors.

---

## SECTION I: BUSINESS ANALYTICS LOGIC

Growora computes all analytics directly from relational database tables using SQL aggregation:

1. **Lead Volume & Velocity**: Total leads created within bounded interval (7d, 30d, 90d, custom).
2. **Conversion Funnel**: Breakdown by stage (`NEW` -> `CONTACTED` -> `QUALIFIED` -> `PROPOSAL` -> `NEGOTIATION` -> `WON` / `LOST`), calculating stage-to-stage transition rates.
3. **Response SLA Adherence**: Time from lead creation to initial status change or contact activity.
4. **Team Workload Distribution**: Active lead distribution grouped by `assigned_to_user_id` to prevent team burnout.

---

## SECTION J: COMPLETE TESTING EVIDENCE

All automated test suites executed cleanly against disposable PostgreSQL and SMTP test instances:

| Suite | Command | Test Count | Result | Execution Time | Scope |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Domain & Stream** | `npm test` | 11 passed / 0 failed | **PASS** | 448 ms | Body parsing, streaming bounds, lead qualification rules. |
| **Auth & Security** | `npm run test:auth` | 38 passed / 0 failed | **PASS** | 42.7 s | Multi-tenant HTTP lifecycle, RBAC, IDOR audit, rate limits. |
| **Intelligent Routing** | `npm run test:routing` | 23 passed / 0 failed | **PASS** | 10.3 s | 5 routing strategies, capacity limits, concurrent assignment. |
| **AI Intelligence** | `npm run test:ai` | 53 passed / 0 failed | **PASS** | 12.7 s | Extraction schema, Gemini adapters, 32-case synthetic eval. |
| **Notifications** | `npm run test:notifications` | 12 passed / 0 failed | **PASS** | 13.0 s | Transactional outbox, email worker, 4 automation rules. |
| **Advanced CRM** | `npm run test:crm` | 16 passed / 0 failed | **PASS** | 12.6 s | Contacts, Companies, duplicate merge, SQL analytics, CSV. |
| **Reliability** | `npm run test:reliability` | 4 passed / 0 failed | **PASS** | 24.4 s | Zero-leak `/api/health`, migration 0000-0008, backup/restore. |
| **TypeScript** | `npm run typecheck` | 0 errors | **PASS** | 2.3 s | Full codebase static type checking. |
| **ESLint** | `npm run lint` | 0 errors | **PASS** | 1.8 s | Syntax and security rules (56 marketing icon warnings). |
| **Production Build** | `npm run build` | 39 routes compiled | **PASS** | 7.9 s | Turbopack compilation and static generation. |

**Total Automated Tests**: **157 / 157 Passed (100% Pass Rate)**.

---

## SECTION K: ENVIRONMENT & DEPLOYMENT SUMMARY

### Required Production Environment Variables
- `DATABASE_URL`: PostgreSQL connection string with SSL.
- `BETTER_AUTH_SECRET`: Min 32-byte session encryption secret.
- `BETTER_AUTH_URL`: Canonical public URL.
- `NODE_ENV`: Set to `production`.

### Deployment Artifacts
- **Web App**: `npm start` (binds to `0.0.0.0:3000`).
- **Worker**: `npm run worker` (continuous unified background worker).
- **Migration**: `npm run db:migrate:prod` (additive migration runner).
- **Health Check**: `GET /api/health` and `HEAD /api/health`.

---

## SECTION L: KNOWN LIMITATIONS & TRANSPARENCY

1. **Google Gemini Live Verification**: The application architecture, adapter, model configuration (`gemini-3.5-flash-lite`), prompt minimization, and 32-case synthetic evaluation suite are complete and passing. Genuine live network requests against Google AI Studio remain pending until an operator supplies a valid `GEMINI_API_KEY` in environment. The helper script `scripts/gemini-live-test.mjs` is provided for immediate one-command verification.
2. **SMTP External Delivery**: Transactional outbox, retry workers, recipient resolution, and HTML rendering are fully implemented and verified against embedded SMTP servers. External delivery to end-user inboxes requires configuring production SMTP credentials (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`).
3. **Marketing Page Isolation**: The six public marketing pages (`/`, `/product`, `/solutions`, `/integrations`, `/pricing`, `/how-it-works`) are preserved and intentionally decoupled from internal dashboard state.

---

## SECTION M: FINAL ENGINEERING ASSESSMENT

Growora represents a mature, cohesive, full-stack SaaS backend engineered to 2026 production standards:
- **Architectural Coherence**: High cohesion with clean separation between web handlers, domain services, raw database execution, and durable workers.
- **Security Rigor**: Complete tenant isolation, zero unparameterized SQL, CSRF and session rotation, and formula injection defense.
- **Operational Preparedness**: Dedicated health checks, production migration runners, graceful shutdown handlers, and comprehensive deployment documentation.
- **Portfolio Readiness**: An enterprise-grade engineering sample demonstrating mastery of Next.js, PostgreSQL, TypeScript, multi-tenancy, asynchronous workers, and AI integration.
