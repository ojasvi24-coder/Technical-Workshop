import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import request from 'supertest';

// Point the database at an isolated temp file BEFORE importing the app, so
// tests never touch the real dev database and each test run starts from a
// clean, freshly-seeded state.
process.env.DATABASE_PATH = path.join(os.tmpdir(), `inventory-test-${Date.now()}-${Math.random().toString(16).slice(2)}.db`);
process.env.AUTH_SECRET = 'test-only-secret';
process.env.ADMIN_PASSWORD = 'Admin123!';
process.env.VIEWER_PASSWORD = 'Viewer123!';
delete process.env.LLM_API_KEY;
delete process.env.ANTHROPIC_API_KEY;

const { app } = await import('./index.js');

async function tokenFor(role: 'admin' | 'viewer'): Promise<string> {
  const credentials =
    role === 'admin' ? { email: 'admin@example.com', password: 'Admin123!' } : { email: 'viewer@example.com', password: 'Viewer123!' };
  const response = await request(app).post('/api/auth/login').send(credentials);
  return response.body.token as string;
}

test('health check reports ok', async () => {
  const response = await request(app).get('/health');
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: 'ok' });
});

test('valid admin login returns user + token, never a password hash', async () => {
  const response = await request(app).post('/api/auth/login').send({ email: 'admin@example.com', password: 'Admin123!' });
  assert.equal(response.status, 200);
  assert.equal(response.body.user.email, 'admin@example.com');
  assert.equal(response.body.user.role, 'admin');
  assert.equal(typeof response.body.token, 'string');
  assert.equal(response.body.user.passwordHash, undefined);
});

test('valid viewer login succeeds', async () => {
  const response = await request(app).post('/api/auth/login').send({ email: 'viewer@example.com', password: 'Viewer123!' });
  assert.equal(response.status, 200);
  assert.equal(response.body.user.role, 'viewer');
});

test('invalid login is rejected', async () => {
  const response = await request(app).post('/api/auth/login').send({ email: 'admin@example.com', password: 'wrong' });
  assert.equal(response.status, 401);
});

test('unauthenticated users can view inventory with the full data contract', async () => {
  const response = await request(app).get('/api/inventory');
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(response.body));
  assert.ok(response.body.length > 0);
  const item = response.body[0];
  for (const key of ['id', 'name', 'category', 'quantity', 'status', 'stockLevel', 'createdAt', 'updatedAt']) {
    assert.ok(key in item, `expected inventory item to have "${key}"`);
  }
});

test('admin can create inventory with category + status', async () => {
  const token = await tokenFor('admin');
  const response = await request(app)
    .post('/api/inventory')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Tablet', category: 'Hardware', quantity: 8 });
  assert.equal(response.status, 201);
  assert.equal(response.body.name, 'Tablet');
  assert.equal(response.body.category, 'Hardware');
  assert.equal(response.body.stockLevel, 'low');
  assert.equal(response.body.status, 'Available');
});

test('creating with invalid payload is rejected with 400', async () => {
  const token = await tokenFor('admin');
  const missingCategory = await request(app)
    .post('/api/inventory')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'No Category', quantity: 1 });
  assert.equal(missingCategory.status, 400);

  const negativeQuantity = await request(app)
    .post('/api/inventory')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Bad Qty', category: 'Hardware', quantity: -1 });
  assert.equal(negativeQuantity.status, 400);
});

test('viewer cannot create inventory (backend authorization, not just UI)', async () => {
  const token = await tokenFor('viewer');
  const response = await request(app)
    .post('/api/inventory')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Phone', category: 'Hardware', quantity: 2 });
  assert.equal(response.status, 403);
});

test('unauthenticated request to create inventory is rejected', async () => {
  const response = await request(app).post('/api/inventory').send({ name: 'Phone', category: 'Hardware', quantity: 2 });
  assert.equal(response.status, 401);
});

test('admin can update an inventory item end-to-end', async () => {
  const token = await tokenFor('admin');
  const created = await request(app)
    .post('/api/inventory')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Webcam', category: 'Hardware', quantity: 15 });

  const updated = await request(app)
    .put(`/api/inventory/${created.body.id}`)
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Webcam Pro', category: 'Hardware', quantity: 0, status: 'Unavailable' });

  assert.equal(updated.status, 200);
  assert.equal(updated.body.name, 'Webcam Pro');
  assert.equal(updated.body.quantity, 0);
  assert.equal(updated.body.stockLevel, 'out');
  assert.equal(updated.body.status, 'Unavailable');
});

test('updating a nonexistent item returns 404', async () => {
  const token = await tokenFor('admin');
  const response = await request(app)
    .put('/api/inventory/999999')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'x', category: 'y', quantity: 1 });
  assert.equal(response.status, 404);
});

test('viewer cannot update inventory', async () => {
  const token = await tokenFor('viewer');
  const response = await request(app)
    .put('/api/inventory/1')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Updated', category: 'Hardware', quantity: 1 });
  assert.equal(response.status, 403);
});

test('admin can delete an inventory item and it disappears from GET', async () => {
  const token = await tokenFor('admin');
  const created = await request(app)
    .post('/api/inventory')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Disposable Item', category: 'Hardware', quantity: 1 });

  const deleted = await request(app).delete(`/api/inventory/${created.body.id}`).set('Authorization', `Bearer ${token}`);
  assert.equal(deleted.status, 204);

  const list = await request(app).get('/api/inventory');
  assert.ok(!list.body.some((item: { id: number }) => item.id === created.body.id));
});

test('deleting a nonexistent item returns 404', async () => {
  const token = await tokenFor('admin');
  const response = await request(app).delete('/api/inventory/999999').set('Authorization', `Bearer ${token}`);
  assert.equal(response.status, 404);
});

test('viewer cannot delete inventory', async () => {
  const token = await tokenFor('viewer');
  const response = await request(app).delete('/api/inventory/1').set('Authorization', `Bearer ${token}`).send();
  assert.equal(response.status, 403);
});

test('data-science insights summary reflects live inventory', async () => {
  const response = await request(app).get('/api/insights/data-science');
  assert.equal(response.status, 200);
  assert.equal(typeof response.body.totalItems, 'number');
  assert.equal(typeof response.body.totalUnits, 'number');
  assert.ok(Array.isArray(response.body.byCategory));
});

test('assistant requires authentication', async () => {
  const response = await request(app).post('/api/assistant/ask').send({ question: 'How many categories exist?' });
  assert.equal(response.status, 401);
});

test('assistant answers using live inventory context (mock provider, no LLM_API_KEY set)', async () => {
  const token = await tokenFor('viewer');
  const response = await request(app)
    .post('/api/assistant/ask')
    .set('Authorization', `Bearer ${token}`)
    .send({ question: 'How many categories exist in inventory?' });
  assert.equal(response.status, 200);
  assert.equal(response.body.provider, 'mock');
  assert.ok(response.body.answer.length > 0);
});
