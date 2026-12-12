import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { connectDB } from '../config/db.js';
import { incidentRepository } from '../repositories/incident.repository.js';
import { runbookRepository } from '../repositories/runbook.repository.js';
import { serviceRepository } from '../repositories/service.repository.js';
import { userRepository } from '../repositories/user.repository.js';

const SEED_USERS = [
  {
    name: 'PulseOps Admin',
    email: 'admin@pulseops.dev',
    role: 'admin',
    password: 'Password123!',
  },
  {
    name: 'On-Call Responder',
    email: 'responder@pulseops.dev',
    role: 'responder',
    password: 'Password123!',
  },
];

const SEED_SERVICES = [
  {
    name: 'Auth Gateway',
    slug: 'auth-gateway',
    ownerTeam: 'Platform Identity',
    tier: 'tier-0',
    repoUrl: 'https://github.com/pulseops/auth-gateway',
    onCallEmail: 'identity-oncall@pulseops.dev',
    status: 'healthy',
  },
  {
    name: 'Billing Worker',
    slug: 'billing-worker',
    ownerTeam: 'Revenue Core',
    tier: 'tier-1',
    repoUrl: 'https://github.com/pulseops/billing-worker',
    onCallEmail: 'billing-oncall@pulseops.dev',
    status: 'degraded',
  },
  {
    name: 'Telemetry Ingestor',
    slug: 'telemetry-ingestor',
    ownerTeam: 'Observability',
    tier: 'tier-2',
    repoUrl: 'https://github.com/pulseops/telemetry-ingestor',
    onCallEmail: 'obs-oncall@pulseops.dev',
    status: 'healthy',
  },
];

const SEED_RUNBOOKS = [
  {
    serviceSlug: 'auth-gateway',
    title: 'JWT Verification Failure Response',
    severityScope: 'P1',
    summary: 'Diagnose signature verification spikes and restore safe token validation.',
    tags: ['jwt', 'authentication', 'identity', 'signature'],
    steps: `# JWT Verification Failure Response

## Triage
1. Confirm the alert window and compare verification failures with total token volume.
2. Check the active signing-key version and key-distribution health in the identity control plane.
3. Group failures by issuer, audience, key ID, and gateway region; do not disable signature verification.

## Mitigation
1. If a planned key rotation is in progress, pause further rotation and verify the published JWKS contains both the active and previous valid key.
2. Restore the last known-good key-discovery configuration and flush only the gateway's JWKS cache.
3. Shift traffic away from a region only when failures are isolated there and the remaining regions have capacity.

## Validation and recovery
1. Confirm valid tokens pass and invalid or expired tokens remain rejected.
2. Watch authentication error rate, login success rate, and gateway latency for 15 minutes.
3. Record the affected key IDs, regions, and change window in the incident timeline; escalate suspected key compromise to Security.`,
  },
  {
    serviceSlug: 'billing-worker',
    title: 'Stripe Webhook Queue Recovery',
    severityScope: 'P2',
    summary: 'Drain webhook backlog safely while preserving Stripe event idempotency.',
    tags: ['stripe', 'webhooks', 'dead-letter-queue', 'billing'],
    steps: `# Stripe Webhook Queue Recovery

## Triage
1. Check queue depth, oldest-message age, retry rate, and consumer health.
2. Identify whether the backlog is caused by Stripe delivery retries, downstream database latency, or a failing event handler.
3. Verify webhook signature validation and event idempotency remain enabled.

## Mitigation
1. Restore the failing dependency or roll back the last handler deployment if errors began with a release.
2. Scale consumers gradually while checking database connection and rate limits.
3. Replay dead-letter events in bounded batches; do not purge or manually acknowledge unprocessed events.

## Validation and recovery
1. Confirm queue depth and oldest-message age are falling and successful acknowledgements are increasing.
2. Reconcile a sample of processed events against billing records to detect duplicates or missing updates.
3. Keep retries enabled until the backlog is drained, then document the root cause and reconciliation results.`,
  },
  {
    serviceSlug: 'telemetry-ingestor',
    title: 'Kafka Consumer Lag Recovery',
    severityScope: 'P2',
    summary: 'Restore telemetry throughput without skipping or duplicating committed offsets.',
    tags: ['kafka', 'consumer-lag', 'telemetry', 'observability'],
    steps: `# Kafka Consumer Lag Recovery

## Triage
1. Check lag by topic and partition, consumer-group membership, rebalance frequency, and broker health.
2. Compare incoming message rate with consumer throughput and inspect recent processing errors.
3. Confirm downstream storage capacity before increasing parallelism.

## Mitigation
1. Roll back a recent consumer release if processing latency or failure rate changed with deployment.
2. Scale consumers within the topic partition count and available downstream capacity.
3. Correct poison-message handling or downstream throttling; never reset offsets to the latest position to hide lag.

## Validation and recovery
1. Verify lag decreases steadily and committed offsets progress on every affected partition.
2. Check telemetry event counts and timestamps for gaps or unexpected duplication.
3. Continue monitoring broker saturation and ingest freshness until the normal processing objective is restored.`,
  },
];

