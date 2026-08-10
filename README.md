# Inventory Management Dashboard

A full-stack internal operations app built for the Open Project PM Onboarding
Technical Workshop (Modules 1–5): a React dashboard, an Express + SQLite API,
role-based auth, a Data Science/ML reconciliation pipeline, and an LLM
inventory assistant — wired together end to end and deployment-ready.

## What it does

- Browse, search, filter, and sort inventory (name, category, quantity, status).
- Admins can create, edit, and delete items; viewers can browse and ask the
  assistant questions but cannot mutate inventory (enforced server-side).
- All mutations update the UI immediately — no page refresh.
- A Python/Pandas job computes live inventory metrics + a chart.
- A Python/scikit-learn pipeline "observes" a shelf via a lightweight image
  classifier and reconciles what it sees against the database, flagging
  discrepancies and low-confidence observations for human review.
- A natural-language assistant answers inventory questions using only real
  data pulled from the database and the latest reconciliation run.

## Architecture

```
React (Vite)
   ↓  fetch (JWT bearer auth)
Express API
   ↓
SQLite (better-sqlite3, server/data/inventory.db)
   ↓
Data Science (Pandas/Matplotlib)  ─┐
ML Pipeline (scikit-learn)         ├─→ outputs consumed by /api/insights/*
                                    ┘
LLM Assistant (server/src/services/assistantService.ts)
   ↓  reads inventory + reconciliation context, never invents data
Deployment: Vercel (frontend) + Render (backend, persistent disk)
```

## Module mapping

| Module | Where |
|---|---|
| 1 — React | `client/src/components/*` render the `{id, name, category, quantity, status}` contract via `.map()`. No hard-coded rows. |
| 2 — Backend & DB | `server/src/routes/inventoryRoutes.ts`, `server/src/services/inventoryService.ts`, SQLite in `server/src/db/database.ts`. Full CRUD + validation. |
| 3 — Frontend+Backend | `client/src/App.tsx`: `useEffect`→fetch on mount, optimistic local-state updates after create/edit/delete, search+filter+sort, loading/error/empty states. |
| 4 — Data Science/ML/LLM | `data_science/`, `ml_pipeline/`, `server/src/services/assistantService.ts`, `client/src/components/InsightsPanel.tsx` + `AssistantPanel.tsx`. |
| 5 — DevOps | `client/vercel.json`, `render.yaml`, `GET /health`, CORS via `CLIENT_URL`, `.env.example` files. |

## Local setup

Requires Node 22+ and Python 3.10+.

```bash
npm install                # installs client + server workspaces
cp server/.env.example server/.env   # optional — sensible defaults work out of the box
npm run dev                 # runs server (:3001) and client (:5173) together
```

Open http://localhost:5173. The database is created and seeded automatically
on first run at `server/data/inventory.db`.

### Frontend only

```bash
npm run dev --workspace client   # http://localhost:5173
npm run build --workspace client # production build -> client/dist
```

### Backend only

```bash
npm run dev --workspace server    # http://localhost:3001, auto-reload
npm run build --workspace server  # compiles to server/dist
npm run start --workspace server  # runs the compiled build
```

### Database

SQLite via `better-sqlite3`. The file lives at `server/data/inventory.db`
(override with `DATABASE_PATH`) and survives server restarts. Schema and demo
seed data are created once, idempotently — restarting the server never
duplicates seed rows (it only seeds when the `inventory`/`users` tables are
empty).

Data contract (matches Modules 1–3 exactly, plus two additive convenience
fields):

```json
{
  "id": 1,
  "name": "Arduino Kit",
  "category": "Hardware",
  "quantity": 5,
  "status": "Available",
  "stockLevel": "low",
  "stockLevelLabel": "Low Stock",
  "createdAt": "...",
  "updatedAt": "..."
}
```

`status` is a user-editable lifecycle field (`Available` / `Unavailable` /
`Discontinued`). `stockLevel`/`stockLevelLabel` are server-derived from
`quantity` (>10 → in, 1–10 → low, 0 → out) so the client never re-implements
that threshold rule; this is what search/filter/sort operate on.

