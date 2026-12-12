import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  LoaderCircle,
  Plus,
  Search,
  Send,
  X,
} from 'lucide-react';
import { extractApiError } from '../api/client.js';
import {
  addIncidentTimelineEntry,
  createIncident,
  getIncident,
  listIncidents,
  updateIncidentStatus,
} from '../api/incidents.js';
import { listRunbooks } from '../api/runbooks.js';
import { listServices } from '../api/services.js';

const PAGE_SIZE = 20;
const SEVERITIES = ['P1', 'P2', 'P3', 'P4'];
const STATUSES = ['OPEN', 'INVESTIGATING', 'MITIGATED', 'RESOLVED'];
const TRANSITIONS = {
  OPEN: ['INVESTIGATING', 'MITIGATED'],
  INVESTIGATING: ['MITIGATED', 'RESOLVED'],
  MITIGATED: ['RESOLVED', 'INVESTIGATING'],
  RESOLVED: ['INVESTIGATING'],
};

const severityStyles = {
  P1: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  P2: 'border-orange-500/30 bg-orange-500/10 text-orange-300',
  P3: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  P4: 'border-slate-600 bg-slate-800 text-slate-300',
};

const statusStyles = {
  OPEN: 'bg-rose-500/10 text-rose-300',
  INVESTIGATING: 'bg-amber-500/10 text-amber-300',
  MITIGATED: 'bg-cyan-500/10 text-cyan-300',
  RESOLVED: 'bg-emerald-500/10 text-emerald-300',
};

function getServiceName(service) {
  return typeof service === 'object' ? service?.name || 'Unknown service' : 'Unknown service';
}

function getAssigneeName(assignee) {
  return typeof assignee === 'object' ? assignee?.name || 'Unassigned' : 'Unassigned';
}

function getAge(date) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

function formatDate(date) {
  return new Date(date).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function SeverityBadge({ severity }) {
  return (
    <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${severityStyles[severity] || severityStyles.P4}`}>
      {severity}
    </span>
  );
}

function StatusPill({ status }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[status] || 'bg-slate-800 text-slate-300'}`}>
      {status?.toLowerCase().replace('_', ' ')}
    </span>
  );
}

