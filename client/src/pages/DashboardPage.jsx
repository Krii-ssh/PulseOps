import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock3, LoaderCircle, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getAnalyticsSummary } from '../api/analytics.js';
import { listIncidents, simulateIncident } from '../api/incidents.js';
import { extractApiError } from '../api/client.js';

const ACTIVE_STATUSES = ['OPEN', 'INVESTIGATING', 'MITIGATED'];
const SEVERITIES = ['P1', 'P2', 'P3', 'P4'];

const severityStyles = {
  P1: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  P2: 'border-orange-500/30 bg-orange-500/10 text-orange-300',
  P3: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  P4: 'border-slate-600 bg-slate-800 text-slate-300',
};

const statusStyles = {
  healthy: 'bg-emerald-500/10 text-emerald-300',
  degraded: 'bg-amber-500/10 text-amber-300',
  down: 'bg-rose-500/10 text-rose-300',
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

function KpiCard({ label, value, detail, icon: Icon, tone }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-slate-400">{label}</p>
        <span className={`rounded-lg p-2 ${tone}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-4 text-3xl font-semibold tracking-tight text-white">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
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
    <div className="mx-auto max-w-7xl space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Operations overview</h1>
          <p className="mt-1 text-sm text-slate-400">Live incident and service reliability summary.</p>
        </div>
        <button
          type="button"
          onClick={handleSimulate}
          disabled={simulating || loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {simulating ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Radio className="h-4 w-4" />}
          {simulating ? 'Simulating…' : 'Simulate Alert'}
        </button>
      </div>

      {banner && (
        <div
          role="status"
          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
        >
          {banner.message}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      {loading && !summary ? (
        <div className="flex items-center gap-2 py-12 text-sm text-slate-400">
          <LoaderCircle className="h-4 w-4 animate-spin" />
          Loading dashboard…
        </div>
      ) : summary ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Active incidents"
              value={activeCount}
              detail="Open, investigating, or mitigated"
              icon={Activity}
              tone="bg-cyan-500/10 text-cyan-300"
            />
            <KpiCard
              label="Open P1s"
              value={openP1Count}
              detail="Awaiting investigation"
              icon={AlertTriangle}
              tone="bg-rose-500/10 text-rose-300"
            />
            <KpiCard
              label="Overall MTTR"
              value={summary.mttr.overallAverageMinutes == null
                ? '—'
                : `${formatMinutes(summary.mttr.overallAverageMinutes)} min`}
              detail="Average resolution time"
              icon={Clock3}
              tone="bg-violet-500/10 text-violet-300"
            />
            <KpiCard
              label="Healthy services"
              value={`${healthyServices}/${summary.byService.length}`}
              detail="Currently reporting healthy"
              icon={CheckCircle2}
              tone="bg-emerald-500/10 text-emerald-300"
            />
          </section>

          <section className="grid gap-6 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <div className="rounded-xl border border-slate-800 bg-slate-900">
              <div className="border-b border-slate-800 px-5 py-4">
                <h2 className="font-semibold text-white">Active incidents by severity</h2>
                <p className="mt-1 text-xs text-slate-500">Includes open, investigating, and mitigated incidents.</p>
              </div>
              <div className="grid grid-cols-2 gap-3 p-5">
                {SEVERITIES.map((severity) => (
                  <div key={severity} className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
                    <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${severityStyles[severity]}`}>
                      {severity}
                    </span>
                    <p className="mt-3 text-2xl font-semibold text-white">
                      {summary.activeBySeverity[severity] || 0}
                    </p>
                    <p className="text-xs text-slate-500">active</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
              <div className="border-b border-slate-800 px-5 py-4">
                <h2 className="font-semibold text-white">Service reliability</h2>
                <p className="mt-1 text-xs text-slate-500">Current health and incident resolution performance.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">Service</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Active</th>
                      <th className="px-5 py-3 text-right font-medium">Avg MTTR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {summary.byService.map((service) => (
                      <tr key={service.serviceId}>
                        <td className="whitespace-nowrap px-5 py-3.5 font-medium text-slate-200">{service.name}</td>
                        <td className="px-4 py-3.5">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${statusStyles[service.status] || statusStyles.healthy}`}>
                            {service.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-slate-300">{service.activeIncidents}</td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right tabular-nums text-slate-400">
                          {service.avgMttrMinutes == null ? '—' : `${formatMinutes(service.avgMttrMinutes)} min`}
                        </td>
                      </tr>
                    ))}
                    {summary.byService.length === 0 && (
                      <tr>
                        <td colSpan="4" className="px-5 py-8 text-center text-sm text-slate-500">No services available.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h2 className="font-semibold text-white">Recent active incidents</h2>
                <p className="mt-1 text-xs text-slate-500">Latest incidents requiring attention.</p>
              </div>
              <Link to="/incidents" className="text-sm font-medium text-cyan-400 hover:text-cyan-300">
                View all
              </Link>
            </div>
            <div className="divide-y divide-slate-800">
              {summary.recentIncidents.map((incident) => (
                <Link
                  key={incident._id}
                  to="/incidents"
                  className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-slate-800/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className={`mt-0.5 shrink-0 rounded-md border px-2 py-0.5 text-xs font-semibold ${severityStyles[incident.severity] || severityStyles.P4}`}>
                      {incident.severity}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-200">{incident.title}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {incident.serviceId?.name || 'Unknown service'} · {incident.status.toLowerCase()}
                      </p>
                    </div>
                  </div>
                  <time className="shrink-0 pl-10 text-xs text-slate-500 sm:pl-0" dateTime={incident.createdAt}>
                    {formatDate(incident.createdAt)}
                  </time>
                </Link>
              ))}
              {summary.recentIncidents.length === 0 && (
                <p className="px-5 py-8 text-center text-sm text-slate-500">No active incidents. All clear.</p>
              )}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
