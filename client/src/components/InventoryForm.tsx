import { useEffect, useState } from 'react';
import type { InventoryFormState, InventoryItem } from '../types/inventory';

interface InventoryFormProps {
  mode: 'create' | 'edit';
  initialItem?: InventoryItem | null;
  categories: string[];
  isSubmitting: boolean;
  submitError: string;
  onSubmit: (values: { name: string; category: string; quantity: number; status: InventoryFormState['status'] }) => void;
  onCancel?: () => void;
}

const STATUS_OPTIONS: InventoryFormState['status'][] = ['Available', 'Unavailable', 'Discontinued'];

const emptyForm: InventoryFormState = { name: '', category: '', quantity: '', status: 'Available' };

export function InventoryForm({ mode, initialItem, categories, isSubmitting, submitError, onSubmit, onCancel }: InventoryFormProps) {
  const [form, setForm] = useState<InventoryFormState>(emptyForm);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (initialItem) {
      setForm({
        name: initialItem.name,
        category: initialItem.category,
        quantity: String(initialItem.quantity),
        status: initialItem.status
      });
    } else {
      setForm(emptyForm);
    }
    setValidationError('');
  }, [initialItem]);

  function handleChange<K extends keyof InventoryFormState>(key: K, value: InventoryFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = form.name.trim();
    const category = form.category.trim();
    const quantity = Number(form.quantity);

    if (!name) {
      setValidationError('Item name is required.');
      return;
    }
    if (!category) {
      setValidationError('Category is required.');
      return;
    }
    if (form.quantity.trim() === '' || !Number.isInteger(quantity) || quantity < 0) {
      setValidationError('Quantity must be a non-negative whole number.');
      return;
    }

    setValidationError('');
    onSubmit({ name, category, quantity, status: form.status });
  }

  const error = validationError || submitError;

  return (
    <form className="inventory-form" onSubmit={handleSubmit} noValidate>
      <label>
        <span>Item Name</span>
        <input
          value={form.name}
          onChange={(event) => handleChange('name', event.target.value)}
          placeholder="e.g. Arduino Kit"
          name="name"
          autoComplete="off"
        />
      </label>

      <label>
        <span>Category</span>
        <input
          value={form.category}
          onChange={(event) => handleChange('category', event.target.value)}
          placeholder="e.g. Hardware"
          name="category"
          list="category-suggestions"
          autoComplete="off"
        />
        <datalist id="category-suggestions">
          {categories.map((category) => (
            <option key={category} value={category} />
          ))}
        </datalist>
      </label>

      <div className="form-row">
        <label>
          <span>Quantity</span>
          <input
            type="number"
            min="0"
            step="1"
            value={form.quantity}
            onChange={(event) => handleChange('quantity', event.target.value)}
            placeholder="0"
            name="quantity"
          />
        </label>

        <label>
          <span>Status</span>
          <select value={form.status} onChange={(event) => handleChange('status', event.target.value as InventoryFormState['status'])}>
            {STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error ? <p className="form-error" role="alert">{error}</p> : null}

      <div className="button-row">
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (mode === 'edit' ? 'Saving...' : 'Adding...') : mode === 'edit' ? 'Save Changes' : 'Add Item'}
        </button>
        {mode === 'edit' && onCancel ? (
          <button type="button" className="secondary" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
