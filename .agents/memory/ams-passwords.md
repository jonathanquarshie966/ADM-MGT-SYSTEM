---
name: AMS demo password hashing
description: bcryptjs version and how demo passwords are seeded.
---

The workspace has bcryptjs@3.0.3 (not 2.4.3). Hashes must be generated with the installed version to be verifiable by the API server.

Demo password "admin123" bcrypt hash (cost 10, $2b$ prefix):
`$2b$10$.gOpQ1QaBLSKVPwkf5ZuoOvd3XKdrwPV03cjYjxDYJtj.lKt7I6Om`

To regenerate:
```
node -e "const b=require('/home/runner/workspace/node_modules/.pnpm/bcryptjs@3.0.3/node_modules/bcryptjs'); console.log(b.hashSync('admin123',10));"
```

All demo users (admin, interviewer_a/b/c, MOH001001–MOH001005) use this same hash ("admin123").

**Why:** The original seeding used a hardcoded $2a$ hash that was not the actual bcrypt of "admin123", causing all logins to fail with "Invalid credentials".
