import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inventoryService } from '../services/inventoryService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.join(__dirname, '..', '..', '..');
const reconciliationPath = path.join(repoRoot, 'ml_pipeline', 'outputs', 'reconciliation_summary.json');
const auditLogPath = path.join(repoRoot, 'ml_pipeline', 'outputs', 'audit_log.jsonl');

const router = Router();

// Data-science metrics (Module 4A / 4C) are computed live from the same database
// the dashboard reads, so the numbers Pandas produces offline and the numbers
// shown here always agree with the live inventory state.
router.get('/data-science', (_req, res) => {
  res.status(200).json(inventoryService.getInsightsSummary());
});

// ML reconciliation (Module 4B / 4C) runs offline against a shelf image dataset via
// `ml_pipeline/reconcile.py`, which writes reconciliation_summary.json + audit_log.jsonl.
// This route surfaces the most recent run's results. It never mutates inventory.
router.get('/reconciliation', (_req, res) => {
  if (!fs.existsSync(reconciliationPath)) {
    return res.status(200).json({
      available: false,
      message: 'ML reconciliation has not been run yet. Run `python ml_pipeline/reconcile.py` to generate results.'
    });
  }

  try {
    const summary = JSON.parse(fs.readFileSync(reconciliationPath, 'utf8'));
    return res.status(200).json({ available: true, ...summary });
  } catch {
    return res.status(500).json({ available: false, message: 'Unable to read reconciliation results.' });
  }
});

router.get('/audit-log', (req, res) => {
  if (!fs.existsSync(auditLogPath)) {
    return res.status(200).json({ available: false, events: [] });
  }

  const limit = Math.min(Number(req.query.limit) || 25, 200);
  const lines = fs
    .readFileSync(auditLogPath, 'utf8')
    .split('\n')
    .filter(Boolean);

  const events = lines
    .slice(-limit)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .reverse();

  return res.status(200).json({ available: true, events });
});

export default router;
