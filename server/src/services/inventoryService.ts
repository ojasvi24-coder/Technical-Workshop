import { db } from '../db/database.js';
import type {
  CreateInventoryItemInput,
  InventoryItem,
  InventoryStockLevel,
  UpdateInventoryItemInput
} from '../types/inventory.js';

interface InventoryRow {
  id: number;
  name: string;
  category: string;
  quantity: number;
  status: string;
  createdAt: string;
  updatedAt: string;
}

const STOCK_LEVEL_LABELS: Record<InventoryStockLevel, string> = {
  in: 'In Stock',
  low: 'Low Stock',
  out: 'Out of Stock'
};

export function computeStockLevel(quantity: number): InventoryStockLevel {
  if (quantity <= 0) return 'out';
  if (quantity <= 10) return 'low';
  return 'in';
}

function toInventoryItem(row: InventoryRow): InventoryItem {
  const stockLevel = computeStockLevel(row.quantity);
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    quantity: row.quantity,
    status: row.status as InventoryItem['status'],
    stockLevel,
    stockLevelLabel: STOCK_LEVEL_LABELS[stockLevel],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

export class InventoryService {
  getAll(): InventoryItem[] {
    const rows = db.prepare('SELECT * FROM inventory ORDER BY name COLLATE NOCASE').all() as InventoryRow[];
    return rows.map(toInventoryItem);
  }

  getById(id: number): InventoryItem | undefined {
    const row = db.prepare('SELECT * FROM inventory WHERE id = ?').get(id) as InventoryRow | undefined;
    return row ? toInventoryItem(row) : undefined;
  }

  create(input: CreateInventoryItemInput): InventoryItem {
    const now = new Date().toISOString();
    const result = db
      .prepare(
        `INSERT INTO inventory (name, category, quantity, status, createdAt, updatedAt)
         VALUES (@name, @category, @quantity, @status, @createdAt, @updatedAt)`
      )
      .run({
        name: input.name.trim(),
        category: input.category.trim(),
        quantity: input.quantity,
        status: input.status ?? 'Available',
        createdAt: now,
        updatedAt: now
      });

    return this.getById(Number(result.lastInsertRowid))!;
  }

  update(id: number, input: UpdateInventoryItemInput): InventoryItem | undefined {
    const existing = this.getById(id);
    if (!existing) {
      return undefined;
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE inventory SET name = @name, category = @category, quantity = @quantity, status = @status, updatedAt = @updatedAt
       WHERE id = @id`
    ).run({
      id,
      name: input.name.trim(),
      category: input.category.trim(),
      quantity: input.quantity,
      status: input.status ?? existing.status,
      updatedAt: now
    });

    return this.getById(id);
  }

  delete(id: number): boolean {
    const result = db.prepare('DELETE FROM inventory WHERE id = ?').run(id);
    return result.changes > 0;
  }

  getInsightsSummary() {
    const items = this.getAll();
    const totalItems = items.length;
    const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);
    const lowStock = items.filter((item) => item.stockLevel === 'low').length;
    const outOfStock = items.filter((item) => item.stockLevel === 'out').length;

    const byCategory = new Map<string, { category: string; itemCount: number; totalQuantity: number }>();
    for (const item of items) {
      const entry = byCategory.get(item.category) ?? { category: item.category, itemCount: 0, totalQuantity: 0 };
      entry.itemCount += 1;
      entry.totalQuantity += item.quantity;
      byCategory.set(item.category, entry);
    }

    return {
      totalItems,
      totalUnits,
      lowStock,
      outOfStock,
      categoryCount: byCategory.size,
      byCategory: Array.from(byCategory.values()).sort((a, b) => a.category.localeCompare(b.category))
    };
  }
}

export const inventoryService = new InventoryService();
