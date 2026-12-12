import { describe, expect, it, vi } from 'vitest';

vi.mock('bcryptjs', () => ({
  default: { hash: vi.fn().mockResolvedValue('seed-password-hash') },
}));
vi.mock('../src/config/db.js', () => ({
  connectDB: vi.fn(),
}));
vi.mock('../src/repositories/user.repository.js', () => ({
  userRepository: {
    ensureSeedUser: vi.fn(async (data) => ({ _id: `user-${data.email}`, ...data })),
  },
}));
vi.mock('../src/repositories/service.repository.js', () => ({
  serviceRepository: {
    ensureSeedService: vi.fn(async (data) => ({ _id: `service-${data.slug}`, ...data })),
    updateStatus: vi.fn(),
  },
}));
vi.mock('../src/repositories/runbook.repository.js', () => ({
  runbookRepository: {
    upsertSeedRunbook: vi.fn(async (data) => ({ _id: `runbook-${data.title}`, ...data })),
  },
}));
vi.mock('../src/repositories/incident.repository.js', () => ({
  incidentRepository: {
    upsertSeedIncident: vi.fn(),
    getServiceHealthSignals: vi.fn(async (serviceId) => ({
      hasOpenP1: serviceId === 'service-auth-gateway',
      hasDegradedIncident: serviceId !== 'service-auth-gateway',
    })),
  },
}));

const { incidentRepository } = await import('../src/repositories/incident.repository.js');
const { runbookRepository } = await import('../src/repositories/runbook.repository.js');
const { serviceRepository } = await import('../src/repositories/service.repository.js');
const { seedDemoData } = await import('../src/scripts/seed.js');

describe('demo seed fixtures', () => {
  it('upserts the same services, runbooks, and eight incidents on every run', async () => {
    await seedDemoData();
    const firstRunIncidentCalls = incidentRepository.upsertSeedIncident.mock.calls.slice();
    await seedDemoData();

    expect(runbookRepository.upsertSeedRunbook).toHaveBeenCalledTimes(6);
    expect(incidentRepository.upsertSeedIncident).toHaveBeenCalledTimes(16);
    expect(firstRunIncidentCalls).toHaveLength(8);

    const firstRunFixtures = firstRunIncidentCalls.map(([data]) => data);
    const resolved = firstRunFixtures.filter(({ status }) => status === 'RESOLVED');
    const active = firstRunFixtures.filter(({ status }) => status !== 'RESOLVED');
    expect(resolved).toHaveLength(4);
    expect(active.map(({ status }) => status).sort()).toEqual([
      'INVESTIGATING',
      'MITIGATED',
      'OPEN',
      'OPEN',
    ]);
    for (const fixture of resolved) {
      expect(fixture.rootCause).toBeTruthy();
      expect(fixture.resolvedAt.getTime()).toBeGreaterThan(fixture.createdAt.getTime());
      expect(fixture.resolutionMinutes).toBeGreaterThan(0);
    }

    expect(serviceRepository.updateStatus.mock.calls.slice(0, 3)).toEqual([
      ['service-auth-gateway', 'down'],
      ['service-billing-worker', 'degraded'],
      ['service-telemetry-ingestor', 'degraded'],
    ]);

    const secondRunFixtures = incidentRepository.upsertSeedIncident.mock.calls
      .slice(8)
      .map(([data]) => data);
    expect(secondRunFixtures.map(({ serviceId, title }) => `${serviceId}:${title}`)).toEqual(
      firstRunFixtures.map(({ serviceId, title }) => `${serviceId}:${title}`)
    );
  });
});
