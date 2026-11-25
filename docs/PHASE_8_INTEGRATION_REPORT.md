# Phase 8 — Marketing Website & Backend Integration Report

Date: 20 November 2026. Repository: `D:\me\Projects\growora`.

---

## 1. Executive Summary & Scope

Phase 8 integrates the Growora marketing website with the live SaaS backend architecture, remediates the Next.js security vulnerability, and verifies end-to-end customer journey persistence, owner-controlled destination routing, concurrency serialization, and full regression integrity across the platform.

### Scope Boundaries
- **Marketing Integration**: Connected the live marketing Solutions page enquiry form to the real PostgreSQL database via an owner-authorized receiving destination.
- **Security Remediation (Priority Zero)**: Successfully upgraded Next.js to stable, security-patched `16.4.6` and verified 0 production vulnerabilities.
- **Frontend Preservation**: All approved marketing designs (Home, Product, Solutions, Integrations, Pricing, How It Works) and existing dashboard layouts were strictly preserved.
- **Fail-Closed Guarantee**: When unconfigured or disconnected, marketing enquiry ingestion fails closed with HTTP 503; no ghost records, partial rows, or false successes are emitted.
- **AI & Email Boundaries**: Live AI provider calls remain disabled (synthetic fixtures only; deferred to Phase 9) and SMTP delivery remains in test/local mode.

---

## 2. Priority Zero: Next.js Security Upgrade

The development environment previously reported Next.js 16.4.4 affected by a known security advisory.

### Actions Taken
1. Upgraded `next` from `^16.3.6`/`16.4.4` to `^16.4.6` in `package.json` and resolved in `package-lock.json`.
2. Upgraded `eslint-config-next` to `^16.4.6` to match the core framework.
3. Verified installed dependency at `node_modules/next/package.json` reports version `16.4.6`.
4. Executed `npm audit --omit=dev`: reports **0 vulnerabilities** across all production dependencies.
5. Executed `npm run build`: compiled with Next.js 16.4.6 (Turbopack) and generated all 28 static and dynamic routes cleanly with 0 errors.

---

## 3. Architecture: Owner-Controlled Marketing Destination

The marketing website routes customer enquiries into an authorized workspace through a secure, owner-controlled destination binding.

### Key Components
1. **Configuration Table (`marketing_destination`)**:
   - Stores `workspace_id`, `form_id`, `connected_by`, `version`, and `updated_at`.
   - Single-row configuration pattern (`id = 1`) with optimistic concurrency versioning.
2. **Authorized Settings Endpoint (`/api/marketing/settings`)**:
   - Access requires:
     1. Valid authenticated user session.
     2. User ID listed in `MARKETING_WEBSITE_OWNER_IDS` environment gate.
     3. User is an `OWNER` of the selected target workspace.
   - Rejects forged destinations, unauthenticated callers, and non-owner administrators.
3. **Owner Settings UI (`/dashboard/settings/marketing`)**:
   - Displays live connection status (`Connected` / `Disconnected`), receiving workspace picker, and published enquiry form picker.
   - Provides one-click Connect and Disconnect controls with transactional validation.
4. **Public Marketing Intake (`/api/marketing/enquiry`)**:
   - Reuses existing hardened lead ingestion pipeline:
     - Enforces `idempotency-key` for lost-response and repeat submission protection.
     - Validates payload size (bounded at 4096 bytes), email format, honeypot fields, and explicit consent acknowledgments.
     - Atomic transaction: inserts `lead`, `lead_activity`, and schedules background routing/AI jobs.
     - Atomically verifies marketing destination binding and workspace lock; if disconnected during processing, rolls back with HTTP 409 Conflict.
5. **Solutions Page Lead Capture (`/solutions`)**:
   - Renders `<LeadCapture />` directly beneath the approved Solutions overview.
   - Dynamically checks destination availability (`GET /api/marketing/enquiry`):
     - If connected: displays interactive form.
     - If disconnected/unconfigured: displays alert notice and disables submit button.

---

## 4. Concurrency Verification & Race Resolution

The concurrency race between in-flight marketing submissions and administrative destination disconnection was independently tested and verified:

- **Scenario**: A customer submits an enquiry while an authorized site owner issues a destination disconnect command before the submission commits.
- **Test Implementation** (`tests/marketing.integration.mjs: disconnect serializes against an in-flight submission before commit`):
  1. A transaction begins and locks the target workspace.
  2. The intake handler attempts to claim the workspace lock.
  3. The administrator issues an optimistic disconnect (`UPDATE marketing_destination SET workspace_id=NULL ... version=version+1`).
  4. The lock is released.
  5. The intake transaction detects the stale version/disconnected state, aborts the insert, and returns HTTP 409 Conflict.
  6. Database verification confirms 0 orphaned leads or activity rows were created.
- **Result**: PASSED in 93.26ms.

---

## 5. End-to-End Customer Journey Verification

The real customer journey was exercised using Playwright browser automation (`tests/marketing-flow-browser.mjs`):

