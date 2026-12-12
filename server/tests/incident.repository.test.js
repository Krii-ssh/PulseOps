import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/models/Incident.js', () => ({
  Incident: {
    find: vi.fn(),
    countDocuments: vi.fn(),
  },
}));

const { Incident } = await import('../src/models/Incident.js');
const { incidentRepository } = await import('../src/repositories/incident.repository.js');

describe('incident repository list', () => {
  let query;

  beforeEach(() => {
    vi.clearAllMocks();
    query = {
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      populate: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([{ _id: 'incident-id' }]),
    };
    Incident.find.mockReturnValue(query);
    Incident.countDocuments.mockResolvedValue(1);
  });

  it('populates service and assignee display fields while preserving filters and pagination', async () => {
    const result = await incidentRepository.findAll({
      status: 'OPEN',
      severity: 'P1',
      serviceId: 'service-id',
      q: 'latency',
      page: 2,
      limit: 10,
    });

    expect(Incident.find).toHaveBeenCalledWith({
      status: 'OPEN',
      severity: 'P1',
      serviceId: 'service-id',
      $text: { $search: 'latency' },
    });
    expect(query.sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(query.skip).toHaveBeenCalledWith(10);
    expect(query.limit).toHaveBeenCalledWith(10);
    expect(query.populate).toHaveBeenNthCalledWith(1, {
      path: 'serviceId',
      select: 'name slug',
    });
    expect(query.populate).toHaveBeenNthCalledWith(2, {
      path: 'assigneeId',
      select: 'name email role',
    });
    expect(result).toEqual({ incidents: [{ _id: 'incident-id' }], total: 1 });
  });
});
