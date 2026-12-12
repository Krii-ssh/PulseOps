import { useCallback, useEffect, useState } from 'react';
import { Activity, ExternalLink, LoaderCircle, Plus, Server, X } from 'lucide-react';
import { extractApiError } from '../api/client.js';
import { createService, listServices } from '../api/services.js';
import { useAuth } from '../context/AuthContext.jsx';

const TIERS = ['tier-0', 'tier-1', 'tier-2', 'tier-3'];

const healthStyles = {
  healthy: {
    dot: 'bg-emerald-400',
  },
  degraded: {
    dot: 'bg-amber-400',
  },
  down: {
    dot: 'bg-red-400',
  },
};

function HealthBadge({ status }) {
  const styles = healthStyles[status] || healthStyles.healthy;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize text-zinc-300">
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="add-service-title" className="w-full max-w-lg rounded-lg border border-zinc-800/80 bg-[#111113]">
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-3.5">
          <div>
            <h2 id="add-service-title" className="text-sm font-semibold text-zinc-100">Add service</h2>
            <p className="mt-0.5 text-xs text-zinc-500">Register a service in the catalog.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5 p-4">
          {error && <p role="alert" className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-300">Service name</span>
              <input required maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] px-3 py-1.5 text-sm text-zinc-100 outline-none focus:border-zinc-600" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-300">Slug</span>
              <input required value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value.toLowerCase().replace(/\s+/g, '-') })} placeholder="payments-api" className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] px-3 py-1.5 font-mono text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-zinc-600" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-300">Owner team</span>
              <input required value={form.ownerTeam} onChange={(event) => setForm({ ...form, ownerTeam: event.target.value })} className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] px-3 py-1.5 text-sm text-zinc-100 outline-none focus:border-zinc-600" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-300">Tier</span>
              <select value={form.tier} onChange={(event) => setForm({ ...form, tier: event.target.value })} className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] px-3 py-1.5 font-mono text-sm text-zinc-100 outline-none focus:border-zinc-600">
                {TIERS.map((tier) => <option key={tier}>{tier}</option>)}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-zinc-300">Repository URL <span className="text-zinc-500">(optional)</span></span>
              <input type="url" value={form.repoUrl} onChange={(event) => setForm({ ...form, repoUrl: event.target.value })} placeholder="https://github.com/org/repository" className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] px-3 py-1.5 text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-zinc-600" />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-zinc-300">On-call email <span className="text-zinc-500">(optional)</span></span>
              <input type="email" value={form.onCallEmail} onChange={(event) => setForm({ ...form, onCallEmail: event.target.value })} className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] px-3 py-1.5 text-sm text-zinc-100 outline-none focus:border-zinc-600" />
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-zinc-800/80 pt-3.5">
            <button type="button" onClick={onClose} className="rounded-md border border-zinc-800/80 bg-[#09090b] px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Cancel</button>
            <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-md bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400 disabled:opacity-50">
              {submitting && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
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
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-zinc-100">Services</h1>
          <p className="mt-0.5 text-xs text-zinc-500">Service ownership, criticality, and live health.</p>
        </div>
        {isAdmin && (
          <button type="button" onClick={() => setShowCreate(true)} className="inline-flex items-center justify-center gap-1.5 rounded-md bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-sky-400">
            <Plus className="h-3.5 w-3.5" />
            Add Service
          </button>
        )}
      </div>

      {error && <div role="alert" className="flex items-start justify-between gap-4 rounded-md border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
        <span>{error}</span>
        <button type="button" onClick={loadServices} className="shrink-0 font-medium text-red-200 underline underline-offset-2">Retry</button>
      </div>}

      {loading ? (
        <div className="flex min-h-48 items-center justify-center gap-2 text-xs text-zinc-500">
          <LoaderCircle className="h-4 w-4 animate-spin text-zinc-400" />
          Loading services…
        </div>
      ) : !error && services.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-800/80 bg-[#111113] px-6 py-14 text-center">
          <Server className="mx-auto h-7 w-7 text-zinc-600" />
          <h2 className="mt-3 text-sm font-medium text-zinc-200">No services yet</h2>
          <p className="mt-1 text-xs text-zinc-500">The service catalog is currently empty.</p>
          {isAdmin && <button type="button" onClick={() => setShowCreate(true)} className="mt-3 text-xs font-medium text-zinc-200 underline underline-offset-2 hover:text-white">Add the first service</button>}
        </div>
      ) : !error && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {services.map((service) => (
            <article key={service._id} className="rounded-lg border border-zinc-800/80 bg-[#111113] p-4 transition-colors hover:border-zinc-700/80">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="rounded-md border border-zinc-800/80 bg-[#09090b] p-2 text-zinc-400">
                    <Activity className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-zinc-100">{service.name}</h2>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-500">{service.slug}</p>
                  </div>
                </div>
                <HealthBadge status={service.status} />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-zinc-800/80 pt-3">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Tier</p>
                  <p className="mt-0.5 font-mono text-xs font-medium text-zinc-200">{service.tier || 'tier-2'}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Owner team</p>
                  <p className="mt-0.5 truncate text-xs font-medium text-zinc-200">{service.ownerTeam}</p>
                </div>
              </div>
              {(service.repoUrl || service.onCallEmail) && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-2.5 text-xs">
                  {service.onCallEmail && <a href={`mailto:${service.onCallEmail}`} className="truncate font-mono text-[11px] text-zinc-400 hover:text-zinc-200">{service.onCallEmail}</a>}
                  {service.repoUrl && <a href={service.repoUrl} target="_blank" rel="noreferrer" aria-label={`${service.name} repository`} className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-100"><ExternalLink className="h-3 w-3" />Repository</a>}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {showCreate && <ServiceModal onClose={() => setShowCreate(false)} onCreated={handleCreated} />}
    </div>
  );
}
