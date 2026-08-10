import { useState } from 'react';
import { askAssistant } from '../services/inventoryApi';
import type { AssistantAnswer } from '../types/inventory';

interface AssistantPanelProps {
  token: string | null;
}

interface ChatEntry {
  question: string;
  answer?: AssistantAnswer;
  error?: string;
}

const SUGGESTIONS = [
  'Which hardware items are low stock?',
  'How many categories exist in inventory?',
  'Which items have discrepancies?',
  'How many items require manual review?'
];

export function AssistantPanel({ token }: AssistantPanelProps) {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<ChatEntry[]>([]);
  const [isAsking, setIsAsking] = useState(false);

  async function submitQuestion(text: string) {
    if (!token) {
      setHistory((current) => [...current, { question: text, error: 'Sign in to use the inventory assistant.' }]);
      return;
    }
    if (!text.trim()) return;

    setIsAsking(true);
    setHistory((current) => [...current, { question: text }]);
    try {
      const answer = await askAssistant(text.trim(), token);
      setHistory((current) => current.map((entry, index) => (index === current.length - 1 ? { ...entry, answer } : entry)));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to reach the assistant.';
      setHistory((current) => current.map((entry, index) => (index === current.length - 1 ? { ...entry, error: message } : entry)));
    } finally {
      setIsAsking(false);
      setQuestion('');
    }
  }

  return (
    <div className="panel assistant-panel">
      <div className="panel-header">
        <div>
          <h2>Inventory Assistant</h2>
          <p>Ask questions grounded in live inventory data. It never invents records or modifies inventory.</p>
        </div>
      </div>

      <div className="assistant-suggestions">
        {SUGGESTIONS.map((suggestion) => (
          <button key={suggestion} type="button" className="chip" onClick={() => submitQuestion(suggestion)} disabled={isAsking}>
            {suggestion}
          </button>
        ))}
      </div>

      <div className="assistant-history">
        {history.length === 0 ? <p className="muted small">No questions asked yet.</p> : null}
        {history.map((entry, index) => (
          <div className="assistant-entry" key={index}>
            <p className="assistant-question">{entry.question}</p>
            {entry.answer ? (
              <div className="assistant-answer">
                <p>{entry.answer.answer}</p>
                <span className="muted small">
                  {entry.answer.provider === 'mock' ? 'Mock provider (no LLM_API_KEY configured)' : 'Live LLM provider'}
                </span>
              </div>
            ) : entry.error ? (
              <p className="form-error">{entry.error}</p>
            ) : (
              <p className="muted small">Thinking...</p>
            )}
          </div>
        ))}
      </div>

      <form
        className="assistant-input-row"
        onSubmit={(event) => {
          event.preventDefault();
          submitQuestion(question);
        }}
      >
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask about inventory..."
          disabled={isAsking}
        />
        <button type="submit" disabled={isAsking || !question.trim()}>
          {isAsking ? 'Asking...' : 'Ask'}
        </button>
      </form>
    </div>
  );
}
