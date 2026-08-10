import { useState } from 'react';
import { login } from '../services/inventoryApi';
import type { AuthPayload } from '../types/inventory';

interface AuthPageProps {
  onLogin: (payload: AuthPayload) => void;
  onCancel: () => void;
}

export function AuthPage({ onLogin, onCancel }: AuthPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      const payload = await login(email, password);
      onLogin(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function fillDemo(role: 'admin' | 'viewer') {
    setEmail(role === 'admin' ? 'admin@example.com' : 'viewer@example.com');
    setPassword(role === 'admin' ? 'Admin123!' : 'Viewer123!');
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Sign in">
      <div className="auth-card">
        <div className="auth-header">
          <p className="eyebrow">Secure Access</p>
          <h1>Sign in</h1>
          <p>Sign in to manage inventory and coordinate operations.</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            <span>Email</span>
            <input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" autoFocus />
          </label>
          <label>
            <span>Password</span>
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="********" />
          </label>

          {error ? <p className="form-error" role="alert">{error}</p> : null}

          <div className="button-row">
            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </button>
            <button type="button" className="secondary" onClick={onCancel}>
              Cancel
            </button>
          </div>
        </form>

        <div className="demo-card">
          <h3>Development demo credentials</h3>
          <p>
            Admin: admin@example.com / Admin123!{' '}
            <button type="button" className="link-button" onClick={() => fillDemo('admin')}>
              use
            </button>
          </p>
          <p>
            Viewer: viewer@example.com / Viewer123!{' '}
            <button type="button" className="link-button" onClick={() => fillDemo('viewer')}>
              use
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
