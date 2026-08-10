import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import inventoryRoutes from './routes/inventoryRoutes.js';
import authRoutes from './routes/authRoutes.js';
import insightsRoutes from './routes/insightsRoutes.js';
import assistantRoutes from './routes/assistantRoutes.js';
import { initializeDatabase } from './db/database.js';

const app = express();
const PORT = process.env.PORT || 3001;

// CLIENT_URL supports a comma-separated list so both a local dev origin and a
// deployed frontend origin can be allowlisted at once in production. With no
// CLIENT_URL set (local dev default) we allow any origin for convenience.
const allowedOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(',').map((origin) => origin.trim())
  : true;

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json());

initializeDatabase();

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/insights', insightsRoutes);
app.use('/api/assistant', assistantRoutes);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ message: 'Something went wrong.' });
});

export function startServer() {
  return app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

if (process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js')) {
  startServer();
}

export { app };
