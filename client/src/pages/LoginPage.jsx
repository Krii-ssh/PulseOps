import { Activity } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { extractApiError } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { isAuthenticated, login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login({ email, password });
      } else {
        await register({ name, email, password });
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090b] px-4">
      <div className="w-full max-w-md rounded-lg border border-zinc-800/80 bg-[#111113] p-6">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-zinc-800/80 bg-[#09090b]">
            <Activity className="h-4 w-4 text-zinc-100" />
          </span>
          <h1 className="text-base font-semibold tracking-tight text-zinc-100">PulseOps</h1>
          <span className="ml-auto rounded-md border border-zinc-800/80 bg-[#09090b] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            SRE Console
          </span>
        </div>

        <h2 className="mb-1 text-base font-medium text-zinc-100">
          {mode === 'login' ? 'Sign in to triage board' : 'Create responder account'}
        </h2>
        <p className="mb-5 text-xs text-zinc-400">
          {mode === 'login'
            ? 'Enter your credentials to access incidents and runbooks.'
            : 'Register a new responder account.'}
        </p>

        {error && (
          <div className="mb-4 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Doe"
                className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] px-3 py-1.5 text-sm text-zinc-100 placeholder-zinc-600 focus:border-zinc-600 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="responder@pulseops.dev"
              className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] px-3 py-1.5 text-sm text-zinc-100 placeholder-zinc-600 focus:border-zinc-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">Password</label>
            <input
              type="password"
              required
              minLength={mode === 'register' ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] px-3 py-1.5 text-sm text-zinc-100 placeholder-zinc-600 focus:border-zinc-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-sky-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-sky-400 disabled:opacity-50"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        {mode === 'login' && (
          <aside className="mt-5 rounded-md border border-zinc-800/80 bg-[#09090b] p-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Demo Credentials
            </h3>
            <div className="mt-2 space-y-2 text-xs">
              <div>
                <p className="font-medium text-zinc-300">Admin</p>
                <p className="mt-0.5 font-mono text-[11px] text-zinc-400">
                  admin@pulseops.dev <span className="text-zinc-600">/</span> Password123!
                </p>
              </div>
              <div>
                <p className="font-medium text-zinc-300">Responder</p>
                <p className="mt-0.5 font-mono text-[11px] text-zinc-400">
                  responder@pulseops.dev <span className="text-zinc-600">/</span> Password123!
                </p>
              </div>
            </div>
          </aside>
        )}

        <div className="mt-5 text-center text-xs text-zinc-400">
          {mode === 'login' ? (
            <>
              Need an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className="font-medium text-zinc-200 underline underline-offset-2 hover:text-white"
              >
                Register
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className="font-medium text-zinc-200 underline underline-offset-2 hover:text-white"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
