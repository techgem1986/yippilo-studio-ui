import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import api, { snapshot } from './client';

/** The mock transport sleeps before resolving, so drive it with fake timers. */
async function settle<T>(promise: Promise<T>): Promise<T> {
  await vi.advanceTimersByTimeAsync(2000);
  return promise;
}

/** Await a call that should reject — the handler is attached before timers advance so nothing goes unhandled. */
async function expectFailure<T>(promise: Promise<T>, pattern: RegExp): Promise<void> {
  promise.catch(() => {});
  await expect(settle(promise)).rejects.toThrow(pattern);
}

const addProvider = (overrides: Partial<Parameters<typeof api.providers.add>[0]> = {}) =>
  settle(
    api.providers.add({
      providerName: 'Acme AI',
      providerCode: 'acme',
      vendor: 'Acme',
      baseUrl: 'https://api.acme.test/v1',
      apiKey: 'sk-live-supersecret-1234',
      billingMode: 'BYOK',
      capabilities: ['TEXT'],
      monthlyBudgetUsd: 25,
      ...overrides,
    }),
  );

beforeEach(async () => {
  vi.useFakeTimers();
  await settle(api.settings.resetWorkspace());
});

afterEach(() => {
  vi.useRealTimers();
});

describe('auth', () => {
  it('accepts the seeded local admin account', async () => {
    await expect(settle(api.auth.login('admin@yippilo.local', 'yippilo'))).resolves.toBeUndefined();
    expect(snapshot().user).toMatchObject({ email: 'admin@yippilo.local', role: 'ADMIN' });
  });

  it('rejects an unknown account and a wrong password', async () => {
    await expectFailure(api.auth.login('someone@else.test', 'yippilo'), /Unknown local account/);
    await expectFailure(api.auth.login('admin@yippilo.local', 'nope'), /Incorrect password/);
  });

  it('registers a new account and then signs in with it (FR-AUTH-001)', async () => {
    const created = await settle(api.auth.register('new.creator@yippilo.test', 'long-enough-password', 'New Creator'));

    expect(created).toMatchObject({ email: 'new.creator@yippilo.test', displayName: 'New Creator', role: 'MEMBER' });
    await expect(settle(api.auth.login('new.creator@yippilo.test', 'long-enough-password'))).resolves.toBeUndefined();
    expect(snapshot().user).toMatchObject({ email: 'new.creator@yippilo.test', displayName: 'New Creator' });
    expect(snapshot().activity[0].message).toContain('Account registered');
  });

  it('applies the backend registration rules to the mock transport', async () => {
    await expectFailure(api.auth.register('weak@yippilo.test', 'short', 'Weak'), /at least 10 characters/);
    await expectFailure(api.auth.register('not-an-email', 'long-enough-password', 'Nobody'), /valid email address/);
    await expectFailure(api.auth.register('named@yippilo.test', 'long-enough-password', '   '), /Display name is required/);

    await settle(api.auth.register('dupe@yippilo.test', 'long-enough-password', 'First'));
    await expectFailure(
      api.auth.register('Dupe@Yippilo.test', 'long-enough-password', 'Second'),
      /already registered/,
    );
    await expectFailure(
      api.auth.register('admin@yippilo.local', 'long-enough-password', 'Seeded clone'),
      /already registered/,
    );
  });

  it('keeps the seeded admin usable after a registered account signs in', async () => {
    await settle(api.auth.register('second@yippilo.test', 'long-enough-password', 'Second'));
    await settle(api.auth.login('second@yippilo.test', 'long-enough-password'));
    expect(snapshot().user.email).toBe('second@yippilo.test');

    await expect(settle(api.auth.login('admin@yippilo.local', 'yippilo'))).resolves.toBeUndefined();
    expect(snapshot().user).toMatchObject({ email: 'admin@yippilo.local', role: 'ADMIN' });
  });

  it('gives a newly registered account its own empty studio (FLOW-001)', async () => {
    await settle(api.auth.register('priya@yippilo.test', 'long-enough-password', 'Priya Sharma'));
    await settle(api.auth.login('priya@yippilo.test', 'long-enough-password'));

    const studio = snapshot();
    expect(studio.user.displayName).toBe('Priya Sharma');
    expect(studio.videos).toHaveLength(0);
    expect(studio.series).toHaveLength(0);
    expect(studio.providers).toHaveLength(0);
    expect(studio.socialAccounts).toHaveLength(0);
    expect(studio.workspaces).toHaveLength(1);
    expect(studio.workspaces[0].name).toContain('Priya');

    // The demo workspace is still there for the seeded admin account.
    await settle(api.auth.login('admin@yippilo.local', 'yippilo'));
    expect(snapshot().videos.length).toBeGreaterThan(0);
    expect(snapshot().workspaces.length).toBeGreaterThan(1);
  });
});

