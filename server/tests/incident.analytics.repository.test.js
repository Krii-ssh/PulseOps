import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/models/Incident.js', () => ({
  Incident: {
    aggregate: vi.fn().mockResolvedValue([]),
  },
}));

const { Incident } = await import('../src/models/Incident.js');
const { incidentRepository } = await import('../src/repositories/incident.repository.js');

describe('incident analytics aggregation', () => {
  it('uses one facet pipeline with numeric-only resolved MTTR and service lookup', async () => {
    await incidentRepository.getAnalytics();

    const pipeline = Incident.aggregate.mock.calls[0][0];
    expect(pipeline).toHaveLength(1);
    expect(pipeline[0].$facet).toHaveProperty('countsByStatus');
    expect(pipeline[0].$facet).toHaveProperty('activeBySeverity');
    expect(pipeline[0].$facet.mttrOverall[0].$match).toEqual({
      status: 'RESOLVED',
      resolutionMinutes: { $type: 'number' },
    });
    expect(pipeline[0].$facet.mttrBySeverity[0].$match).toEqual({
      status: 'RESOLVED',
      resolutionMinutes: { $type: 'number' },
    });
    expect(pipeline[0].$facet.mttrOverall[1].$group).toMatchObject({
      _id: null,
      averageMinutes: { $avg: '$resolutionMinutes' },
    });
    expect(pipeline[0].$facet.mttrBySeverity[1].$group).toMatchObject({
      _id: '$severity',
      averageMinutes: { $avg: '$resolutionMinutes' },
    });
    expect(pipeline[0].$facet.byService[0].$lookup).toMatchObject({
      from: 'services',
      localField: 'serviceId',
      foreignField: '_id',
    });
  });
});
