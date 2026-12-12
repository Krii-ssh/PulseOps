import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, LoaderCircle, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getAnalyticsSummary } from '../api/analytics.js';
import { listIncidents, simulateIncident } from '../api/incidents.js';
import { extractApiError } from '../api/client.js';

const ACTIVE_STATUSES = ['OPEN', 'INVESTIGATING', 'MITIGATED'];
const ALL_STATUSES = ['OPEN', 'INVESTIGATING', 'MITIGATED', 'RESOLVED'];
const SEVERITIES = ['P1', 'P2', 'P3', 'P4'];

const severityStyles = {
  P1: 'border-red-500/35 bg-red-500/10 text-red-400',
  P2: 'border-orange-500/35 bg-orange-500/10 text-orange-400',
  P3: 'border-amber-500/35 bg-amber-500/10 text-amber-400',
  P4: 'border-sky-500/35 bg-sky-500/10 text-sky-400',
};

const severityBarColors = {
  P1: 'bg-red-400',
  P2: 'bg-orange-400',
  P3: 'bg-amber-400',
  P4: 'bg-sky-400',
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
  const degradedServices = summary?.byService.filter((service) => service.status === 'degraded').length ?? 0;
  const downServices = summary?.byService.filter((service) => service.status === 'down').length ?? 0;
  const maxSeverityCount = summary
    ? Math.max(1, ...SEVERITIES.map((sev) => summary.activeBySeverity[sev] || 0))
    : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.03em] text-[#e3e2da]">Operations</h1>
          {summary && (
            <p className="mt-1 font-mono text-xs tabular-nums text-[#8e948d]">
              {summary.byService.length} services tracked · {summary.countsByStatus.RESOLVED || 0} resolved ·{' '}
              {summary.mttr.overallAverageMinutes == null
                ? 'no MTTR data'
                : `${formatMinutes(summary.mttr.overallAverageMinutes)} min mean resolution`}
            </p>
          )}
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
          Loading operations telemetry…
        </div>
      ) : summary ? (
        <>
          {/* Unified 4-column hairline telemetry strip */}
          <section
            aria-label="Key reliability metrics"
            className="grid divide-y divide-[var(--p-hairline)] overflow-hidden rounded-[var(--r-md)] border border-[var(--p-hairline)] bg-[#1f2725] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4"
          >
            <div className="p-5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#8e948d]">Active incidents</p>
              <p className="mt-2.5 font-mono text-3xl font-medium tracking-tight tabular-nums text-[#e3e2da]">
                {activeCount}
              </p>
              <p className="mt-2 font-mono text-[11px] tabular-nums text-[#8e948d]">
                {summary.countsByStatus.OPEN || 0} open · {summary.countsByStatus.INVESTIGATING || 0} inv · {summary.countsByStatus.MITIGATED || 0} mit
              </p>
            </div>

            <div className="p-5 sm:border-t lg:border-t-0">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#8e948d]">Open P1s</p>
              <p className="mt-2.5 font-mono text-3xl font-medium tracking-tight tabular-nums text-[#e3e2da]">
                {openP1Count}
              </p>
              <p className="mt-2 font-mono text-[11px] tabular-nums text-[#8e948d]">
                P1 MTTR {summary.mttr.bySeverity?.P1 == null ? '—' : `${formatMinutes(summary.mttr.bySeverity.P1)} min`}
              </p>
            </div>

            <div className="p-5 sm:border-t lg:border-t-0">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#8e948d]">Overall MTTR</p>
              <p className="mt-2.5 font-mono text-3xl font-medium tracking-tight tabular-nums text-[#e3e2da]">
                {summary.mttr.overallAverageMinutes == null
                  ? '—'
                  : `${formatMinutes(summary.mttr.overallAverageMinutes)} min`}
              </p>
              <p className="mt-2 font-mono text-[11px] tabular-nums text-[#8e948d]">
                {summary.countsByStatus.RESOLVED || 0} resolved incidents
              </p>
            </div>

            <div className="p-5 sm:border-t lg:border-t-0">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#8e948d]">Healthy services</p>
              <p className="mt-2.5 font-mono text-3xl font-medium tracking-tight tabular-nums text-[#e3e2da]">
                {healthyServices}/{summary.byService.length}
              </p>
              <p className="mt-2 font-mono text-[11px] tabular-nums text-[#8e948d]">
                {downServices} down · {degradedServices} degraded
              </p>
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-12">
            {/* Severity load + MTTR breakdown */}
            <div className="flex flex-col justify-between overflow-hidden rounded-[var(--r-md)] border border-[var(--p-hairline)] bg-[#1f2725] lg:col-span-5">
              <div className="border-b border-[var(--p-hairline)] px-5 py-3.5">
                <h2 className="text-sm font-medium text-[#e3e2da]">Severity &amp; resolution</h2>
              </div>

              <div className="divide-y divide-[var(--p-hairline)]">
                {SEVERITIES.map((severity) => {
                  const count = summary.activeBySeverity[severity] || 0;
                  const widthPct = count === 0 ? 0 : Math.max(8, Math.round((count / maxSeverityCount) * 100));
                  const sevMttr = summary.mttr.bySeverity?.[severity];

                  return (
                    <div key={severity} className="flex items-center gap-4 px-5 py-3.5">
                      <span className={`w-9 shrink-0 rounded-[var(--r-sm)] border px-1.5 py-0.5 text-center font-mono text-[11px] font-semibold tabular-nums ${severityStyles[severity]}`}>
                        {severity}
                      </span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#161c1a]">
                        <div
                          className={`h-full rounded-full ${severityBarColors[severity]}`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                      <span className="w-16 text-right font-mono text-xs tabular-nums text-[#e3e2da]">
                        {count} active
                      </span>
                      <span className="w-16 text-right font-mono text-xs tabular-nums text-[#8e948d]">
                        {sevMttr == null ? '—' : `${formatMinutes(sevMttr)}m`}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-4 divide-x divide-[var(--p-hairline)] border-t border-[var(--p-hairline)] bg-[#161c1a]/60">
                {ALL_STATUSES.map((status) => (
                  <div key={status} className="px-2 py-2.5 text-center">
                    <span className="block truncate font-mono text-[10px] capitalize tracking-wide text-[#8e948d]">
                      {status.toLowerCase()}
                    </span>
                    <span className="mt-0.5 block font-mono text-sm font-medium tabular-nums text-[#e3e2da]">
                      {summary.countsByStatus[status] || 0}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Service reliability table */}
            <div className="overflow-hidden rounded-[var(--r-md)] border border-[var(--p-hairline)] bg-[#1f2725] lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[var(--p-hairline)] px-5 py-3.5">
                <h2 className="text-sm font-medium text-[#e3e2da]">Service reliability</h2>
                <Link to="/services" className="sre-arrow-shift inline-flex items-center gap-1 font-mono text-xs text-[#9fc7b8] hover:text-[#e3e2da]">
                  <span>Catalog</span>
                  <ArrowRight className="sre-arrow h-3 w-3" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="border-b border-[var(--p-hairline)] bg-[#161c1a]/60 font-mono text-[11px] uppercase tracking-wider text-[#8e948d]">
                    <tr>
                      <th className="px-5 py-3 font-medium">Service</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Total</th>
                      <th className="px-4 py-3 text-right font-medium">Active</th>
                      <th className="px-5 py-3 text-right font-medium">Avg MTTR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--p-hairline)]">
                    {summary.byService.map((service) => (
                      <tr key={service.serviceId} className="transition-colors hover:bg-[#161c1a]/50">
                        <td className="whitespace-nowrap px-5 py-3.5 font-medium text-[#e3e2da]">{service.name}</td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center gap-2 capitalize text-[#e3e2da]">
                            <span className={`h-1.5 w-1.5 rounded-full ${healthDotStyles[service.status] || healthDotStyles.healthy}`} />
                            {service.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#8e948d]">{service.totalIncidents}</td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#e3e2da]">{service.activeIncidents}</td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono tabular-nums text-[#8e948d]">
                          {service.avgMttrMinutes == null ? '—' : `${formatMinutes(service.avgMttrMinutes)} min`}
                        </td>
                      </tr>
                    ))}
                    {summary.byService.length === 0 && (
                      <tr>
                        <td colSpan="5" className="px-5 py-8 text-center text-xs text-[#8e948d]">No services available.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Recent active incidents stream */}
          <section className="overflow-hidden rounded-[var(--r-md)] border border-[var(--p-hairline)] bg-[#1f2725]">
            <div className="flex items-center justify-between border-b border-[var(--p-hairline)] px-5 py-3.5">
              <h2 className="text-sm font-medium text-[#e3e2da]">Active incident stream</h2>
              <Link to="/incidents" className="sre-arrow-shift inline-flex min-h-9 items-center gap-1.5 font-mono text-xs text-[#9fc7b8] hover:text-[#e3e2da]">
                <span>Open triage queue</span>
                <ArrowRight className="sre-arrow h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="divide-y divide-[var(--p-hairline)]">
              {summary.recentIncidents.map((incident) => (
                <Link
                  key={incident._id}
                  to="/incidents"
                  className="flex min-h-12 flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-[#161c1a]/50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`shrink-0 rounded-[var(--r-sm)] border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${severityStyles[incident.severity] || severityStyles.P4}`}>
                      {incident.severity}
                    </span>
                    <span className="hidden shrink-0 font-mono text-xs text-[#8e948d] sm:inline">
                      {incident._id?.slice(-6)}
                    </span>
                    <p className="truncate text-sm font-medium text-[#e3e2da]">{incident.title}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-4 pl-10 font-mono text-xs text-[#8e948d] sm:pl-0">
                    <span>{incident.serviceId?.name || 'Unknown service'}</span>
                    <span className="inline-flex items-center gap-1.5 capitalize text-[#e3e2da]">
                      <span className={`h-1.5 w-1.5 rounded-full ${incidentDotStyles[incident.status] || 'bg-[#8e948d]'}`} />
                      {incident.status.toLowerCase()}
                    </span>
                    <time className="tabular-nums" dateTime={incident.createdAt}>
                      {formatDate(incident.createdAt)}
                    </time>
                  </div>
                </Link>
              ))}
              {summary.recentIncidents.length === 0 && (
                <p className="px-5 py-8 text-center text-xs text-[#8e948d]">No active incidents. All clear.</p>
              )}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
