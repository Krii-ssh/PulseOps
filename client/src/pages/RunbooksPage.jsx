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
  P1: 'border-red-500/30 bg-red-500/10 text-red-400',
  P2: 'border-orange-500/30 bg-orange-500/10 text-orange-400',
  P3: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
  P4: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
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
      <section role="dialog" aria-modal="true" aria-labelledby="create-runbook-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-zinc-800/80 bg-[#111113]">
        <div className="sticky top-0 flex items-center justify-between border-b border-zinc-800/80 bg-[#111113] px-4 py-3.5">
          <div>
            <h2 id="create-runbook-title" className="text-sm font-semibold text-zinc-100">Create runbook</h2>
            <p className="mt-0.5 text-xs text-zinc-500">Add operational guidance for a service.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5 p-4">
          {error && <p role="alert" className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-300">Title</span>
            <input required maxLength={200} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] px-3 py-1.5 text-sm text-zinc-100 outline-none focus:border-zinc-600" />
          </label>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-300">Service</span>
              <select required value={form.serviceId} onChange={(event) => setForm({ ...form, serviceId: event.target.value })} className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] px-3 py-1.5 text-sm text-zinc-100 outline-none focus:border-zinc-600">
                <option value="" disabled>Select a service</option>
                {services.map((service) => <option key={service._id} value={service._id}>{service.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-300">Severity scope <span className="text-zinc-500">(optional)</span></span>
              <select value={form.severityScope} onChange={(event) => setForm({ ...form, severityScope: event.target.value })} className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] px-3 py-1.5 font-mono text-sm text-zinc-100 outline-none focus:border-zinc-600">
                <option value="">All severities</option>
                {SEVERITIES.map((severity) => <option key={severity}>{severity}</option>)}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-300">Summary</span>
            <input value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] px-3 py-1.5 text-sm text-zinc-100 outline-none focus:border-zinc-600" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-300">Steps</span>
            <textarea required rows={8} value={form.steps} onChange={(event) => setForm({ ...form, steps: event.target.value })} placeholder="1. Confirm the alert and scope…&#10;2. Check recent changes…&#10;3. Validate recovery…" className="w-full resize-y rounded-md border border-zinc-800/80 bg-[#09090b] px-3 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-zinc-600" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-300">Tags <span className="text-zinc-500">(comma-separated)</span></span>
            <input value={form.tags} onChange={(event) => setForm({ ...form, tags: event.target.value })} placeholder="database, latency, recovery" className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] px-3 py-1.5 text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-zinc-600" />
          </label>
          <div className="flex justify-end gap-2 border-t border-zinc-800/80 pt-3.5">
            <button type="button" onClick={onClose} className="rounded-md border border-zinc-800/80 bg-[#09090b] px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-900">Cancel</button>
            <button type="submit" disabled={submitting || services.length === 0} className="inline-flex items-center gap-2 rounded-md bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400 disabled:opacity-50">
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
          <h1 className="text-lg font-semibold tracking-tight text-zinc-100">Runbooks</h1>
          <p className="mt-0.5 text-xs text-zinc-500">Operational playbooks for responding to service incidents.</p>
        </div>
        {isAdmin && (
          <button type="button" onClick={() => setShowCreate(true)} disabled={!services.length} className="inline-flex items-center justify-center gap-1.5 rounded-md bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-sky-400 disabled:opacity-50">
            <Plus className="h-3.5 w-3.5" />
            Create Runbook
          </button>
        )}
      </div>

      {servicesError && <p role="alert" className="rounded-md border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">Unable to load services: {servicesError}</p>}
      {error && <div role="alert" className="flex items-start justify-between gap-4 rounded-md border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
        <span>{error}</span>
        <button type="button" onClick={loadRunbooks} className="shrink-0 font-medium text-red-200 underline underline-offset-2">Retry</button>
      </div>}

      <form onSubmit={applySearch} className="grid gap-2.5 rounded-lg border border-zinc-800/80 bg-[#111113] p-3 sm:grid-cols-[minmax(220px,1fr)_minmax(200px,0.7fr)_auto]">
        <label className="relative">
          <span className="sr-only">Search runbooks</span>
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" />
          <input value={queryInput} onChange={(event) => setQueryInput(event.target.value)} placeholder="Search title, summary, or tags…" className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] py-1.5 pl-8 pr-3 text-xs text-zinc-200 placeholder-zinc-600 outline-none focus:border-zinc-600" />
        </label>
        <label>
          <span className="sr-only">Filter by service</span>
          <select aria-label="Filter by service" value={filters.serviceId} onChange={(event) => setFilters({ ...filters, serviceId: event.target.value })} disabled={servicesLoading} className="w-full rounded-md border border-zinc-800/80 bg-[#09090b] px-2.5 py-1.5 text-xs text-zinc-200 outline-none focus:border-zinc-600 disabled:opacity-60">
            <option value="">{servicesLoading ? 'Loading services…' : 'All services'}</option>
            {services.map((service) => <option key={service._id} value={service._id}>{service.name}</option>)}
          </select>
        </label>
        <button type="submit" className="rounded-md border border-zinc-800/80 bg-[#09090b] px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-900 hover:text-zinc-100">Search</button>
      </form>

      {loading ? (
        <div className="flex min-h-56 items-center justify-center gap-2 text-xs text-zinc-500">
          <LoaderCircle className="h-4 w-4 animate-spin text-zinc-400" />
          Loading runbooks…
        </div>
      ) : !error && runbooks.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-800/80 bg-[#111113] px-6 py-14 text-center">
          <BookOpen className="mx-auto h-7 w-7 text-zinc-600" />
          <h2 className="mt-3 text-sm font-medium text-zinc-200">No runbooks found</h2>
          <p className="mt-1 text-xs text-zinc-500">Try another search or service filter.</p>
          {isAdmin && services.length > 0 && <button type="button" onClick={() => setShowCreate(true)} className="mt-3 text-xs font-medium text-zinc-200 underline underline-offset-2 hover:text-white">Create a runbook</button>}
        </div>
      ) : !error && (
        <section className="grid min-h-[520px] overflow-hidden rounded-lg border border-zinc-800/80 bg-[#111113] lg:grid-cols-[280px_minmax(0,1fr)]">
          <nav aria-label="Runbook results" className="border-b border-zinc-800/80 lg:border-b-0 lg:border-r">
            <div className="border-b border-zinc-800/80 px-3.5 py-2.5">
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-500">{runbooks.length} runbook{runbooks.length === 1 ? '' : 's'}</p>
            </div>
            <div className="max-h-[65vh] overflow-y-auto divide-y divide-zinc-800/80">
              {runbooks.map((runbook) => (
                <button key={runbook._id} type="button" onClick={() => setSelectedId(runbook._id)} className={`w-full px-3.5 py-3 text-left transition-colors ${selectedId === runbook._id ? 'bg-zinc-800/70' : 'hover:bg-zinc-900/60'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-xs font-medium ${selectedId === runbook._id ? 'text-zinc-100' : 'text-zinc-300'}`}>{runbook.title}</span>
                    <ChevronRight className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${selectedId === runbook._id ? 'text-zinc-300' : 'text-zinc-600'}`} />
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <p className="text-[11px] text-zinc-500">{serviceNames.get(runbook.serviceId) || 'Service'}</p>
                    {runbook.severityScope && (
                      <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${severityStyles[runbook.severityScope] || severityStyles.P4}`}>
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
                <div className="flex flex-col gap-3 border-b border-zinc-800/80 pb-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-zinc-800/80 bg-[#09090b] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                        {serviceNames.get(selectedRunbook.serviceId) || 'Service'}
                      </span>
                      {selectedRunbook.severityScope && (
                        <span className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${severityStyles[selectedRunbook.severityScope] || severityStyles.P4}`}>
                          {selectedRunbook.severityScope}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2.5 text-base font-semibold text-zinc-100">{selectedRunbook.title}</h2>
                    {selectedRunbook.summary && <p className="mt-1.5 max-w-3xl text-xs leading-5 text-zinc-400">{selectedRunbook.summary}</p>}
                    {selectedRunbook.tags?.length > 0 && <div className="mt-2.5 flex flex-wrap gap-1.5">{selectedRunbook.tags.map((tag) => <span key={tag} className="rounded-md border border-zinc-800/80 bg-[#09090b] px-2 py-0.5 font-mono text-[11px] text-zinc-400">{tag}</span>)}</div>}
                  </div>
                  {isAdmin && <button type="button" onClick={handleDelete} disabled={deleting} className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-zinc-800/80 bg-[#09090b] px-2.5 py-1.5 text-xs font-medium text-red-400 hover:border-red-500/40 hover:bg-red-500/10 disabled:opacity-50">
                    {deleting ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    Delete
                  </button>}
                </div>
                <div className="mt-4">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Response steps</h3>
                  <pre className="mt-2.5 overflow-x-auto whitespace-pre-wrap rounded-lg border border-zinc-800/80 bg-[#09090b] p-4 font-mono text-xs leading-6 text-zinc-300">{selectedRunbook.steps}</pre>
                </div>
              </>
            ) : (
              <div className="flex h-full min-h-64 items-center justify-center text-xs text-zinc-500">Select a runbook to view its steps.</div>
            )}
          </article>
        </section>
      )}

      {showCreate && <RunbookModal services={services} onClose={() => setShowCreate(false)} onCreated={handleCreated} />}
    </div>
  );
}
