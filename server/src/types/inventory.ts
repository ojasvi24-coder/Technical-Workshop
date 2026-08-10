export type InventoryLifecycleStatus = 'Available' | 'Unavailable' | 'Discontinued';

export type InventoryStockLevel = 'in' | 'low' | 'out';

// The canonical Module 1-3 data contract shared by client and server:
// { id, name, category, quantity, status, createdAt, updatedAt }
//
// `status` is a user-editable lifecycle field (Available / Unavailable / Discontinued).
// `stockLevel` / `stockLevelLabel` are server-derived convenience fields computed purely
// from `quantity` (quantity > 10 -> in, 1-10 -> low, 0 -> out). They are additive and do
// not replace any contract field, but they save the client from re-implementing the
// threshold rule used for filtering.
export interface InventoryItem {
  id: number;
  name: string;
  category: string;
  quantity: number;
  status: InventoryLifecycleStatus;
  stockLevel: InventoryStockLevel;
  stockLevelLabel: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateInventoryItemInput {
  name: string;
  category: string;
  quantity: number;
  status?: InventoryLifecycleStatus;
}

export type UpdateInventoryItemInput = CreateInventoryItemInput;
