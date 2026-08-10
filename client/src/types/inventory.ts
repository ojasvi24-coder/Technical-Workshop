export type InventoryLifecycleStatus = 'Available' | 'Unavailable' | 'Discontinued';
export type StockLevel = 'in' | 'low' | 'out';

// Matches the server contract exactly: { id, name, category, quantity, status, ... }
// stockLevel/stockLevelLabel are additive convenience fields the API derives from
// quantity (see server/src/services/inventoryService.ts) so the client doesn't need
// to re-implement the in/low/out threshold rule.
export interface InventoryItem {
  id: number;
  name: string;
  category: string;
  quantity: number;
  status: InventoryLifecycleStatus;
  stockLevel: StockLevel;
  stockLevelLabel: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface InventoryFormState {
  name: string;
  category: string;
  quantity: string;
  status: InventoryLifecycleStatus;
}

export type StatusFilter = 'all' | StockLevel;
export type SortKey = 'name' | 'quantity' | 'status';
export type SortDirection = 'asc' | 'desc';

export interface AuthUser {
  id: number;
  email: string;
  role: 'admin' | 'viewer';
}

export interface AuthPayload {
  user: AuthUser;
  token: string;
}

export interface CategorySummary {
  category: string;
  itemCount: number;
  totalQuantity: number;
}

export interface DataScienceInsights {
  totalItems: number;
  totalUnits: number;
  lowStock: number;
  outOfStock: number;
  categoryCount: number;
  byCategory: CategorySummary[];
}

export interface ReconciliationEvent {
  timestamp: string;
  scene_id: string;
  item: string;
  event_type: 'VERIFIED' | 'DISCREPANCY' | 'UNCERTAIN';
  confidence: number;
  recommended_action: string;
}

export interface ReconciliationSummary {
  available: boolean;
  message?: string;
  generated_at?: string;
  threshold?: number;
  scene_id?: string;
  counts?: { verified: number; discrepancy: number; uncertain: number };
  events?: ReconciliationEvent[];
}

export interface AssistantAnswer {
  answer: string;
  provider: 'mock' | 'anthropic';
  contextItemCount: number;
}
