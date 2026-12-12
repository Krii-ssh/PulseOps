import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/repositories/incident.repository.js', () => ({
  incidentRepository: {
    findById: vi.fn(),
    updateStatus: vi.fn(),
    getServiceHealthSignals: vi.fn(),
    create: vi.fn(),
    findAll: vi.fn(),
  },
}));
vi.mock('../src/repositories/runbook.repository.js', () => ({
  runbookRepository: {
    findById: vi.fn(),
    findAll: vi.fn(),
  },
}));
vi.mock('../src/repositories/service.repository.js', () => ({
  serviceRepository: {
    findById: vi.fn(),
    findAll: vi.fn(),
    updateStatus: vi.fn(),
  },
}));
vi.mock('../src/repositories/user.repository.js', () => ({
  userRepository: {
    findById: vi.fn(),
  },
}));

const { incidentRepository } = await import('../src/repositories/incident.repository.js');
const { runbookRepository } = await import('../src/repositories/runbook.repository.js');
const { serviceRepository } = await import('../src/repositories/service.repository.js');
const { incidentService } = await import('../src/services/incident.service.js');
const { userRepository } = await import('../src/repositories/user.repository.js');

const incident = (status) => ({
  _id: 'incident-id',
  serviceId: 'service-id',
  status,
  createdAt: new Date('2026-12-12T10:00:00.000Z'),
});

