# Shelf Dataset

This is where the **real** workshop shelf-image dataset goes, if/when one is
supplied. The pipeline auto-detects it and prefers it over the synthetic demo
fixture (see below).

## Expected layout

```
shelf_dataset/
  images/
    scene_01.jpg
    scene_02.jpg
    ...
  labels/
    labels.csv        # columns: filename,label   (label = inventory item name)
```

`images/` and `labels/` currently exist but are empty placeholders — no real
dataset has been provided to this repository.

## What actually runs today

Because `images/` and `labels/` are empty, `ml_pipeline/reconcile.py` falls
back to a **clearly-labelled synthetic demo fixture** generated on demand at
`ml_pipeline/shelf_dataset/demo_fixture/`. That fixture exists only to prove
the pipeline mechanics (feature extraction → model → confidence → threshold →
reconciliation → audit log) end-to-end. It is not real shelf photography and
its "results" should not be treated as real inventory observations.

To use a real dataset:

1. Drop images into `images/` and a `labels.csv` into `labels/` following the
   layout above.
2. Re-run `python ml_pipeline/reconcile.py` — it will detect the real dataset
   automatically and use it instead of the synthetic fixture.
