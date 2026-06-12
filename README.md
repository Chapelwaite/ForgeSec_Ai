# ForgeSec AI

**Autonomous AppSec validation for developers.**

ForgeSec AI is an authorized, defensive Application Security engineering platform.
It imports your own codebase (sample target, ZIP upload, or a GitHub repo), detects
the stack, maps routes / controllers / middleware and data models, runs safe static
analysis (SAST), runs **safe** local dynamic validation in an isolated sandbox
(DAST + IAST‑lite), detects broken access control and insecure patterns, generates
regression tests, proposes code patches, ranks the **weakest security area** to fix
first, and exports developer‑focused **PDF / JSON / SARIF / CSV** reports.

> It behaves like a junior AppSec engineer that you point at a codebase you own.

![screenshot placeholder](screenshots/.gitkeep)
<!-- Add screenshots to /screenshots and reference them here. -->

---

## ⚠️ Defensive‑only / legal disclaimer

ForgeSec AI is strictly for **defensive** security testing of applications you **own**
or are **explicitly authorized** to test. It deliberately does **not** implement real
exploit payloads, malware, credential stealing, public‑target scanning, DoS,
brute‑force, password spraying, authentication bypass, destructive tests, data
exfiltration, exploit chaining, or attacks against third‑party sites.

Allowed targets are **local**, **uploaded**, **user‑connected GitHub repos**, or assets
the user explicitly marks as authorized. Dynamic validation runs only against the
bundled, locally‑owned sample target (or supported projects you opt in), in an isolated
sandbox, at low volume, with masked secrets and no destructive payloads.

---

## What it does

1. **Import** a project (bundled sample, ZIP, or GitHub URL) and index its files.
2. **Detect the stack** (Express / Prisma / React‑Vite / Next, package manager, test framework).
3. **Map routes** — method, path, middleware, handler, and auth / role / ownership *evidence*.
4. **Map data models** — fields, relations, sensitive fields, ownership fields.
5. **Static analysis (SAST)** — hardcoded secrets, weak JWT fallback, eval / unsafe SQL,
   missing validation, sensitive response leakage, CORS / Helmet / cookie misconfig, deps.
6. **Safe dynamic validation (DAST / IAST‑lite)** — spins up the sample target in a sandbox,
   logs in as test users, and proves IDOR / broken access control / data exposure with
   **runtime traces** (key names only — never secrets or bodies).
7. **Finding engine** — normalizes, fingerprints, and de‑duplicates findings; preserves triage.
8. **Risk scoring** — 0–100 score, severity‑weighted, with a **weakest‑area** breakdown.
9. **Test generation** — runnable Jest + Supertest regression tests for the top findings.
10. **Patch suggestions** — before/after + unified diff + explanation (never auto‑applied).
11. **Reports** — PDF, JSON, SARIF v2.1.0, CSV.

---

## Why it's useful

Most scanners give you a wall of findings. ForgeSec AI maps your app, *proves* the most
important access‑control bugs locally and safely, tells you **what to fix first**, and
hands you the regression test and the patch to do it — a developer‑first workflow.

---

## Tech stack

**Frontend:** React, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide, Monaco
Editor (code / diff viewer), custom toast system.

**Backend:** Node.js, Express, PostgreSQL, Prisma ORM, JWT auth, bcrypt, Zod validation,
Multer (ZIP uploads), BullMQ + Redis (job queue), `simple-git` + Octokit (GitHub), Acorn
(JS AST analysis), PDFKit (reports), SARIF export.

**Infra:** Docker Compose (PostgreSQL + Redis), local sandbox workspace, `.env.example`, MIT license.

---

## Architecture (text diagram)

```
                       ┌──────────────────────────────────────────────┐
   Browser (React) ──► │  Express API  (JWT auth · workspace tenancy)  │
                       │  routes → controllers → services             │
                       └───────────────┬──────────────────────────────┘
                                       │ enqueue (BullMQ / Redis)
                                       ▼
                         ┌─────────────────────────────┐
                         │  Worker (scan / import /     │
                         │  report processors)          │
                         └──────────────┬──────────────┘
        ┌───────────────┬──────────────┼───────────────┬───────────────┐
        ▼               ▼              ▼                ▼               ▼
   Stack detect    Route/Model     SAST + Secrets   Sandbox (safe   Finding engine
                   mapping (AST)    + Deps + Config  DAST / IAST)    → risk scoring
                                                                          │
                                       PostgreSQL  ◄───────────── persists every step
                                                                          │
                                            Reports (PDF · JSON · SARIF · CSV)
```

---

## Folder structure

```
ForgeSec_Ai/
├─ docker-compose.yml          # PostgreSQL + Redis
├─ sample-targets/
│  └─ vulnerable-express-demo/ # local-only intentionally-vulnerable demo app (SQLite)
├─ server/                     # Express API + worker + scanners
│  ├─ prisma/                  # schema.prisma + seed.js
│  └─ src/
│     ├─ config/ middleware/ routes/ controllers/ services/
│     ├─ scanners/             # AST + heuristic detectors
│     ├─ sandbox/              # safe sample-target runner + authz/DAST runners
│     ├─ workers/              # scan / import / report job processors
│     └─ utils/ validators/ docs/
└─ client/                     # React + Vite + Tailwind dashboard
   └─ src/ (api · context · hooks · components · pages · utils)
```

