# Open Project Technical Workshop Checkoff

Every item below was implemented and verified in this repository (build run,
tests run, or manually exercised via curl / a real headless browser session).
See the completion report for exact commands and evidence.

## Module 1 — React

- [x] React application (`client/`, Vite + TypeScript + React 18)
- [x] Inventory component (`InventoryTable`, `InventoryRow`, `SummaryCards`)
- [x] Structured inventory objects (`{id, name, category, quantity, status}`)
- [x] `.map()` rendering (`InventoryTable.tsx` maps items → `InventoryRow`; no hard-coded rows)
- [x] Name
- [x] Category
- [x] Quantity
- [x] Status

## Module 2 — Backend & Databases

- [x] Node.js
- [x] Express
- [x] `GET /inventory` (`/api/inventory`)
- [x] `POST /inventory` (`/api/inventory`)
- [x] Inventory data contract (`server/src/types/inventory.ts`)
- [x] Persistent storage (SQLite via `better-sqlite3`, survives restart — verified)
- [x] CRUD (`GET/POST/PUT/DELETE /api/inventory[/:id]`)
- [x] Validation (name/category/quantity/status, both client and server)

## Module 3 — Frontend + Backend

- [x] React fetches inventory (`fetchInventory()` in `inventoryApi.ts`)
- [x] `useEffect` (`App.tsx`, loads on mount)
- [x] React state (`useState` for items/session/filters/sort)
- [x] POST form (`InventoryForm.tsx`)
- [x] Automatic UI updates (create/edit/delete update local state — verified live, no refresh)
- [x] Edit (`PUT /api/inventory/:id`, verified live)
- [x] Delete (`DELETE /api/inventory/:id`, with confirmation dialog, verified live)
- [x] Search (case-insensitive, live-updating, verified live)
- [x] Filtering (All/In Stock/Low Stock/Out of Stock, verified live)
- [x] Sorting (name/quantity/status, both directions)
- [x] Loading states (inventory load, insights load, submit/save/delete busy states)
- [x] Error handling (load failure with retry, form errors, assistant errors — all surfaced, never swallowed)

## Module 4 — Data Science

- [x] Python (`data_science/inventory_analysis.py`)
- [x] Pandas (reads SQLite via `pd.read_sql_query`)
- [x] Total inventory calculation (`totalItems`, `totalUnits`)
- [x] Category aggregation (`groupby('category')`)
- [x] Low-stock calculation (quantity 1–10)
- [x] Matplotlib visualization (`inventory_summary.png`, bar chart by category)
- [x] Run and verified: `python data_science/inventory_analysis.py` — real output committed to this checkoff run

## Module 4 — Machine Learning

- [x] Dataset handling (`ml_pipeline/dataset.py` — auto-detects real dataset at `shelf_dataset/images`+`labels/`, falls back to a clearly-labelled synthetic demo fixture; **no real shelf dataset was supplied to this repo**, documented in `ml_pipeline/shelf_dataset/README.md`)
- [x] Image loading (`features.py: load_image`)
- [x] Feature extraction (`features.py: extract_features` — mean/std RGB)
- [x] Model (`train_model.py` — k-nearest-neighbors, scikit-learn)
- [x] Predictions (`predict.py`, `outputs/predictions.json`)
- [x] Confidence (max class probability)
- [x] Threshold policy (`CONF_THRESHOLD = 0.90` in `reconcile.py`)
- [x] Accepted predictions (`outputs/predictions.json: accepted_predictions`)
- [x] Uncertain predictions (`outputs/predictions.json: uncertain_predictions`)
- [x] Reconciliation (VERIFIED / DISCREPANCY / UNCERTAIN, `reconcile.py: classify`)
- [x] Audit log (`outputs/audit_log.jsonl`, append-only, one JSON line per event)
- [x] Run and verified: `python ml_pipeline/reconcile.py` — produced one of each event type against the demo fixture

## Module 4 — LLM

- [x] Inventory assistant (`AssistantPanel.tsx` + `POST /api/assistant/ask`)
- [x] Inventory context (assembled server-side from the live DB + latest reconciliation run, `assistantService.ts: buildContext`)
- [x] Low-stock questions (verified: "Which hardware items are low stock?")
- [x] Category questions (verified: "How many categories exist in inventory?")
- [x] Discrepancy questions (verified: "Which items have discrepancies?")
- [x] Manual-review questions (verified: "How many items require manual review?")
- [x] Guardrails (system prompt forbids inventing data/mutating inventory; mock provider is rule-based and can only cite context)
- [x] No unauthorized mutations (assistant route has no write access to inventory at all)
- [x] Mock mode clearly labelled when `LLM_API_KEY` is unset (`provider: "mock"` in every response, shown in the UI)

## Module 4 — Dashboard Integration

- [x] Data-science metrics (`InsightsPanel.tsx`, "Declared Inventory" column)
- [x] ML metrics (`InsightsPanel.tsx`, "Observed Inventory" column)
- [x] Discrepancies (shown with a red/"bad" tone in the Observed column)
- [x] Manual review state (shown with a warn tone; also queryable via the assistant)
- [x] Declared vs observed inventory (explicit two-column layout with labels: "Declared Inventory (database state)" vs "Observed Inventory (shelf / ML state)")

## Module 5 — DevOps

- [x] Production frontend build (`npm run build --workspace client` — verified, `client/dist/`)
- [x] Backend build (`npm run build --workspace server` — verified, `server/dist/`)
- [x] Environment variables (`server/.env.example`, `client/.env.example`)
- [x] Health endpoint (`GET /health` → `{"status":"ok"}`, verified)
- [x] Frontend deployment configuration (`client/vercel.json`)
- [x] Backend deployment configuration (`render.yaml`, incl. persistent disk)
- [x] Production database strategy (SQLite + Render persistent disk via `DATABASE_PATH`; documented Postgres as the scale-up path)
- [x] CORS (`CLIENT_URL`-driven allowlist, verified allowed vs. disallowed origin behavior)
- [x] README deployment instructions
- [ ] Frontend deployment — **pending**: no deployment credentials available in this environment
- [ ] Backend deployment — **pending**: no deployment credentials available in this environment
- [x] Production verification — verified everything short of an actual public deploy: production build, compiled server boot, `/health`, and a custom `DATABASE_PATH` simulating a mounted disk all confirmed locally
