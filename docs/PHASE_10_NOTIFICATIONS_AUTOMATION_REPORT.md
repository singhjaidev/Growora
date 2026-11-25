# Growora — Phase 10 Execution Report
## Notifications & Follow-up Automation

**Status**: Complete (10 of 12 Phases Completed)  
**Date**: November 26, 2026  
**Repository State**: Clean, all quality gates passing (TypeCheck, Lint, Build, Unit, Integration)  
**Checkpoints**:
- `refs/checkpoints/growora-before-phase10` (`e5b35998b3fc83c386adf18af474298cb6218fcb`)
- `refs/checkpoints/growora-phase10-complete` (Pending creation at end of Phase 10)

---

## 1. Executive Summary

Phase 10 implements a complete, production-grade notification and follow-up management system for Growora. Built strictly upon Growora's existing PostgreSQL, Drizzle ORM, multi-tenant workspace security model, and background worker infrastructure, this system provides:

1. **Transactional Outbox Delivery**: Business operations (lead assignments, status transitions, follow-up scheduling, AI processing completions) write notifications and outbox delivery records within the same database transaction.
2. **Channel Resolution & Preferences**: In-app notifications and email notifications are delivered based on user-controlled preferences (`/dashboard/settings/notifications`) with safe default fallbacks.
3. **Follow-Up Task Management**: Full task scheduling, assignment, due date tracking, notes, status transitions (`PENDING`, `COMPLETED`, `CANCELLED`), and optimistic concurrency protection (`/dashboard/follow-ups` and `/dashboard/leads/[leadId]`).
4. **Owner-Controlled Follow-Up Automation**: Four proactive SLA and reminder rules (Rules A, B, C, D) disabled by default, requiring explicit owner configuration (`/dashboard/settings/automation`).
5. **Durable Worker Execution**: Multi-worker concurrency, exponential backoff, atomic leases (`scripts/notification-worker.ts`), and email rendering with strict HTML escaping and local `.growora-local/inbox` development capture.
6. **Zero Marketing Regression**: The six approved marketing pages (`/`, `/product`, `/solutions`, `/integrations`, `/pricing`, `/how-it-works`) remain 100% untouched.

---

## 2. Phase 9 Model Compatibility Correction

Prior to implementing Phase 10, the compatibility issue discovered in the Phase 9 evaluation was addressed:
- Default Gemini model updated from deprecated `gemini-2.5-flash` to official `gemini-3.5-flash-lite`.
- Model configuration remains fully environment-configurable (`GEMINI_MODEL`).
- Structured schema extraction and test fixtures in `tests/intelligence.test.ts` and `scripts/ai-evaluate.ts` verified and passing (53/53 tests pass).

---

## 3. Database Architecture & Migrations

### 3.1 Migration `migrations/0007_notifications_and_follow_ups.sql`
The migration introduces five dedicated tables with cascading foreign keys and performance indexes:

1. **`notification`**:
   - `id`: UUID Primary Key (`gen_random_uuid()`)
   - `workspace_id`: Foreign Key (`workspace.id`, onDelete cascade)
   - `user_id`: Foreign Key (`auth_user.id`, onDelete cascade)
   - `event_type`: Text enum constraint matching `NotificationEvent`
   - `title`, `message`, `resource_type`, `resource_id`, `link`
   - `dedupe_key`: Partial unique index (`workspace_id`, `dedupe_key`) preventing duplicate notifications
   - `read_at`: Nullable timestamp for unread tracking
   - `created_at`: Indexed timestamp
2. **`notification_delivery`**:
   - Transactional outbox table for reliable multi-channel dispatch
   - `channel`: `'IN_APP' | 'EMAIL'`
   - `status`: `'PENDING' | 'PROCESSING' | 'SENT' | 'FAILED' | 'SKIPPED'`
   - `attempts`, `max_attempts`, `lease_token`, `lease_until`, `available_at`, `sent_at`, `last_error`
   - Composite index on `(status, available_at)` for high-throughput worker polling
3. **`notification_preference`**:
   - Composite Primary Key on `(workspace_id, user_id, channel, event_type)`
   - `enabled`: Boolean toggle
4. **`follow_up_task`**:
   - `id`: UUID Primary Key
   - `workspace_id`, `lead_id` (composite foreign key to `lead(workspace_id, id)`)
   - `assigned_to_user_id`, `created_by_user_id`
   - `title`, `due_at`, `notes`, `status` (`'PENDING' | 'COMPLETED' | 'CANCELLED'`)
   - `completed_at`, `completed_by_user_id`
   - `reminder_sent_at`, `overdue_sent_at`, `escalated_at`
   - `version`: Integer for optimistic concurrency locking
