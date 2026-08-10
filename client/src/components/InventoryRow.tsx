import type { InventoryItem } from '../types/inventory';

interface InventoryRowProps {
  item: InventoryItem;
  canManage: boolean;
  onEdit: (item: InventoryItem) => void;
  onDelete: (item: InventoryItem) => void;
}

const STATUS_TONE: Record<InventoryItem['status'], string> = {
  Available: 'status-available',
  Unavailable: 'status-unavailable',
  Discontinued: 'status-discontinued'
};

const STOCK_TONE: Record<InventoryItem['stockLevel'], string> = {
  in: 'stock-in',
  low: 'stock-low',
  out: 'stock-out'
};

export function InventoryRow({ item, canManage, onEdit, onDelete }: InventoryRowProps) {
  return (
    <tr>
      <td data-label="Name">
        <span className="cell-primary">{item.name}</span>
      </td>
      <td data-label="Category">
        <span className="pill">{item.category}</span>
      </td>
      <td data-label="Quantity">
        <span className={`stock-badge ${STOCK_TONE[item.stockLevel]}`}>
          {item.quantity} · {item.stockLevelLabel}
        </span>
      </td>
      <td data-label="Status">
        <span className={`status-badge ${STATUS_TONE[item.status]}`}>{item.status}</span>
      </td>
      {canManage ? (
        <td data-label="Actions">
          <div className="action-group">
            <button type="button" className="secondary" onClick={() => onEdit(item)}>
              Edit
            </button>
            <button type="button" className="danger" onClick={() => onDelete(item)}>
              Delete
            </button>
          </div>
        </td>
      ) : null}
    </tr>
  );
}