1. **Owner Setup**: Logged-in site owner accesses `/dashboard/settings/marketing`, disconnects the destination, and verifies the "Website enquiries disconnected" notice.
2. **Visitor Availability Check**: Guest visitor visits `/solutions` on mobile viewport (390px) and verifies the form displays an "unavailable" alert with the submit button disabled.
3. **Owner Reconnection**: Site owner re-selects workspace and published form, clicks Connect, reloads, and confirms `Status: Connected`.
4. **Submission with Simulated Network Drop**:
   - Guest visitor fills Name, Company, Work email, selects service, acknowledges consent.
   - In-flight request to `/api/marketing/enquiry` is intercepted: request is persisted by backend, but the response is dropped to simulate a severed network connection.
   - Form gracefully displays alert without resetting entered fields.
   - Guest visitor retries submission with the same idempotency key.
   - Submission completes successfully: "Your enquiry has been received."
5. **PostgreSQL Verification**:
   - Exactly 1 `lead` row persisted for the customer email in the specified workspace.
   - Exactly 1 `lead_activity` row (`action = 'RECEIVED'`) created.
6. **Dashboard Verification**:
   - Authorized workspace member navigates to `/dashboard/leads/[leadId]`.
   - The exact subject ("Website redesign") and customer work email are displayed in the dashboard.
7. **Mobile Responsiveness**:
   - Full-page mobile screenshot saved to `test-results/phase8/submitted-mobile.png`.
   - Confirmed document width strictly complies with viewport (`scrollWidth <= innerWidth`).

---

## 6. Comprehensive Verification Summary

| Test Suite / Tool | Command | Scope | Result |
| --- | --- | --- | --- |
| **Unit Tests** | `npm test` | Domain rules, body timeout & cancellation (11 tests) | **11 Passed, 0 Failed** |
| **TypeScript Check** | `npm run typecheck` | Static typecheck (`tsc --noEmit`) | **0 Errors** |
| **ESLint** | `npm run lint` | Code quality & accessibility rules (`eslint .`) | **0 Errors** (40 pre-existing unused-var warnings) |
| **Production Build** | `npm run build` | Next.js 16.4.6 Turbopack production build (28 routes) | **Compiled successfully** |
| **Production Security Audit** | `npm audit --omit=dev` | Production dependencies audit | **0 Vulnerabilities** |
| **Backend & Browser Integration** | `npm run test:auth` with `PHASE8_BROWSER=1` | Production HTTP lifecycle, auth, workspaces, leads, AI, routing, audit, marketing integration & Playwright browser flows (39 tests) | **39 Passed, 0 Failed** |
| **AI Intelligence Suite** | `npm run test:ai` | AI jobs, extraction schema, scoring, retries, recovery (26 tests) | **26 Passed, 0 Failed** |
| **Intelligent Routing Suite** | `npm run test:routing` | Routing policies, 5 strategies, capacity, fallback (23 tests) | **23 Passed, 0 Failed** |
| **AI Evaluation** | `npm run ai:evaluate` | 10 fixture evaluations | **10 Passed, 0 Failed** |
| **Core Application Browser Suites** | `node tests/*-browser.mjs` | Dashboard, workspaces, leads, intelligence, routing | **All 5 Suites Passed** |
| **Marketing Visual & Link Audit** | `phase8-marketing-audit.mjs` | All 6 marketing pages (desktop 1440px & mobile 390px), console/network errors, links | **12/12 Combinations Passed** |
| **Visual Regression Compare** | `scripts/phase8-visual-compare.mjs` | Pixel and dimension comparison against baseline | **Recorded in `test-results/phase8/visual-comparison.json`** |

---

## 7. Step-by-Step Operator Guide: Connecting Marketing Enquiries

To configure or change the marketing enquiry destination in an active Growora environment:

1. **Sign in as an Authorized Site Owner**:
   - Ensure your account user ID is present in the server's `MARKETING_WEBSITE_OWNER_IDS` environment variable.
   - Navigate to `/login` and sign in.
2. **Access Marketing Settings**:
   - Open `/dashboard/settings/marketing` (or navigate via Dashboard Settings -> Marketing Website).
3. **Select Destination Workspace & Form**:
   - Choose the target workspace from the **Receiving workspace** dropdown (you must have the `OWNER` role in this workspace).
   - Choose the published intake form from the **Published enquiry form** dropdown.
4. **Activate Destination**:
   - Click **Connect**.
   - The banner will confirm: `"Website enquiries connected."` and the indicator will show `Status: Connected`.
5. **Verify Public Intake**:
   - Visit `/solutions` in an incognito or logged-out browser window.
   - The enquiry form will be active and ready to accept live customer enquiries.

---

## 8. Roadmap Status Update

- **Completed Phases**: 8/12
  1. Authentication
  2. Dashboard
  3. Workspaces
  4. Lead Management
  5. AI Intelligence
  6. Intelligent Routing
  7. System Audit & Hardening
  8. **Marketing Website & Backend Integration (COMPLETED)**
- **Remaining Phases**: 4/12
  - Phase 9 — Live AI Configuration & Evaluation
  - Phase 10 — Notifications & Follow-up Automation
  - Phase 11 — Advanced CRM & Analytics
  - Phase 12 — Deployment, Reliability & Portfolio Preparation
- **Next Phase**: Phase 9 — Live AI Configuration & Evaluation.

*(Execution halted as required; Phase 9 has not been started).*