### API routes

| Route | Auth | Notes |
|---|---|---|
| `GET /health` | none | `{ "status": "ok" }` |
| `GET /api/inventory` | none | list all items |
| `GET /api/inventory/:id` | none | single item |
| `POST /api/inventory` | admin | validates name/category/quantity |
| `PUT /api/inventory/:id` | admin | full update |
| `DELETE /api/inventory/:id` | admin | 204 on success |
| `POST /api/auth/login` | none | returns `{ user, token }` |
| `GET /api/auth/me` | bearer token | current user |
| `GET /api/insights/data-science` | none | live Pandas-equivalent metrics |
| `GET /api/insights/reconciliation` | none | latest ML reconciliation run |
| `GET /api/insights/audit-log` | none | recent audit events |
| `POST /api/assistant/ask` | bearer token | `{ question }` → grounded answer |

## Data science

```bash
pip install -r data_science/requirements.txt
python data_science/inventory_analysis.py
```

Reads `server/data/inventory.db` directly with Pandas, computes total items,
per-category breakdown, and low-stock count, and writes to
`data_science/outputs/`: `inventory_summary.json`, `inventory_by_category.csv`,
and a Matplotlib bar chart `inventory_summary.png`. Nothing is hard-coded —
re-run it after changing inventory and the numbers update. The same numbers
are also served live at `GET /api/insights/data-science` for the dashboard.

## ML pipeline

```bash
pip install -r ml_pipeline/requirements.txt
python ml_pipeline/reconcile.py
```

Runs the full `image → feature extraction → model → prediction → confidence
→ policy → reconciliation → audit` pipeline (see `ml_pipeline/README.md` for
details). **No real shelf-image dataset is included in this repo** — drop one
into `ml_pipeline/shelf_dataset/images` + `labels/labels.csv` and the pipeline
will use it automatically. Until then, it runs against a small, clearly
labelled **synthetic demo fixture** it generates on first run, purely to
exercise the pipeline mechanics. Every output includes a `dataset_is_real`
flag so nothing pretends to be a real result. Confidence threshold is
`CONF_THRESHOLD = 0.90` (`ml_pipeline/reconcile.py`); results are written to
`ml_pipeline/outputs/` and surfaced on the dashboard's Insights panel. The
pipeline never writes to the inventory database — reconciliation is read-only,
and anything uncertain or discrepant is routed to a human, never auto-applied.

## LLM assistant

Configured via `server/.env` (`LLM_API_KEY`, `LLM_MODEL`). With no key set,
the assistant runs in a clearly-labelled **mock mode** — deterministic,
rule-based answers grounded in the same inventory + reconciliation context a
real model would receive, so the UI is fully usable without an API key. Set
`LLM_API_KEY` to call a real Claude model (`LLM_MODEL`, default
`claude-sonnet-5`) instead. In both modes, the assistant only ever sees
context assembled from the live database and the latest ML run — it cannot
invent records, cannot mutate inventory (no tools/write access), and is
instructed to treat low-confidence ML observations as unconfirmed.

## Authentication & roles

JWT-based (`server/src/services/authService.ts`), passwords hashed with
bcrypt, never returned by the API. Two roles:

- **Admin** — view, search, filter, add, edit, delete.
- **Viewer** — view, search, filter, ask the assistant. Cannot mutate
  inventory — enforced by `requireRole('admin')` server-side middleware, not
  just hidden buttons. A viewer's token calling `POST/PUT/DELETE /api/inventory`
  gets a `403`, confirmed by `server/src/index.test.ts`.

