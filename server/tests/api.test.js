import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/service.service.js', () => ({
  serviceService: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
}));
vi.mock('../src/services/runbook.service.js', () => ({
  runbookService: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));
vi.mock('../src/services/incident.service.js', () => ({
  incidentService: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    updateStatus: vi.fn(),
    addTimelineEntry: vi.fn(),
    assign: vi.fn(),
    simulate: vi.fn(),
  },
}));
vi.mock('../src/services/analytics.service.js', () => ({
  analyticsService: {
    summary: vi.fn(),
  },
}));

const { default: app } = await import('../src/app.js');
const { serviceService } = await import('../src/services/service.service.js');
const { runbookService } = await import('../src/services/runbook.service.js');
const { analyticsService } = await import('../src/services/analytics.service.js');

const tokenFor = (role) =>
  jwt.sign({ sub: '000000000000000000000001', role }, process.env.JWT_SECRET);

describe('protected APIs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires authentication for service, runbook, and incident endpoints', async () => {
    await request(app).get('/api/services').expect(401);
    await request(app).get('/api/runbooks').expect(401);
    await request(app).get('/api/incidents').expect(401);
    await request(app).get('/api/analytics/summary').expect(401);
  });

  it('returns the analytics summary to an authenticated user', async () => {
    analyticsService.summary.mockResolvedValue({ countsByStatus: { OPEN: 1 } });

    const response = await request(app)
      .get('/api/analytics/summary')
      .set('Authorization', `Bearer ${tokenFor('responder')}`)
      .expect(200);

    expect(response.body.summary).toEqual({ countsByStatus: { OPEN: 1 } });
  });

  it('protects and routes POST /api/incidents/simulate before incident ID routes', async () => {
    await request(app).post('/api/incidents/simulate').expect(401);
    const incident = { _id: 'simulated-incident', title: 'JWT Signature Verification Spike' };
    const { incidentService } = await import('../src/services/incident.service.js');
    incidentService.simulate.mockResolvedValue(incident);

    const response = await request(app)
      .post('/api/incidents/simulate')
      .set('Authorization', `Bearer ${tokenFor('responder')}`)
      .expect(201);

    expect(response.body.incident).toEqual(incident);
    expect(incidentService.simulate).toHaveBeenCalledWith('000000000000000000000001');
  });

  it('restricts service writes to admins', async () => {
    await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${tokenFor('responder')}`)
      .send({ name: 'API', slug: 'api', ownerTeam: 'Platform' })
      .expect(403);
    expect(serviceService.create).not.toHaveBeenCalled();
  });

  it('uses validated request input for service creation', async () => {
    const service = { _id: 'service-id', name: 'API', slug: 'api', ownerTeam: 'Platform' };
    serviceService.create.mockResolvedValue(service);

    const response = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${tokenFor('admin')}`)
      .send({ name: ' API ', slug: 'API', ownerTeam: ' Platform ' })
      .expect(201);

    expect(serviceService.create).toHaveBeenCalledWith({
      name: 'API',
      slug: 'api',
      ownerTeam: 'Platform',
    });
    expect(response.body.service).toMatchObject({ name: 'API', slug: 'api' });
  });

  it('rejects invalid pagination with the centralized validation envelope', async () => {
    const response = await request(app)
      .get('/api/incidents?page=0')
      .set('Authorization', `Bearer ${tokenFor('responder')}`)
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('restricts runbook creation to admins', async () => {
    await request(app)
      .post('/api/runbooks')
      .set('Authorization', `Bearer ${tokenFor('responder')}`)
      .send({
        title: 'Restart API',
        serviceId: '000000000000000000000001',
        steps: 'Restart the process',
      })
      .expect(403);
    expect(runbookService.create).not.toHaveBeenCalled();
  });
});