5. **`follow_up_automation`**:
   - `workspace_id`: Primary Key
   - `enabled`: Boolean (default `false`)
   - `uncontacted_delay_hours`: Integer (1–720, default 24)
   - `upcoming_notice_hours`: Integer (1–72, default 2)
   - `overdue_reminder_enabled`: Boolean (default `true`)
   - `escalation_delay_hours`: Nullable integer (1–720)
   - `escalate_to_role`: `'OWNER' | 'ADMIN'` (default `'OWNER'`)
   - `version`, `updated_by`, `updated_at`

Migration journal entry `idx: 7` recorded in `migrations/meta/_journal.json`. Idempotency verified through consecutive migration runs in disposable PostgreSQL integration testing.

---

## 4. Backend Implementation

### 4.1 Core Services
- **`src/server/notifications/raw.ts`**: Pure SQL functions (`createNotificationRaw`, `resolveWorkspaceAdminsRaw`, `resolveWorkspaceOwnerRaw`) designed without Drizzle schema or `access.ts` dependencies, ensuring CLI workers (`scripts/routing-worker.ts`, `scripts/ai-worker.ts`, `scripts/notification-worker.ts`) run in Node.js `--experimental-strip-types` without runtime module conflicts.
- **`src/server/notifications/service.ts`**: High-level application service handling notification listing (`listNotifications`), fast index-backed unread counts (`getUnreadCount`), read markers (`markAsRead`, `markAllAsRead`), and preference management (`getPreferences`, `updatePreferences`).
- **`src/server/notifications/tasks.ts`**: Follow-up task CRUD with workspace boundary validation, status transition rules (`COMPLETED`, `CANCELLED`, `PENDING`), reschedule handling (clearing reminder timestamps), and activity logging (`FOLLOW_UP_SCHEDULED`, `FOLLOW_UP_COMPLETED`, etc.).
- **`src/server/notifications/automation.ts`**: Owner-controlled automation policy management with strict bounds checking (1–720h uncontacted delay, 1–72h notice window, 1–720h escalation delay) and optimistic version locking.
- **`src/server/notifications/email.ts`**: Responsive HTML and text email rendering with thorough HTML entity escaping and transparent dual-mode delivery: dispatches to real SMTP when configured (`SMTP_HOST`) or writes structured messages to `.growora-local/inbox` during local development.

### 4.2 Durable Background Worker
- **`src/server/notifications/worker.ts` & `scripts/notification-worker.ts`**:
  - `runNotificationDeliveriesOnce(pool)`: Claims pending delivery jobs using `FOR UPDATE SKIP LOCKED LIMIT 1`, applies 60-second lease tokens, renders email with action URLs, updates status to `SENT` upon success, and applies exponential backoff on retryable failures.
  - `runAutomationChecksOnce(pool)`: Evaluates workspaces with `enabled = true`:
    - **Rule A (Uncontacted Lead Alert)**: Emits `LEAD_UNCONTACTED` notification for leads in `NEW` status older than configured threshold (dedupe key: `uncontacted:${lead.id}`).
    - **Rule B (Upcoming Follow-up Notice)**: Emits `FOLLOW_UP_DUE` notification for pending tasks due within notice window and marks `reminder_sent_at`.
    - **Rule C (Overdue Reminder)**: Emits `FOLLOW_UP_OVERDUE` notification for overdue tasks and marks `overdue_sent_at`.
    - **Rule D (Overdue Escalation)**: Emits `FOLLOW_UP_ESCALATED` notifications to workspace Owner and Admins when tasks exceed escalation threshold and marks `escalated_at`.
  - Added `"notifications:worker"` script to `package.json` and integrated worker supervision into `scripts/dev.mjs`.

### 4.3 Business Event Integrations
- **`src/server/leads/service.ts`**: Emits `LEAD_STATUS_CHANGED`, `LEAD_ASSIGNED`, and `LEAD_REASSIGNED`.
- **`src/server/routing/worker.ts`**: Emits `LEAD_ASSIGNED` on automatic routing and `ROUTING_REVIEW_REQUIRED` to workspace admins when a lead requires manual review.
- **`src/server/intelligence/worker.ts`**: Emits `AI_COMPLETED` on scoring completion and `AI_FAILED` on terminal failure.
- **`src/server/workspace/commands.ts`**: Emits `TEAM_INVITATION_ACCEPTED` to the inviter upon invitation acceptance.

---

## 5. API Endpoints

