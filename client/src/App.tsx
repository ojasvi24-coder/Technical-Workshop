import { useEffect, useMemo, useState } from 'react';
import { AuthPage } from './components/AuthPage';
import { AssistantPanel } from './components/AssistantPanel';
import { ConfirmDialog } from './components/ConfirmDialog';
import { FilterToolbar } from './components/FilterToolbar';
import { InsightsPanel } from './components/InsightsPanel';
import { InventoryForm } from './components/InventoryForm';
import { InventoryTable } from './components/InventoryTable';
import { SummaryCards } from './components/SummaryCards';
import {
  createInventoryItem,
  deleteInventoryItem,
  fetchDataScienceInsights,
  fetchInventory,
  fetchReconciliation,
  logout as apiLogout,
  updateInventoryItem
} from './services/inventoryApi';
import type {
  AuthPayload,
  DataScienceInsights,
  InventoryItem,
  ReconciliationSummary,
  SortDirection,
  SortKey,
  StatusFilter
} from './types/inventory';

const SESSION_KEY = 'inventory-dashboard-session';

function loadSession(): AuthPayload | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthPayload) : null;
  } catch {
    return null;
  }
}

function App() {
  const [session, setSession] = useState<AuthPayload | null>(() => loadSession());
  const [showLogin, setShowLogin] = useState(false);

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [insights, setInsights] = useState<DataScienceInsights | null>(null);
  const [reconciliation, setReconciliation] = useState<ReconciliationSummary | null>(null);
  const [isInsightsLoading, setIsInsightsLoading] = useState(true);

  useEffect(() => {
    void loadInventory();
    void loadInsights();
  }, []);

  useEffect(() => {
    if (session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  }, [session]);

  async function loadInventory() {
    try {
      setIsLoading(true);
      setLoadError('');
      const inventory = await fetchInventory();
      setItems(inventory);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load inventory.');
    } finally {
      setIsLoading(false);
    }
  }

  async function loadInsights() {
    try {
      setIsInsightsLoading(true);
      const [dataScience, reconciliationSummary] = await Promise.all([
        fetchDataScienceInsights(),
        fetchReconciliation()
      ]);
      setInsights(dataScience);
      setReconciliation(reconciliationSummary);
    } catch {
      // Insights are supplementary; failures here shouldn't block the core dashboard.
    } finally {
      setIsInsightsLoading(false);
    }
  }

  const categories = useMemo(() => Array.from(new Set(items.map((item) => item.category))).sort(), [items]);

  const summary = useMemo(() => {
    const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);
    const lowStock = items.filter((item) => item.stockLevel === 'low').length;
    return {
      totalItems: items.length,
      totalUnits,
      lowStock,
      categoryCount: categories.length
    };
  }, [items, categories]);

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = items.filter((item) => {
      const matchesSearch = !term || item.name.toLowerCase().includes(term);
      const matchesStatus = statusFilter === 'all' || item.stockLevel === statusFilter;
      return matchesSearch && matchesStatus;
    });

    const sorted = [...filtered].sort((a, b) => {
      let comparison = 0;
      if (sortKey === 'name') comparison = a.name.localeCompare(b.name);
      else if (sortKey === 'quantity') comparison = a.quantity - b.quantity;
      else comparison = a.status.localeCompare(b.status);
      return sortDirection === 'asc' ? comparison : -comparison;
    });

    return sorted;
  }, [items, search, statusFilter, sortKey, sortDirection]);

  const canManage = session?.user.role === 'admin';

  function handleSortChange(key: SortKey, direction?: SortDirection) {
    if (direction) {
      setSortKey(key);
      setSortDirection(direction);
      return;
    }
    if (key === sortKey) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  }

  async function handleCreate(values: { name: string; category: string; quantity: number; status: InventoryItem['status'] }) {
    if (!session) return;
    setFormError('');
    try {
      setIsMutating(true);
      const created = await createInventoryItem(values, session.token);
      setItems((current) => [...current, created]);
      void loadInsights();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Unable to add inventory item.');
    } finally {
      setIsMutating(false);
    }
  }

  async function handleUpdate(values: { name: string; category: string; quantity: number; status: InventoryItem['status'] }) {
    if (!session || !editingItem) return;
    setFormError('');
    try {
      setIsMutating(true);
      const updated = await updateInventoryItem(editingItem.id, values, session.token);
      setItems((current) => current.map((entry) => (entry.id === updated.id ? updated : entry)));
      setEditingItem(null);
      void loadInsights();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Unable to update inventory item.');
    } finally {
      setIsMutating(false);
    }
  }

  async function handleDelete(item: InventoryItem) {
    if (!session) return;
    try {
      setIsDeleting(true);
      await deleteInventoryItem(item.id, session.token);
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      setDeleteTarget(null);
      void loadInsights();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Unable to delete inventory item.');
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleLogout() {
    await apiLogout();
    setSession(null);
    setEditingItem(null);
  }

  return (
    <div className="app-shell">
      <header className="hero">
        <div className="hero-content">
          <div>
            <p className="eyebrow">Operations Dashboard</p>
            <h1>Inventory Management</h1>
            <p className="subtitle">Track stock, search inventory, and coordinate operations.</p>
          </div>
          <div className="hero-actions">
            {session ? (
              <>
                <div className="user-badge">
                  {session.user.email} <span className="role-tag">{session.user.role}</span>
                </div>
                <button type="button" className="secondary" onClick={handleLogout}>
                  Logout
                </button>
              </>
            ) : (
              <>
                <div className="user-badge">Viewing mode</div>
                <button type="button" className="primary" onClick={() => setShowLogin(true)}>
                  Sign In
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <SummaryCards
        totalItems={summary.totalItems}
        totalUnits={summary.totalUnits}
        lowStock={summary.lowStock}
        categoryCount={summary.categoryCount}
      />

      <section className="content-grid">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Inventory</h2>
              <p>Search, filter, sort, and manage your catalog.</p>
            </div>
          </div>

          <FilterToolbar
            search={search}
            onSearchChange={setSearch}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            sortKey={sortKey}
            sortDirection={sortDirection}
            onSortChange={handleSortChange}
            resultCount={filteredItems.length}
          />

          {isLoading ? (
            <div className="state-card">Loading inventory...</div>
          ) : loadError ? (
            <div className="state-card error-state">
              <h3>Unable to load inventory.</h3>
              <p>{loadError}</p>
              <button type="button" className="secondary" onClick={() => void loadInventory()}>
                Retry
              </button>
            </div>
          ) : (
            <InventoryTable
              items={filteredItems}
              canManage={Boolean(canManage)}
              sortKey={sortKey}
              sortDirection={sortDirection}
              onSortChange={handleSortChange}
              onEdit={(item) => setEditingItem(item)}
              onDelete={(item) => setDeleteTarget(item)}
              hasAnyInventory={items.length > 0}
            />
          )}
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>{editingItem ? 'Edit Item' : 'Add Inventory Item'}</h2>
              <p>{canManage ? 'Create or update inventory through the API.' : 'Sign in as admin to manage inventory.'}</p>
            </div>
          </div>

          {canManage ? (
            <InventoryForm
              key={editingItem?.id ?? 'create'}
              mode={editingItem ? 'edit' : 'create'}
              initialItem={editingItem}
              categories={categories}
              isSubmitting={isMutating}
              submitError={formError}
              onSubmit={editingItem ? handleUpdate : handleCreate}
              onCancel={() => {
                setEditingItem(null);
                setFormError('');
              }}
            />
          ) : (
            <div className="state-card">
              <h3>Viewing only</h3>
              <p>
                You can browse, search, and filter inventory right away. Sign in with the demo admin account to add, edit, or
                delete records — viewer accounts can browse but cannot mutate inventory (enforced by the API, not just the UI).
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="content-grid insights-grid">
        <InsightsPanel insights={insights} reconciliation={reconciliation} isLoading={isInsightsLoading} />
        <AssistantPanel token={session?.token ?? null} />
      </section>

      {showLogin ? (
        <AuthPage
          onLogin={(payload) => {
            setSession(payload);
            setShowLogin(false);
          }}
          onCancel={() => setShowLogin(false)}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title="Delete inventory item?"
          description={`Are you sure you want to delete ${deleteTarget.name}? This action cannot be undone.`}
          confirmLabel="Delete"
          isBusy={isDeleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => void handleDelete(deleteTarget)}
        />
      ) : null}
    </div>
  );
}

export default App;
