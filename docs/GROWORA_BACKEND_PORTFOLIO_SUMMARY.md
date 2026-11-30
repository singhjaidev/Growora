# Growora — Engineering Portfolio & Architecture Summary

> **A production-engineered, multi-tenant B2B Lead Intelligence, Routing & CRM platform built with Next.js 16, TypeScript, PostgreSQL, and Google Gemini AI.**

---

## Executive Summary

Growora is a full-stack SaaS backend designed to automate the inbound sales lifecycle for B2B teams. It captures public enquiries, normalizes and dedupes customer records, qualifies opportunities via asynchronous AI intelligence, routes leads through five intelligent assignment strategies, manages follow-up SLAs through automated rules, and provides database-backed pipeline analytics.

Engineered to 2026 software engineering standards, Growora prioritizes **strict multi-tenant isolation**, **atomic database transactions**, **durable asynchronous queues**, **bulletproof authorization**, and **comprehensive automated testing** using disposable PostgreSQL clusters.

---

## Key Technical Achievements & Metrics

- **157 Automated Tests**: 100% pass rate across 7 test suites running against disposable PostgreSQL and SMTP test servers.
- **28 Relational Database Tables**: Managed across 9 additive, idempotent migrations (`0000_authentication` through `0008_crm_and_analytics`).
- **39 Production Routes**: Compiled under Next.js Turbopack with 0 TypeScript compiler errors.
- **Zero Production Vulnerabilities**: `npm audit --omit=dev` verifies 0 known security vulnerabilities in runtime dependencies.
- **CWE-1236 Defense**: Complete spreadsheet formula injection sanitization at the CSV serialization boundary.
- **Strict Multi-Tenancy**: Every database query is tenant-scoped by `workspace_id` with 0 cross-tenant IDOR exposure.

---

## Architectural Highlights

### 1. Multi-Tenant Isolation & Role Hierarchy
Growora implements a pooled PostgreSQL architecture where all data rows are strictly isolated by `workspace_id`.
- **Three-Tier RBAC**: `OWNER` (billing, AI policies, marketing destinations, automations), `ADMIN` (team invitations, routing configuration, form builders), and `MEMBER` (assigned leads, CRM notes, task completion).
- **Session Layer**: Database-backed sessions powered by Better-Auth with cryptographically signed tokens, secure HTTP-only cookies, and session rotation.
- **Tenant Context**: Enforced via server-side session guards. Cross-workspace resource lookups fail closed with HTTP 404 or 403.

### 2. Intelligent Routing Engine
A modular assignment engine supporting five selectable strategies:
1. `MANUAL`: Unassigned triage queue.
2. `ROUND_ROBIN`: Fair distribution based on oldest last-assignment timestamp.
3. `LEAST_LOADED`: Workload-balancing based on real-time active lead counts.
4. `SKILL_BASED`: Requirement tag matching against member specialties.
5. `HYBRID`: Multi-factor weighted scoring balancing workload, skills, and member capacity caps.
- Features non-destructive assignment simulation (`/api/routing/preview`) allowing administrators to preview routing decisions before applying changes.

### 3. Asynchronous AI Intelligence (Google Gemini 3.5 Flash Lite)
- Integrates Google's `@google/genai` targeting `gemini-3.5-flash-lite`.
- **Data Minimization**: Strips extraneous customer PII before model ingestion.
- **Strict Output Schema**: Enforces structured extraction of project requirements, quantities, budgets, and timelines.
- **Deterministic Qualification Scoring**: Computes a transparent 0–100 lead score with explainable positive/negative factors.
- **Human Review Override**: Full audit history preserving previous AI generations when operators override recommendations.
- **32-Case Synthetic Evaluation**: Comprehensive offline fixture suite covering ambiguous requests, budget anomalies, and prompt injection attacks.

### 4. Asynchronous Queue Processing & Worker Supervision
- **Durable PostgreSQL Queues**: Job state machine (`QUEUED`, `PROCESSING`, `COMPLETED`, `FAILED`) with atomic row claiming (`FOR UPDATE SKIP LOCKED`), lease expiration (5 min) for orphaned worker recovery, and exponential retry backoff.
- **Transactional Outbox Pattern**: In-app notifications and email jobs are written to the database within the same transaction as the triggering business event, preventing dual-write inconsistencies.
- **Unified Worker Supervisor**: A single supervisor process (`scripts/unified-worker.ts`) concurrently orchestrates AI, routing, and notifications with graceful `SIGTERM` / `SIGINT` handling.