describe('incident service state machine', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T10:10:30.000Z'));
    incidentRepository.getServiceHealthSignals.mockResolvedValue({
      hasOpenP1: false,
      hasDegradedIncident: false,
    });
    incidentRepository.updateStatus.mockImplementation(async (_id, _oldStatus, changes, timeline) => ({
      ...incident(changes.status),
      ...changes,
      timeline: [timeline],
    }));
  });

  it.each([
    ['OPEN', 'INVESTIGATING'],
    ['OPEN', 'MITIGATED'],
    ['INVESTIGATING', 'MITIGATED'],
    ['INVESTIGATING', 'RESOLVED'],
    ['MITIGATED', 'RESOLVED'],
    ['MITIGATED', 'INVESTIGATING'],
    ['RESOLVED', 'INVESTIGATING'],
  ])('allows %s -> %s', async (from, to) => {
    incidentRepository.findById.mockResolvedValue(incident(from));

    await expect(
      incidentService.updateStatus('incident-id', {
        status: to,
        rootCause: to === 'RESOLVED' ? 'Database connection pool exhausted' : undefined,
      }, 'actor-id')
    ).resolves.toMatchObject({ status: to });
    expect(incidentRepository.updateStatus).toHaveBeenCalledOnce();
    expect(serviceRepository.updateStatus).toHaveBeenCalledWith('service-id', 'healthy');
  });

  it('rejects invalid transitions with INVALID_STATE_TRANSITION', async () => {
    incidentRepository.findById.mockResolvedValue(incident('OPEN'));

    await expect(
      incidentService.updateStatus('incident-id', { status: 'RESOLVED', rootCause: 'Known' }, 'actor-id')
    ).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_STATE_TRANSITION' });
    expect(incidentRepository.updateStatus).not.toHaveBeenCalled();
  });

  it('requires a non-empty root cause when resolving', async () => {
    incidentRepository.findById.mockResolvedValue(incident('INVESTIGATING'));

    await expect(
      incidentService.updateStatus('incident-id', { status: 'RESOLVED', rootCause: '  ' }, 'actor-id')
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(incidentRepository.updateStatus).not.toHaveBeenCalled();
  });

  it('sets resolution details and records the status transition in the timeline', async () => {
    incidentRepository.findById.mockResolvedValue(incident('INVESTIGATING'));

    await incidentService.updateStatus(
      'incident-id',
      { status: 'RESOLVED', rootCause: '  Pool exhaustion  ', note: 'Recovered' },
      'actor-id'
    );

    const [, , changes, timeline] = incidentRepository.updateStatus.mock.calls[0];
    expect(changes).toMatchObject({
      status: 'RESOLVED',
      rootCause: 'Pool exhaustion',
      resolvedAt: new Date('2026-12-12T10:10:30.000Z'),
      resolutionMinutes: 10,
    });
    expect(timeline).toMatchObject({
      action: 'STATUS_RESOLVED',
      note: 'Recovered',
      actorId: 'actor-id',
    });
  });

  it('clears resolution fields when reopening and syncs service health priority', async () => {
    incidentRepository.findById.mockResolvedValue(incident('RESOLVED'));
    incidentRepository.getServiceHealthSignals.mockResolvedValue({
      hasOpenP1: true,
      hasDegradedIncident: true,
    });

    await incidentService.updateStatus(
      'incident-id',
      { status: 'INVESTIGATING' },
      'actor-id'
    );

    const [, , changes] = incidentRepository.updateStatus.mock.calls[0];
    expect(changes).toMatchObject({
      status: 'INVESTIGATING',
      resolvedAt: null,
      resolutionMinutes: null,
    });
    expect(serviceRepository.updateStatus).toHaveBeenCalledWith('service-id', 'down');
  });

  it('marks services degraded when there are mitigated or lower-severity active incidents', async () => {
    incidentRepository.findById.mockResolvedValue(incident('OPEN'));
    incidentRepository.getServiceHealthSignals.mockResolvedValue({
      hasOpenP1: false,
      hasDegradedIncident: true,
    });

    await incidentService.updateStatus(
      'incident-id',
      { status: 'MITIGATED' },
      'actor-id'
    );

    expect(serviceRepository.updateStatus).toHaveBeenCalledWith('service-id', 'degraded');
  });

  it('rejects incident creation when a provided runbook does not exist', async () => {
    serviceRepository.findById.mockResolvedValue({ _id: 'service-id' });
    runbookRepository.findById.mockResolvedValue(null);

    await expect(
      incidentService.create(
        {
          serviceId: 'service-id',
          runbookId: 'missing-runbook',
          title: 'API issue',
          description: 'Unavailable',
          severity: 'P1',
        },
        'reporter-id'
      )
    ).rejects.toMatchObject({ statusCode: 404, code: 'RUNBOOK_NOT_FOUND' });
    expect(incidentRepository.create).not.toHaveBeenCalled();
  });

  it('rejects incident creation when a provided assignee does not exist', async () => {
    serviceRepository.findById.mockResolvedValue({ _id: 'service-id' });
    userRepository.findById.mockResolvedValue(null);

    await expect(
      incidentService.create(
        {
          serviceId: 'service-id',
          assigneeId: 'missing-user',
          title: 'API issue',
          description: 'Unavailable',
          severity: 'P1',
        },
        'reporter-id'
      )
    ).rejects.toMatchObject({ statusCode: 404, code: 'USER_NOT_FOUND' });
    expect(incidentRepository.create).not.toHaveBeenCalled();
  });

  it('rejects assignment to a user that does not exist', async () => {
    userRepository.findById.mockResolvedValue(null);

    await expect(incidentService.assign('incident-id', 'missing-user')).rejects.toMatchObject({
      statusCode: 404,
      code: 'USER_NOT_FOUND',
    });
  });

  it('simulates a scenario with its service runbook, alert timeline, and health sync', async () => {
    const service = { _id: 'service-id', slug: 'auth-gateway' };
    const runbook = { _id: 'runbook-id', severityScope: 'P1' };
    const createdIncident = { _id: 'simulated-incident', status: 'OPEN' };
    serviceRepository.findAll.mockResolvedValue([service]);
    runbookRepository.findAll.mockResolvedValue([runbook]);
    incidentRepository.create.mockResolvedValue(createdIncident);
    incidentRepository.getServiceHealthSignals.mockResolvedValue({
      hasOpenP1: true,
      hasDegradedIncident: true,
    });

    await expect(incidentService.simulate('reporter-id')).resolves.toBe(createdIncident);

    expect(incidentRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'JWT Signature Verification Spike',
        serviceId: service._id,
        runbookId: runbook._id,
        severity: 'P1',
        status: 'OPEN',
        reporterId: 'reporter-id',
        timeline: [
          expect.objectContaining({
            action: 'AUTOMATED_ALERT',
            note: expect.stringContaining('[AUTOMATED ALERT]'),
            actorId: 'reporter-id',
          }),
        ],
      })
    );
    expect(runbookRepository.findAll).toHaveBeenCalledWith({ serviceId: service._id });
    expect(serviceRepository.updateStatus).toHaveBeenCalledWith(service._id, 'down');
  });

  it('returns a not-found error when there are no services to simulate', async () => {
    serviceRepository.findAll.mockResolvedValue([]);

    await expect(incidentService.simulate('reporter-id')).rejects.toMatchObject({
      statusCode: 404,
      code: 'SERVICE_NOT_FOUND',
    });
    expect(incidentRepository.create).not.toHaveBeenCalled();
  });
});