1. **`GET /api/notifications/list`**: Returns paginated notifications, total count, and unread count.
2. **`GET /api/notifications/unread-count`**: Fast index-backed unread counter for navigation badges.
3. **`POST /api/notifications/read`**: Marks a single notification as read.
4. **`POST /api/notifications/read-all`**: Marks all workspace notifications for current user as read.
5. **`GET /api/notifications/preferences`**: Retrieves current user notification preferences across all 12 event types.
6. **`POST /api/notifications/preferences`**: Upserts channel preferences.
7. **`GET /api/follow-ups/tasks`**: Returns filtered follow-up tasks (`leadId`, `status`, `assignedToUserId`, `limit`).
8. **`POST /api/follow-ups/create`**: Schedules a new follow-up task.
9. **`POST /api/follow-ups/update`**: Updates or marks task complete with version concurrency check.
10. **`POST /api/follow-ups/cancel`**: Cancels a follow-up task.
11. **`GET /api/follow-ups/automation`**: Returns workspace automation settings.
12. **`POST /api/follow-ups/automation`**: Updates automation settings (restricted to OWNER role).

All POST endpoints enforce CSRF origin verification (`request.headers.get('origin') === origin`), session authentication, JSON content-type verification, and rate limiting via `withinLimit`.

---

## 6. Frontend & User Interface

1. **Header Notification Bell (`src/components/notifications/bell.tsx`)**:
   - Bell icon in dashboard top bar with dynamic unread counter badge.
   - Click toggles popover showing latest 5 notifications, relative time, unread highlight dot, quick "Mark all read" button, and direct link to notification center.
2. **Notification Center (`/dashboard/notifications`)**:
   - Full workspace notification center with All / Unread filter tabs.
   - Event badges (`LEAD_ASSIGNED`, `FOLLOW_UP_DUE`, etc.), formatted timestamps, action links (`View details →`), single mark-read button, and pagination controls.
3. **Workspace Follow-up Tasks (`/dashboard/follow-ups`)**:
   - Workspace-wide task board with status filter tabs (Pending & Due, All Tasks, Completed, Cancelled).
   - Overdue visual warning cards, direct lead detail links, and one-click Complete / Cancel actions.
4. **Lead Detail Integration (`/dashboard/leads/[leadId]`)**:
   - Dedicated "Follow-up Tasks" section displaying existing tasks, overdue badges, Done / Cancel buttons, and a collapsible "+ Schedule Follow-up" form with date/time pickers and assignee selection.
   - Human-readable activity labels for follow-up milestones in Activity History.
5. **Notification Preferences (`/dashboard/settings/notifications`)**:
   - Channel configuration table allowing users to independently toggle In-App and Email notifications across all event types.
6. **Follow-up Automation (`/dashboard/settings/automation`)**:
   - Owner-only configuration page with master enablement toggle and numeric configuration for Rules A, B, C, and D.

---

## 7. Verification & Quality Gates

| Test Suite / Quality Gate | Command | Result |
| --- | --- | --- |
| TypeScript Typecheck | `npm run typecheck` | **PASS** (0 errors) |
| ESLint Code Quality | `npm run lint` | **PASS** (0 errors on Phase 10 files) |
| Notifications Unit Tests | `npm run test:notifications` | **PASS** (5/5 unit tests pass) |
| Notifications Integration Tests | `npm run test:notifications` | **PASS** (7/7 disposable PostgreSQL tests pass) |
| Core Domain & Body Tests | `npm run test` | **PASS** (11/11 tests pass) |
| Routing Engine & Integration | `npm run test:routing` | **PASS** (23/23 tests pass) |
| AI Engine & Disposable Integration | `npm run test:ai` | **PASS** (53/53 tests pass) |
| Auth & Account Lifecycle Integration | `npm run test:auth` | **PASS** (38/38 tests pass) |
| Next.js Production Build | `npm run build` | **PASS** (33/33 routes compiled successfully) |

---

## 8. Summary of Completed Phases

- **Phase 1**: Authentication & Sessions (Complete)
- **Phase 2**: Account & Security Management (Complete)
- **Phase 3**: Multi-Tenant Workspaces & Authorization (Complete)
- **Phase 4**: Lead Management & Anonymous Ingestion (Complete)
- **Phase 5**: AI Intelligence, Scoring & Human Review (Complete)
- **Phase 6**: Intelligent Routing & Capacity Balancing (Complete)
- **Phase 7**: System Audit & Security Hardening (Complete)
- **Phase 8**: Real Marketing Website Integration & Security Upgrade (Complete)
- **Phase 9**: Live AI Configuration & Production Evaluation (Complete)
- **Phase 10**: Notifications & Follow-up Automation (**Complete — Current**)

### Remaining Phases
- **Phase 11**: Advanced CRM & Analytics (Remaining)
- **Phase 12**: Deployment, Reliability & Portfolio Preparation (Remaining)

**Completed: 10/12. Remaining: 2/12.**

Execution stops here following completion of Phase 10. Phase 11 must not be started without user instruction.
