# Vulnerable Express Demo (local-only sample target)

> ⚠️ This app contains **intentional** application-security mistakes. It exists
> **only** so ForgeSec AI can demonstrate local, defensive scanning against a
> codebase you own. It is **not** an exploitation lab and must **never** be
> deployed or exposed to a network. SQLite + fake demo data only.

## Intentional issues (what ForgeSec should find)

| # | Location | Issue | Category |
|---|----------|-------|----------|
| 1 | `src/routes/invoices.js` `GET /api/invoices/:id` | Missing ownership check (IDOR) | ACCESS_CONTROL |
| 2 | `src/routes/admin.js` `GET /api/admin/users` | Admin route missing role middleware | ACCESS_CONTROL |
| 3 | `src/routes/projects.js` `POST /api/projects` | Trusts client-supplied `userId` (mass assignment) | BUSINESS_LOGIC |
| 4 | `src/routes/profile.js` `POST /api/profile` | No input validation | INPUT_VALIDATION |
| 5 | `src/routes/users.js` `GET /api/users/:id` | Response leaks `passwordHash` | DATA_EXPOSURE |
| 6 | `src/config.js` | Hardcoded `FAKE_DEMO_SECRET_DO_NOT_USE` | SECRETS |
| 7 | `src/config.js` | Weak JWT secret fallback | AUTHENTICATION |
| 8 | `src/app.js` | Broad CORS (`origin: '*'`, credentials) + no Helmet | CONFIGURATION |

`GET /api/projects/:id` is a **correct** example (it scopes by `req.user.id`) and
should NOT be flagged — it shows ForgeSec distinguishing safe from unsafe routes.

## Seed identities (password `password123`)

- `admin@demo.local` (ADMIN) — id `admin`
- `user_a@demo.local` (USER) — id `user_a`, owns invoice `inv_a`, project `proj_a`
- `user_b@demo.local` (USER) — id `user_b`, owns invoice `inv_b`, project `proj_b`

## Run standalone (optional)

```bash
npm install
npx prisma db push
npm run seed
npm start   # http://127.0.0.1:4500/health
```

ForgeSec's sandbox does all of the above automatically in an isolated copy.
