import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db/database.js';

export type UserRole = 'admin' | 'viewer';

export interface AuthUser {
  id: number;
  email: string;
  role: UserRole;
}

interface UserRow {
  id: number;
  email: string;
  passwordHash: string;
  role: UserRole;
}

// AUTH_SECRET must be overridden in production. A dev-only fallback keeps
// `npm run dev` working out of the box without requiring a .env file.
const AUTH_SECRET = process.env.AUTH_SECRET || 'dev-only-insecure-secret-change-me';
const TOKEN_TTL = '12h';

export async function authenticateUser(email: string, password: string): Promise<AuthUser | null> {
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;
  if (!row) {
    return null;
  }

  const matches = await bcrypt.compare(password, row.passwordHash);
  if (!matches) {
    return null;
  }

  return { id: row.id, email: row.email, role: row.role };
}

export function issueToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, AUTH_SECRET, { expiresIn: TOKEN_TTL });
}

export function verifyToken(token: string): AuthUser | null {
  try {
    const decoded = jwt.verify(token, AUTH_SECRET) as unknown as { sub: number; email: string; role: UserRole };
    return { id: decoded.sub, email: decoded.email, role: decoded.role };
  } catch {
    return null;
  }
}

export function getUserByEmail(email: string): AuthUser | null {
  const row = db.prepare('SELECT id, email, role FROM users WHERE email = ?').get(email) as
    | Omit<UserRow, 'passwordHash'>
    | undefined;
  return row ? { id: row.id, email: row.email, role: row.role } : null;
}
