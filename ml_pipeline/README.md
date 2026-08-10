# ML Pipeline — Shelf Image Reconciliation (Module 4B)

Demonstrates, end to end, a lightweight reconciliation pipeline:

```
image -> feature extraction -> model -> prediction -> confidence -> policy
-> reconciliation (declared vs observed) -> audit log
```

This is intentionally not production-grade computer vision — the goal is to
demonstrate the pipeline mechanics, not build a real shelf-recognition system.

## Dataset

See [`shelf_dataset/README.md`](shelf_dataset/README.md). In short: drop a
real dataset into `shelf_dataset/images/` + `shelf_dataset/labels/labels.csv`
and the pipeline will use it automatically. Today, that folder is empty, so
the pipeline generates and uses a small **synthetic, clearly-labelled demo
fixture** instead (`shelf_dataset/demo_fixture/`, auto-generated, gitignored).

**No claim is made that real shelf photography was processed.** Every summary
this pipeline writes includes a `dataset_is_real` flag so downstream
consumers (the dashboard, the LLM assistant) can tell the difference.

## Running it

```bash
pip install -r ml_pipeline/requirements.txt
python ml_pipeline/reconcile.py
```

This will, in order:

1. Detect the dataset (real if present, else generate the synthetic fixture).
2. Extract features from each training image (`features.py`).
3. Train a k-nearest-neighbors classifier (`train_model.py`) and save it to
   `outputs/model.joblib`.
4. Run predictions on each demo "scene" image (`predict.py`), producing a
   `{name, confidence}` pair per scene.
5. Split predictions into `accepted_predictions` (confidence ≥ `CONF_THRESHOLD`,
   currently `0.90`) and `uncertain_predictions` (below threshold).
6. Compare accepted predictions against the live inventory database
   (`server/data/inventory.db`) — the **declared truth** — to classify each
   scene as `VERIFIED`, `DISCREPANCY`, or `UNCERTAIN`.
7. Append one JSON line per event to `outputs/audit_log.jsonl` (append-only —
   every run adds to the trail, nothing is overwritten) and write the latest
   run's totals to `outputs/reconciliation_summary.json` (overwritten each
   run — this is the "current state" file the API/dashboard read).

The pipeline **never writes to the inventory database**. Reconciliation is a
read-only comparison; any discrepancy or uncertain observation is routed to a
human for manual verification, never auto-applied.

## Files

| File | Purpose |
|---|---|
| `dataset.py` | Detects real vs. synthetic dataset; generates the demo fixture. |
| `features.py` | Image loading + feature extraction (mean/std RGB). |
| `train_model.py` | Trains and saves a logistic regression classifier. |
| `predict.py` | Loads the model and predicts `{name, confidence}` for one image. |
| `reconcile.py` | Orchestrates the full pipeline; the script to actually run. |
| `outputs/` | Generated artifacts (gitignored except `.gitkeep`). |
