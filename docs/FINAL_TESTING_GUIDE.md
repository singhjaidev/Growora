# Growora Final Testing & Acceptance Guide — Phases 1–12 (Complete)

This document is the definitive manual acceptance and verification guide for the entire Growora SaaS backend across all 12 planned phases. It is written so that an engineer, auditor, or technical evaluator can verify every backend capability without reading source code.

---

## 1. Complete Implemented Roadmap

| Phase | Implemented Capabilities |
| :--- | :--- |
| **1 — Authentication & Accounts** | Email/password registration, immediate automatic session establishment, login/logout, database-backed sessions with secure cookies, password reset via signed tokens, rate-limited auth endpoints. |
| **2 — Dashboard Foundation** | Protected dashboard layout, account overview, display name editing, password changes with current-password verification, multi-session list and selective revocation. |
| **3 — Multi-Workspace & Teams** | Dynamic workspace creation, workspace switching, 3-tier RBAC (`OWNER`, `ADMIN`, `MEMBER`), invitations with cryptographic tokens, membership removal/leave, audit logging, server-enforced tenant isolation. |
| **4 — Lead Enquiries & Capture** | Published enquiry forms with honeypot & origin validation, anonymous submission with UUID idempotency deduplication, lead statuses (`NEW`, `CONTACTED`, `QUALIFIED`, `PROPOSAL`, `NEGOTIATION`, `WON`, `LOST`), manual assignments, chronological activity history, retention deletion. |
| **5 — AI Intelligence Foundations** | Asynchronous AI background jobs, validated extraction schema, explainable deterministic qualification scoring (0–100), worker retry backoff, priority filtering, human review override, immutable analysis generation history. |
| **6 — Intelligent Routing** | 5 routing strategies (`MANUAL`, `ROUND_ROBIN`, `LEAST_LOADED`, `SKILL_BASED`, `HYBRID`), member capacity limits, availability toggle, skill tags, transactional queue claiming, non-destructive simulation preview, assignment history. Operates independently of AI. |
| **7 — System Audit & Hardening** | Tenant isolation hardening, injection-safe SQL query layer, CSRF protection, resource lifecycle cleanup, high-volume performance verification. |
| **8 — Marketing Website Intake** | Owner-controlled marketing destination (`/dashboard/settings/marketing`), verified enquiry ingestion from `/solutions` into PostgreSQL, Next.js 16.4.6 Turbopack compatibility, serialized disconnect race protection, visual regression tracking. |
| **9 — Live AI & Evaluation** | Google Gemini Developer API integration (`@google/genai`, `gemini-3.5-flash-lite`), configurable model environment, workspace AI opt-in policy (`/dashboard/settings/ai`), prompt-injection defense, 32-case synthetic evaluation suite (`npm run ai:evaluate`), token accounting. |
| **10 — Notifications & Follow-up** | Transactional outbox pattern, real-time unread notification bell badge, notification center (`/dashboard/notifications`), user channel preferences (in-app/email), follow-up task management (`/dashboard/follow-ups`), 4 automated rules (uncontacted lead alert, upcoming task, overdue reminder, leadership escalation). |
| **11 — Advanced CRM & Analytics** | Contacts & Companies with automatic domain/email linking, internal collaboration notes with RBAC, color-coded tags, 6 custom field types, personal & shared saved views, transactional bulk actions, duplicate detection & atomic merging, real SQL analytics (pipeline funnel, SLA adherence, workload), streaming formula-injection-safe CSV exports. |
| **12 — Reliability, Deployment & Operations** | Zero-leak production health check (`/api/health`, `GET`/`HEAD`), unified worker supervisor (`npm run worker`), standalone production migration runner (`npm run db:migrate:prod`), verified database migration from 0000 to 0008, disaster recovery backup/restore verification test suite, complete deployment and portfolio documentation. |

---

## 2. Page & Route Inventory

Local development runs at `http://localhost:3000`.

### Public Marketing Pages (Strictly Protected Scope)
- `/` — Homepage
- `/product` — Product features
- `/solutions` — Solutions overview & enquiry form
- `/integrations` — Platform integrations
- `/pricing` — SaaS tier pricing
- `/how-it-works` — Architectural workflow explanation

### Authentication & Account Recovery
- `/signup` — Registration (creates user and auto-signs in)
- `/login` — Email/password sign-in
- `/forgot-password` — Password reset request
- `/reset-password` — Password reset completion via token
- `/join` — Workspace invitation acceptance

