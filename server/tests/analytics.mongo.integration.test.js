import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Incident } from '../src/models/Incident.js';
import { Service } from '../src/models/Service.js';
import { analyticsService } from '../src/services/analytics.service.js';

const mongoUri = process.env.MONGODB_URI;
const databaseName = new URL(mongoUri).pathname.slice(1);
const serviceId = new mongoose.Types.ObjectId();
const reporterId = new mongoose.Types.ObjectId();
const serviceSlug = `analytics-integration-${serviceId.toString()}`;

describe('analytics summary against MongoDB', () => {
  beforeAll(async () => {
    if (databaseName !== 'pulseops-test') {
      throw new Error(`Analytics integration tests require pulseops-test, got ${databaseName}`);
    }

    await mongoose.connect(mongoUri, { dbName: databaseName });
    await Service.create({
      _id: serviceId,
      name: 'Analytics Integration Fixture',
      slug: serviceSlug,
      ownerTeam: 'Test Fixtures',
      status: 'healthy',
    });

    const now = new Date();
    await Incident.create([
      {
        title: `Resolved analytics fixture ${serviceSlug}`,
        description: 'Resolved fixture used to exercise the real MTTR aggregation.',
        serviceId,
        severity: 'P4',
        status: 'RESOLVED',
        reporterId,
        rootCause: 'Integration fixture root cause',
        resolvedAt: now,
        resolutionMinutes: 37,
        createdAt: new Date(now.getTime() - 37 * 60_000),
      },
      {
        title: `Active analytics fixture ${serviceSlug}`,
        description: 'Active fixture used to exercise severity counts and recent incidents.',
        serviceId,
        severity: 'P3',
        status: 'OPEN',
        reporterId,
      },
      {
        title: `Missing MTTR fixture ${serviceSlug}`,
        description: 'Resolved fixture without a numeric MTTR must not pollute averages.',
        serviceId,
        severity: 'P4',
        status: 'RESOLVED',
        reporterId,
        rootCause: 'Resolution time intentionally omitted',
        resolvedAt: now,
        resolutionMinutes: null,
      },
    ]);
  }, 15_000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await Incident.deleteMany({ serviceId });
      await Service.deleteOne({ _id: serviceId });
      await mongoose.disconnect();
    }
  }, 15_000);

  it('runs the top-level MTTR facets and returns the unchanged service summary shape', async () => {
    const summary = await analyticsService.summary();
    const service = summary.byService.find((item) => String(item.serviceId) === String(serviceId));

    expect(summary.mttr.overallAverageMinutes).toEqual(expect.any(Number));
    expect(Number.isNaN(summary.mttr.overallAverageMinutes)).toBe(false);
    expect(summary.mttr.bySeverity.P4).toBe(37);
    expect(summary.mttr.bySeverity.P3).toBeNull();
    expect(service).toMatchObject({
      name: 'Analytics Integration Fixture',
      status: 'healthy',
      totalIncidents: 3,
      activeIncidents: 1,
      avgMttrMinutes: 37,
    });
    expect(summary.recentIncidents.some((incident) => incident.serviceId?._id?.equals(serviceId))).toBe(
      true
    );
  }, 15_000);
});
