# GROWORA — PRODUCTION DEPLOYMENT & OPERATIONS GUIDE

This document provides complete, verified instructions for deploying, configuring, operating, monitoring, backing up, and maintaining the Growora SaaS backend in production.

---

## 1. System Requirements & Prerequisites

### Infrastructure Requirements
- **Node.js**: `v20.x` or `v22.x` / `v24.x` (LTS recommended).
- **PostgreSQL**: `v14+` or `v15+` / `v16+` (hosted on Supabase, AWS RDS, Neon, Render, or self-hosted).
- **Memory**: Minimum 1 GB RAM for Next.js web application; 512 MB RAM per worker process (or 1 GB for unified worker).
- **Disk**: 500 MB application build artifacts + database storage proportional to lead volume.
- **Network Ingress**: HTTPS termination (Cloudflare, AWS ALB, Nginx, or platform ingress).

### Production Tooling
- `npm` (v10+)
- Standard PostgreSQL utilities (`psql`, `pg_dump`, `pg_restore`)

---

## 2. Environment Configuration

All production configuration is provided through server-side environment variables. A template is maintained at `.env.example`.

### Required Variables

| Variable | Type | Description | Example Placeholder |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | Server-only | PostgreSQL connection string with SSL | `postgresql://user:pass@db.example.com:5432/growora?sslmode=require` |
| `BETTER_AUTH_SECRET` | Server-only | 32+ byte high-entropy encryption secret | `openssl rand -hex 32` |
| `BETTER_AUTH_URL` | Public / Server | Canonical HTTPS URL of the application | `https://app.growora.com` |
| `PORT` | Optional | Port for Next.js HTTP server | `3000` (default) |
| `NODE_ENV` | Runtime | Environment mode | `production` |

### External Integration Variables

| Variable | Required For | Description | Example Placeholder |
| :--- | :--- | :--- | :--- |
| `SMTP_HOST` | Email delivery | Outgoing SMTP server hostname | `smtp.sendgrid.net` |
| `SMTP_PORT` | Email delivery | Outgoing SMTP port | `587` (STARTTLS) or `465` (SSL) |
| `SMTP_USER` | Email delivery | SMTP authentication user | `apikey` |
| `SMTP_PASSWORD` | Email delivery | SMTP authentication password | `<your-smtp-key>` |
| `MAIL_FROM` | Email delivery | Transactional sender identity | `Growora <notifications@growora.com>` |
| `GEMINI_API_KEY` | Live AI scoring | Google AI Studio API key | `<your-gemini-key>` |
| `GEMINI_MODEL` | Live AI scoring | Gemini model identifier | `gemini-3.5-flash-lite` |
| `AI_ENABLED` | AI worker | Master gate for AI job processing | `true` (default: `false`) |
| `AI_PROCESSING_POLICY` | AI worker | Reference to approved privacy policy | `growora-privacy-v1` |
| `AI_APPROVED_WORKSPACE_IDS` | AI worker | Authorized tenant workspace UUIDs | `uuid-1,uuid-2` |
| `MARKETING_WEBSITE_OWNER_IDS` | Website intake | Authorized admin account UUIDs | `usr-uuid-1` |
| `AUTH_CLIENT_IP_HEADER` | Behind proxy | Header passing client IP | `CF-Connecting-IP` or `X-Forwarded-For` |

---

## 3. Database Setup & Migration Execution

Growora manages schema evolution through Drizzle ORM migrations (`migrations/0000` to `migrations/0008`).

### Running Migrations in Production

A dedicated, lightweight migration runner script is provided that runs directly with runtime dependencies without requiring `drizzle-kit`:

```bash
# 1. Ensure DATABASE_URL is set in environment
export DATABASE_URL="postgresql://user:password@host:5432/growora_db?sslmode=require"

# 2. Run migrations
npm run db:migrate:prod
```

Expected output:
```json
{"event":"db.migration_started","folder":"migrations"}
{"event":"db.migration_completed","status":"success"}
```

### Migration Integrity Guarantee
- All migrations are additive and idempotent.
- Never manually drop columns or tables in production.
- Migrations 0000 through 0008 establish:
  1. `0000_authentication`: Better-Auth core tables (`auth_user`, `auth_session`, `auth_account`, `auth_verification`, `auth_throttle`).
  2. `0001_business_workspaces`: Multi-tenancy (`workspace`, `workspace_membership`, `workspace_invitation`, `workspace_audit`).
  3. `0002_lead_enquiries`: Core CRM records (`lead_form`, `lead`, `lead_activity`, `lead_receipt`).
  4. `0003_lead_intelligence`: AI extraction jobs and explainable scoring (`lead_intelligence`, `lead_ai_job`, `lead_ai_usage`).
  5. `0004_team_routing`: 5-strategy routing engine (`member_routing_profile`, `routing_policy`, `routing_decision`, `routing_job`).
  6. `0005_marketing_destination`: Public website integration (`marketing_destination`).
  7. `0006_workspace_ai_policy`: Tenant opt-in & policy gating (`workspace_ai_policy`, `workspace_ai_usage`).
  8. `0007_notifications_and_follow_ups`: Outbox and automation (`notification`, `notification_delivery`, `notification_preference`, `follow_up_task`, `follow_up_automation`).
  9. `0008_crm_and_analytics`: Advanced CRM entities (`company`, `contact`, `crm_note`, `crm_tag`, `lead_tag`, `custom_field_definition`, `lead_custom_field_value`, `crm_saved_view`).