function IncidentModal({ services, onClose, onCreated }) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    serviceId: services[0]?._id || '',
    severity: 'P2',
    runbookId: '',
  });
  const [runbooks, setRunbooks] = useState([]);
  const [loadingRunbooks, setLoadingRunbooks] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!form.serviceId) {
      setRunbooks([]);
      return;
    }

    let active = true;
    setLoadingRunbooks(true);
    listRunbooks({ serviceId: form.serviceId })
      .then(({ runbooks: results }) => {
        if (active) setRunbooks(results);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err).message);
      })
      .finally(() => {
        if (active) setLoadingRunbooks(false);
      });

    return () => {
      active = false;
    };
  }, [form.serviceId]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        title: form.title,
        description: form.description,
        serviceId: form.serviceId,
        severity: form.severity,
        ...(form.runbookId ? { runbookId: form.runbookId } : {}),
      };
      await createIncident(payload);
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
      <section role="dialog" aria-modal="true" aria-labelledby="new-incident-title" className="w-full max-w-xl rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 id="new-incident-title" className="font-semibold text-white">New incident</h2>
            <p className="mt-1 text-xs text-slate-400">Create an incident for the on-call team.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p>}
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-300">Title</span>
            <input required maxLength={200} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-300">Description</span>
            <textarea required rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="w-full resize-y rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500" />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">Service</span>
              <select required value={form.serviceId} onChange={(event) => setForm({ ...form, serviceId: event.target.value, runbookId: '' })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500">
                <option value="" disabled>Select a service</option>
                {services.map((service) => <option key={service._id} value={service._id}>{service.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">Severity</span>
              <select value={form.severity} onChange={(event) => setForm({ ...form, severity: event.target.value })} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500">
                {SEVERITIES.map((severity) => <option key={severity}>{severity}</option>)}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-300">Runbook <span className="text-slate-500">(optional)</span></span>
            <select value={form.runbookId} onChange={(event) => setForm({ ...form, runbookId: event.target.value })} disabled={loadingRunbooks || !form.serviceId} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500 disabled:opacity-60">
              <option value="">{loadingRunbooks ? 'Loading runbooks…' : 'No runbook linked'}</option>
              {runbooks.map((runbook) => <option key={runbook._id} value={runbook._id}>{runbook.title}</option>)}
            </select>
          </label>
          <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800">Cancel</button>
            <button type="submit" disabled={submitting || services.length === 0} className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50">
              {submitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
              Create incident
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function IncidentDrawer({ incident, onClose, onChanged }) {
  const [rootCause, setRootCause] = useState('');
  const [showResolve, setShowResolve] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  useEffect(() => {
    setRootCause('');
    setShowResolve(false);
    setNote('');
    setError('');
  }, [incident._id]);

  async function transitionTo(status) {
    setWorking(true);
    setError('');
    try {
      await updateIncidentStatus(incident._id, {
        status,
        ...(status === 'RESOLVED' ? { rootCause } : {}),
      });
      setRootCause('');
      setShowResolve(false);
      await onChanged(incident._id);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setWorking(false);
    }
  }

  async function submitNote(event) {
    event.preventDefault();
    setWorking(true);
    setError('');
    try {
      await addIncidentTimelineEntry(incident._id, note);
      setNote('');
      await onChanged(incident._id);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setWorking(false);
    }
  }

  const runbook = incident.runbookId && typeof incident.runbookId === 'object'
    ? incident.runbookId
    : null;

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/60" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <aside role="dialog" aria-modal="true" aria-labelledby="incident-detail-title" className="ml-auto flex h-full w-full max-w-2xl flex-col border-l border-slate-800 bg-slate-950 shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-800 px-6 py-5">
          <div className="flex min-w-0 items-start gap-3">
            <SeverityBadge severity={incident.severity} />
            <div className="min-w-0">
              <h2 id="incident-detail-title" className="text-lg font-semibold text-white">{incident.title}</h2>
              <p className="mt-1 text-sm text-slate-400">{getServiceName(incident.serviceId)} · Created {formatDate(incident.createdAt)}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close incident details" className="ml-3 rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {error && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p>}
          <section>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={incident.status} />
              <span className="text-xs text-slate-500">Reported by {getAssigneeName(incident.reporterId) === 'Unassigned' ? incident.reporterId?.email || 'Responder' : incident.reporterId.name}</span>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">{incident.description}</p>
            {incident.rootCause && (
              <p className="mt-3 rounded-lg border border-slate-800 bg-slate-900 p-3 text-sm text-slate-300">
                <span className="font-medium text-slate-100">Root cause: </span>{incident.rootCause}
              </p>
            )}
          </section>

          <section className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <h3 className="text-sm font-semibold text-slate-100">Triage actions</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {TRANSITIONS[incident.status]?.map((status) => status === 'RESOLVED' ? (
                <button key={status} type="button" onClick={() => { setShowResolve(!showResolve); setError(''); }} disabled={working} className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50">
                  Resolve
                </button>
              ) : (
                <button key={status} type="button" onClick={() => transitionTo(status)} disabled={working} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200 disabled:opacity-50">
                  Move to {status.toLowerCase()}
                </button>
              ))}
            </div>
            {showResolve && (
              <form onSubmit={(event) => { event.preventDefault(); transitionTo('RESOLVED'); }} className="mt-4 space-y-2.5 border-t border-slate-800 pt-4">
                <label htmlFor="root-cause" className="block text-xs font-medium text-slate-300">Root cause <span className="text-rose-300">required to resolve</span></label>
                <textarea id="root-cause" rows={3} value={rootCause} onChange={(event) => setRootCause(event.target.value)} placeholder="Describe the underlying cause…" className="w-full resize-y rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-600 outline-none focus:border-cyan-500" />
                <button type="submit" disabled={working} className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50">
                  Confirm resolution
                </button>
              </form>
            )}
          </section>

          {runbook && (
            <section className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-cyan-300">Linked runbook</p>
                  <h3 className="mt-1 text-sm font-semibold text-slate-100">{runbook.title}</h3>
                </div>
                <ExternalLink className="h-4 w-4 shrink-0 text-cyan-400" />
              </div>
              {runbook.summary && <p className="mt-2 text-sm text-slate-400">{runbook.summary}</p>}
              <pre className="mt-3 max-h-52 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs leading-5 text-slate-300">{runbook.steps}</pre>
            </section>
          )}

          <section>
            <h3 className="text-sm font-semibold text-slate-100">Timeline</h3>
            <div className="mt-4 space-y-4">
              {incident.timeline?.slice().reverse().map((entry) => (
                <div key={entry._id || `${entry.action}-${entry.createdAt}`} className="relative flex gap-3">
                  <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-cyan-400 ring-4 ring-cyan-400/10" />
                  <div className="min-w-0 flex-1 border-b border-slate-800 pb-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-300">{entry.action.replaceAll('_', ' ')}</p>
                      <time className="text-xs text-slate-500">{formatDate(entry.createdAt)}</time>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-400">{entry.note}</p>
                    <p className="mt-1 text-xs text-slate-600">{entry.actorId?.name || entry.actorId?.email || 'Responder'}</p>
                  </div>
                </div>
              ))}
              {!incident.timeline?.length && <p className="text-sm text-slate-500">No timeline entries yet.</p>}
            </div>
            <form onSubmit={submitNote} className="mt-4 flex items-end gap-2">
              <label className="flex-1">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">Add an update</span>
                <textarea required minLength={1} rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Share an investigation note…" className="w-full resize-y rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-600 outline-none focus:border-cyan-500" />
              </label>
              <button type="submit" disabled={working || !note.trim()} aria-label="Post update" className="mb-0.5 rounded-lg bg-cyan-500 p-2.5 text-slate-950 hover:bg-cyan-400 disabled:opacity-50">
                {working ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </form>
          </section>
        </div>
      </aside>
    </div>
  );
}

export default function IncidentsPage() {
  const [services, setServices] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 });
  const [filters, setFilters] = useState({ status: '', severity: '', serviceId: '', q: '' });
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState(null);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: pagination.page,
        limit: PAGE_SIZE,
        ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
      };
      const result = await listIncidents(params);
      setIncidents(result.incidents);
      setPagination(result.pagination);
      setError('');
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [filters, pagination.page]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  useEffect(() => {
    let active = true;
    listServices()
      .then(({ services: results }) => {
        if (active) setServices(results);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err).message);
      });
    return () => {
      active = false;
    };
  }, []);

  async function refreshSelected(id) {
    const [{ incident }, result] = await Promise.all([
      getIncident(id),
      listIncidents({
        page: pagination.page,
        limit: PAGE_SIZE,
        ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
      }),
    ]);
    setSelectedIncident(incident);
    setIncidents(result.incidents);
    setPagination(result.pagination);
  }

  async function handleCreated() {
    setShowCreate(false);
    setFilters((current) => ({ ...current, status: '', severity: '', serviceId: '', q: '' }));
    setKeyword('');
    if (pagination.page !== 1 || Object.values(filters).some(Boolean)) {
      setPagination((current) => ({ ...current, page: 1 }));
    } else {
      await loadIncidents();
    }
  }

  async function openIncident(id) {
    setError('');
    try {
      const { incident } = await getIncident(id);
      setSelectedIncident(incident);
    } catch (err) {
      setError(extractApiError(err).message);
    }
  }

  function applyFilters(event) {
    event.preventDefault();
    setPagination((current) => ({ ...current, page: 1 }));
    setFilters((current) => ({ ...current, q: keyword.trim() }));
  }

  const totalPages = Math.max(pagination.totalPages, 1);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Incidents</h1>
          <p className="mt-1 text-sm text-slate-400">Triage, investigate, and resolve active incidents.</p>
        </div>
        <button type="button" onClick={() => setShowCreate(true)} disabled={!services.length} className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50">
          <Plus className="h-4 w-4" />
          New Incident
        </button>
      </div>

      <form onSubmit={applyFilters} className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_minmax(220px,1.3fr)_auto]">
        <label>
          <span className="sr-only">Filter by status</span>
          <select aria-label="Filter by status" value={filters.status} onChange={(event) => {
            setFilters((current) => ({ ...current, status: event.target.value }));
            setPagination((current) => ({ ...current, page: 1 }));
          }} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-cyan-500">
            <option value="">All statuses</option>
            {STATUSES.map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Filter by severity</span>
          <select aria-label="Filter by severity" value={filters.severity} onChange={(event) => {
            setFilters((current) => ({ ...current, severity: event.target.value }));
            setPagination((current) => ({ ...current, page: 1 }));
          }} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-cyan-500">
            <option value="">All severities</option>
            {SEVERITIES.map((severity) => <option key={severity}>{severity}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Filter by service</span>
          <select aria-label="Filter by service" value={filters.serviceId} onChange={(event) => {
            setFilters((current) => ({ ...current, serviceId: event.target.value }));
            setPagination((current) => ({ ...current, page: 1 }));
          }} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-cyan-500">
            <option value="">All services</option>
            {services.map((service) => <option key={service._id} value={service._id}>{service.name}</option>)}
          </select>
        </label>
        <label className="relative">
          <span className="sr-only">Search incidents</span>
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="Search incidents…" className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-200 placeholder-slate-500 outline-none focus:border-cyan-500" />
        </label>
        <button type="submit" className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 sm:col-span-2 xl:col-span-1">Apply</button>
      </form>

      {error && <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error}</div>}

      <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="font-semibold text-white">Triage queue</h2>
            <p className="mt-1 text-xs text-slate-500">{pagination.total.toLocaleString()} incidents</p>
          </div>
          {loading && <LoaderCircle className="h-4 w-4 animate-spin text-cyan-400" />}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-950/60 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Incident</th>
                <th className="px-4 py-3 font-medium">Severity</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Service</th>
                <th className="px-4 py-3 font-medium">Assignee</th>
                <th className="px-5 py-3 text-right font-medium">Age</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {incidents.map((incident) => (
                <tr
                  key={incident._id}
                  tabIndex={0}
                  onClick={() => openIncident(incident._id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      openIncident(incident._id);
                    }
                  }}
                  className="cursor-pointer outline-none transition-colors hover:bg-slate-800/50 focus:bg-slate-800/50"
                >
                  <td className="max-w-sm px-5 py-4">
                    <div className="truncate font-medium text-slate-200">{incident.title}</div>
                    <div className="mt-1 truncate text-xs text-slate-500">{incident.description}</div>
                  </td>
                  <td className="px-4 py-4"><SeverityBadge severity={incident.severity} /></td>
                  <td className="px-4 py-4"><StatusPill status={incident.status} /></td>
                  <td className="px-4 py-4 text-slate-300">{getServiceName(incident.serviceId)}</td>
                  <td className="px-4 py-4 text-slate-400">{getAssigneeName(incident.assigneeId)}</td>
                  <td className="whitespace-nowrap px-5 py-4 text-right text-xs tabular-nums text-slate-400">
                    <span className="inline-flex items-center justify-end gap-1.5"><Clock3 className="h-3.5 w-3.5 text-slate-500" />{getAge(incident.createdAt)}</span>
                  </td>
                </tr>
              ))}
              {!loading && incidents.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-5 py-12 text-center">
                    <AlertTriangle className="mx-auto h-6 w-6 text-slate-600" />
                    <p className="mt-2 text-sm text-slate-400">No incidents match these filters.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3">
          <p className="text-xs text-slate-500">Page {pagination.page} of {totalPages}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPagination((current) => ({ ...current, page: Math.max(1, current.page - 1) }))} disabled={loading || pagination.page <= 1} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40">
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </button>
            <button type="button" onClick={() => setPagination((current) => ({ ...current, page: Math.min(totalPages, current.page + 1) }))} disabled={loading || pagination.page >= totalPages} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40">
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {showCreate && <IncidentModal services={services} onClose={() => setShowCreate(false)} onCreated={handleCreated} />}
      {selectedIncident && (
        <IncidentDrawer
          key={selectedIncident._id}
          incident={selectedIncident}
          onClose={() => setSelectedIncident(null)}
          onChanged={refreshSelected}
        />
      )}
    </div>
  );
}