### Protected Dashboard Routes
- `/dashboard` — Main dashboard metrics & lead status overview
- `/dashboard/leads` — Lead table with search, filters, saved views, and bulk actions
- `/dashboard/leads/[leadId]` — Lead detail with CRM notes, tags, custom fields, AI insights, and unified timeline
- `/dashboard/contacts` — Contacts directory with company associations
- `/dashboard/contacts/[contactId]` — Contact profile, associated enquiries, and notes
- `/dashboard/companies` — Company accounts directory
- `/dashboard/companies/[companyId]` — Company profile, associated contacts, and enquiries
- `/dashboard/duplicates` — Duplicate collision detection and side-by-side merging
- `/dashboard/analytics` — Pipeline funnel, SLA adherence, and team workload
- `/dashboard/reports` — Sanitized CSV exports
- `/dashboard/follow-ups` — Follow-up task board
- `/dashboard/notifications` — Notification center
- `/dashboard/lead-forms` — Inbound enquiry form builder & embed links
- `/dashboard/team` — Member management, invitations, and role assignments
- `/dashboard/workspace` — Workspace settings overview
- `/dashboard/workspace/new` — Create additional workspaces

### Settings Routes
- `/dashboard/settings/profile` — Display name and profile settings
- `/dashboard/settings/security` — Password change and active session revocation
- `/dashboard/settings/workspace` — Workspace name and administration
- `/dashboard/settings/routing` — Routing strategies, team capacity, and simulation preview
- `/dashboard/settings/ai` — Workspace AI activation, policy agreement, and usage quotas
- `/dashboard/settings/marketing` — Marketing website enquiry destination selection
- `/dashboard/settings/notifications` — Notification preferences (email vs in-app)
- `/dashboard/settings/automation` — Automated follow-up rules and SLA escalation policies

---

## 3. Complete API Inventory

| Endpoint Family | Methods | Description |
| :--- | :--- | :--- |
| `/api/health` | `GET`, `HEAD` | Production health check & database liveness verification. |
| `/api/auth/[action]` | `GET`, `POST` | `me`, `signup`, `login`, `logout`, `forgot`, `reset`. |
| `/api/account/[action]` | `POST` | `profile`, `password`, `revoke`, `revoke-others`. |
| `/api/workspaces/[action]` | `GET`, `POST` | `list`, `details`, `team`, `create`, `switch`, `settings`, `invite`, `cancel`, `role`, `remove`, `leave`, `challenge`, `accept`. |
| `/api/enquiry/[publicFormId]` | `GET`, `POST` | Public form metadata; validated lead submission with idempotency header. |
| `/api/leads/[action]` | `GET`, `POST` | `list`, `detail`, `stats`, `forms`, `form-create`, `form-update`, `status`, `assign`, `delete`. |
| `/api/intelligence/[action]` | `GET`, `POST` | `detail`, `settings`, `analyze`, `review`, `policy`. |
| `/api/routing/[action]` | `GET`, `POST` | `settings`, `preview`, `history`, `policy`, `profile`, `reroute`. |
| `/api/marketing/settings` | `GET`, `POST` | Marketing website enquiry routing destination configuration. |
| `/api/marketing/enquiry` | `GET`, `POST` | Ingests website submissions into target workspace with idempotency. |
| `/api/notifications/[action]` | `GET`, `POST` | `list`, `unread-count`, `preferences`, `read`, `read-all`. |
| `/api/follow-ups/[action]` | `GET`, `POST` | `tasks`, `task`, `automation`, `create`, `update`, `cancel`. |
| `/api/crm/[action]` | `GET`, `POST` | `contacts`, `contact`, `companies`, `company`, `notes`, `tags`, `custom-fields`, `saved-views`, `timeline`, `duplicates`, `analytics`, `export`, `bulk`, `merge`. |

---

## 4. Verification Prerequisites

| Level | Requirements | Features Covered |
| :--- | :--- | :--- |
| **Level 1: Offline / No Credentials** | Node.js + npm | 100% of core app, embedded PostgreSQL, local email inbox, auth, RBAC, leads, routing, mock AI fixtures, notifications, follow-ups, full CRM, analytics, CSV exports, migrations, backup/restore tests, health check. |
| **Level 2: Google Gemini Key** | `GEMINI_API_KEY` | Live provider API calls with synthetic enquiries (`scripts/gemini-live-test.mjs`). |
| **Level 3: SMTP Credentials** | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD` | External transactional email delivery to real mailboxes. |
| **Level 4: Production Deployment** | Docker / Cloud Host + PostgreSQL | Containerized deployment, load balancer health probes, continuous background workers. |

---

## 5. Automated Verification Checklist

Run each command in sequence to verify backend stability:

```bash
# 1. Domain logic and HTTP body streaming tests (11 tests)
npm test

# 2. Authentication, multi-workspace RBAC, and HTTP security audits (38 tests)
npm run test:auth

# 3. Intelligent routing, capacity limits, and 5 strategies (23 tests)
npm run test:routing

# 4. AI extraction, explainable scoring, and provider adapters (53 tests)
npm run test:ai

# 5. Transactional outbox and follow-up automation (12 tests)
npm run test:notifications

# 6. Advanced CRM, Contacts, Companies, Analytics, and CSV export (16 tests)
npm run test:crm

# 7. Health checks, clean migration from 0000 to 0008, and backup/restore (4 tests)
npm run test:reliability

