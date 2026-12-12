import { incidentRepository } from '../repositories/incident.repository.js';
import { serviceRepository } from '../repositories/service.repository.js';

const statuses = ['OPEN', 'INVESTIGATING', 'MITIGATED', 'RESOLVED'];
const severities = ['P1', 'P2', 'P3', 'P4'];

export const analyticsService = {
  async summary() {
    const [aggregationResult, services, recentIncidents] = await Promise.all([
      incidentRepository.getAnalytics(),
      serviceRepository.findAll(),
      incidentRepository.findRecentActive(5),
    ]);
    const aggregation = aggregationResult[0] ?? {};
    const mttrBySeverity = aggregation.mttrBySeverity ?? [];
    const serviceStats = new Map(
      (aggregation.byService ?? []).map((service) => [String(service._id), service])
    );

    return {
      countsByStatus: Object.fromEntries(
        statuses.map((status) => [
          status,
          aggregation.countsByStatus?.find((item) => item._id === status)?.count ?? 0,
        ])
      ),
      activeBySeverity: Object.fromEntries(
        severities.map((severity) => [
          severity,
          aggregation.activeBySeverity?.find((item) => item._id === severity)?.count ?? 0,
        ])
      ),
      mttr: {
        overallAverageMinutes: aggregation.mttrOverall?.[0]?.averageMinutes ?? null,
        bySeverity: Object.fromEntries(
          severities.map((severity) => [
            severity,
            mttrBySeverity.find((item) => item._id === severity)?.averageMinutes ?? null,
          ])
        ),
      },
      byService: services.map((service) => {
        const stats = serviceStats.get(String(service._id));
        return {
          serviceId: service._id,
          name: service.name,
          status: service.status,
          totalIncidents: stats?.totalIncidents ?? 0,
          activeIncidents: stats?.activeIncidents ?? 0,
          avgMttrMinutes: stats?.avgMttrMinutes ?? null,
        };
      }),
      recentIncidents,
    };
  },
};
