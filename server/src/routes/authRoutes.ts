import { Router } from 'express';
import { authenticateUser, issueToken } from '../services/authService.js';
import type { AuthUser } from '../services/authService.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/login', async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  const user = await authenticateUser(email, password);
  if (!user) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  const token = issueToken(user);
  // Password hashes never leave the server; only id/email/role are returned.
  return res.status(200).json({ user, token });
});

router.post('/logout', (_req, res) => {
  // JWTs are stateless, so logout is a client-side token discard. Respond 204
  // so the client can clear local state uniformly.
  res.status(204).send();
});

router.get('/me', requireAuth, (req, res) => {
  const user = req.user as AuthUser | undefined;
  if (!user) {
    return res.status(401).json({ message: 'Authentication required.' });
  }

  return res.status(200).json({ user });
});

router.get('/demo-users', (_req, res) => {
  // Convenience endpoint for the login screen's "demo credentials" hint.
  // Passwords shown here are development-only defaults documented in the README.
  res.status(200).json({
    admin: { email: 'admin@example.com', password: process.env.ADMIN_PASSWORD ? '(configured via ADMIN_PASSWORD)' : 'Admin123!' },
    viewer: { email: 'viewer@example.com', password: process.env.VIEWER_PASSWORD ? '(configured via VIEWER_PASSWORD)' : 'Viewer123!' }
  });
});

export default router;
