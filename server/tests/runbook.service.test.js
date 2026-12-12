import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/repositories/incident.repository.js', () => ({
  incidentRepository: {
    clearRunbookReference: vi.fn(),
  },
}));
vi.mock('../src/repositories/runbook.repository.js', () => ({
  runbookRepository: {
    findById: vi.fn(),
    create: vi.fn(),
    updateById: vi.fn(),
    deleteById: vi.fn(),
  },
}));
vi.mock('../src/repositories/service.repository.js', () => ({
  serviceRepository: {
    findById: vi.fn(),
  },
}));

const { incidentRepository } = await import('../src/repositories/incident.repository.js');
const { runbookRepository } = await import('../src/repositories/runbook.repository.js');
const { serviceRepository } = await import('../src/repositories/service.repository.js');
const { runbookService } = await import('../src/services/runbook.service.js');

describe('runbook referential integrity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects creation when the referenced service does not exist', async () => {
    serviceRepository.findById.mockResolvedValue(null);

    await expect(
      runbookService.create({ serviceId: 'missing-service' }, 'user-id')
    ).rejects.toMatchObject({ statusCode: 404, code: 'SERVICE_NOT_FOUND' });
    expect(runbookRepository.create).not.toHaveBeenCalled();
  });

  it('rejects updates to a service that does not exist', async () => {
    serviceRepository.findById.mockResolvedValue(null);

    await expect(
      runbookService.update('runbook-id', { serviceId: 'missing-service' })
    ).rejects.toMatchObject({ statusCode: 404, code: 'SERVICE_NOT_FOUND' });
    expect(runbookRepository.updateById).not.toHaveBeenCalled();
  });

  it('clears incident references before deleting an existing runbook', async () => {
    runbookRepository.findById.mockResolvedValue({ _id: 'runbook-id' });

    await expect(runbookService.remove('runbook-id')).resolves.toMatchObject({
      _id: 'runbook-id',
    });

    expect(incidentRepository.clearRunbookReference).toHaveBeenCalledWith('runbook-id');
    expect(runbookRepository.deleteById).toHaveBeenCalledWith('runbook-id');
    expect(incidentRepository.clearRunbookReference.mock.invocationCallOrder[0]).toBeLessThan(
      runbookRepository.deleteById.mock.invocationCallOrder[0]
    );
  });

  it('does not clear references when the runbook does not exist', async () => {
    runbookRepository.findById.mockResolvedValue(null);

    await expect(runbookService.remove('missing-runbook')).rejects.toMatchObject({
      statusCode: 404,
    });

    expect(incidentRepository.clearRunbookReference).not.toHaveBeenCalled();
    expect(runbookRepository.deleteById).not.toHaveBeenCalled();
  });
});
