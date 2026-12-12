import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { Incident } from '../src/models/Incident.js';
import { Runbook } from '../src/models/Runbook.js';
import { Service } from '../src/models/Service.js';
import { User } from '../src/models/User.js';

const mongoUri = process.env.MONGODB_URI;
const databaseName = new URL(mongoUri).pathname.slice(1);
const runPrefix = `inc-int-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

let adminToken;
let responderToken;
let adminId;
let responderId;
const createdServiceIds = [];
const createdRunbookIds = [];
const createdIncidentIds = [];

async function createTestService(suffix, status = 'healthy') {
  const service = await Service.create({
    name: `Integration Service ${suffix}`,
    slug: `${runPrefix}-${suffix}`,
    ownerTeam: 'QA Integration',
    tier: 'tier-1',
    status,
  });
  createdServiceIds.push(service._id);
  return service;
}

describe('incidents, services & runbooks API integration (MongoDB)', () => {
  beforeAll(async () => {
    if (databaseName !== 'pulseops-test') {
      throw new Error(`Incidents integration tests require pulseops-test, got ${databaseName}`);
    }
    await mongoose.connect(mongoUri, { dbName: databaseName });

    const passwordHash = await bcrypt.hash('Password123!', 10);
    const [adminUser, responderUser] = await User.create([
      {
        name: 'Integration Admin',
        email: `${runPrefix}-admin@pulseops.test`,
        role: 'admin',
        passwordHash,
      },
      {
        name: 'Integration Responder',
        email: `${runPrefix}-responder@pulseops.test`,
        role: 'responder',
        passwordHash,
      },
    ]);
    adminId = adminUser._id;
    responderId = responderUser._id;

    const [adminLogin, responderLogin] = await Promise.all([
      request(app)
        .post('/api/auth/login')
        .send({ email: adminUser.email, password: 'Password123!' })
        .expect(200),
      request(app)
        .post('/api/auth/login')
        .send({ email: responderUser.email, password: 'Password123!' })
        .expect(200),
    ]);
    adminToken = adminLogin.body.token;
    responderToken = responderLogin.body.token;
  }, 15_000);

  afterEach(async () => {
    if (mongoose.connection.readyState !== 1) return;
    if (createdIncidentIds.length > 0) {
      await Incident.deleteMany({ _id: { $in: createdIncidentIds.splice(0) } });
    }
    if (createdRunbookIds.length > 0) {
      await Runbook.deleteMany({ _id: { $in: createdRunbookIds.splice(0) } });
    }
    if (createdServiceIds.length > 0) {
      await Service.deleteMany({ _id: { $in: createdServiceIds.splice(0) } });
    }
  }, 15_000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await User.deleteMany({ _id: { $in: [adminId, responderId].filter(Boolean) } });
      await mongoose.disconnect();
    }
  }, 15_000);

  it('enforces responder RBAC on service creation while allowing incident triage', async () => {
    await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${responderToken}`)
      .send({ name: 'Blocked Service', slug: `${runPrefix}-blocked`, ownerTeam: 'QA' })
      .expect(403);

    const svc = await createTestService('rbac');
    const created = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        title: 'Responder triage incident',
        description: 'Created by responder',
        serviceId: svc._id.toString(),
        severity: 'P2',
      })
      .expect(201);

    createdIncidentIds.push(created.body.incident._id);
    expect(created.body.incident.status).toBe('OPEN');
  }, 15_000);

  it('flips service to down on P1, enforces state transitions & rootCause, and syncs back to healthy on resolve/reopen', async () => {
    const svc = await createTestService('lifecycle');

    const created = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        title: 'P1 Outage',
        description: 'Gateway returning 503',
        serviceId: svc._id.toString(),
        severity: 'P1',
      })
      .expect(201);

    const incId = created.body.incident._id;
    createdIncidentIds.push(incId);
    expect(created.body.incident.timeline).toHaveLength(1);
    expect(created.body.incident.timeline[0].action).toBe('CREATED');

    const downService = await Service.findById(svc._id).lean();
    expect(downService.status).toBe('down');

    const invalid = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({ status: 'RESOLVED', rootCause: 'Skipping states' })
      .expect(400);
    expect(invalid.body.error.code).toBe('INVALID_STATE_TRANSITION');

    await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({ status: 'INVESTIGATING', note: 'Checking logs' })
      .expect(200);

    await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({ status: 'RESOLVED', rootCause: '   ' })
      .expect(400);

    const resolved = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({ status: 'RESOLVED', rootCause: 'Rotated expired cert' })
      .expect(200);

    expect(resolved.body.incident.status).toBe('RESOLVED');
    expect(resolved.body.incident.resolvedAt).toBeTruthy();
    expect(resolved.body.incident.resolutionMinutes).toEqual(expect.any(Number));

    const healthyService = await Service.findById(svc._id).lean();
    expect(healthyService.status).toBe('healthy');

    const reopened = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({ status: 'INVESTIGATING', note: 'Regression observed' })
      .expect(200);

    expect(reopened.body.incident.resolvedAt).toBeNull();
    expect(reopened.body.incident.resolutionMinutes).toBeNull();

    const downAgain = await Service.findById(svc._id).lean();
    expect(downAgain.status).toBe('down');
  }, 15_000);

  it('rejects malformed incident IDs with 400 rather than 500', async () => {
    const res = await request(app)
      .get('/api/incidents/not-a-valid-id')
      .set('Authorization', `Bearer ${responderToken}`)
      .expect(400);

    expect(res.body.error.code).toBeTruthy();
  }, 15_000);

  it('clears incident runbookId references when the linked runbook is deleted', async () => {
    const svc = await createTestService('rb-cleanup');
    const rbRes = await request(app)
      .post('/api/runbooks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Cleanup Runbook',
        serviceId: svc._id.toString(),
        steps: '1. Restart service',
      })
      .expect(201);

    const rbId = rbRes.body.runbook._id;
    createdRunbookIds.push(rbId);

    const incRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        title: 'Incident with Runbook',
        description: 'Testing runbook deletion cleanup',
        serviceId: svc._id.toString(),
        severity: 'P3',
        runbookId: rbId,
      })
      .expect(201);

    const incId = incRes.body.incident._id;
    createdIncidentIds.push(incId);
    expect(incRes.body.incident.runbookId).toBe(rbId);

    await request(app)
      .delete(`/api/runbooks/${rbId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    const detail = await request(app)
      .get(`/api/incidents/${incId}`)
      .set('Authorization', `Bearer ${responderToken}`)
      .expect(200);
    expect(detail.body.incident.runbookId).toBeUndefined();

    const rawIncident = await Incident.findById(incId).lean();
    expect('runbookId' in rawIncident).toBe(false);
  }, 15_000);
});
