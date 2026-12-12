import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/repositories/incident.repository.js', () => ({
  incidentRepository: {
    getAnalytics: vi.fn(),
    findRecentActive: vi.fn(),
  },
}));
vi.mock('../src/repositories/service.repository.js', () => ({
  serviceRepository: {
    findAll: vi.fn(),
  },
}));

const { incidentRepository } = await import('../src/repositories/incident.repository.js');
const { serviceRepository } = await import('../src/repositories/service.repository.js');
const { analyticsService } = await import('../src/services/analytics.service.js');

describe('analytics summary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fills zero counts, null MTTR, and includes services without incidents', async () => {
    const service = { _id: 'service-without-incidents', name: 'Quiet Service', status: 'healthy' };
    serviceRepository.findAll.mockResolvedValue([service]);
    incidentRepository.getAnalytics.mockResolvedValue([{}]);
    incidentRepository.findRecentActive.mockResolvedValue([]);

    await expect(analyticsService.summary()).resolves.toMatchObject({
      countsByStatus: { OPEN: 0, INVESTIGATING: 0, MITIGATED: 0, RESOLVED: 0 },
      activeBySeverity: { P1: 0, P2: 0, P3: 0, P4: 0 },
      mttr: {
        overallAverageMinutes: null,
        bySeverity: { P1: null, P2: null, P3: null, P4: null },
      },
      byService: [
        {
          serviceId: service._id,
          name: service.name,
          status: 'healthy',
          totalIncidents: 0,
          activeIncidents: 0,
          avgMttrMinutes: null,
        },
      ],
      recentIncidents: [],
    });
    expect(incidentRepository.findRecentActive).toHaveBeenCalledWith(5);
  });

  it('maps aggregate metrics onto all available status and severity buckets', async () => {
    serviceRepository.findAll.mockResolvedValue([]);
    incidentRepository.getAnalytics.mockResolvedValue([
      {
        countsByStatus: [{ _id: 'RESOLVED', count: 2 }],
        activeBySeverity: [{ _id: 'P1', count: 1 }],
        mttrOverall: [{ averageMinutes: 45 }],
        mttrBySeverity: [{ _id: 'P1', averageMinutes: 45 }],
        byService: [],
      },
    ]);
    incidentRepository.findRecentActive.mockResolvedValue([{ _id: 'recent' }]);

    await expect(analyticsService.summary()).resolves.toMatchObject({
      countsByStatus: { OPEN: 0, INVESTIGATING: 0, MITIGATED: 0, RESOLVED: 2 },
      activeBySeverity: { P1: 1, P2: 0, P3: 0, P4: 0 },
      mttr: {
        overallAverageMinutes: 45,
        bySeverity: { P1: 45, P2: null, P3: null, P4: null },
      },
      recentIncidents: [{ _id: 'recent' }],
    });
  });
});
