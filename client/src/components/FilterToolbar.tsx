import type { SortDirection, SortKey, StatusFilter } from '../types/inventory';

interface FilterToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (value: StatusFilter) => void;
  sortKey: SortKey;
  sortDirection: SortDirection;
  onSortChange: (key: SortKey, direction: SortDirection) => void;
  resultCount: number;
}

export function FilterToolbar({
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  sortKey,
  sortDirection,
  onSortChange,
  resultCount
}: FilterToolbarProps) {
  return (
    <div className="toolbar">
      <label className="search-field">
        <span className="sr-only">Search inventory by name</span>
        <input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search inventory by name..."
          type="search"
        />
      </label>
      <label className="filter-field">
        <span className="sr-only">Filter by stock status</span>
        <select value={statusFilter} onChange={(event) => onStatusFilterChange(event.target.value as StatusFilter)}>
          <option value="all">All status</option>
          <option value="in">In Stock</option>
          <option value="low">Low Stock</option>
          <option value="out">Out of Stock</option>
        </select>
      </label>
      <label className="filter-field">
        <span className="sr-only">Sort by</span>
        <select
          value={`${sortKey}:${sortDirection}`}
          onChange={(event) => {
            const [key, direction] = event.target.value.split(':') as [SortKey, SortDirection];
            onSortChange(key, direction);
          }}
        >
          <option value="name:asc">Name (A-Z)</option>
          <option value="name:desc">Name (Z-A)</option>
          <option value="quantity:asc">Quantity (Low-High)</option>
          <option value="quantity:desc">Quantity (High-Low)</option>
          <option value="status:asc">Status (A-Z)</option>
        </select>
      </label>
      <span className="result-count">{resultCount} result{resultCount === 1 ? '' : 's'}</span>
    </div>
  );
}
