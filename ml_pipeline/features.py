"""
Feature extraction — image -> feature vector.

Deliberately simple (this is a workshop pipeline, not production computer
vision): resize to a fixed size and compute per-channel mean + standard
deviation, giving a 6-dimensional feature vector. This is more than enough
signal to separate solid-color demo items, and the same function works
unchanged on real photos if a real dataset is supplied.
"""

import numpy as np
from PIL import Image

FEATURE_IMAGE_SIZE = (32, 32)


def load_image(path) -> Image.Image:
    """Step 1 of the pipeline: image loading."""
    return Image.open(path).convert("RGB")


def extract_features(image: Image.Image) -> np.ndarray:
    """Step 2 of the pipeline: feature extraction."""
    resized = image.resize(FEATURE_IMAGE_SIZE)
    pixels = np.asarray(resized, dtype=np.float32).reshape(-1, 3)
    means = pixels.mean(axis=0)
    stds = pixels.std(axis=0)
    return np.concatenate([means, stds])


def extract_features_from_path(path) -> np.ndarray:
    return extract_features(load_image(path))
