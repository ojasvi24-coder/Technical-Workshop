import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inventoryService } from './inventoryService.js';
import type { InventoryItem } from '../types/inventory.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.join(__dirname, '..', '..', '..');
const reconciliationPath = path.join(repoRoot, 'ml_pipeline', 'outputs', 'reconciliation_summary.json');

export interface AssistantAnswer {
  answer: string;
  provider: 'mock' | 'anthropic';
  contextItemCount: number;
}

interface ReconciliationSummary {
  scene_id?: string;
  generated_at?: string;
  threshold?: number;
  counts?: { verified: number; discrepancy: number; uncertain: number };
  events?: Array<{ item: string; event_type: string; confidence: number; recommended_action: string }>;
}

// The LLM is an interaction layer only. It never receives write access, never
// invents data, and every fact it can cite is drawn from this context object,
// which is itself built from the live database (declared truth) and the most
// recent ML reconciliation run (observed truth) — never the other way around.
function buildContext() {
  const items: InventoryItem[] = inventoryService.getAll();
  const summary = inventoryService.getInsightsSummary();

  let reconciliation: ReconciliationSummary | null = null;
  if (fs.existsSync(reconciliationPath)) {
    try {
      reconciliation = JSON.parse(fs.readFileSync(reconciliationPath, 'utf8'));
    } catch {
      reconciliation = null;
    }
  }

  return { items, summary, reconciliation };
}

const SYSTEM_PROMPT = `You are the Inventory Assistant for an internal operations dashboard.
You may ONLY use the JSON context provided in each request as your source of truth.
Rules:
- Never invent inventory records, quantities, categories, or statuses that are not in the context.
- Never claim you modified, deleted, or created inventory. You have no write access.
- Treat ML predictions labelled "uncertain" as unconfirmed observations that require human review, not as facts.
- If the context does not contain the answer, say so plainly instead of guessing.
- Keep answers concise and grounded in the numbers given.`;

function mockAnswer(question: string, context: ReturnType<typeof buildContext>): string {
  const q = question.toLowerCase();
  const { items, summary, reconciliation } = context;

  if (q.includes('categor') && (q.includes('how many') || q.includes('count') || q.includes('number of'))) {
    return `There are ${summary.categoryCount} categories in inventory: ${summary.byCategory.map((c) => c.category).join(', ')}.`;
  }

  if (q.includes('low stock') || q.includes('low-stock')) {
    const categoryMatch = summary.byCategory.find((c) => q.includes(c.category.toLowerCase()));
    const lowItems = items.filter((item) => item.stockLevel === 'low' && (!categoryMatch || item.category === categoryMatch.category));
    if (lowItems.length === 0) {
      return categoryMatch
        ? `No ${categoryMatch.category} items are currently low stock.`
        : 'No items are currently low stock.';
    }
    const list = lowItems.map((item) => `${item.name} (${item.category}, qty ${item.quantity})`).join(', ');
    return `${lowItems.length} low-stock item(s)${categoryMatch ? ` in ${categoryMatch.category}` : ''}: ${list}.`;
  }

  if (q.includes('out of stock') || q.includes('out-of-stock')) {
    const outItems = items.filter((item) => item.stockLevel === 'out');
    if (outItems.length === 0) return 'No items are currently out of stock.';
    return `${outItems.length} item(s) out of stock: ${outItems.map((item) => item.name).join(', ')}.`;
  }

  if (q.includes('discrepan')) {
    if (!reconciliation) {
      return 'No ML reconciliation results are available yet. Run the ML pipeline (ml_pipeline/reconcile.py) to generate discrepancy data.';
    }
    const discrepancies = (reconciliation.events || []).filter((e) => e.event_type === 'DISCREPANCY');
    if (discrepancies.length === 0) return 'No discrepancies were found in the most recent reconciliation run.';
    return `${discrepancies.length} discrepancy event(s): ${discrepancies
      .map((e) => `${e.item} (confidence ${e.confidence.toFixed(2)})`)
      .join(', ')}. Recommended action: manual inventory verification.`;
  }

  if (q.includes('manual review') || q.includes('uncertain')) {
    if (!reconciliation) {
      return 'No ML reconciliation results are available yet, so there are no items pending manual review.';
    }
    const uncertain = (reconciliation.events || []).filter((e) => e.event_type === 'UNCERTAIN');
    return `${uncertain.length} observation(s) require manual review because model confidence was below the acceptance threshold.`;
  }

  if (q.includes('total') && q.includes('unit')) {
    return `Total units across all inventory: ${summary.totalUnits}.`;
  }

  if (q.includes('total') && (q.includes('item') || q.includes('sku'))) {
    return `There are ${summary.totalItems} distinct inventory items.`;
  }

  return `Here's what I can tell you from current inventory data: ${summary.totalItems} items across ${summary.categoryCount} categories, ${summary.totalUnits} total units, and ${summary.lowStock} item(s) low on stock. Ask about low stock, categories, or discrepancies for more detail.`;
}

async function anthropicAnswer(question: string, context: ReturnType<typeof buildContext>, apiKey: string): Promise<string> {
  const model = process.env.LLM_MODEL || 'claude-sonnet-5';
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model,
      max_tokens: 400,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: `Inventory context (JSON):\n${JSON.stringify(context)}\n\nQuestion: ${question}`
        }
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`LLM provider returned ${response.status}`);
  }

  const data = (await response.json()) as { content?: Array<{ type: string; text?: string }> };
  const text = data.content?.find((block) => block.type === 'text')?.text;
  if (!text) {
    throw new Error('LLM provider returned an empty response.');
  }
  return text;
}

export async function askAssistant(question: string): Promise<AssistantAnswer> {
  const context = buildContext();
  const apiKey = process.env.LLM_API_KEY || process.env.ANTHROPIC_API_KEY;

  if (apiKey) {
    try {
      const answer = await anthropicAnswer(question, context, apiKey);
      return { answer, provider: 'anthropic', contextItemCount: context.items.length };
    } catch (error) {
      console.error('LLM provider call failed, falling back to mock provider:', error);
    }
  }

  return { answer: mockAnswer(question, context), provider: 'mock', contextItemCount: context.items.length };
}
