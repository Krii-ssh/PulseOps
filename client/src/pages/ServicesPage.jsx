import { useCallback, useEffect, useState } from 'react';
import { Activity, ExternalLink, LoaderCircle, Plus, Server, X } from 'lucide-react';
import { extractApiError } from '../api/client.js';
import { createService, listServices } from '../api/services.js';
import { useAuth } from '../context/AuthContext.jsx';

const TIERS = ['tier-0', 'tier-1', 'tier-2', 'tier-3'];

const healthStyles = {
  healthy: { dot: 'bg-emerald-400' },
  degraded: { dot: 'bg-amber-400' },
  down: { dot: 'bg-red-400' },
};

function HealthBadge({ status }) {
  const styles = healthStyles[status] || healthStyles.healthy;
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium capitalize text-[#e3e2da]">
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
      <section role="dialog" aria-modal="true" aria-labelledby="add-service-title" className="w-full max-w-lg rounded-[var(--r-lg)] border border-[var(--p-hairline)] bg-[#1f2725]">
        <div className="flex items-center justify-between border-b border-[var(--p-hairline)] px-4 py-3.5">
          <div>
            <h2 id="add-service-title" className="text-sm font-semibold text-[#e3e2da]">Add service</h2>
            <p className="mt-0.5 text-xs text-[#8e948d]">Register a service in the catalog.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="flex h-9 w-9 items-center justify-center rounded-[var(--r-sm)] text-[#8e948d] hover:bg-[#161c1a] hover:text-[#e3e2da]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5 p-4">
          {error && <p role="alert" className="rounded-[var(--r-sm)] border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[#e3e2da]">Service name</span>
              <input required maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="h-10 w-full rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3 text-sm text-[#e3e2da] outline-none focus:border-[#9fc7b8]" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[#e3e2da]">Slug</span>
              <input required value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value.toLowerCase().replace(/\s+/g, '-') })} placeholder="payments-api" className="h-10 w-full rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3 font-mono text-xs text-[#e3e2da] placeholder-[#8e948d]/60 outline-none focus:border-[#9fc7b8]" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[#e3e2da]">Owner team</span>
              <input required value={form.ownerTeam} onChange={(event) => setForm({ ...form, ownerTeam: event.target.value })} className="h-10 w-full rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3 text-sm text-[#e3e2da] outline-none focus:border-[#9fc7b8]" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[#e3e2da]">Tier</span>
              <select value={form.tier} onChange={(event) => setForm({ ...form, tier: event.target.value })} className="h-10 w-full rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3 font-mono text-xs text-[#e3e2da] outline-none focus:border-[#9fc7b8]">
                {TIERS.map((tier) => <option key={tier}>{tier}</option>)}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-[#e3e2da]">Repository URL <span className="text-[#8e948d]">(optional)</span></span>
              <input type="url" value={form.repoUrl} onChange={(event) => setForm({ ...form, repoUrl: event.target.value })} placeholder="https://github.com/org/repository" className="h-10 w-full rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3 text-sm text-[#e3e2da] placeholder-[#8e948d]/60 outline-none focus:border-[#9fc7b8]" />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-[#e3e2da]">On-call email <span className="text-[#8e948d]">(optional)</span></span>
              <input type="email" value={form.onCallEmail} onChange={(event) => setForm({ ...form, onCallEmail: event.target.value })} className="h-10 w-full rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3 text-sm text-[#e3e2da] outline-none focus:border-[#9fc7b8]" />
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--p-hairline)] pt-3.5">
            <button type="button" onClick={onClose} className="sre-btn-secondary min-h-10 rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3.5 py-1.5 text-xs font-medium text-[#e3e2da]">Cancel</button>
            <button type="submit" disabled={submitting} className="sre-btn-primary inline-flex min-h-10 items-center gap-2 rounded-[var(--r-sm)] bg-[#9fc7b8] px-3.5 py-1.5 text-xs font-semibold text-[#161c1a] disabled:opacity-50">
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
          <h1 className="text-xl font-medium tracking-[-0.025em] text-[#e3e2da]">Services</h1>
          <p className="mt-0.5 text-xs text-[#8e948d]">Service ownership, criticality, and live health.</p>
        </div>
        {isAdmin && (
          <button type="button" onClick={() => setShowCreate(true)} className="sre-btn-primary inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--r-sm)] bg-[#9fc7b8] px-4 py-2 text-xs font-semibold text-[#161c1a] sm:min-h-9">
            <Plus className="h-3.5 w-3.5" />
            Add Service
          </button>
        )}
      </div>

      {error && <div role="alert" className="flex items-start justify-between gap-4 rounded-[var(--r-sm)] border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
        <span>{error}</span>
        <button type="button" onClick={loadServices} className="shrink-0 font-medium text-red-200 underline underline-offset-2">Retry</button>
      </div>}

      {loading ? (
        <div className="flex min-h-48 items-center justify-center gap-2 font-mono text-xs text-[#8e948d]">
          <LoaderCircle className="h-4 w-4 animate-spin text-[#9fc7b8]" />
          Loading services…
        </div>
      ) : !error && services.length === 0 ? (
        <div className="rounded-[var(--r-lg)] border border-dashed border-[var(--p-hairline)] bg-[#1f2725] px-6 py-14 text-center">
          <Server className="mx-auto h-7 w-7 text-[#8e948d]" />
          <h2 className="mt-3 text-sm font-medium text-[#e3e2da]">No services yet</h2>
          <p className="mt-1 text-xs text-[#8e948d]">The service catalog is currently empty.</p>
          {isAdmin && <button type="button" onClick={() => setShowCreate(true)} className="mt-3 text-xs font-medium text-[#9fc7b8] underline underline-offset-2 hover:text-[#e3e2da]">Add the first service</button>}
        </div>
      ) : !error && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {services.map((service) => (
            <article key={service._id} className="sre-card-lift rounded-[var(--r-lg)] border border-[var(--p-hairline)] bg-[#1f2725] p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] p-2 text-[#8e948d]">
                    <Activity className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-[#e3e2da]">{service.name}</h2>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-[#8e948d]">{service.slug}</p>
                  </div>
                </div>
                <HealthBadge status={service.status} />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--p-hairline)] pt-3">
                <div>
                  <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#8e948d]">Tier</p>
                  <p className="mt-0.5 font-mono text-xs font-medium text-[#e3e2da]">{service.tier || 'tier-2'}</p>
                </div>
                <div>
                  <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#8e948d]">Owner team</p>
                  <p className="mt-0.5 truncate text-xs font-medium text-[#e3e2da]">{service.ownerTeam}</p>
                </div>
              </div>
              {(service.repoUrl || service.onCallEmail) && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--p-hairline)] pt-2.5 text-xs">
                  {service.onCallEmail && <a href={`mailto:${service.onCallEmail}`} className="truncate font-mono text-[11px] text-[#8e948d] hover:text-[#e3e2da]">{service.onCallEmail}</a>}
                  {service.repoUrl && <a href={service.repoUrl} target="_blank" rel="noreferrer" aria-label={`${service.name} repository`} className="inline-flex items-center gap-1 text-xs text-[#9fc7b8] hover:text-[#e3e2da]"><ExternalLink className="h-3 w-3" />Repository</a>}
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
