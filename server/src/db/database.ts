import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, '..', '..', 'data');

// DATABASE_PATH lets deployments point SQLite at an attached persistent disk
// (e.g. Render disk mount) instead of the local repo folder.
const dbPath = process.env.DATABASE_PATH || path.join(dataDir, 'inventory.db');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const SEED_ITEMS = [
  { name: 'Arduino Kit', category: 'Hardware', quantity: 5 },
  { name: 'Figma License', category: 'Software', quantity: 20 },
  { name: 'Laptop', category: 'Hardware', quantity: 12 },
  { name: 'Monitor', category: 'Hardware', quantity: 25 },
  { name: 'Keyboard', category: 'Hardware', quantity: 40 },
  { name: 'Mouse', category: 'Hardware', quantity: 32 },
  { name: 'Headset', category: 'Hardware', quantity: 18 },
  { name: 'Slack Seats', category: 'Software', quantity: 0 },
  { name: 'Notion Workspace', category: 'Software', quantity: 8 },
  { name: 'Standing Desk', category: 'Furniture', quantity: 3 }
];

interface SeedUser {
  email: string;
  role: 'admin' | 'viewer';
  password: string;
}

function initializeSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'Available',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      role TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );
  `);
}

function seedInventory() {
  const count = (db.prepare('SELECT COUNT(*) as count FROM inventory').get() as { count: number }).count;
  if (count > 0) {
    return;
  }

  const insert = db.prepare(
    `INSERT INTO inventory (name, category, quantity, status, createdAt, updatedAt)
     VALUES (@name, @category, @quantity, @status, @createdAt, @updatedAt)`
  );

  const now = new Date().toISOString();
  const insertAll = db.transaction((items: typeof SEED_ITEMS) => {
    for (const item of items) {
      insert.run({
        name: item.name,
        category: item.category,
        quantity: item.quantity,
        status: item.quantity === 0 ? 'Unavailable' : 'Available',
        createdAt: now,
        updatedAt: now
      });
    }
  });

  insertAll(SEED_ITEMS);
}

function seedUsers() {
  const count = (db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }).count;
  if (count > 0) {
    return;
  }

  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin123!';
  const viewerPassword = process.env.VIEWER_PASSWORD || 'Viewer123!';

  const seedUsersList: SeedUser[] = [
    { email: 'admin@example.com', role: 'admin', password: adminPassword },
    { email: 'viewer@example.com', role: 'viewer', password: viewerPassword }
  ];

  const insert = db.prepare(
    'INSERT INTO users (email, passwordHash, role, createdAt) VALUES (@email, @passwordHash, @role, @createdAt)'
  );

  const now = new Date().toISOString();
  const insertAll = db.transaction((users: SeedUser[]) => {
    for (const user of users) {
      insert.run({
        email: user.email,
        passwordHash: bcrypt.hashSync(user.password, 10),
        role: user.role,
        createdAt: now
      });
    }
  });

  insertAll(seedUsersList);
}

export function initializeDatabase() {
  initializeSchema();
  seedInventory();
  seedUsers();
}
