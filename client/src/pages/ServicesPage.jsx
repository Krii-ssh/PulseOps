import { useCallback, useEffect, useState } from 'react';
import { Activity, ExternalLink, LoaderCircle, Plus, Server, X } from 'lucide-react';
import { extractApiError } from '../api/client.js';
import { createService, listServices } from '../api/services.js';
import { useAuth } from '../context/AuthContext.jsx';

const TIERS = ['tier-0', 'tier-1', 'tier-2', 'tier-3'];

const healthStyles = {
  healthy: {
    pill: 'bg-emerald-500/10 text-emerald-300',
    dot: 'bg-emerald-400',
    border: 'border-emerald-500/20',
  },
  degraded: {
    pill: 'bg-amber-500/10 text-amber-300',
    dot: 'bg-amber-400',
    border: 'border-amber-500/20',
  },
  down: {
    pill: 'bg-rose-500/10 text-rose-300',
    dot: 'bg-rose-400',
    border: 'border-rose-500/20',
  },
};

function HealthBadge({ status }) {
  const styles = healthStyles[status] || healthStyles.healthy;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium capitalize ${styles.pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
      {status}
    </span>
  );
}

function ServiceModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    name: '',
    slug: '',
    ownerTeam: '',
    tier: 'tier-2',
    repoUrl: '',
    onCallEmail: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await createService(form);
      await onCreated();
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="add-service-title" className="w-full max-w-lg rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 id="add-service-title" className="font-semibold text-white">Add service</h2>
            <p className="mt-1 text-xs text-slate-400">Register a service in the catalog.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">Service name</span>
              <input required maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">Slug</span>
              <input required value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value.toLowerCase().replace(/\s+/g, '-') })} placeholder="payments-api" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">Owner team</span>
              <input required value={form.ownerTeam} onChange={(event) => setForm({ ...form, ownerTeam: event.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">Tier</span>
              <select value={form.tier} onChange={(event) => setForm({ ...form, tier: event.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500">
                {TIERS.map((tier) => <option key={tier}>{tier}</option>)}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">Repository URL <span className="text-slate-500">(optional)</span></span>
              <input type="url" value={form.repoUrl} onChange={(event) => setForm({ ...form, repoUrl: event.target.value })} placeholder="https://github.com/org/repository" className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500" />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">On-call email <span className="text-slate-500">(optional)</span></span>
              <input type="email" value={form.onCallEmail} onChange={(event) => setForm({ ...form, onCallEmail: event.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500" />
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800">Cancel</button>
            <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50">
              {submitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
              Add service
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function ServicesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const loadServices = useCallback(async () => {
    setLoading(true);
    try {
      const { services: result } = await listServices();
      setServices(result);
      setError('');
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  async function handleCreated() {
    setShowCreate(false);
    await loadServices();
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Services</h1>
          <p className="mt-1 text-sm text-slate-400">Service ownership, criticality, and live health.</p>
        </div>
        {isAdmin && (
          <button type="button" onClick={() => setShowCreate(true)} className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400">
            <Plus className="h-4 w-4" />
            Add Service
          </button>
        )}
      </div>

      {error && <div role="alert" className="flex items-start justify-between gap-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
        <span>{error}</span>
        <button type="button" onClick={loadServices} className="shrink-0 font-medium text-rose-100 underline underline-offset-2">Retry</button>
      </div>}

      {loading ? (
        <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-slate-400">
          <LoaderCircle className="h-4 w-4 animate-spin text-cyan-400" />
          Loading services…
        </div>
      ) : !error && services.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/50 px-6 py-16 text-center">
          <Server className="mx-auto h-8 w-8 text-slate-600" />
          <h2 className="mt-3 font-medium text-slate-200">No services yet</h2>
          <p className="mt-1 text-sm text-slate-500">The service catalog is currently empty.</p>
          {isAdmin && <button type="button" onClick={() => setShowCreate(true)} className="mt-4 text-sm font-medium text-cyan-400 hover:text-cyan-300">Add the first service</button>}
        </div>
      ) : !error && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {services.map((service) => {
            const health = healthStyles[service.status] || healthStyles.healthy;
            return (
              <article key={service._id} className={`rounded-xl border ${health.border} bg-slate-900 p-5 transition-colors hover:bg-slate-900/80`}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="rounded-lg border border-slate-800 bg-slate-950 p-2.5 text-cyan-300">
                      <Activity className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold text-white">{service.name}</h2>
                      <p className="mt-1 truncate font-mono text-xs text-slate-500">{service.slug}</p>
                    </div>
                  </div>
                  <HealthBadge status={service.status} />
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-800 pt-4">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Tier</p>
                    <p className="mt-1 text-sm font-medium text-slate-200">{service.tier || 'tier-2'}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Owner team</p>
                    <p className="mt-1 truncate text-sm font-medium text-slate-200">{service.ownerTeam}</p>
                  </div>
                </div>
                {(service.repoUrl || service.onCallEmail) && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-xs">
                    {service.onCallEmail && <a href={`mailto:${service.onCallEmail}`} className="truncate text-slate-400 hover:text-cyan-300">{service.onCallEmail}</a>}
                    {service.repoUrl && <a href={service.repoUrl} target="_blank" rel="noreferrer" aria-label={`${service.name} repository`} className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300"><ExternalLink className="h-3.5 w-3.5" />Repository</a>}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {showCreate && <ServiceModal onClose={() => setShowCreate(false)} onCreated={handleCreated} />}
    </div>
  );
}
