import { Router } from 'express';
import { askAssistant } from '../services/assistantService.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Any signed-in user (admin or viewer) can ask the assistant questions — it is
// strictly read-only, so there is no elevated-permission concern in exposing it
// to viewers as well.
router.post('/ask', requireAuth, async (req, res) => {
  const { question } = req.body as { question?: string };

  if (typeof question !== 'string' || question.trim().length === 0) {
    return res.status(400).json({ message: 'A question is required.' });
  }

  if (question.length > 500) {
    return res.status(400).json({ message: 'Question is too long (max 500 characters).' });
  }

  try {
    const result = await askAssistant(question.trim());
    return res.status(200).json(result);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Unable to answer the question right now.' });
  }
});

export default router;
