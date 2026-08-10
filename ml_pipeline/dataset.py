"""
Dataset handling for Module 4B.

Looks for a real shelf-image dataset at shelf_dataset/images + shelf_dataset/labels
first. If none is present (the default state of this repo — see
shelf_dataset/README.md), generates and uses a small, clearly-labelled SYNTHETIC
demo fixture so the rest of the pipeline (feature extraction, model, confidence,
reconciliation, audit log) can be exercised end-to-end without fabricating claims
about real data.
"""

import csv
import random
from pathlib import Path

from PIL import Image

SCRIPT_DIR = Path(__file__).resolve().parent
REAL_IMAGES_DIR = SCRIPT_DIR / "shelf_dataset" / "images"
REAL_LABELS_CSV = SCRIPT_DIR / "shelf_dataset" / "labels" / "labels.csv"

DEMO_FIXTURE_DIR = SCRIPT_DIR / "shelf_dataset" / "demo_fixture"
DEMO_TRAIN_DIR = DEMO_FIXTURE_DIR / "train"
DEMO_SCENES_DIR = DEMO_FIXTURE_DIR / "scenes"

# Demo classes are named after real seeded inventory items so reconciliation
# against the live database (server/data/inventory.db) is meaningful.
CLASS_COLORS = {
    "Arduino Kit": (60, 140, 90),      # green-ish PCB
    "Laptop": (70, 70, 80),            # dark grey/black
    "Monitor": (30, 30, 30),           # near-black bezel
    "Keyboard": (210, 210, 210),       # light grey
    "Slack Seats": (240, 90, 60),      # orange (Slack brand-ish)
}

RANDOM_SEED = 42
IMAGE_SIZE = 32
SAMPLES_PER_CLASS = 24


def _make_image(base_color, noise, size=IMAGE_SIZE, rng=None) -> Image.Image:
    rng = rng or random.Random()
    pixels = []
    for _ in range(size * size):
        r = max(0, min(255, base_color[0] + rng.randint(-noise, noise)))
        g = max(0, min(255, base_color[1] + rng.randint(-noise, noise)))
        b = max(0, min(255, base_color[2] + rng.randint(-noise, noise)))
        pixels.append((r, g, b))
    image = Image.new("RGB", (size, size))
    image.putdata(pixels)
    return image


def real_dataset_available() -> bool:
    return (
        REAL_IMAGES_DIR.exists()
        and REAL_LABELS_CSV.exists()
        and any(REAL_IMAGES_DIR.iterdir())
        and REAL_LABELS_CSV.stat().st_size > 0
    )


def _generate_demo_fixture() -> None:
    """Create the synthetic training set + demo scenes deterministically (fixed seed)."""
    rng = random.Random(RANDOM_SEED)

    DEMO_TRAIN_DIR.mkdir(parents=True, exist_ok=True)
    DEMO_SCENES_DIR.mkdir(parents=True, exist_ok=True)

    labels_path = DEMO_TRAIN_DIR / "labels.csv"
    with labels_path.open("w", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(["filename", "label"])
        for label, color in CLASS_COLORS.items():
            slug = label.lower().replace(" ", "_")
            for i in range(SAMPLES_PER_CLASS):
                image = _make_image(color, noise=18, rng=rng)
                filename = f"{slug}_{i:02d}.png"
                image.save(DEMO_TRAIN_DIR / filename)
                writer.writerow([filename, label])

    # Three hand-designed demo scenes exercising the three reconciliation outcomes:
    #   scene_01 -> clean "Arduino Kit" photo      -> high confidence, in DB with stock -> VERIFIED
    #   scene_02 -> clean "Slack Seats" photo      -> high confidence, DB quantity is 0  -> DISCREPANCY
    #   scene_03 -> blended/ambiguous colors       -> low confidence                     -> UNCERTAIN
    scene_01 = _make_image(CLASS_COLORS["Arduino Kit"], noise=10, rng=rng)
    scene_01.save(DEMO_SCENES_DIR / "scene_01_arduino_kit.png")

    scene_02 = _make_image(CLASS_COLORS["Slack Seats"], noise=10, rng=rng)
    scene_02.save(DEMO_SCENES_DIR / "scene_02_slack_seats.png")

    # Keyboard/Slack Seats midpoint is verified equidistant from both classes'
    # cluster centers and comfortably far (>70) from every other class, so with
    # training-level noise the k-nearest-neighbor vote splits close to 50/50 —
    # a genuinely ambiguous scene rather than an accidental clear match.
    blend = tuple(
        (CLASS_COLORS["Keyboard"][i] + CLASS_COLORS["Slack Seats"][i]) // 2 for i in range(3)
    )
    scene_03 = _make_image(blend, noise=18, rng=rng)
    scene_03.save(DEMO_SCENES_DIR / "scene_03_ambiguous.png")

    readme = DEMO_FIXTURE_DIR / "README.md"
    readme.write_text(
        "# SYNTHETIC DEMO FIXTURE — NOT REAL SHELF DATA\n\n"
        "Generated automatically by ml_pipeline/dataset.py because no real dataset "
        "was found in shelf_dataset/images + shelf_dataset/labels.\n\n"
        "These are solid-color placeholder images used only to exercise the ML "
        "pipeline mechanics (feature extraction, model training, confidence, "
        "reconciliation, audit logging). They are not shelf photography and any "
        "'reconciliation' result derived from them is a pipeline demonstration, "
        "not a real inventory observation.\n"
    )


def load_training_set():
    """Returns (image_paths: list[Path], labels: list[str], is_real: bool)."""
    if real_dataset_available():
        image_paths, labels = [], []
        with REAL_LABELS_CSV.open() as handle:
            reader = csv.DictReader(handle)
            for row in reader:
                image_paths.append(REAL_IMAGES_DIR / row["filename"])
                labels.append(row["label"])
        return image_paths, labels, True

    if not (DEMO_TRAIN_DIR / "labels.csv").exists():
        _generate_demo_fixture()

    image_paths, labels = [], []
    with (DEMO_TRAIN_DIR / "labels.csv").open() as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            image_paths.append(DEMO_TRAIN_DIR / row["filename"])
            labels.append(row["label"])
    return image_paths, labels, False


def load_scenes():
    """Returns list of (scene_id: str, image_path: Path). Uses real scenes if the
    real dataset defines them; otherwise the synthetic demo scenes."""
    if real_dataset_available():
        # In a real dataset, every labelled image can double as a "scene" to
        # reconcile against inventory.
        image_paths, labels, _ = load_training_set()
        return [(path.stem, path) for path in image_paths]

    if not DEMO_SCENES_DIR.exists() or not any(DEMO_SCENES_DIR.iterdir()):
        _generate_demo_fixture()

    return sorted((path.stem, path) for path in DEMO_SCENES_DIR.glob("*.png"))