### 5. Advanced CRM Data Model & Business Analytics
- **Unified Entity Graph**: Organizations (`company`) and People (`contact`) automatically created and linked to incoming enquiries based on normalized email domains and phone numbers.
- **Duplicate Collision Detection**: Scans for existing records matching email or phone; supports safe atomic lead merging with audit preservation.
- **Truthful Database Analytics**: Computed directly from PostgreSQL tables using SQL aggregations (conversion funnels, SLA adherence, and team workload). No synthetic or mocked analytics metrics.
- **CWE-1236 Sanitization**: Streaming CSV exports sanitize cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` to protect operators from spreadsheet formula injection attacks.

---

## Technology Stack

| Component | Technology | Rationale |
| :--- | :--- | :--- |
| **Framework** | Next.js 16.4.6 (App Router) | Hybrid static marketing pages + dynamic server-rendered dashboard APIs. |
| **Language** | TypeScript 6.0.3 | Strict end-to-end type safety across domain models and API contracts. |
| **Database** | PostgreSQL | ACID compliance, row-level locking, rich indexing, and relational integrity. |
| **ORM** | Drizzle ORM | Zero-overhead, type-safe SQL query generation with clean migration journaling. |
| **Auth** | Better-Auth | Modern session management with scrypt/argon2 password hashing. |
| **AI SDK** | `@google/genai` | Official Google Gemini Developer API SDK with structured schema generation. |
| **Email** | Nodemailer | Standardized SMTP protocol relay with local inbox capture in development. |
| **Testing** | Node.js Test Runner + Embedded Postgres | Real PostgreSQL instances spawned per test run for high-fidelity isolation. |

---

## Verification & Testing Methodology

Growora eschews mock-heavy testing in favor of **real, isolated database integration tests**:
- Every test suite spins up a clean, disposable PostgreSQL instance using `embedded-postgres`.
- Database migrations 0000 through 0008 are applied from scratch during test runs to verify migration integrity.
- Network calls for email are intercepted by an in-memory SMTP server (`smtp-server`) validating envelope headers and MIME content.
- Browser test suites verify end-to-end user workflows using headless Chromium.

### Test Execution Summary
```
npm test                — 11 passed (Domain parsing & stream bounding)
npm run test:auth       — 38 passed (Authentication, RBAC, tenant isolation)
npm run test:routing    — 23 passed (Routing strategies, capacity limits)
npm run test:ai         — 53 passed (Extraction, scoring, 32 evaluation cases)
npm run test:notifications — 12 passed (Outbox delivery, automation rules)
npm run test:crm        — 16 passed (Contacts, companies, merge, analytics)
npm run test:reliability —  4 passed (Health check, 0000-0008 migration, restore)
npm run typecheck       — 0 errors
npm run lint            — 0 errors
npm run build           — 39 routes compiled successfully
```

---

## Resume / CV Bullet Points

**Full-Stack / Backend Software Engineer**
- Engineered a production-grade multi-tenant B2B CRM and lead intelligence SaaS backend using Next.js 16, TypeScript, and PostgreSQL.
- Architected strict tenant isolation and 3-tier RBAC across 28 relational database tables, eliminating IDOR vulnerabilities across all private API endpoints.
- Developed an asynchronous background queue with atomic lease claiming (`FOR UPDATE SKIP LOCKED`), exponential backoff, and orphaned job recovery.
- Integrated Google Gemini 3.5 Flash Lite for structured lead qualification extraction, deterministic scoring, and prompt-injection defense with a 32-case synthetic eval suite.
- Built an intelligent routing engine featuring 5 assignment strategies (round-robin, least-loaded, skill-based, hybrid, manual) with team capacity planning and simulation previews.
- Implemented transactional outbox notifications, automated follow-up rules, and duplicate detection with transactional lead merging.
- Established a zero-leak `/api/health` monitoring probe, standalone production migration runner, and full disaster recovery backup/restore procedures.
- Authored 157 automated integration and security tests running against disposable PostgreSQL instances, achieving 100% pass rate.
