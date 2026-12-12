import { describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';

describe('test database isolation', () => {
  it('uses the dedicated test database configuration', () => {
    expect(env.NODE_ENV).toBe('test');
    expect(env.MONGODB_URI).toBe('mongodb://127.0.0.1/pulseops-test');
  });
});