const SEED_INCIDENTS = [
  {
    serviceSlug: 'auth-gateway',
    runbookSlug: 'auth-gateway',
    title: 'Elevated JWT verification failures after key rotation',
    description:
      'A stale JWKS cache in one production region rejected tokens signed with the newly active key.',
    severity: 'P1',
    status: 'RESOLVED',
    ageMinutes: 6 * 24 * 60,
    resolutionMinutes: 37,
    rootCause: 'The regional JWKS cache did not refresh after the signing-key rotation.',
  },
  {
    serviceSlug: 'auth-gateway',
    runbookSlug: 'auth-gateway',
    title: 'Login latency from identity provider retries',
    description:
      'A transient identity-provider timeout caused elevated authentication latency.',
    severity: 'P2',
    status: 'RESOLVED',
    ageMinutes: 4 * 24 * 60,
    resolutionMinutes: 52,
    rootCause: 'An aggressive retry policy amplified a short-lived identity-provider timeout.',
  },
  {
    serviceSlug: 'billing-worker',
    runbookSlug: 'billing-worker',
    title: 'Webhook processing backlog after database failover',
    description:
      'Stripe webhook consumers accumulated a short backlog during a billing database failover.',
    severity: 'P1',
    status: 'RESOLVED',
    ageMinutes: 3 * 24 * 60,
    resolutionMinutes: 68,
    rootCause: 'Consumers exhausted connections while the billing database primary changed.',
  },
  {
    serviceSlug: 'telemetry-ingestor',
    runbookSlug: 'telemetry-ingestor',
    title: 'Telemetry consumer rebalance delay',
    description:
      'A broker maintenance event caused repeated consumer rebalances and delayed telemetry ingestion.',
    severity: 'P2',
    status: 'RESOLVED',
    ageMinutes: 2 * 24 * 60,
    resolutionMinutes: 29,
    rootCause: 'Broker maintenance temporarily reduced available partition leaders.',
  },
  {
    serviceSlug: 'auth-gateway',
    runbookSlug: 'auth-gateway',
    title: 'JWT Signature Verification Spike',
    description:
      'Automated detection reports a sustained increase in JWT signature verification failures.',
    severity: 'P1',
    status: 'OPEN',
    ageMinutes: 25,
  },
  {
    serviceSlug: 'billing-worker',
    runbookSlug: 'billing-worker',
    title: 'Stripe Webhook Dead-Letter Queue Overflow',
    description:
      'The webhook dead-letter queue is nearing capacity after repeated downstream delivery failures.',
    severity: 'P2',
    status: 'OPEN',
    ageMinutes: 42,
  },
  {
    serviceSlug: 'billing-worker',
    runbookSlug: 'billing-worker',
    title: 'Invoice event retries above baseline',
    description:
      'The billing worker is investigating an increase in invoice event retries from one production shard.',
    severity: 'P3',
    status: 'INVESTIGATING',
    ageMinutes: 61,
  },
  {
    serviceSlug: 'telemetry-ingestor',
    runbookSlug: 'telemetry-ingestor',
    title: 'Kafka Consumer Lag > 50k',
    description:
      'Production telemetry consumers are more than 50,000 messages behind the latest Kafka offsets.',
    severity: 'P2',
    status: 'MITIGATED',
    ageMinutes: 84,
  },
];

export async function seedDemoData() {
  const usersByEmail = new Map();
  for (const userData of SEED_USERS) {
    const passwordHash = await bcrypt.hash(userData.password, 12);
    const user = await userRepository.ensureSeedUser({
      name: userData.name,
      email: userData.email,
      role: userData.role,
      passwordHash,
    });
    usersByEmail.set(userData.email, user);
  }

  const reporterId = usersByEmail.get('responder@pulseops.dev')._id;
  const servicesBySlug = new Map();
  for (const serviceData of SEED_SERVICES) {
    const service = await serviceRepository.ensureSeedService(serviceData);
    servicesBySlug.set(serviceData.slug, service);
  }

  const runbooksBySlug = new Map();
  for (const runbookData of SEED_RUNBOOKS) {
    const service = servicesBySlug.get(runbookData.serviceSlug);
    const runbook = await runbookRepository.upsertSeedRunbook({
      title: runbookData.title,
      serviceId: service._id,
      severityScope: runbookData.severityScope,
      summary: runbookData.summary,
      steps: runbookData.steps,
      tags: runbookData.tags,
      createdBy: usersByEmail.get('admin@pulseops.dev')._id,
    });
    runbooksBySlug.set(runbookData.serviceSlug, runbook);
  }

  const now = new Date();
  for (const incidentData of SEED_INCIDENTS) {
    const service = servicesBySlug.get(incidentData.serviceSlug);
    const createdAt = new Date(now.getTime() - incidentData.ageMinutes * 60_000);
    const resolvedAt =
      incidentData.status === 'RESOLVED'
        ? new Date(createdAt.getTime() + incidentData.resolutionMinutes * 60_000)
        : null;
    const timeline = [
      {
        action: 'CREATED',
        note: 'Seeded production incident fixture',
        actorId: reporterId,
        createdAt,
      },
    ];
    if (resolvedAt) {
      timeline.push({
        action: 'STATUS_RESOLVED',
        note: 'Resolved after production recovery and validation',
        actorId: reporterId,
        createdAt: resolvedAt,
      });
    }

    await incidentRepository.upsertSeedIncident({
      title: incidentData.title,
      description: incidentData.description,
      serviceId: service._id,
      severity: incidentData.severity,
      status: incidentData.status,
      reporterId,
      runbookId: runbooksBySlug.get(incidentData.runbookSlug)._id,
      rootCause: incidentData.rootCause ?? null,
      resolvedAt,
      resolutionMinutes: incidentData.resolutionMinutes ?? null,
      timeline,
      createdAt,
      updatedAt: now,
    });
  }

  for (const service of servicesBySlug.values()) {
    const signals = await incidentRepository.getServiceHealthSignals(service._id);
    const status = signals.hasOpenP1 ? 'down' : signals.hasDegradedIncident ? 'degraded' : 'healthy';
    await serviceRepository.updateStatus(service._id, status);
  }

  return { users: usersByEmail, services: servicesBySlug, runbooks: runbooksBySlug };
}

async function seed() {
  try {
    await connectDB();
    await seedDemoData();
    console.log('Seed completed: 2 users, 3 services, 3 runbooks, and 8 incidents ensured.');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seed();
}
