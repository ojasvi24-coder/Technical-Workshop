"""
Module 4B — full ML reconciliation pipeline:

  image -> feature extraction -> model -> prediction -> confidence -> policy
  -> reconciliation (declared vs observed) -> audit log

Run with:
    python ml_pipeline/reconcile.py

Writes to ml_pipeline/outputs/:
  - predictions.json              structured predictions per scene, split into
                                   accepted_predictions / uncertain_predictions
  - reconciliation_summary.json   latest run's VERIFIED/DISCREPANCY/UNCERTAIN counts
                                   + per-event detail (overwritten each run — this is
                                   what the dashboard/assistant read as "current state")
  - audit_log.jsonl               one JSON line appended per event, every run
                                   (append-only audit trail, never rewritten)
"""

import json
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from dataset import load_scenes, real_dataset_available  # noqa: E402
from predict import load_model, predict  # noqa: E402
from train_model import MODEL_PATH, train  # noqa: E402

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent
DB_PATH = REPO_ROOT / "server" / "data" / "inventory.db"
OUTPUT_DIR = SCRIPT_DIR / "outputs"

# Documented confidence threshold policy (Module 4B):
#   confidence >= CONF_THRESHOLD -> accepted
#   confidence <  CONF_THRESHOLD -> uncertain (requires human review, never
#                                   treated as a confirmed fact)
CONF_THRESHOLD = 0.90


def load_declared_inventory() -> dict:
    """Declared truth: the inventory database, keyed by item name (case-insensitive)."""
    if not DB_PATH.exists():
        return {}

    connection = sqlite3.connect(DB_PATH)
    try:
        rows = connection.execute("SELECT name, quantity FROM inventory").fetchall()
    finally:
        connection.close()
    return {name.lower(): quantity for name, quantity in rows}


def run_predictions() -> list:
    if not MODEL_PATH.exists():
        train()
    model = load_model()

    scenes = load_scenes()
    predictions = []
    for scene_id, image_path in scenes:
        result = predict(image_path, model=model)
        predictions.append({"scene_id": scene_id, "name": result["name"], "confidence": result["confidence"]})
    return predictions


def classify(prediction: dict, declared: dict) -> dict:
    """Policy + reconciliation. Never mutates inventory — read-only comparison."""
    name = prediction["name"]
    confidence = prediction["confidence"]
    declared_quantity = declared.get(name.lower())

    if confidence < CONF_THRESHOLD:
        event_type = "UNCERTAIN"
        recommended_action = "Manual inventory verification (confidence below threshold)."
    elif declared_quantity is None or declared_quantity == 0:
        # Database says the item doesn't exist / has zero stock, but the model
        # observed it on the shelf with high confidence.
        event_type = "DISCREPANCY"
        recommended_action = "Manual inventory verification."
    else:
        event_type = "VERIFIED"
        recommended_action = "No action required."

    return {
        "scene_id": prediction["scene_id"],
        "item": name,
        "event_type": event_type,
        "confidence": round(confidence, 4),
        "declared_quantity": declared_quantity,
        "recommended_action": recommended_action,
    }


def write_audit_log(events: list) -> None:
    audit_path = OUTPUT_DIR / "audit_log.jsonl"
    now = datetime.now(timezone.utc).isoformat()
    with audit_path.open("a") as handle:
        for event in events:
            record = {
                "timestamp": now,
                "scene_id": event["scene_id"],
                "item": event["item"],
                "event_type": event["event_type"],
                "confidence": event["confidence"],
                "recommended_action": event["recommended_action"],
            }
            handle.write(json.dumps(record) + "\n")


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    is_real = real_dataset_available()
    predictions = run_predictions()

    accepted_predictions = [p for p in predictions if p["confidence"] >= CONF_THRESHOLD]
    uncertain_predictions = [p for p in predictions if p["confidence"] < CONF_THRESHOLD]

    predictions_path = OUTPUT_DIR / "predictions.json"
    predictions_path.write_text(
        json.dumps(
            {
                "generated_at": datetime.now(timezone.utc).isoformat(),
                "dataset_is_real": is_real,
                "threshold": CONF_THRESHOLD,
                "predictions": predictions,
                "accepted_predictions": accepted_predictions,
                "uncertain_predictions": uncertain_predictions,
            },
            indent=2,
        )
    )

    declared = load_declared_inventory()
    events = [classify(prediction, declared) for prediction in predictions]

    write_audit_log(events)

    counts = {
        "verified": sum(1 for e in events if e["event_type"] == "VERIFIED"),
        "discrepancy": sum(1 for e in events if e["event_type"] == "DISCREPANCY"),
        "uncertain": sum(1 for e in events if e["event_type"] == "UNCERTAIN"),
    }

    summary = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "scene_id": "shelf_reconciliation_run",
        "dataset_is_real": is_real,
        "threshold": CONF_THRESHOLD,
        "counts": counts,
        "events": events,
    }

    summary_path = OUTPUT_DIR / "reconciliation_summary.json"
    summary_path.write_text(json.dumps(summary, indent=2))

    print(f"Dataset used: {'REAL shelf_dataset' if is_real else 'synthetic demo fixture (not real shelf data)'}")
    print(f"Scenes processed: {len(predictions)}")
    for event in events:
        print(f"  [{event['event_type']:11s}] {event['item']:15s} confidence={event['confidence']:.3f} db_qty={event['declared_quantity']}")
    print()
    print(f"VERIFIED={counts['verified']}  DISCREPANCY={counts['discrepancy']}  UNCERTAIN={counts['uncertain']}")
    print()
    print("Wrote:")
    print(f"  {predictions_path}")
    print(f"  {summary_path}")
    print(f"  {OUTPUT_DIR / 'audit_log.jsonl'} (appended)")


if __name__ == "__main__":
    main()
