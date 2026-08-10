"""
Steps 4-5 of the pipeline: prediction + confidence.

Loads the trained model and, given an image, returns the predicted item name
plus a confidence proxy (the model's own max class probability).
"""

import sys
from pathlib import Path

import joblib

sys.path.insert(0, str(Path(__file__).resolve().parent))
from features import extract_features_from_path  # noqa: E402

SCRIPT_DIR = Path(__file__).resolve().parent
MODEL_PATH = SCRIPT_DIR / "outputs" / "model.joblib"


def load_model():
    if not MODEL_PATH.exists():
        raise FileNotFoundError(f"No trained model at {MODEL_PATH}. Run train_model.py first.")
    return joblib.load(MODEL_PATH)


def predict(image_path, model=None) -> dict:
    model = model or load_model()
    features = extract_features_from_path(image_path).reshape(1, -1)
    probabilities = model.predict_proba(features)[0]
    classes = model.classes_

    best_index = int(probabilities.argmax())
    return {
        "name": str(classes[best_index]),
        "confidence": float(probabilities[best_index]),
        "all_probabilities": {str(c): float(p) for c, p in zip(classes, probabilities)},
    }


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python predict.py <image_path>")
        sys.exit(1)

    result = predict(sys.argv[1])
    print(f"Predicted: {result['name']} (confidence {result['confidence']:.3f})")
