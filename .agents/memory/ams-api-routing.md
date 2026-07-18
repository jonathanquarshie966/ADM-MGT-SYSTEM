---
name: AMS API routing & setBaseUrl pitfall
description: How the AMS frontend reaches the API server, and why setBaseUrl must NOT be called.
---

The Replit proxy routes `/api/*` → API server (port 8080) and `/` → AMS frontend (port 22206).

The OpenAPI spec has `servers: [{ url: /api }]`, so the generated hooks already produce full paths like `/api/auth/login`, `/api/applicants`, etc.

**Rule:** Do NOT call `setBaseUrl("/api")` in `use-auth.tsx` or anywhere in the AMS frontend. The generated hooks already include the `/api` prefix. Adding a base URL doubles it to `/api/api/...` and breaks every API call silently (all requests 404).

**Why:** `customFetch` in `lib/api-client-react/src/custom-fetch.ts` prepends `_baseUrl` to any path starting with `/`. Since generated paths start with `/api`, setting `_baseUrl = "/api"` produces `/api/api/auth/login`.

**How to apply:** If you ever need to point the frontend at an external API server (e.g. production deploy with a different domain), use `setBaseUrl("https://api.example.com")` — an absolute URL, not a relative path that would get doubled.
