import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  LoaderCircle,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { extractApiError } from '../api/client.js';
import { createRunbook, deleteRunbook, listRunbooks } from '../api/runbooks.js';
import { listServices } from '../api/services.js';
import { useAuth } from '../context/AuthContext.jsx';

const SEVERITIES = ['P1', 'P2', 'P3', 'P4'];

const severityStyles = {
  P1: 'border-red-500/35 bg-red-500/10 text-red-400',
  P2: 'border-orange-500/35 bg-orange-500/10 text-orange-400',
  P3: 'border-amber-500/35 bg-amber-500/10 text-amber-400',
  P4: 'border-sky-500/35 bg-sky-500/10 text-sky-400',
};

function RunbookModal({ services, onClose, onCreated }) {
  const [form, setForm] = useState({
    title: '',
    serviceId: services[0]?._id || '',
    severityScope: '',
    summary: '',
    steps: '',
    tags: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await createRunbook({
        title: form.title,
        serviceId: form.serviceId,
        ...(form.severityScope ? { severityScope: form.severityScope } : {}),
        summary: form.summary,
        steps: form.steps,
        tags: form.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
      });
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
      <section role="dialog" aria-modal="true" aria-labelledby="create-runbook-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[var(--r-lg)] border border-[var(--p-hairline)] bg-[#1f2725]">
        <div className="sticky top-0 flex items-center justify-between border-b border-[var(--p-hairline)] bg-[#1f2725] px-4 py-3.5">
          <div>
            <h2 id="create-runbook-title" className="text-sm font-semibold text-[#e3e2da]">Create runbook</h2>
            <p className="mt-0.5 text-xs text-[#8e948d]">Add operational guidance for a service.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="flex h-9 w-9 items-center justify-center rounded-[var(--r-sm)] text-[#8e948d] hover:bg-[#161c1a] hover:text-[#e3e2da]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5 p-4">
          {error && <p role="alert" className="rounded-[var(--r-sm)] border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#e3e2da]">Title</span>
            <input required maxLength={200} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="h-10 w-full rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3 text-sm text-[#e3e2da] outline-none focus:border-[#9fc7b8]" />
          </label>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[#e3e2da]">Service</span>
              <select required value={form.serviceId} onChange={(event) => setForm({ ...form, serviceId: event.target.value })} className="h-10 w-full rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3 text-sm text-[#e3e2da] outline-none focus:border-[#9fc7b8]">
                <option value="" disabled>Select a service</option>
                {services.map((service) => <option key={service._id} value={service._id}>{service.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[#e3e2da]">Severity scope <span className="text-[#8e948d]">(optional)</span></span>
              <select value={form.severityScope} onChange={(event) => setForm({ ...form, severityScope: event.target.value })} className="h-10 w-full rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3 font-mono text-xs text-[#e3e2da] outline-none focus:border-[#9fc7b8]">
                <option value="">All severities</option>
                {SEVERITIES.map((severity) => <option key={severity}>{severity}</option>)}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#e3e2da]">Summary</span>
            <input value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} className="h-10 w-full rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3 text-sm text-[#e3e2da] outline-none focus:border-[#9fc7b8]" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#e3e2da]">Steps</span>
            <textarea required rows={8} value={form.steps} onChange={(event) => setForm({ ...form, steps: event.target.value })} placeholder="1. Confirm the alert and scope…&#10;2. Check recent changes…&#10;3. Validate recovery…" className="w-full resize-y rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3 py-2 font-mono text-xs text-[#e3e2da] placeholder-[#8e948d]/60 outline-none focus:border-[#9fc7b8]" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[#e3e2da]">Tags <span className="text-[#8e948d]">(comma-separated)</span></span>
            <input value={form.tags} onChange={(event) => setForm({ ...form, tags: event.target.value })} placeholder="database, latency, recovery" className="h-10 w-full rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3 text-sm text-[#e3e2da] placeholder-[#8e948d]/60 outline-none focus:border-[#9fc7b8]" />
          </label>
          <div className="flex justify-end gap-2 border-t border-[var(--p-hairline)] pt-3.5">
            <button type="button" onClick={onClose} className="sre-btn-secondary min-h-10 rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3.5 py-1.5 text-xs font-medium text-[#e3e2da]">Cancel</button>
            <button type="submit" disabled={submitting || services.length === 0} className="sre-btn-primary inline-flex min-h-10 items-center gap-2 rounded-[var(--r-sm)] bg-[#9fc7b8] px-3.5 py-1.5 text-xs font-semibold text-[#161c1a] disabled:opacity-50">
              {submitting && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
              Create runbook
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function RunbooksPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [services, setServices] = useState([]);
  const [runbooks, setRunbooks] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [queryInput, setQueryInput] = useState('');
  const [filters, setFilters] = useState({ q: '', serviceId: '' });
  const [loading, setLoading] = useState(true);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [error, setError] = useState('');
  const [servicesError, setServicesError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadRunbooks = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        ...(filters.q ? { q: filters.q } : {}),
        ...(filters.serviceId ? { serviceId: filters.serviceId } : {}),
      };
      const { runbooks: result } = await listRunbooks(params);
      setRunbooks(result);
      setSelectedId((current) => result.some((runbook) => runbook._id === current)
        ? current
        : result[0]?._id || '');
      setError('');
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadRunbooks();
  }, [loadRunbooks]);

  useEffect(() => {
    let active = true;
    listServices()
      .then(({ services: result }) => {
        if (active) setServices(result);
      })
      .catch((err) => {
        if (active) setServicesError(extractApiError(err).message);
      })
      .finally(() => {
        if (active) setServicesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedRunbook = useMemo(
    () => runbooks.find((runbook) => runbook._id === selectedId) || null,
    [runbooks, selectedId]
  );
  const serviceNames = useMemo(
    () => new Map(services.map((service) => [service._id, service.name])),
    [services]
  );

  function applySearch(event) {
    event.preventDefault();
    setFilters((current) => ({ ...current, q: queryInput.trim() }));
  }

  async function handleCreated() {
    setShowCreate(false);
    await loadRunbooks();
  }

  async function handleDelete() {
    if (!selectedRunbook || !window.confirm(`Delete "${selectedRunbook.title}"?`)) return;
    setDeleting(true);
    setError('');
    try {
      const deletedId = selectedRunbook._id;
      await deleteRunbook(deletedId);
      const remaining = runbooks.filter((runbook) => runbook._id !== deletedId);
      setRunbooks(remaining);
      setSelectedId(remaining[0]?._id || '');
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-medium tracking-[-0.025em] text-[#e3e2da]">Runbooks</h1>
          <p className="mt-0.5 text-xs text-[#8e948d]">Operational playbooks for responding to service incidents.</p>
        </div>
        {isAdmin && (
          <button type="button" onClick={() => setShowCreate(true)} disabled={!services.length} className="sre-btn-primary inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--r-sm)] bg-[#9fc7b8] px-4 py-2 text-xs font-semibold text-[#161c1a] disabled:opacity-50 sm:min-h-9">
            <Plus className="h-3.5 w-3.5" />
            Create Runbook
          </button>
        )}
      </div>

      {servicesError && <p role="alert" className="rounded-[var(--r-sm)] border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">Unable to load services: {servicesError}</p>}
      {error && <div role="alert" className="flex items-start justify-between gap-4 rounded-[var(--r-sm)] border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
        <span>{error}</span>
        <button type="button" onClick={loadRunbooks} className="shrink-0 font-medium text-red-200 underline underline-offset-2">Retry</button>
      </div>}

      <form onSubmit={applySearch} className="grid gap-2.5 rounded-[var(--r-lg)] border border-[var(--p-hairline)] bg-[#1f2725] p-3 sm:grid-cols-[minmax(220px,1fr)_minmax(200px,0.7fr)_auto]">
        <label className="relative">
          <span className="sr-only">Search runbooks</span>
          <Search className="pointer-events-none absolute left-2.5 top-3 h-3.5 w-3.5 text-[#8e948d] sm:top-2.5" />
          <input value={queryInput} onChange={(event) => setQueryInput(event.target.value)} placeholder="Search title, summary, or tags…" className="h-10 w-full rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] pl-8 pr-3 text-xs text-[#e3e2da] placeholder-[#8e948d]/60 outline-none focus:border-[#9fc7b8] sm:h-9" />
        </label>
        <label>
          <span className="sr-only">Filter by service</span>
          <select aria-label="Filter by service" value={filters.serviceId} onChange={(event) => setFilters({ ...filters, serviceId: event.target.value })} disabled={servicesLoading} className="h-10 w-full rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-2.5 text-xs text-[#e3e2da] outline-none focus:border-[#9fc7b8] disabled:opacity-60 sm:h-9">
            <option value="">{servicesLoading ? 'Loading services…' : 'All services'}</option>
            {services.map((service) => <option key={service._id} value={service._id}>{service.name}</option>)}
          </select>
        </label>
        <button type="submit" className="sre-btn-secondary h-10 rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3.5 text-xs font-medium text-[#e3e2da] sm:h-9">Search</button>
      </form>

      {loading ? (
        <div className="flex min-h-56 items-center justify-center gap-2 font-mono text-xs text-[#8e948d]">
          <LoaderCircle className="h-4 w-4 animate-spin text-[#9fc7b8]" />
          Loading runbooks…
        </div>
      ) : !error && runbooks.length === 0 ? (
        <div className="rounded-[var(--r-lg)] border border-dashed border-[var(--p-hairline)] bg-[#1f2725] px-6 py-14 text-center">
          <BookOpen className="mx-auto h-7 w-7 text-[#8e948d]" />
          <h2 className="mt-3 text-sm font-medium text-[#e3e2da]">No runbooks found</h2>
          <p className="mt-1 text-xs text-[#8e948d]">Try another search or service filter.</p>
          {isAdmin && services.length > 0 && <button type="button" onClick={() => setShowCreate(true)} className="mt-3 text-xs font-medium text-[#9fc7b8] underline underline-offset-2 hover:text-[#e3e2da]">Create a runbook</button>}
        </div>
      ) : !error && (
        <section className="grid min-h-[520px] overflow-hidden rounded-[var(--r-lg)] border border-[var(--p-hairline)] bg-[#1f2725] lg:grid-cols-[280px_minmax(0,1fr)]">
          <nav aria-label="Runbook results" className="border-b border-[var(--p-hairline)] lg:border-b-0 lg:border-r">
            <div className="border-b border-[var(--p-hairline)] bg-[#161c1a] px-3.5 py-2.5">
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#8e948d]">{runbooks.length} runbook{runbooks.length === 1 ? '' : 's'}</p>
            </div>
            <div className="max-h-[65vh] divide-y divide-[var(--p-hairline)] overflow-y-auto">
              {runbooks.map((runbook) => (
                <button key={runbook._id} type="button" onClick={() => setSelectedId(runbook._id)} className={`relative min-h-14 w-full px-3.5 py-3 text-left transition-colors ${selectedId === runbook._id ? 'bg-[#161c1a] before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-[#9fc7b8]' : 'hover:bg-[#161c1a]/50'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-xs font-medium ${selectedId === runbook._id ? 'text-[#e3e2da]' : 'text-[#e3e2da]/85'}`}>{runbook.title}</span>
                    <ChevronRight className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${selectedId === runbook._id ? 'text-[#9fc7b8]' : 'text-[#8e948d]'}`} />
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <p className="text-[11px] text-[#8e948d]">{serviceNames.get(runbook.serviceId) || 'Service'}</p>
                    {runbook.severityScope && (
                      <span className={`inline-flex items-center gap-1 rounded-[var(--r-sm)] border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${severityStyles[runbook.severityScope] || severityStyles.P4}`}>
                        <ShieldAlert className="h-2.5 w-2.5" />{runbook.severityScope}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </nav>

          <article className="min-w-0 p-5">
            {selectedRunbook ? (
              <>
                <div className="flex flex-col gap-3 border-b border-[var(--p-hairline)] pb-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-2 py-0.5 text-[11px] font-medium text-[#e3e2da]">
                        {serviceNames.get(selectedRunbook.serviceId) || 'Service'}
                      </span>
                      {selectedRunbook.severityScope && (
                        <span className={`rounded-[var(--r-sm)] border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${severityStyles[selectedRunbook.severityScope] || severityStyles.P4}`}>
                          {selectedRunbook.severityScope}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2.5 text-base font-semibold text-[#e3e2da]">{selectedRunbook.title}</h2>
                    {selectedRunbook.summary && <p className="mt-1.5 max-w-3xl text-xs leading-5 text-[#8e948d]">{selectedRunbook.summary}</p>}
                    {selectedRunbook.tags?.length > 0 && <div className="mt-2.5 flex flex-wrap gap-1.5">{selectedRunbook.tags.map((tag) => <span key={tag} className="rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-2 py-0.5 font-mono text-[11px] text-[#8e948d]">{tag}</span>)}</div>}
                  </div>
                  {isAdmin && <button type="button" onClick={handleDelete} disabled={deleting} className="sre-btn-secondary inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-[var(--r-sm)] border border-red-500/35 bg-[#161c1a] px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-50 sm:min-h-8">
                    {deleting ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    Delete
                  </button>}
                </div>
                <div className="mt-4">
                  <h3 className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#8e948d]">Response steps</h3>
                  <pre className="mt-2.5 overflow-x-auto whitespace-pre-wrap rounded-[var(--r-md)] border border-[var(--p-hairline)] bg-[#161c1a] p-4 font-mono text-xs leading-6 text-[#e3e2da]">{selectedRunbook.steps}</pre>
                </div>
              </>
            ) : (
              <div className="flex h-full min-h-64 items-center justify-center text-xs text-[#8e948d]">Select a runbook to view its steps.</div>
            )}
          </article>
        </section>
      )}

      {showCreate && <RunbookModal services={services} onClose={() => setShowCreate(false)} onCreated={handleCreated} />}
    </div>
  );
}
