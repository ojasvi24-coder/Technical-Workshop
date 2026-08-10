"""
Module 4A — Data Science analysis of live inventory.

Reads the same SQLite database the Express API reads/writes
(server/data/inventory.db), computes summary metrics with Pandas, renders a
Matplotlib chart, and writes the following artifacts to data_science/outputs/:

  - inventory_summary.json   total items / units / low-stock / out-of-stock counts
  - inventory_by_category.csv  per-category item count + total quantity
  - inventory_summary.png    bar chart of item count by category

No metric here is hard-coded — everything is derived from whatever rows
currently exist in the database, so re-running this script after inventory
changes produces updated numbers.

Usage:
    python data_science/inventory_analysis.py
"""

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

import matplotlib

matplotlib.use("Agg")  # headless rendering — no display server required
import matplotlib.pyplot as plt
import pandas as pd

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent
DB_PATH = REPO_ROOT / "server" / "data" / "inventory.db"
OUTPUT_DIR = SCRIPT_DIR / "outputs"

LOW_STOCK_MAX = 10  # quantity 1-10 -> low stock, matches the Module 3 filter rule


def load_inventory_dataframe() -> pd.DataFrame:
    if not DB_PATH.exists():
        raise FileNotFoundError(
            f"No inventory database found at {DB_PATH}.\n"
            "Start the backend at least once (npm run dev --workspace server) "
            "so it can create and seed the database, then re-run this script."
        )

    connection = sqlite3.connect(DB_PATH)
    try:
        df = pd.read_sql_query("SELECT * FROM inventory", connection)
    finally:
        connection.close()
    return df


def compute_stock_level(quantity: int) -> str:
    if quantity <= 0:
        return "out"
    if quantity <= LOW_STOCK_MAX:
        return "low"
    return "in"


def analyze(df: pd.DataFrame) -> dict:
    df = df.copy()
    df["stockLevel"] = df["quantity"].apply(compute_stock_level)

    total_items = int(len(df))
    total_units = int(df["quantity"].sum())
    low_stock_count = int((df["stockLevel"] == "low").sum())
    out_of_stock_count = int((df["stockLevel"] == "out").sum())

    by_category = (
        df.groupby("category")
        .agg(itemCount=("id", "count"), totalQuantity=("quantity", "sum"))
        .reset_index()
        .sort_values("category")
    )

    summary = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "totalItems": total_items,
        "totalUnits": total_units,
        "lowStockCount": low_stock_count,
        "outOfStockCount": out_of_stock_count,
        "categoryCount": int(by_category.shape[0]),
        "byCategory": by_category.to_dict(orient="records"),
    }

    return summary, by_category


def render_chart(by_category: pd.DataFrame, output_path: Path) -> None:
    fig, ax = plt.subplots(figsize=(7, 4.5))
    ax.bar(by_category["category"], by_category["itemCount"], color="#2158d8")
    ax.set_title("Inventory Items by Category")
    ax.set_xlabel("Category")
    ax.set_ylabel("Item Count")
    ax.grid(axis="y", linestyle="--", alpha=0.4)
    fig.tight_layout()
    fig.savefig(output_path, dpi=150)
    plt.close(fig)


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    df = load_inventory_dataframe()
    summary, by_category = analyze(df)

    summary_path = OUTPUT_DIR / "inventory_summary.json"
    csv_path = OUTPUT_DIR / "inventory_by_category.csv"
    chart_path = OUTPUT_DIR / "inventory_summary.png"

    summary_path.write_text(json.dumps(summary, indent=2))
    by_category.to_csv(csv_path, index=False)
    render_chart(by_category, chart_path)

    print(f"Total items:        {summary['totalItems']}")
    print(f"Total units:        {summary['totalUnits']}")
    print(f"Low-stock items:    {summary['lowStockCount']}")
    print(f"Out-of-stock items: {summary['outOfStockCount']}")
    print(f"Categories:         {summary['categoryCount']}")
    print()
    print("Wrote:")
    print(f"  {summary_path}")
    print(f"  {csv_path}")
    print(f"  {chart_path}")


if __name__ == "__main__":
    main()
