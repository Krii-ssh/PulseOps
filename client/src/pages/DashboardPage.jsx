import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock3, LoaderCircle, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getAnalyticsSummary } from '../api/analytics.js';
import { listIncidents, simulateIncident } from '../api/incidents.js';
import { extractApiError } from '../api/client.js';

const ACTIVE_STATUSES = ['OPEN', 'INVESTIGATING', 'MITIGATED'];
const SEVERITIES = ['P1', 'P2', 'P3', 'P4'];

const severityStyles = {
  P1: 'border-red-500/30 bg-red-500/10 text-red-400',
  P2: 'border-orange-500/30 bg-orange-500/10 text-orange-400',
  P3: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
  P4: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
};

const healthDotStyles = {
  healthy: 'bg-emerald-400',
  degraded: 'bg-amber-400',
  down: 'bg-red-400',
};

const incidentDotStyles = {
  OPEN: 'bg-red-400',
  INVESTIGATING: 'bg-amber-400',
  MITIGATED: 'bg-sky-400',
  RESOLVED: 'bg-emerald-400',
};

function formatMinutes(minutes) {
  return minutes == null ? '—' : Math.round(minutes).toLocaleString();
}

function formatDate(date) {
  return new Date(date).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function KpiCard({ label, value, detail, icon: Icon }) {
  return (
    <div className="rounded-lg border border-zinc-800/80 bg-[#111113] p-4">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">{label}</p>
        <span className="rounded-md border border-zinc-800/80 bg-[#09090b] p-1.5 text-zinc-400">
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums text-zinc-100">
        {value}
      </p>
      <p className="mt-1 text-xs text-zinc-500">{detail}</p>
    </div>
  );
}

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [openP1Count, setOpenP1Count] = useState(0);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [analyticsResponse, incidentsResponse] = await Promise.all([
        getAnalyticsSummary(),
        listIncidents({ status: 'OPEN', severity: 'P1', limit: 1 }),
      ]);
      setSummary(analyticsResponse.summary);
      setOpenP1Count(incidentsResponse.pagination.total);
      setError('');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard().catch((err) => setError(extractApiError(err).message));
  }, [loadDashboard]);

  async function handleSimulate() {
    setSimulating(true);
    setBanner(null);
    setError('');
    try {
      const { incident } = await simulateIncident();
      setBanner({
        kind: 'success',
        message: `Alert simulated: ${incident.title}`,
      });
      await loadDashboard();
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSimulating(false);
    }
  }

  const activeCount = summary
    ? ACTIVE_STATUSES.reduce((total, status) => total + (summary.countsByStatus[status] || 0), 0)
    : 0;
  const healthyServices = summary?.byService.filter((service) => service.status === 'healthy').length ?? 0;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-zinc-100">Operations overview</h1>
          <p className="mt-0.5 text-xs text-zinc-500">Live incident and service reliability summary.</p>
        </div>
        <button
          type="button"
          onClick={handleSimulate}
          disabled={simulating || loading}
          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {simulating ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Radio className="h-3.5 w-3.5" />}
          {simulating ? 'Simulating…' : 'Simulate Alert'}
        </button>
      </div>

      {banner && (
        <div
          role="status"
          className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300"
        >
          {banner.message}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300"
        >
          {error}
        </div>
      )}

      {loading && !summary ? (
        <div className="flex items-center gap-2 py-12 text-xs text-zinc-500">
          <LoaderCircle className="h-4 w-4 animate-spin" />
          Loading dashboard…
        </div>
      ) : summary ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Active incidents"
              value={activeCount}
              detail="Open, investigating, or mitigated"
              icon={Activity}
            />
            <KpiCard
              label="Open P1s"
              value={openP1Count}
              detail="Awaiting investigation"
              icon={AlertTriangle}
            />
            <KpiCard
              label="Overall MTTR"
              value={summary.mttr.overallAverageMinutes == null
                ? '—'
                : `${formatMinutes(summary.mttr.overallAverageMinutes)} min`}
              detail="Average resolution time"
              icon={Clock3}
            />
            <KpiCard
              label="Healthy services"
              value={`${healthyServices}/${summary.byService.length}`}
              detail="Currently reporting healthy"
              icon={CheckCircle2}
            />
          </section>

          <section className="grid gap-4 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <div className="rounded-lg border border-zinc-800/80 bg-[#111113]">
              <div className="border-b border-zinc-800/80 px-4 py-3">
                <h2 className="text-sm font-semibold text-zinc-100">Active incidents by severity</h2>
                <p className="mt-0.5 text-xs text-zinc-500">Includes open, investigating, and mitigated incidents.</p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 p-4">
                {SEVERITIES.map((severity) => (
                  <div key={severity} className="rounded-md border border-zinc-800/80 bg-[#09090b] p-3">
                    <span className={`inline-flex rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${severityStyles[severity]}`}>
                      {severity}
                    </span>
                    <p className="mt-2.5 font-mono text-xl font-semibold tabular-nums text-zinc-100">
                      {summary.activeBySeverity[severity] || 0}
                    </p>
                    <p className="text-[11px] text-zinc-500">active</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-zinc-800/80 bg-[#111113]">
              <div className="border-b border-zinc-800/80 px-4 py-3">
                <h2 className="text-sm font-semibold text-zinc-100">Service reliability</h2>
                <p className="mt-0.5 text-xs text-zinc-500">Current health and incident resolution performance.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-800/80 bg-[#09090b] text-[11px] uppercase tracking-wider text-zinc-500">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Service</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                      <th className="px-3 py-2.5 text-right font-medium">Active</th>
                      <th className="px-4 py-2.5 text-right font-medium">Avg MTTR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80">
                    {summary.byService.map((service) => (
                      <tr key={service.serviceId} className="transition-colors hover:bg-zinc-900/60">
                        <td className="whitespace-nowrap px-4 py-2.5 font-medium text-zinc-200">{service.name}</td>
                        <td className="px-3 py-2.5">
                          <span className="inline-flex items-center gap-1.5 capitalize text-zinc-300">
                            <span className={`h-1.5 w-1.5 rounded-full ${healthDotStyles[service.status] || healthDotStyles.healthy}`} />
                            {service.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-zinc-300">{service.activeIncidents}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-zinc-400">
                          {service.avgMttrMinutes == null ? '—' : `${formatMinutes(service.avgMttrMinutes)} min`}
                        </td>
                      </tr>
                    ))}
                    {summary.byService.length === 0 && (
                      <tr>
                        <td colSpan="4" className="px-4 py-8 text-center text-xs text-zinc-500">No services available.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-lg border border-zinc-800/80 bg-[#111113]">
            <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">Recent active incidents</h2>
                <p className="mt-0.5 text-xs text-zinc-500">Latest incidents requiring attention.</p>
              </div>
              <Link to="/incidents" className="text-xs font-medium text-zinc-300 underline underline-offset-2 hover:text-zinc-100">
                View all
              </Link>
            </div>
            <div className="divide-y divide-zinc-800/80">
              {summary.recentIncidents.map((incident) => (
                <Link
                  key={incident._id}
                  to="/incidents"
                  className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-zinc-900/60 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${severityStyles[incident.severity] || severityStyles.P4}`}>
                      {incident.severity}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-zinc-200">{incident.title}</p>
                        <span className="hidden font-mono text-[11px] text-zinc-600 sm:inline">
                          {incident._id?.slice(-6)}
                        </span>
                      </div>
                      <p className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500">
                        <span>{incident.serviceId?.name || 'Unknown service'}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1.5 capitalize text-zinc-400">
                          <span className={`h-1.5 w-1.5 rounded-full ${incidentDotStyles[incident.status] || 'bg-zinc-500'}`} />
                          {incident.status.toLowerCase()}
                        </span>
                      </p>
                    </div>
                  </div>
                  <time className="shrink-0 pl-9 font-mono text-[11px] tabular-nums text-zinc-500 sm:pl-0" dateTime={incident.createdAt}>
                    {formatDate(incident.createdAt)}
                  </time>
                </Link>
              ))}
              {summary.recentIncidents.length === 0 && (
                <p className="px-4 py-8 text-center text-xs text-zinc-500">No active incidents. All clear.</p>
              )}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
