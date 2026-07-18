# Admissions Management System (AMS)
**College of Nursing and Midwifery, Tanoso — 2026/2027 Admissions Cycle**

A full-stack web application managing the post-MOH-PIN-purchase admissions pipeline: interview scheduling → aptitude scoring → digital interview assessment → merit list → temporary admission.

---

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite 7, Tailwind CSS, shadcn/ui, Recharts, Wouter |
| Backend | Express 5 (Node.js) |
| Database | PostgreSQL + Drizzle ORM |
| Auth | JWT (jsonwebtoken) + bcryptjs |
| API Contract | OpenAPI 3.1 → generated React hooks (`@workspace/api-client-react`) + Zod schemas (`@workspace/api-zod`) |

---

## Project Structure

```
artifacts/
  api-server/   — Express REST API (port from $PORT env)
  ams/          — React + Vite frontend (preview path /)
lib/
  db/           — Drizzle schema + migrations
  api-spec/     — OpenAPI spec (openapi.yaml)
  api-client-react/ — Generated TanStack Query hooks
  api-zod/      — Generated Zod validation schemas
```

---

## Running Locally

Both services start via Replit workflows:
- **API Server**: `pnpm --filter @workspace/api-server run dev`
- **Frontend**: `pnpm --filter @workspace/ams run dev`

After schema changes, push to the DB:
```bash
pnpm --filter @workspace/db run push
```

After OpenAPI spec changes, regenerate client code:
```bash
pnpm --filter @workspace/api-spec run codegen
```

---

## Demo Credentials

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `admin123` |
| Interviewer A | `interviewer_a` | `admin123` |
| Interviewer B | `interviewer_b` | `admin123` |
| Interviewer C | `interviewer_c` | `admin123` |
| Applicant (portal) | `MOH001001` | `admin123` |

---

## Roles & Access

- **Admin** — full system access: all CRUD, schedules, score lock, merit list, SMS, audit trail
- **Interviewer A/B/C** — can only read & score their own assigned applicants; cannot see other interviewers' scores
- **Applicant** — read-only portal: current application status and interview schedule

---

## User Preferences

- Color theme: white + light green + dark green (`#1a5c2e` primary)
- Professional academic UI, no casual/playful elements
- All passwords hashed with `bcryptjs` (pure-JS, no native bindings)