---

## Prerequisites

- Node.js 18+ and npm
- Docker (for PostgreSQL + Redis) — or your own Postgres + Redis
- ~Optional: nothing else; the sample target uses SQLite inside the sandbox.

---

## Installation

```bash
# 1) Start infrastructure (PostgreSQL + Redis)
docker compose up -d

# 2) Backend
cd server
cp .env.example .env
npm install
npx prisma migrate dev --name init   # or: npx prisma db push
npx prisma db seed                    # demo workspace + imported sample + a real scan

# 3) Frontend
cd ../client
cp .env.example .env
npm install
```

## Environment variables

`server/.env` (see `server/.env.example`):

| Var | Default | Purpose |
|-----|---------|---------|
| `DATABASE_URL` | postgres@localhost | Postgres connection |
| `REDIS_URL` | redis://localhost:6379 | Queue connection |
| `JWT_SECRET` | change_this_secret | JWT signing secret |
| `JWT_EXPIRES_IN` | 7d | Token lifetime |
| `PORT` | 5000 | API port |
| `CLIENT_URL` | http://localhost:5173 | CORS origin |
| `STORAGE_DIR` | ./storage | Uploads / repos / sandboxes / reports |
| `MAX_UPLOAD_MB` | 50 | ZIP upload cap |
| `SAFE_MODE` | true | Defensive default |
| `ALLOW_SANDBOX_EXECUTION` | true | Allow local dynamic validation |
| `INLINE_WORKER` | false | Run jobs in the API process (no separate worker / Redis) |

`client/.env`: `VITE_API_URL="http://localhost:5000/api"`

## Running

```bash
# Terminal 1 — API
cd server && npm run dev

# Terminal 2 — Worker (skip if INLINE_WORKER=true)
cd server && npm run worker

# Terminal 3 — Frontend
cd client && npm run dev      # http://localhost:5173
```

> No Redis? Set `INLINE_WORKER=true` in `server/.env` and skip the worker — scan/import/report
> jobs run inside the API process. Great for a quick local demo.

## Demo login

```
email:    demo@forgesec.dev
password: password123
```

The seed imports the bundled sample target and runs a **real** static scan, so after
seeding you'll already see findings, route maps, data models, generated tests, patch
suggestions and reports.

## Import the sample target & run your first scan

1. Log in → **Projects** → **Import project** → choose **Sample target** → import.
2. On the import summary click **Start first scan** (FULL).
3. Watch the scan progress live, then open **Findings** / the project's **Route Map**,
   **Test Lab**, **Patch Center**, and generate a **Report**.

To see the **safe dynamic** (IDOR / broken‑access‑control) proof, enable
*Allow sandbox execution* in **Settings** and run a **FULL** or **AUTHZ** scan; ForgeSec
spins up the sample target locally and verifies the bugs with runtime evidence.

---

## Safety model

- Targets must be local, uploaded, GitHub‑connected by you, or explicitly authorized.
- Multi‑tenant: every row is workspace‑scoped and the backend never trusts a client `workspaceId`.
- Sandbox installs deps with `--ignore-scripts`, runs only an allow‑listed set of commands
  (`npm`/`npx`/`node`), uses an ephemeral SQLite DB, low request volume, and hard timeouts.
- Secrets are **masked** everywhere (only first/last few chars are ever stored or shown).
- Dynamic validation uses generated demo accounts and **non‑destructive** checks only.
- Patch suggestions are **never** auto‑applied to your repo.

---

## Supported stacks

| Stack | Support |
|-------|---------|
| JavaScript / Express | ✅ Deep (route + AST analysis, SAST, dynamic for sample) |
| Prisma | ✅ Deep (model mapping, sensitive/ownership fields) |
| React / Vite | ✅ Detected |
| Next.js / NestJS / Sequelize / Mongoose | ⚠️ Detected, shallow analysis |
| Laravel / Django | ⚠️ Detected only |

---

## Limitations (honest)

- Full deep support in v1 is **JavaScript / Express / Prisma**. Other stacks are detected
  but not deeply scanned.
- Sandbox dynamic execution is **safe‑mode limited** and, in v1, runs against the bundled
  sample target (best‑effort for other projects).
- Findings are **heuristic** and require developer review.
- Patch suggestions are guidance, not automatically applied.
- This is **defensive education / portfolio software**, not a certified commercial scanner.

---

## Future improvements

GitHub Pull‑Request creation · GitHub Checks / CI mode · team comments on findings ·
Slack/Telegram alerts · deeper TypeScript route tracing · Laravel/Django deep support ·
OpenAPI import · Playwright workflow recorder · taint analysis · CVE database · SBOM.

---

## CV bullet

> Built **ForgeSec AI**, an autonomous AppSec engineering platform that imports
> repositories, maps routes and data models, runs safe local sandbox validation, performs
> SAST/DAST/IAST‑lite analysis, detects broken access control and insecure patterns,
> generates regression tests, suggests code patches, ranks weakest security areas, and
> exports PDF/SARIF developer reports. (React, Vite, Tailwind, Express, PostgreSQL,
> Prisma, Redis/BullMQ, Docker.)

## License

MIT — see [LICENSE](LICENSE).
