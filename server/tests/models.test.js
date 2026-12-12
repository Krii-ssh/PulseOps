import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Incident } from '../src/models/Incident.js';
import { Runbook } from '../src/models/Runbook.js';

const objectId = () => new mongoose.Types.ObjectId();

describe('backend models', () => {
  it('defines runbook text and service indexes', () => {
    const indexes = Runbook.schema.indexes().map(([fields]) => fields);
    expect(indexes).toContainEqual({ title: 'text', summary: 'text', tags: 'text' });
    expect(indexes).toContainEqual({ serviceId: 1 });
    expect(Runbook.schema.path('steps').instance).toBe('String');
    expect(Runbook.schema.path('createdBy').options.ref).toBe('User');
  });

  it('defines incident compound indexes and validates root cause only for resolved incidents', async () => {
    const indexes = Incident.schema.indexes().map(([fields]) => fields);
    expect(indexes).toContainEqual({ status: 1, severity: 1, createdAt: -1 });
    expect(indexes).toContainEqual({ serviceId: 1, status: 1, createdAt: -1 });
    expect(indexes).toContainEqual({ title: 'text', description: 'text' });

    const unresolved = new Incident({
      title: 'Database latency',
      description: 'Requests are slow',
      serviceId: objectId(),
      severity: 'P2',
      reporterId: objectId(),
    });
    await expect(unresolved.validate()).resolves.toBeUndefined();

    const resolved = new Incident({
      title: 'Database latency',
      description: 'Requests are slow',
      serviceId: objectId(),
      severity: 'P2',
      status: 'RESOLVED',
      reporterId: objectId(),
    });
    await expect(resolved.validate()).rejects.toMatchObject({ name: 'ValidationError' });
  });
});