describe('snapshot isolation', () => {
  it('hands out cloned snapshots so callers cannot mutate the store', () => {
    const first = snapshot();
    first.videos[0].title = 'hacked';
    first.socialAccounts.length = 0;
    expect(snapshot().videos[0].title).not.toBe('hacked');
    expect(snapshot().socialAccounts.length).toBeGreaterThan(0);
  });
});

describe('provider credentials', () => {
  it('stores the secret masked and never leaks the raw key into a snapshot', async () => {
    const provider = await addProvider();
    const credential = snapshot().credentials.find((c) => c.providerId === provider.id);

    expect(credential).toBeDefined();
    expect(credential!.maskedSecret).toContain('••••');
    expect(credential!.maskedSecret).not.toContain('supersecret');
    expect(JSON.stringify(snapshot())).not.toContain('sk-live-supersecret-1234');
  });

  it('discovers one model per declared capability', async () => {
    const provider = await addProvider({ capabilities: ['TEXT', 'IMAGE'] });
    const count = await settle(api.providers.discoverModels(provider.id));
    expect(count).toBe(2);
    expect(snapshot().models.filter((m) => m.providerId === provider.id)).toHaveLength(2);
  });

  it('flags a localhost endpoint as unreachable during validation', async () => {
    const remote = await addProvider();
    const local = await addProvider({ providerName: 'Local vLLM', providerCode: 'local_vllm', baseUrl: 'http://localhost:9000/v1' });
    const remoteCred = snapshot().credentials.find((c) => c.providerId === remote.id)!;
    const localCred = snapshot().credentials.find((c) => c.providerId === local.id)!;

    expect(await settle(api.providers.validateCredential(remoteCred.id))).toBe('VALID');
    expect(await settle(api.providers.validateCredential(localCred.id))).toBe('INVALID');
  });
});

describe('social accounts', () => {
  it('adds a second account for a platform that is already connected (FR-SOC-011)', async () => {
    const before = snapshot().socialAccounts.filter((a) => a.platform === 'YOUTUBE').length;

    const name = await settle(api.social.connect('YOUTUBE', { mode: 'new', accountName: 'Yippilo Labs' }));

    const youtube = snapshot().socialAccounts.filter((a) => a.platform === 'YOUTUBE');
    expect(name).toBe('Yippilo Labs');
    expect(youtube).toHaveLength(before + 1);
    expect(youtube.every((a) => a.authorizationStatus === 'CONNECTED')).toBe(true);
  });

  it('reconnecting refreshes an expired token', async () => {
    const expired = snapshot().socialAccounts.find((a) => a.authorizationStatus === 'EXPIRED')!;

    await settle(api.social.reconnect(expired.id));

    const refreshed = snapshot().socialAccounts.find((a) => a.id === expired.id)!;
    expect(refreshed.authorizationStatus).toBe('CONNECTED');
    expect(new Date(refreshed.tokenExpiresAt).getTime()).toBeGreaterThan(Date.now());
  });
});

