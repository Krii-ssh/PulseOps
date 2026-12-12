import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { User } from '../src/models/User.js';

const mongoUri = process.env.MONGODB_URI;
const databaseName = new URL(mongoUri).pathname.slice(1);
const runPrefix = `auth-int-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const createdEmails = [];

function testEmail(label) {
  const email = `${runPrefix}-${label}@pulseops.test`;
  createdEmails.push(email);
  return email;
}

describe('auth API integration (MongoDB)', () => {
  beforeAll(async () => {
    if (databaseName !== 'pulseops-test') {
      throw new Error(`Auth integration tests require pulseops-test, got ${databaseName}`);
    }
    await mongoose.connect(mongoUri, { dbName: databaseName });
  }, 15_000);

  afterEach(async () => {
    if (createdEmails.length > 0 && mongoose.connection.readyState === 1) {
      await User.deleteMany({ email: { $in: createdEmails.splice(0) } });
    }
  }, 15_000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await User.deleteMany({ email: { $regex: `^${runPrefix}` } });
      await mongoose.disconnect();
    }
  }, 15_000);

  it('registers a new responder and returns a sanitized user with JWT', async () => {
    const email = testEmail('register');
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Integration Responder', email, password: 'Password123!' })
      .expect(201);

    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({
      name: 'Integration Responder',
      email,
      role: 'responder',
    });
    expect(res.body.user.passwordHash).toBeUndefined();
  }, 15_000);

  it('rejects duplicate email registration with 409 CONFLICT', async () => {
    const email = testEmail('dup');
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'First User', email, password: 'Password123!' })
      .expect(201);

    const dup = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Second User', email, password: 'Password123!' })
      .expect(409);

    expect(dup.body.error.code).toBe('CONFLICT');
  }, 15_000);

  it('logs in with valid credentials and rejects invalid passwords with 401', async () => {
    const email = testEmail('login');
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Login User', email, password: 'Password123!' })
      .expect(201);

    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'Password123!' })
      .expect(200);

    expect(ok.body.token).toEqual(expect.any(String));
    expect(ok.body.user.email).toBe(email);

    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'WrongPassword!' })
      .expect(401);

    expect(bad.body.error.code).toBe('UNAUTHORIZED');
  }, 15_000);

  it('returns current user for /api/auth/me with bearer token and 401 without token', async () => {
    const unauth = await request(app).get('/api/auth/me').expect(401);
    expect(unauth.body.error.code).toBe('UNAUTHORIZED');

    const email = testEmail('me');
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Me User', email, password: 'Password123!' })
      .expect(201);

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.token}`)
      .expect(200);

    expect(me.body.user).toMatchObject({
      email,
      name: 'Me User',
      role: 'responder',
    });
  }, 15_000);
});
