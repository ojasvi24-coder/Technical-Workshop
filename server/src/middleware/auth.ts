import type { Request, Response, NextFunction } from 'express';
import { verifyToken, type AuthUser } from '../services/authService.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

// Authorization is enforced here, server-side, regardless of what the UI shows or
// hides. A viewer calling POST/PUT/DELETE directly (e.g. via curl) is rejected by
// requireRole below, not just by a hidden button in the React app.
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length);
  const user = verifyToken(token);
  if (!user) {
    res.status(401).json({ message: 'Invalid or expired session.' });
    return;
  }

  req.user = user;
  next();
}

export function requireRole(role: 'admin' | 'viewer') {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || req.user.role !== role) {
      res.status(403).json({ message: 'You do not have permission to perform this action.' });
      return;
    }

    next();
  };
}
