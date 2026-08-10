import { Router } from 'express';
import { inventoryService } from '../services/inventoryService.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import type { CreateInventoryItemInput, InventoryLifecycleStatus } from '../types/inventory.js';

const router = Router();

const VALID_STATUSES: InventoryLifecycleStatus[] = ['Available', 'Unavailable', 'Discontinued'];

function validateInventoryPayload(body: Partial<CreateInventoryItemInput>): string | null {
  const { name, category, quantity, status } = body;

  if (typeof name !== 'string' || name.trim() === '') {
    return 'Item name is required.';
  }

  if (typeof category !== 'string' || category.trim() === '') {
    return 'Category is required.';
  }

  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 0) {
    return 'Quantity must be a non-negative whole number.';
  }

  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    return `Status must be one of: ${VALID_STATUSES.join(', ')}.`;
  }

  return null;
}

router.get('/', (_req, res) => {
  res.status(200).json(inventoryService.getAll());
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ message: 'Invalid inventory item id.' });
  }

  const item = inventoryService.getById(id);
  if (!item) {
    return res.status(404).json({ message: 'Inventory item not found.' });
  }

  return res.status(200).json(item);
});

router.post('/', requireAuth, requireRole('admin'), (req, res) => {
  const error = validateInventoryPayload(req.body as Partial<CreateInventoryItemInput>);
  if (error) {
    return res.status(400).json({ message: error });
  }

  const item = inventoryService.create(req.body as CreateInventoryItemInput);
  return res.status(201).json(item);
});

router.put('/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ message: 'Invalid inventory item id.' });
  }

  const error = validateInventoryPayload(req.body as Partial<CreateInventoryItemInput>);
  if (error) {
    return res.status(400).json({ message: error });
  }

  const item = inventoryService.update(id, req.body as CreateInventoryItemInput);
  if (!item) {
    return res.status(404).json({ message: 'Inventory item not found.' });
  }

  return res.status(200).json(item);
});

router.delete('/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ message: 'Invalid inventory item id.' });
  }

  const deleted = inventoryService.delete(id);
  if (!deleted) {
    return res.status(404).json({ message: 'Inventory item not found.' });
  }

  return res.status(204).send();
});

export default router;
