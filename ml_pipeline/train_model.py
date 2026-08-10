"""
Step 3 of the pipeline: model training.

Trains a lightweight scikit-learn classifier (k-nearest neighbors, which gives
a naturally graded confidence — agreement among neighbors — rather than a
linear model's sometimes overconfident extrapolation) on the detected dataset
(real if supplied, otherwise the synthetic demo fixture) and saves it to
outputs/model.joblib for predict.py / reconcile.py to load.
"""

import sys
from pathlib import Path

import joblib
import numpy as np
from sklearn.metrics import accuracy_score
from sklearn.model_selection import train_test_split
from sklearn.neighbors import KNeighborsClassifier

sys.path.insert(0, str(Path(__file__).resolve().parent))
from dataset import load_training_set  # noqa: E402
from features import extract_features_from_path  # noqa: E402

SCRIPT_DIR = Path(__file__).resolve().parent
OUTPUT_DIR = SCRIPT_DIR / "outputs"
MODEL_PATH = OUTPUT_DIR / "model.joblib"


def train() -> dict:
    image_paths, labels, is_real = load_training_set()
    features = np.stack([extract_features_from_path(path) for path in image_paths])

    unique_labels = sorted(set(labels))
    stratify = labels if all(labels.count(label) >= 2 for label in unique_labels) else None
    X_train, X_test, y_train, y_test = train_test_split(
        features, labels, test_size=0.25, random_state=42, stratify=stratify
    )

    model = KNeighborsClassifier(n_neighbors=5)
    model.fit(X_train, y_train)

    test_accuracy = float(accuracy_score(y_test, model.predict(X_test))) if len(X_test) else None

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, MODEL_PATH)

    return {
        "model_path": str(MODEL_PATH),
        "dataset_is_real": is_real,
        "training_samples": len(image_paths),
        "classes": sorted(model.classes_.tolist()),
        "held_out_accuracy": test_accuracy,
    }


if __name__ == "__main__":
    result = train()
    print(f"Dataset used:        {'REAL shelf_dataset' if result['dataset_is_real'] else 'synthetic demo fixture'}")
    print(f"Training samples:    {result['training_samples']}")
    print(f"Classes:             {', '.join(result['classes'])}")
    print(f"Held-out accuracy:   {result['held_out_accuracy']}")
    print(f"Saved model:         {result['model_path']}")
