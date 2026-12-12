import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, ArrowRight, CheckCircle2, Clock3, LoaderCircle, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getAnalyticsSummary } from '../api/analytics.js';
import { listIncidents, simulateIncident } from '../api/incidents.js';
import { extractApiError } from '../api/client.js';

const ACTIVE_STATUSES = ['OPEN', 'INVESTIGATING', 'MITIGATED'];
const SEVERITIES = ['P1', 'P2', 'P3', 'P4'];

const severityStyles = {
  P1: 'border-red-500/35 bg-red-500/10 text-red-400',
  P2: 'border-orange-500/35 bg-orange-500/10 text-orange-400',
  P3: 'border-amber-500/35 bg-amber-500/10 text-amber-400',
  P4: 'border-sky-500/35 bg-sky-500/10 text-sky-400',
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
    <div className="rounded-[var(--r-lg)] border border-[var(--p-hairline)] bg-[#1f2725] p-4">
      <div className="flex items-center justify-between">
        <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#8e948d]">
          {label}
        </p>
        <span className="rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] p-1.5 text-[#8e948d]">
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums text-[#e3e2da]">
        {value}
      </p>
      <p className="mt-1 text-xs text-[#8e948d]">{detail}</p>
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
          <h1 className="text-xl font-medium tracking-[-0.025em] text-[#e3e2da]">Operations overview</h1>
          <p className="mt-0.5 text-xs text-[#8e948d]">Live incident and service reliability summary.</p>
        </div>
        <button
          type="button"
          onClick={handleSimulate}
          disabled={simulating || loading}
          className="sre-btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--r-sm)] bg-[#9fc7b8] px-4 py-2 text-xs font-semibold text-[#161c1a] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-9"
        >
          {simulating ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Radio className="h-3.5 w-3.5" />}
          {simulating ? 'Simulating…' : 'Simulate Alert'}
        </button>
      </div>

      {banner && (
        <div
          role="status"
          className="rounded-[var(--r-sm)] border border-[#9fc7b8]/35 bg-[#9fc7b8]/10 px-3.5 py-2.5 text-xs text-[#e3e2da]"
        >
          {banner.message}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-[var(--r-sm)] border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300"
        >
          {error}
        </div>
      )}

      {loading && !summary ? (
        <div className="flex items-center gap-2 py-12 font-mono text-xs text-[#8e948d]">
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
            <div className="rounded-[var(--r-lg)] border border-[var(--p-hairline)] bg-[#1f2725]">
              <div className="border-b border-[var(--p-hairline)] px-4 py-3">
                <h2 className="text-sm font-semibold text-[#e3e2da]">Active incidents by severity</h2>
                <p className="mt-0.5 text-xs text-[#8e948d]">Includes open, investigating, and mitigated incidents.</p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 p-4">
                {SEVERITIES.map((severity) => (
                  <div key={severity} className="rounded-[var(--r-md)] border border-[var(--p-hairline)] bg-[#161c1a] p-3">
                    <span className={`inline-flex rounded-[var(--r-sm)] border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${severityStyles[severity]}`}>
                      {severity}
                    </span>
                    <p className="mt-2.5 font-mono text-xl font-semibold tabular-nums text-[#e3e2da]">
                      {summary.activeBySeverity[severity] || 0}
                    </p>
                    <p className="text-[11px] text-[#8e948d]">active</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="overflow-hidden rounded-[var(--r-lg)] border border-[var(--p-hairline)] bg-[#1f2725]">
              <div className="border-b border-[var(--p-hairline)] px-4 py-3">
                <h2 className="text-sm font-semibold text-[#e3e2da]">Service reliability</h2>
                <p className="mt-0.5 text-xs text-[#8e948d]">Current health and incident resolution performance.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--p-hairline)] bg-[#161c1a] font-mono text-[11px] uppercase tracking-wider text-[#8e948d]">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Service</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                      <th className="px-3 py-2.5 text-right font-medium">Active</th>
                      <th className="px-4 py-2.5 text-right font-medium">Avg MTTR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--p-hairline)]">
                    {summary.byService.map((service) => (
                      <tr key={service.serviceId} className="transition-colors hover:bg-[#161c1a]/60">
                        <td className="whitespace-nowrap px-4 py-2.5 font-medium text-[#e3e2da]">{service.name}</td>
                        <td className="px-3 py-2.5">
                          <span className="inline-flex items-center gap-1.5 capitalize text-[#e3e2da]">
                            <span className={`h-1.5 w-1.5 rounded-full ${healthDotStyles[service.status] || healthDotStyles.healthy}`} />
                            {service.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#e3e2da]">{service.activeIncidents}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-[#8e948d]">
                          {service.avgMttrMinutes == null ? '—' : `${formatMinutes(service.avgMttrMinutes)} min`}
                        </td>
                      </tr>
                    ))}
                    {summary.byService.length === 0 && (
                      <tr>
                        <td colSpan="4" className="px-4 py-8 text-center text-xs text-[#8e948d]">No services available.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-[var(--r-lg)] border border-[var(--p-hairline)] bg-[#1f2725]">
            <div className="flex items-center justify-between border-b border-[var(--p-hairline)] px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-[#e3e2da]">Recent active incidents</h2>
                <p className="mt-0.5 text-xs text-[#8e948d]">Latest incidents requiring attention.</p>
              </div>
              <Link to="/incidents" className="sre-arrow-shift inline-flex min-h-11 items-center gap-1.5 px-1 text-xs font-medium text-[#9fc7b8] hover:text-[#e3e2da] sm:min-h-8">
                <span>View all</span>
                <ArrowRight className="sre-arrow h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="divide-y divide-[var(--p-hairline)]">
              {summary.recentIncidents.map((incident) => (
                <Link
                  key={incident._id}
                  to="/incidents"
                  className="flex min-h-11 flex-col gap-2 px-4 py-3 transition-colors hover:bg-[#161c1a]/60 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`shrink-0 rounded-[var(--r-sm)] border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${severityStyles[incident.severity] || severityStyles.P4}`}>
                      {incident.severity}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-[#e3e2da]">{incident.title}</p>
                        <span className="hidden font-mono text-[11px] text-[#8e948d] sm:inline">
                          {incident._id?.slice(-6)}
                        </span>
                      </div>
                      <p className="mt-0.5 flex items-center gap-2 text-xs text-[#8e948d]">
                        <span>{incident.serviceId?.name || 'Unknown service'}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1.5 capitalize text-[#e3e2da]/90">
                          <span className={`h-1.5 w-1.5 rounded-full ${incidentDotStyles[incident.status] || 'bg-[#8e948d]'}`} />
                          {incident.status.toLowerCase()}
                        </span>
                      </p>
                    </div>
                  </div>
                  <time className="shrink-0 pl-9 font-mono text-[11px] tabular-nums text-[#8e948d] sm:pl-0" dateTime={incident.createdAt}>
                    {formatDate(incident.createdAt)}
                  </time>
                </Link>
              ))}
              {summary.recentIncidents.length === 0 && (
                <p className="px-4 py-8 text-center text-xs text-[#8e948d]">No active incidents. All clear.</p>
              )}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