---

## 4. Production Build & Application Startup

### Build Step
Compile the Next.js application with Turbopack optimizations:

```bash
npm run build
```

This compiles all dynamic API endpoints (`/api/*`), server-rendered dashboard routes (`/dashboard/*`), and pre-renders static marketing pages.

### Web Process Startup
Launch the Next.js production server:

```bash
npm start
```
By default, this binds to `0.0.0.0:3000`. Set `PORT=8080` if required by your hosting environment (e.g. AWS App Runner, Cloud Run, Heroku).

---

## 5. Background Worker Supervision

Growora relies on background workers for asynchronous queue processing:
1. **AI Worker**: Claims and processes pending AI lead analysis and explainable scoring jobs.
2. **Routing Worker**: Applies routing strategies (round-robin, least-loaded, skill, hybrid) to incoming leads.
3. **Notification Worker**: Dispatches transactional outbox emails and runs scheduled follow-up automation rules.

### Option A: Unified Worker (Recommended for Container/Single Dyno)
Runs all three background workers concurrently inside a single supervised Node.js process:

```bash
npm run worker
```

Supports continuous execution with graceful shutdown on `SIGTERM` / `SIGINT`.
To run in single-pass batch mode (e.g. inside a Kubernetes CronJob):
```bash
node --experimental-strip-types scripts/unified-worker.ts --once
```

### Option B: Dedicated Worker Processes
For decoupled or high-scale multi-container deployments:

```bash
# Process 1: AI Worker
npm run ai:worker

# Process 2: Routing Worker
npm run routing:worker

# Process 3: Notification & Follow-up Worker
npm run notifications:worker
```

---

## 6. Health Checks & Monitoring

A zero-leak health check endpoint is available at `/api/health`.

### Endpoints

- **`GET /api/health`**: Performs an active database roundtrip (`SELECT 1`).
  - Response `200 OK`:
    ```json
    {
      "status": "healthy",
      "database": "connected",
      "version": "1.0.0",
      "timestamp": "2026-11-30T10:00:00.000Z"
    }
    ```
  - Response `503 Service Unavailable` (when database connectivity is lost):
    ```json
    {
      "status": "unhealthy",
      "database": "disconnected",
      "timestamp": "2026-11-30T10:00:00.000Z"
    }
    ```
- **`HEAD /api/health`**: Lightweight ping returning `200` or `503` without a response body, optimal for load balancer probes (AWS Target Groups, GCP Health Checks, Cloudflare).

### Security Guarantee
The health check endpoint never exposes:
- Database hostnames, credentials, or connection strings.
- Internal table topology.
- Exception stack traces.

---

## 7. External Integrations Verification

### A. Gemini AI Live Verification
To verify Google Gemini connectivity with synthetic data before enabling it in production:

```bash
export GEMINI_API_KEY="your-api-key"
export GEMINI_MODEL="gemini-3.5-flash-lite"

node scripts/gemini-live-test.mjs
```

If the key is valid, the script executes a non-sensitive test prompt, confirms schema parsing, displays latency and token usage, and exits `0`. If unset, it cleanly reports that live validation is pending.

### B. SMTP Email Verification
Configure SMTP variables in environment:
```bash
export SMTP_HOST="smtp.sendgrid.net"
export SMTP_PORT="587"
export SMTP_USER="apikey"
export SMTP_PASSWORD="your-sendgrid-key"
export MAIL_FROM="Growora <notifications@growora.com>"
```
Trigger a password reset or team member invitation from the dashboard to verify live delivery.

---

## 8. Database Backup & Disaster Recovery

### Standard Backup Procedure (`pg_dump`)
Run a daily automated backup of the PostgreSQL database:

```bash
pg_dump \
  --format=custom \
  --no-owner \
  --no-privileges \
  --file="growora_backup_$(date +%Y%m%d_%H%M%S).dump" \
  "$DATABASE_URL"
```

### Restoration Procedure (`pg_restore`)
To restore into a clean disaster-recovery or staging database:

```bash
# 1. Restore schema and data
pg_restore \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  --dbname="$TARGET_DATABASE_URL" \
  growora_backup_YYYYMMDD_HHMMSS.dump

# 2. Run migration check to ensure journal parity
npm run db:migrate:prod
```

### Pre-Deployment Backup Precaution
Always take a snapshot or run `pg_dump` immediately prior to applying new database migrations.

---

## 9. Rollback & Upgrade Procedures

### Application Rollback
- Revert the container image or Git commit to the previous checkpoint tag (e.g. `refs/checkpoints/growora-phase11-complete`).
- Run `npm run build` and restart web/worker processes.
- Because migrations are additive, previous application versions remain compatible with newer schema columns.

### Zero-Downtime Deployment Sequence
1. Deploy database migrations: `npm run db:migrate:prod` (additive changes only; old app continues running).
2. Deploy new application web containers (`npm start`).
3. Deploy new worker processes (`npm run worker`).
4. Validate `/api/health` returns `200 OK`.
5. Drain and terminate old instances.
