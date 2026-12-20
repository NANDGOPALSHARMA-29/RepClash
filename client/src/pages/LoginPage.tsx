import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../lib/api';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(from, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to sign in'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card padding="lg" className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight text-ink">
          Log In
        </h1>
        <p className="text-sm text-ink-secondary">
          Sign in to sync your push-up history and streaks.
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-status-danger/30 bg-status-danger/10 px-3.5 py-2.5 text-sm text-status-danger"
        >
          {error}
        </div>
      ) : null}

      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <label
            htmlFor="login-email"
            className="block text-xs font-medium uppercase tracking-wider text-ink-secondary"
          >
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="athlete@example.com"
            className="w-full h-11 rounded-xl bg-surface-raised border border-line px-3.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-lime"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="login-password"
            className="block text-xs font-medium uppercase tracking-wider text-ink-secondary"
          >
            Password
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full h-11 rounded-xl bg-surface-raised border border-line px-3.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-lime"
          />
        </div>

        <Button type="submit" size="lg" fullWidth disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4.5 w-4.5 animate-spin" />
              Signing in…
            </>
          ) : (
            'Log In'
          )}
        </Button>
      </form>

      <div className="flex items-center justify-between pt-2 border-t border-line text-sm">
        <span className="text-ink-muted">New here?</span>
        <Link to="/signup" className="font-medium text-lime hover:underline">
          Create an account
        </Link>
      </div>
    </Card>
  );
}
