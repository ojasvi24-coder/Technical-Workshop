import type { InventoryItem, SortDirection, SortKey } from '../types/inventory';
import { InventoryRow } from './InventoryRow';

interface InventoryTableProps {
  items: InventoryItem[];
  canManage: boolean;
  sortKey: SortKey;
  sortDirection: SortDirection;
  onSortChange: (key: SortKey) => void;
  onEdit: (item: InventoryItem) => void;
  onDelete: (item: InventoryItem) => void;
  hasAnyInventory: boolean;
}

function SortButton({
  label,
  columnKey,
  sortKey,
  sortDirection,
  onSortChange
}: {
  label: string;
  columnKey: SortKey;
  sortKey: SortKey;
  sortDirection: SortDirection;
  onSortChange: (key: SortKey) => void;
}) {
  const isActive = sortKey === columnKey;
  return (
    <button type="button" className={`sort-button ${isActive ? 'active' : ''}`} onClick={() => onSortChange(columnKey)}>
      {label}
      {isActive ? <span aria-hidden="true">{sortDirection === 'asc' ? ' ▲' : ' ▼'}</span> : null}
    </button>
  );
}

export function InventoryTable({
  items,
  canManage,
  sortKey,
  sortDirection,
  onSortChange,
  onEdit,
  onDelete,
  hasAnyInventory
}: InventoryTableProps) {
  if (items.length === 0) {
    return (
      <div className="empty-state">
        <h3>{hasAnyInventory ? 'No inventory items match your current search.' : 'No inventory yet.'}</h3>
        <p>{hasAnyInventory ? 'Try a different keyword or status filter.' : 'Add your first item to get started.'}</p>
      </div>
    );
  }

  return (
    <div className="table-card">
      <table>
        <thead>
          <tr>
            <th>
              <SortButton label="Name" columnKey="name" sortKey={sortKey} sortDirection={sortDirection} onSortChange={onSortChange} />
            </th>
            <th>Category</th>
            <th>
              <SortButton
                label="Quantity"
                columnKey="quantity"
                sortKey={sortKey}
                sortDirection={sortDirection}
                onSortChange={onSortChange}
              />
            </th>
            <th>
              <SortButton
                label="Status"
                columnKey="status"
                sortKey={sortKey}
                sortDirection={sortDirection}
                onSortChange={onSortChange}
              />
            </th>
            {canManage ? <th>Actions</th> : null}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <InventoryRow key={item.id} item={item} canManage={canManage} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