describe('publishing jobs', () => {
  const scheduledAt = '2027-01-05T09:00:00.000Z';

  it('blocks publishing to an account whose token expired', async () => {
    const expired = snapshot().socialAccounts.find((a) => a.authorizationStatus === 'EXPIRED')!;

    await expectFailure(
      api.publishing.create({ videoProjectId: 'vid-1', socialAccountId: expired.id, scheduledAt, caption: 'test', requireApproval: true }),
      /reconnect it first/i,
    );
  });

  it('refuses to schedule publishing before the video has rendered', async () => {
    const account = snapshot().socialAccounts.find((a) => a.platform === 'YOUTUBE' && a.authorizationStatus === 'CONNECTED')!;

    await expectFailure(
      api.publishing.create({ videoProjectId: 'vid-2', socialAccountId: account.id, scheduledAt, caption: 'draft', requireApproval: true }),
      /Render the video before scheduling publishing/,
    );
  });

  it('creates jobs in the approval queue and rejects duplicates (FR-AUTO-010)', async () => {
    const account = snapshot().socialAccounts.find((a) => a.platform === 'YOUTUBE' && a.authorizationStatus === 'CONNECTED')!;
    const input = { videoProjectId: 'vid-1', socialAccountId: account.id, scheduledAt, caption: 'launch', requireApproval: true };

    const created = await settle(api.publishing.create(input));
    expect(created.status).toBe('APPROVAL_REQUIRED');
    expect(created.approvalStatus).toBe('PENDING');

    await expectFailure(api.publishing.create(input), /Duplicate publishing request/);
  });

  it('approving a pending job schedules it and queues an upload', async () => {
    const account = snapshot().socialAccounts.find((a) => a.platform === 'YOUTUBE' && a.authorizationStatus === 'CONNECTED')!;
    const job = await settle(api.publishing.create({ videoProjectId: 'vid-1', socialAccountId: account.id, scheduledAt, caption: 'approve me', requireApproval: true }));

    await settle(api.publishing.approve(job.id));

    const approved = snapshot().publishingJobs.find((j) => j.id === job.id)!;
    expect(approved.status).toBe('SCHEDULED');
    expect(approved.approvalStatus).toBe('APPROVED');
    expect(snapshot().jobs.some((j) => j.jobType === 'PUBLISHING' && j.entityId === job.id)).toBe(true);
  });
});

describe('video rendering', () => {
  it('queues a render, reserves credits, then reconciles the reservation on completion', async () => {
    const job = await settle(api.videos.render('vid-2', 'HIGH'));

    expect(job.status).toBe('RUNNING');
    expect(job.jobType).toBe('VIDEO_RENDER');
    expect(snapshot().transactions.find((t) => t.referenceId === job.id && t.transactionType === 'RESERVE')?.amount).toBe(-1.5);

    let guard = 0;
    while (guard++ < 50 && snapshot().jobs.find((j) => j.id === job.id)?.status !== 'SUCCEEDED') api.tick();

    const video = snapshot().videos.find((v) => v.id === 'vid-2')!;
    const render = video.renders.at(-1)!;
    expect(render.status).toBe('SUCCEEDED');
    expect(render.quality).toBe('HIGH');
    expect(render.sizeMb).toBeGreaterThan(0);
    expect(video.productionStatus).toBe('READY');

    const settled = snapshot().transactions.filter((t) => t.referenceId === job.id);
    expect(settled.find((t) => t.transactionType === 'DEBIT')?.amount).toBeCloseTo(-1.32, 5);
    expect(settled.find((t) => t.transactionType === 'RELEASE')?.amount).toBeCloseTo(0.18, 5);
  });
});

describe('scripts', () => {
  it('derives scenes from [SCENE n] blocks when generating from a topic', async () => {
    const topics = await settle(api.topics.generate('s-travel'));
    const script = await settle(api.scripts.generate(topics[0].id));

    expect(script.status).toBe('DRAFT');
    expect(script.scenes.length).toBeGreaterThanOrEqual(3);
    expect(script.scenes[0].narration).not.toHaveLength(0);
    expect(script.scenes[0].durationSeconds).toBeGreaterThan(0);
    expect(script.versions).toHaveLength(1);
  });

  it('AI rewrite bumps the version and records a snapshot', async () => {
    const before = snapshot().scripts.find((s) => s.id === 'scr-2')!;

    const hook = await settle(api.scripts.rewrite('scr-2'));

    const after = snapshot().scripts.find((s) => s.id === 'scr-2')!;
    expect(hook).toMatch(/^Stop scrolling\./);
    expect(after.version).toBe(before.version + 1);
    expect(after.versions).toHaveLength(before.versions.length + 1);
    expect(after.versions.at(-1)!.note).toMatch(/AI rewrite/);
    expect(after.body).toContain(hook);
  });
});