# 8. Static TypeScript type checking (0 errors)
npm run typecheck

# 9. ESLint security and syntax audit (0 errors)
npm run lint

# 10. Production Turbopack compilation (39 routes compiled)
npm run build
```

**Total Automated Tests**: 157 passed / 157 total.

---

## 6. Manual End-to-End Acceptance Walkthrough

### Step 1: Start the Local Development Environment
```bash
npm run dev
```
- Open `http://localhost:3000`.
- Verify the approved marketing homepage loads with high-fidelity branding.
- Verify marketing links (`/product`, `/solutions`, `/integrations`, `/pricing`, `/how-it-works`) load smoothly.

### Step 2: Account Lifecycle & First Workspace
1. Navigate to `/signup`.
2. Register as `admin@growora.test` with password `Growora2026SecurePass!`.
3. Verify immediate redirection to `/dashboard`.
4. Navigate to `/dashboard/settings/profile` and change display name to `Alex Admin`.
5. Navigate to `/dashboard/settings/security` and verify active session tracking.

### Step 3: Multi-Workspace & Team Collaboration
1. Navigate to `/dashboard/workspace/new` and create a second workspace: `Beta Ventures`.
2. Use the workspace dropdown in the navigation sidebar to switch between workspaces.
3. Switch back to your primary workspace.
4. Navigate to `/dashboard/team` and invite a team member: `rep@growora.test` with role `MEMBER`.
5. Check `.growora-local/inbox/` for the invitation email file.
6. Copy the confirmation link (`/join?...`) into an incognito window, register, and confirm membership.
7. Verify the new member cannot access `/dashboard/settings/workspace` (RBAC enforced).

### Step 4: Lead Capture & Website Intake
1. Navigate to `/dashboard/lead-forms` and click **Create Lead Form**. Name it `Website Contact`.
2. Copy the public form URL (`/enquiry/<publicId>`) and submit a test enquiry:
   - Customer: `Sarah Connor`
   - Email: `sarah@cyberdyne.test`
   - Subject: `Industrial automation enquiry`
   - Message: `Need 50 enterprise licenses and custom integration.`
3. Open `/dashboard/leads` and verify the lead appears with status `NEW`.
4. Open `/dashboard/contacts` and verify that `Sarah Connor` was automatically created and linked.
5. Open `/dashboard/companies` and verify that `cyberdyne.test` was automatically created.

### Step 5: CRM Operations, Notes, Tags & Custom Fields
1. Click into the lead detail view at `/dashboard/leads/<leadId>`.
2. In the **Internal Notes** tab, post a note: `Initial call scheduled for Thursday. High interest.`
3. In the **Tags** tab, add tag: `Enterprise` (Color: Indigo).
4. In the **Custom Fields** tab, set a custom field value (e.g. Budget: `$50,000`).
5. Open the **Unified Timeline** tab and verify that the lead creation, note, and tag events appear chronologically.

### Step 6: Follow-up Automation & Notifications
1. In the lead detail view, click **Add Follow-up Task**.
2. Title: `Send product overview deck`, due date: tomorrow.
3. Navigate to `/dashboard/follow-ups` and verify the task appears on the board.
4. Check the notification bell in the top navigation bar to verify unread alert badge.
5. Open `/dashboard/notifications` to view the in-app notification.

### Step 7: Duplicate Detection & Merging
1. Submit a second enquiry using the same email `sarah@cyberdyne.test` but with message: `Updated requirements for 100 units`.
2. Navigate to `/dashboard/duplicates`.
3. Verify that the two leads are detected as a duplicate cluster based on email match.
4. Select the primary lead and click **Merge Leads**.
5. Verify the secondary lead is merged, marked as merged with a banner, and notes/activities are preserved.

### Step 8: Business Analytics & CSV Exports
1. Navigate to `/dashboard/analytics`.
2. Verify truthful metric calculations:
   - Total lead volume and status pipeline funnel breakdown.
   - Response SLA metrics.
   - Team workload distribution by assignee.
3. Navigate to `/dashboard/reports`.
4. Click **Export Leads CSV** and **Export Contacts CSV**.
5. Open the downloaded CSV files in a text editor or spreadsheet and verify:
   - All rows match database records.
   - Formula injection protection: Any cell starting with `=`, `+`, `-`, or `@` is prefixed with `'` to prevent spreadsheet formula execution (CWE-1236).

### Step 9: Production Health Check
1. In your browser or terminal, request:
   ```bash
   curl -i http://localhost:3000/api/health
   ```
2. Verify HTTP `200 OK` with JSON payload confirming database connectivity without credential exposure.

---

## 7. Data Cleanup

To cleanly reset local development test data without affecting code:
```bash
# Stop dev server (Ctrl+C)
# Remove local database directory and credentials
Remove-Item -Recurse -Force .growora-local
# Restart dev server to initialize a fresh, empty database
npm run dev
```
*(Never perform data deletion in production environments.)*
