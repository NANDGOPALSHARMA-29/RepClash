import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../lib/api';

export function SignupPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    setSubmitting(true);
    try {
      await register({ name: name.trim(), email: email.trim(), password });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to create account'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card padding="lg" className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight text-ink">
          Sign Up
        </h1>
        <p className="text-sm text-ink-secondary">
          Create your REP-CLASH profile to track every rep.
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
            htmlFor="signup-name"
            className="block text-xs font-medium uppercase tracking-wider text-ink-secondary"
          >
            Name
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Rivera"
            className="w-full h-11 rounded-xl bg-surface-raised border border-line px-3.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-lime"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="signup-email"
            className="block text-xs font-medium uppercase tracking-wider text-ink-secondary"
          >
            Email
          </label>
          <input
            id="signup-email"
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
            htmlFor="signup-password"
            className="block text-xs font-medium uppercase tracking-wider text-ink-secondary"
          >
            Password
          </label>
          <input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
            className="w-full h-11 rounded-xl bg-surface-raised border border-line px-3.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-lime"
          />
        </div>

        <Button type="submit" size="lg" fullWidth disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4.5 w-4.5 animate-spin" />
              Creating account…
            </>
          ) : (
            'Create Account'
          )}
        </Button>
      </form>

      <div className="flex items-center justify-between pt-2 border-t border-line text-sm">
        <span className="text-ink-muted">Already have an account?</span>
        <Link to="/login" className="font-medium text-lime hover:underline">
          Log in
        </Link>
      </div>
    </Card>
  );
}