**Development-only demo credentials** (documented here deliberately — change
`ADMIN_PASSWORD`/`VIEWER_PASSWORD` for any real deployment):

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin123!` |
| Viewer | `viewer@example.com` | `Viewer123!` |

## Testing

```bash
npm run test --workspace server   # 18 tests: CRUD, validation, auth/roles, insights, assistant
npm run build                     # production build for both workspaces (fails the build on type errors)
python data_science/inventory_analysis.py   # exits non-zero if the DB is missing/unreadable
python ml_pipeline/reconcile.py             # exits non-zero on pipeline failure
```

Persistence and role-authorization were also verified manually: create an
item → restart the server → item still present; a viewer JWT is rejected
with `403` on every mutating route; the dashboard was driven end-to-end in a
real headless browser (create/search/filter/edit/delete, all updating the UI
without a refresh, zero console errors) and screenshotted at desktop and
mobile widths.

## Deployment

### Frontend — Vercel

- Project root: `client/`
- Build command: `npm run build` (from `client/vercel.json`)
- Output directory: `dist`
- Env var: `VITE_API_URL=https://<your-render-service>.onrender.com`

### Backend — Render

- `render.yaml` at the repo root defines the service (`rootDir: server`,
  build `npm install && npm run build`, start `npm run start`,
  `healthCheckPath: /health`).
- Attaches a **persistent disk** at `/data` and sets `DATABASE_PATH=/data/inventory.db`
  — Render's default filesystem is ephemeral and would silently lose the
  SQLite file on every deploy without this.
- Set `CLIENT_URL` to your deployed Vercel origin (comma-separate multiple
  origins if needed), and `AUTH_SECRET`/`ADMIN_PASSWORD`/`VIEWER_PASSWORD`/
  `LLM_API_KEY` as needed — none of these are committed to the repo.

### Status

Deployment configuration is complete and the production build has been
verified locally (`npm run build` succeeds for both workspaces; the compiled
server starts, passes `/health`, and persists data at a custom `DATABASE_PATH`
simulating a mounted disk). **No live deployment credentials were available
in this environment, so the app has not actually been deployed** — no public
URL is claimed. To deploy: push to a Git remote, then import the repo into
Vercel (root `client/`) and Render (`render.yaml` auto-detected), setting the
env vars above.

## Environment variables

`server/.env.example`:

```
PORT=3001
DATABASE_PATH=            # defaults to server/data/inventory.db
CLIENT_URL=http://localhost:5173
AUTH_SECRET=change-me-to-a-long-random-string
ADMIN_PASSWORD=Admin123!
VIEWER_PASSWORD=Viewer123!
LLM_API_KEY=
LLM_MODEL=claude-sonnet-5
```

`client/.env.example`:

```
VITE_API_URL=             # leave blank for same-origin/dev-proxy requests
```

## PM takeaways

- **Frontend/backend separation**: React never touches storage directly —
  every read/write crosses the `/api/*` contract, so either side can change
  implementation without breaking the other.
- **API contracts matter more than implementation**: the `{id, name,
  category, quantity, status}` shape stayed stable while storage moved from
  an in-memory array → JSON file → SQLite underneath it.
- **Data consistency**: `stockLevel` is computed once, server-side, from
  `quantity` — not duplicated logic in the client, which would drift.
- **Refetch vs. optimistic updates**: this app merges the mutation response
  straight into local state (cheaper than a refetch, and the server's
  response is the source of truth for the one row that changed).
- **Authentication vs. authorization**: logging in proves identity; the
  `requireRole('admin')` middleware is what actually blocks a viewer's
  `POST/PUT/DELETE` — the UI hiding buttons is just a courtesy, not security.
- **ML uncertainty needs a policy, not a guess**: a documented confidence
  threshold splits observations into "trust this" and "a human needs to
  look at this" — nothing gets auto-applied to inventory below that line.
- **LLM boundaries**: the assistant is an interaction layer over data that
  already exists; it never becomes the source of truth, and it cannot
  mutate anything even if asked to.
- **Local vs. production environments**: `DATABASE_PATH`, `CLIENT_URL`, and
  `VITE_API_URL` are the three knobs that change between a laptop and a real
  deployment — everything else stays the same code path.
- **Monitoring**: `GET /health` is the seam a load balancer or uptime check
  hooks into; it deliberately doesn't touch the database, so it reports
  process liveness independent of storage health.
