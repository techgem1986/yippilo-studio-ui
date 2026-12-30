/**
 * Mock implementation of the §7 `/api/v1` contract.
 * Every function mutates an in-memory copy of the seeded database and simulates latency.
 * This prototype is mock-only; the real backend transport is not implemented yet.
 */
import { buildEmptyDatabase, buildSeedDatabase, GRADIENTS } from '@/data/seed';
import type {
  BillingMode,
  Capability,
  Database,
  Job,
  JobType,
  MediaAsset,
  Platform,
  Provider,
  ProviderModel,
  PublishingJob,
  Script,
  Series,
  TaskType,
  Topic,
  User,
  VideoProject,
  VideoScene,
} from '@/data/types';

/** The seeded demo studio. `admin@yippilo.local` always sees this one. */
let seededDatabase: Database = buildSeedDatabase();
/** The database for whoever is signed in right now. */
let db: Database = seededDatabase;
let seq = 1000;

const nextId = (prefix: string) => `${prefix}-${++seq}`;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const nowIso = () => new Date().toISOString();
const rnd = (min: number, max: number) => Math.round(min + Math.random() * (max - min));

export const apiMode = 'mock' as const;

export function snapshot(): Database {
  return structuredClone(db);
}

function pushActivity(kind: string, message: string) {
  db.activity = [{ id: nextId('ev'), at: nowIso(), kind, message }, ...db.activity].slice(0, 40);
}

function pushNotification(level: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR', title: string, body: string) {
  db.notifications = [{ id: nextId('n'), title, body, level, createdAt: nowIso(), read: false }, ...db.notifications].slice(0, 30);
}

function enqueue(jobType: JobType, queue: string, entityId: string | null, message: string, status: Job['status'] = 'QUEUED'): Job {
  const job: Job = { id: nextId('job'), jobType, status, progress: status === 'RUNNING' ? 8 : 0, createdAt: nowIso(), entityId, message, queue };
  db.jobs = [job, ...db.jobs];
  const q = db.queues.find((x) => x.name === queue);
  if (q) q.pending += 1;
  return job;
}

const maskSecret = (secret: string) => (secret.length <= 6 ? '••••••' : `${secret.slice(0, 4)}••••••••••••${secret.slice(-4)}`);

/* ------------------------------------------------------------------ */
/* §7.1 authentication + workspace                                     */
/* ------------------------------------------------------------------ */

/** Local demo password for the seeded single-user account (mock transport only). */
const DEMO_PASSWORD = 'yippilo';
const MIN_PASSWORD_LENGTH = 10;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const normaliseEmail = (email: string) => email.trim().toLowerCase();

/** The seeded local admin identity; it stays valid even after a mock account signs in. */
const seededAdmin: User = { ...db.user };

/** Accounts created through the mock sign-up flow (in-memory, this browser session only). */
const demoAccounts = new Map<string, User & { password: string }>();
/** Each registered account gets its own empty studio, so demo data never leaks between accounts. */
const accountDatabases = new Map<string, Database>();

export const auth = {
  async login(email: string, password: string): Promise<void> {
    await sleep(320);
    const normalised = normaliseEmail(email);
    const account = demoAccounts.get(normalised);
    if (account) {
      if (account.password !== password) throw new Error('Incorrect password.');
      db = accountDatabases.get(normalised) ?? buildEmptyDatabase(account);
      accountDatabases.set(normalised, db);
      db.user = { id: account.id, email: account.email, displayName: account.displayName, role: 'MEMBER' };
      return;
    }
    if (normalised !== seededAdmin.email) throw new Error(`Unknown local account. Use ${seededAdmin.email}`);
    if (password !== DEMO_PASSWORD) throw new Error('Incorrect password. Local demo password is “yippilo”.');
    db = seededDatabase;
    db.user = { ...seededAdmin };
  },

  /**
   * POST /api/v1/auth/register — controlled registration. The mock mirrors the backend rules
   * (display name required, valid email, password ≥ 10 characters, unique address) and keeps the
   * account in memory for this browser session only. Every new account gets its own empty studio.
   */
  async register(email: string, password: string, displayName: string): Promise<User> {
    await sleep(380);
    const name = displayName.trim();
    if (!name) throw new Error('Display name is required.');
    const normalised = normaliseEmail(email);
    if (!EMAIL_PATTERN.test(normalised)) throw new Error('Enter a valid email address.');
    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    }
    if (normalised === seededAdmin.email || demoAccounts.has(normalised)) {
      throw new Error('That email address is already registered.');
    }
    const account: User = { id: nextId('u'), email: normalised, displayName: name, role: 'MEMBER' };
    const studio = buildEmptyDatabase(account);
    studio.activity = [
      { id: nextId('ev'), at: nowIso(), kind: 'SECURITY', message: `Account registered · ${normalised}` },
    ];
    demoAccounts.set(normalised, { ...account, password });
    accountDatabases.set(normalised, studio);
    return account;
  },
};

export const workspace = {
  async setActive(id: string): Promise<void> {
    await sleep(120);
    db.activeWorkspaceId = id;
  },
  async update(patch: Partial<Pick<Database['workspaces'][number], 'name' | 'timezone' | 'currency'>>): Promise<void> {
    await sleep(160);
    const ws = db.workspaces.find((w) => w.id === db.activeWorkspaceId);
    if (ws) Object.assign(ws, patch);
  },
};

export interface AddProviderInput {
  providerName: string;
  providerCode: string;
  vendor: string;
  baseUrl: string;
  apiKey: string;
  billingMode: BillingMode;
  capabilities: Capability[];
  monthlyBudgetUsd: number;
}

export const providers = {
  /** POST /providers/credentials (+ implicit provider registration) */
  async add(input: AddProviderInput): Promise<Provider> {
    await sleep(420);
    const provider: Provider = {
      id: nextId('p'),
      providerCode: input.providerCode,
      providerName: input.providerName,
      vendor: input.vendor,
      baseUrl: input.baseUrl,
      authType: 'API_KEY',
      enabled: true,
      supportedCapabilities: input.capabilities,
      health: 'UNKNOWN',
      healthLatencyMs: null,
      createdAt: nowIso(),
      accent: '#38bdf8',
    };
    db.providers = [...db.providers, provider];
    db.credentials = [
      ...db.credentials,
      {
        id: nextId('cred'),
        workspaceId: db.activeWorkspaceId,
        providerId: provider.id,
        credentialName: `${input.providerName} — primary key`,
        billingMode: input.billingMode,
        maskedSecret: maskSecret(input.apiKey),
        encryptionKeyVersion: db.settings.encryptionKeyVersion,
        validationStatus: 'UNVALIDATED',
        lastValidatedAt: null,
        enabled: true,
        monthlyBudgetUsd: input.monthlyBudgetUsd,
        spentUsd: 0,
      },
    ];
    pushActivity('PROVIDER', `${input.providerName} registered (${input.billingMode}) · masked demo secret recorded`);
    return provider;
  },

  /** POST /providers/credentials/{id}/validate */
  async validateCredential(credentialId: string): Promise<'VALID' | 'INVALID'> {
    await sleep(700);
    const cred = db.credentials.find((c) => c.id === credentialId);
    if (!cred) throw new Error('Credential not found');
    const provider = db.providers.find((p) => p.id === cred.providerId);
    const unreachable = !provider || provider.baseUrl.includes('localhost');
    cred.validationStatus = unreachable ? 'INVALID' : 'VALID';
    cred.lastValidatedAt = nowIso();
    if (provider) {
      provider.health = unreachable ? 'DOWN' : 'HEALTHY';
      provider.healthLatencyMs = unreachable ? null : rnd(160, 520);
    }
    pushActivity('PROVIDER', `${cred.credentialName} validation → ${cred.validationStatus}`);
    return cred.validationStatus;
  },

  /** POST /providers/{id}/models/discover */
  async discoverModels(providerId: string): Promise<number> {
    await sleep(800);
    const provider = db.providers.find((p) => p.id === providerId);
    if (!provider) throw new Error('Provider not found');
    const existing = db.models.filter((m) => m.providerId === providerId);
    if (existing.length > 0) return existing.length;
    const created: ProviderModel[] = provider.supportedCapabilities.map((cap, i) => ({
      id: nextId('m'),
      providerId,
      externalModelId: `${provider.providerCode}-${cap.toLowerCase()}-v1`,
      displayName: `${provider.providerName} ${cap.toLowerCase()}`,
      modelType: cap,
      capabilities: [cap],
      pricing: {
        unit: cap === 'IMAGE' ? 'image' : '1M tokens',
        perImage: cap === 'IMAGE' ? 0.02 : undefined,
        inputPer1k: cap === 'TEXT' ? 0.2 : undefined,
        outputPer1k: cap === 'TEXT' ? 0.8 : undefined,
      },
      enabled: true,
      latencyMs: 400 + i * 200,
    }));
    db.models = [...db.models, ...created];
    pushActivity('PROVIDER', `${provider.providerName} · ${created.length} models discovered`);
    return created.length;
  },

  async removeCredential(credentialId: string): Promise<void> {
    await sleep(200);
    db.credentials = db.credentials.filter((c) => c.id !== credentialId);
    pushActivity('PROVIDER', `Credential ${credentialId} deleted`);
  },

  async setCredentialBudget(credentialId: string, monthlyBudgetUsd: number): Promise<void> {
    await sleep(140);
    const cred = db.credentials.find((c) => c.id === credentialId);
    if (cred) cred.monthlyBudgetUsd = monthlyBudgetUsd;
  },

  async toggle(providerId: string): Promise<void> {
    await sleep(160);
    const provider = db.providers.find((p) => p.id === providerId);
    if (provider) provider.enabled = !provider.enabled;
  },
};

export const models = {
  /** PUT /models/task-mapping */
  async setTaskMapping(task: TaskType, modelId: string | null, fallbackModelId?: string | null, timeoutSeconds?: number, maxRetries?: number): Promise<void> {
    await sleep(160);
    const mapping = db.taskMappings.find((m) => m.task === task);
    const model = db.models.find((m) => m.id === modelId);
    if (mapping) {
      mapping.modelId = modelId;
      mapping.providerId = model?.providerId ?? null;
      if (fallbackModelId !== undefined) mapping.fallbackModelId = fallbackModelId;
      if (timeoutSeconds !== undefined) mapping.timeoutSeconds = timeoutSeconds;
      if (maxRetries !== undefined) mapping.maxRetries = maxRetries;
    }
    pushActivity('PROVIDER', `Task mapping ${task} → ${model?.displayName ?? 'unset'}`);
  },
  async toggle(modelId: string): Promise<void> {
    await sleep(120);
    const model = db.models.find((m) => m.id === modelId);
    if (model) model.enabled = !model.enabled;
  },
};

/* ------------------------------------------------------------------ */
/* §7.3 content — series, topics, scripts                              */
/* ------------------------------------------------------------------ */

export interface CreateSeriesInput {
  name: string;
  nicheName: string;
  language: string;
  tone: string;
  audience: string;
  targetDurationSeconds: number;
  aspectRatio: Series['aspectRatio'];
  visualStyle: string;
  narrationVoice: string;
  approvalMode: Series['approvalMode'];
  schedule: Series['schedule'];
  budget: Series['budget'];
}

export const series = {
  async create(input: CreateSeriesInput): Promise<Series> {
    await sleep(360);
    const created: Series = {
      id: nextId('s'),
      workspaceId: db.activeWorkspaceId,
      projectId: 'proj-core',
      ...input,
      automationEnabled: false,
      createdAt: nowIso(),
      accent: GRADIENTS.neon,
    };
    db.series = [...db.series, created];
    pushActivity('SERIES', `Series created · ${created.name}`);
    return created;
  },
  async update(id: string, patch: Partial<Series>): Promise<void> {
    await sleep(180);
    const item = db.series.find((s) => s.id === id);
    if (item) Object.assign(item, patch);
  },
  async toggleAutomation(id: string): Promise<void> {
    await sleep(220);
    const item = db.series.find((s) => s.id === id);
    if (item) {
      item.automationEnabled = !item.automationEnabled;
      pushActivity('AUTOMATION', `${item.name} automation ${item.automationEnabled ? 'resumed' : 'paused'}`);
    }
  },
};

const TOPIC_POOL = [
  ['Why the cheapest option is usually the trap', 'Contrarian'],
  ['The 30-second test that reveals bad design', 'Actionable'],
  ['What changed this week that nobody is talking about', 'News hook'],
  ['A number that will change how you buy', 'Data story'],
  ['The mistake almost everyone makes in the first minute', 'Mistake framing'],
];

export const topics = {
  /** POST /topics/generate */
  async generate(seriesId: string): Promise<Topic[]> {
    await sleep(900);
    const existingTitles = new Set(db.topics.filter((t) => t.seriesId === seriesId).map((t) => t.title));
    const picked = TOPIC_POOL.filter(([title]) => !existingTitles.has(title)).slice(0, 3);
    const created: Topic[] = picked.map(([title, angle]) => ({
      id: nextId('t'),
      seriesId,
      title,
      angle,
      score: rnd(72, 94),
      status: 'IDEA',
      createdAt: nowIso(),
    }));
    db.topics = [...created, ...db.topics];
    enqueue('TOPIC_GENERATION', 'topic-generation', seriesId, `${created.length} topics generated`, 'SUCCEEDED');
    pushActivity('CONTENT', `${created.length} topics generated`);
    return created;
  },
  async select(topicId: string): Promise<void> {
    await sleep(120);
    const selectedTopic = db.topics.find((topic) => topic.id === topicId);
    if (!selectedTopic) throw new Error('Topic not found');
    db.topics = db.topics.map((topic) => {
      if (topic.id === topicId) return { ...topic, status: 'SELECTED' };
      if (topic.seriesId === selectedTopic.seriesId && topic.status === 'SELECTED') return { ...topic, status: 'IDEA' };
      return topic;
    });
  },
};

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
const secondsFor = (text: string) => Math.max(1, Math.round(words(text) / 2.5)); // ~150 wpm narration

function parseScenes(body: string, prefix: string, styleHint: string) {
  const parts = body.split(/\[(SCENE \d+)\]/i).slice(1);
  const blocks: { label: string; text: string }[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    blocks.push({ label: parts[i].trim(), text: (parts[i + 1] ?? '').trim() });
  }
  return blocks.map((b, i) => ({
    id: `${prefix}-sc-${i + 1}`,
    index: i + 1,
    narration: b.text,
    visualPrompt: `${b.text.split('.')[0]} — ${styleHint.toLowerCase()} still, cinematic lighting, 9:16`,
    durationSeconds: Math.min(12, secondsFor(b.text)),
  }));
}

export const scripts = {
  /** POST /scripts/generate */
  async generate(topicId: string): Promise<Script> {
    await sleep(1100);
    const topic = db.topics.find((t) => t.id === topicId);
    if (!topic) throw new Error('Topic not found');
    const series = db.series.find((s) => s.id === topic.seriesId);
    const id = nextId('scr');
    const body = [
      '[HOOK]',
      `${topic.title}.`,
      '',
      '[SCENE 1]',
      'Here is the part everyone skips: the assumption underneath the headline.',
      '',
      '[SCENE 2]',
      `${topic.angle} — once you see it, the rest of the story rearranges itself.`,
      '',
      '[SCENE 3]',
      'Three signals to watch. One number to remember. One decision to postpone.',
      '',
      '[SCENE 4]',
      `By the end of this ${series?.targetDurationSeconds ?? 60}-second brief you will know what to do next.`,
      '',
      '[CTA]',
      'Follow for the next brief — same time tomorrow.',
    ].join('\n');
    const created: Script = {
      id,
      seriesId: topic.seriesId,
      topicId,
      title: topic.title,
      body,
      version: 1,
      status: 'DRAFT',
      scenes: parseScenes(body, id, series?.visualStyle ?? 'Cinematic'),
      versions: [
        { id: nextId('sv'), version: 1, note: 'Generated from topic', wordCount: words(body), estimatedDurationSeconds: secondsFor(body), body, createdAt: nowIso() },
      ],
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    db.scripts = [created, ...db.scripts];
    topic.status = 'USED';
    enqueue('SCRIPT_GENERATION', 'script-generation', id, `Script generated for “${topic.title}”`, 'SUCCEEDED');
    pushActivity('SCRIPT', `Script generated · ${created.title}`);
    return created;
  },

  /** PUT /scripts/{id} */
  async update(id: string, body: string): Promise<void> {
    await sleep(140);
    const script = db.scripts.find((s) => s.id === id);
    if (!script) return;
    script.body = body;
    script.updatedAt = nowIso();
    const series = db.series.find((s) => s.id === script.seriesId);
    script.scenes = parseScenes(body, script.id, series?.visualStyle ?? 'Cinematic');
  },

  async saveVersion(id: string, note: string): Promise<void> {
    await sleep(200);
    const script = db.scripts.find((s) => s.id === id);
    if (!script) return;
    script.version += 1;
    script.versions = [
      ...script.versions,
      { id: nextId('sv'), version: script.version, note, wordCount: words(script.body), estimatedDurationSeconds: secondsFor(script.body), body: script.body, createdAt: nowIso() },
    ];
    pushActivity('SCRIPT', `${script.title} saved as v${script.version} (${note})`);
  },

  /** POST /scripts/{id}/rewrite */
  async rewrite(id: string): Promise<string> {
    await sleep(900);
    const script = db.scripts.find((s) => s.id === id);
    if (!script) throw new Error('Script not found');
    const hook = `Stop scrolling. ${script.title.replace(/\.$/, '')} — and the reason is not what you think.`;
    script.body = script.body.replace(/\[HOOK\][\s\S]*?(?=\[SCENE 1\])/, `[HOOK]\n${hook}\n\n`);
    script.version += 1;
    script.updatedAt = nowIso();
    script.versions = [
      ...script.versions,
      { id: nextId('sv'), version: script.version, note: 'AI rewrite — stronger hook', wordCount: words(script.body), estimatedDurationSeconds: secondsFor(script.body), body: script.body, createdAt: nowIso() },
    ];
    const series = db.series.find((s) => s.id === script.seriesId);
    script.scenes = parseScenes(script.body, script.id, series?.visualStyle ?? 'Cinematic');
    pushActivity('SCRIPT', `AI rewrite applied · ${script.title} v${script.version}`);
    return hook;
  },

  /** POST /scripts/{id}/hook */
  async generateHook(id: string): Promise<string> {
    await sleep(600);
    const script = db.scripts.find((s) => s.id === id);
    if (!script) throw new Error('Script not found');
    const hook = `Nobody noticed the flip — ${script.title.toLowerCase()} and it changes everything.`;
    pushActivity('SCRIPT', `Hook generated for ${script.title}`);
    return hook;
  },

  async approve(id: string): Promise<void> {
    await sleep(200);
    const script = db.scripts.find((s) => s.id === id);
    if (script) {
      script.status = 'APPROVED';
      script.updatedAt = nowIso();
      pushActivity('SCRIPT', `${script.title} approved`);
    }
  },

  async reject(id: string): Promise<void> {
    await sleep(160);
    const script = db.scripts.find((s) => s.id === id);
    if (script) {
      script.status = 'REJECTED';
      script.updatedAt = nowIso();
      pushActivity('SCRIPT', `${script.title} rejected`);
    }
  },
};

/* ------------------------------------------------------------------ */
/* §7.3 media                                                          */
/* ------------------------------------------------------------------ */

const ASSET_GRADIENTS = Object.values(GRADIENTS);

export const media = {
  /** POST /media/images/generate */
  async generateImage(seriesId: string, prompt: string): Promise<MediaAsset> {
    await sleep(950);
    const series = db.series.find((s) => s.id === seriesId);
    const mapping = db.taskMappings.find((m) => m.task === 'IMAGE_GENERATION');
    const model = db.models.find((m) => m.id === mapping?.modelId);
    const cost = model?.pricing.perImage ?? 0.03;
    const asset = {
      id: nextId('a'),
      workspaceId: db.activeWorkspaceId,
      kind: 'IMAGE' as const,
      label: prompt.slice(0, 28) || 'Generated still',
      prompt,
      providerId: mapping?.providerId ?? 'p-gemini',
      modelId: mapping?.modelId ?? 'm-gemini-image',
      source: 'AI' as const,
      costUsd: cost,
      durationSeconds: null,
      createdAt: nowIso(),
      gradient: ASSET_GRADIENTS[rnd(0, ASSET_GRADIENTS.length - 1)],
      provenance: `AI generated · ${model?.displayName ?? 'image model'} · ${series?.visualStyle ?? 'style'}`,
    };
    db.assets = [asset, ...db.assets];
    db.transactions = [
      { id: nextId('tx'), billingAccountId: 'ba-byok', ledger: 'BYOK', transactionType: 'DEBIT', amount: -cost, currency: 'USD', referenceId: asset.id, description: `Image generation · ${asset.id} · ${prompt.slice(0, 40)}`, createdAt: nowIso() },
      ...db.transactions,
    ];
    enqueue('IMAGE_GENERATION', 'image-generation', asset.id, `Generated image ${asset.label}`, 'SUCCEEDED');
    pushActivity('MEDIA', `Image generated · ${asset.label}`);
    return asset;
  },

  async generateVideoClip(seriesId: string, prompt: string, durationSeconds: number): Promise<MediaAsset> {
    await sleep(950);
    const series = db.series.find((item) => item.id === seriesId);
    const mapping = db.taskMappings.find((item) => item.task === 'VIDEO_GENERATION');
    const model = db.models.find((item) => item.id === mapping?.modelId);
    if (!mapping?.providerId || !model || model.providerId !== mapping.providerId) {
      throw new Error('Configure a video generation model before creating clips.');
    }
    const asset: MediaAsset = {
      id: nextId('a'),
      workspaceId: db.activeWorkspaceId,
      kind: 'VIDEO_CLIP',
      label: prompt.slice(0, 28) || 'Generated clip',
      prompt,
      providerId: mapping.providerId,
      modelId: model.id,
      source: 'AI',
      costUsd: 0,
      durationSeconds,
      createdAt: nowIso(),
      gradient: ASSET_GRADIENTS[rnd(0, ASSET_GRADIENTS.length - 1)],
      provenance: `Simulated video clip · ${model.displayName} · ${series?.visualStyle ?? 'style'}`,
    };
    db.assets = [asset, ...db.assets];
    enqueue('VIDEO_CLIP_GENERATION', 'video-generation', asset.id, `Simulated video clip ${asset.label}`, 'SUCCEEDED');
    pushActivity('MEDIA', `Video clip simulated · ${asset.label}`);
    return asset;
  },
};

/* ------------------------------------------------------------------ */
/* §7.3 videos (scene manifest is the source of truth)                 */
/* ------------------------------------------------------------------ */

const totalDuration = (v: VideoProject) => v.scenes.reduce((sum, s) => sum + s.durationSeconds, 0);

export const videos = {
  /** POST /videos — create a project from an approved script */
  async createFromScript(scriptId: string, options?: { assignExistingAssets?: boolean }): Promise<VideoProject> {
    await sleep(700);
    const script = db.scripts.find((s) => s.id === scriptId);
    if (!script) throw new Error('Script not found');
    if (script.status !== 'APPROVED') throw new Error('Approve the script before creating a video project');
    const series = db.series.find((s) => s.id === script.seriesId);
    const pool = db.assets.filter((a) => a.kind === 'IMAGE' || a.kind === 'VIDEO_CLIP');
    if (pool.length === 0 && options?.assignExistingAssets !== false) throw new Error('Generate or upload a visual asset before creating a video project');
    const id = nextId('vid');
    const scenes: VideoScene[] = script.scenes.map((sc, i) => {
      const asset = options?.assignExistingAssets === false ? undefined : pool[i % pool.length];
      return {
        id: `${id}-sc${i + 1}`,
        sceneNumber: i + 1,
        durationSeconds: sc.durationSeconds,
        visualType: asset?.kind === 'VIDEO_CLIP' ? 'VIDEO' : 'IMAGE',
        assetId: asset?.id ?? '',
        motionEffect: i % 2 === 0 ? 'SLOW_ZOOM_IN' : 'PAN_LEFT',
        transition: i === 0 ? 'CUT' : i % 2 === 0 ? 'FADE' : 'CUT',
        narration: sc.narration,
        subtitle: sc.narration.length > 66 ? `${sc.narration.slice(0, 63)}…` : sc.narration,
      };
    });
    const created: VideoProject = {
      id,
      workspaceId: db.activeWorkspaceId,
      seriesId: script.seriesId,
      scriptId: script.id,
      title: script.title,
      productionStatus: 'DRAFT',
      aspectRatio: series?.aspectRatio ?? '9:16',
      resolution: '1080p',
      fps: 30,
      scenes,
      activeSceneId: scenes[0]?.id ?? '',
      renders: [],
      createdAt: nowIso(),
      updatedAt: nowIso(),
      accent: series?.accent ?? GRADIENTS.neon,
      musicTrackId: null,
      subtitleStyle: 'CAPTION_BLOCK',
      brandWatermark: false,
    };
    db.videos = [created, ...db.videos];
    pushActivity('VIDEO', `Video project created from script · ${created.title}`);
    return created;
  },

  /** PUT /videos/{id}/manifest — scene-level edits */
  async updateScene(videoId: string, sceneId: string, patch: Partial<VideoScene>): Promise<void> {
    await sleep(90);
    const video = db.videos.find((v) => v.id === videoId);
    const scene = video?.scenes.find((s) => s.id === sceneId);
    if (!video || !scene) return;
    Object.assign(scene, patch);
    video.updatedAt = nowIso();
  },

  async moveScene(videoId: string, sceneId: string, direction: -1 | 1): Promise<void> {
    await sleep(120);
    const video = db.videos.find((v) => v.id === videoId);
    if (!video) return;
    const i = video.scenes.findIndex((s) => s.id === sceneId);
    const j = i + direction;
    if (i < 0 || j < 0 || j >= video.scenes.length) return;
    const copy = [...video.scenes];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    video.scenes = copy.map((s, idx) => ({ ...s, sceneNumber: idx + 1 }));
    video.updatedAt = nowIso();
  },

  async addScene(videoId: string, assetId: string): Promise<void> {
    await sleep(180);
    const video = db.videos.find((v) => v.id === videoId);
    const asset = db.assets.find((a) => a.id === assetId);
    if (!video || !asset) return;
    const scene: VideoScene = {
      id: `${video.id}-sc${video.scenes.length + 1}-${seq}`,
      sceneNumber: video.scenes.length + 1,
      durationSeconds: 6,
      visualType: asset.kind === 'VIDEO_CLIP' ? 'VIDEO' : 'IMAGE',
      assetId: asset.id,
      motionEffect: 'SLOW_ZOOM_IN',
      transition: 'FADE',
      narration: '',
      subtitle: asset.label,
    };
    video.scenes = [...video.scenes, scene];
    video.updatedAt = nowIso();
    pushActivity('VIDEO', `Scene added from asset ${asset.label}`);
  },

  async removeScene(videoId: string, sceneId: string): Promise<void> {
    await sleep(140);
    const video = db.videos.find((v) => v.id === videoId);
    if (!video || video.scenes.length <= 1) return;
    video.scenes = video.scenes.filter((s) => s.id !== sceneId).map((s, idx) => ({ ...s, sceneNumber: idx + 1 }));
    if (!video.scenes.some((s) => s.id === video.activeSceneId)) video.activeSceneId = video.scenes[0].id;
    video.updatedAt = nowIso();
  },

  async updateSettings(
    videoId: string,
    patch: Partial<Pick<VideoProject, 'title' | 'aspectRatio' | 'resolution' | 'fps' | 'subtitleStyle' | 'brandWatermark' | 'musicTrackId'>>,
  ): Promise<void> {
    await sleep(120);
    const video = db.videos.find((v) => v.id === videoId);
    if (!video) return;
    Object.assign(video, patch);
    video.updatedAt = nowIso();
  },

  /** POST /videos/{id}/render — returns a job id (FR-VID-016 retries reuse this) */
  async render(videoId: string, quality: 'DRAFT' | 'STANDARD' | 'HIGH' = 'STANDARD'): Promise<Job> {
    await sleep(320);
    const video = db.videos.find((v) => v.id === videoId);
    if (!video) throw new Error('Video not found');
    const version = video.renders.length + 1;
    const render = {
      id: nextId('rnd'),
      version,
      createdAt: nowIso(),
      status: 'RUNNING' as const,
      resolution: video.resolution,
      durationSeconds: totalDuration(video),
      sizeMb: 0,
      format: 'MP4 · H.264 · AAC',
      quality,
    };
    video.renders = [...video.renders, render];
    video.productionStatus = 'RENDERING';
    video.updatedAt = nowIso();
    const job = enqueue('VIDEO_RENDER', 'video-rendering', render.id, `Render v${version} · ${video.resolution} · ${video.scenes.length} scenes · ${quality}`, 'RUNNING');
    db.transactions = [
      { id: nextId('tx'), billingAccountId: 'ba-managed', ledger: 'MANAGED', transactionType: 'RESERVE', amount: -1.5, currency: 'USD', referenceId: job.id, description: `Reserve for render job ${job.id}`, createdAt: nowIso() },
      ...db.transactions,
    ];
    pushActivity('RENDER', `Render v${version} queued · ${video.title} · ${video.resolution}`);
    return job;
  },
};

/* ------------------------------------------------------------------ */
/* §7.4 social + publishing                                            */
/* ------------------------------------------------------------------ */

export interface ConnectOptions {
  /** "new" always creates another account (FR-SOC-011); "reconnect" refreshes the existing authorization. */
  mode?: 'reconnect' | 'new';
  accountName?: string;
}

export const social = {
  /**
   * POST /social/{platform}/connect — OAuth 2.0 handshake (redirect-based + PKCE in production, §7.4).
   * In the prototype the consent screen is simulated by the connect modal.
   */
  async connect(platform: Platform, opts: ConnectOptions = {}): Promise<string> {
    await sleep(700);
    const { mode = 'reconnect', accountName } = opts;
    const existing = db.socialAccounts.filter((a) => a.platform === platform && a.workspaceId === db.activeWorkspaceId);

    if (existing.length > 0 && mode !== 'new') {
      const target = existing.find((a) => a.authorizationStatus !== 'CONNECTED') ?? existing[0];
      target.authorizationStatus = 'CONNECTED';
      target.tokenExpiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
      pushActivity('SOCIAL', `${platform} authorization refreshed · ${target.accountName}`);
      return target.accountName;
    }

    const presets: Record<Platform, [string, string, string]> = {
      YOUTUBE: [`UC${rnd(100000, 999999)}Yippilo`, accountName || 'Yippilo Studio', 'Channel'],
      FACEBOOK: [String(rnd(1000000000, 1999999999)), accountName || 'Yippilo Studio Page', 'Page'],
      INSTAGRAM: [`178414${rnd(10000000, 99999999)}`, accountName || '@yippilo.studio', 'Professional account'],
    };
    const [externalAccountId, name, accountType] = presets[platform];
    db.socialAccounts = [
      ...db.socialAccounts,
      {
        id: nextId('sa'),
        workspaceId: db.activeWorkspaceId,
        platform,
        externalAccountId,
        accountName: name,
        accountType,
        authorizationStatus: 'CONNECTED',
        followers: rnd(200, 4000),
        tokenExpiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
        createdAt: nowIso(),
      },
    ];
    pushNotification('SUCCESS', `${platform} account connected`, `${name} can now receive publishing jobs.`);
    pushActivity('SOCIAL', `${platform} connected · ${name} (${accountType})`);
    return name;
  },

  /** Refresh one specific account's token (FR-SOC-010). */
  async reconnect(accountId: string): Promise<void> {
    await sleep(600);
    const account = db.socialAccounts.find((a) => a.id === accountId);
    if (!account) return;
    account.authorizationStatus = 'CONNECTED';
    account.tokenExpiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
    pushActivity('SOCIAL', `${account.platform} token refreshed · ${account.accountName}`);
  },

  /** DELETE /social/accounts/{id} */
  async disconnect(accountId: string): Promise<void> {
    await sleep(220);
    const account = db.socialAccounts.find((a) => a.id === accountId);
    db.socialAccounts = db.socialAccounts.filter((a) => a.id !== accountId);
    if (account) pushActivity('SOCIAL', `Account ${account.accountName} disconnected`);
  },
};

export interface CreatePublishingJobInput {
  videoProjectId: string;
  socialAccountId: string;
  scheduledAt: string;
  caption: string;
  requireApproval: boolean;
}

export const publishing = {
  /** POST /publishing/jobs */
  async create(input: CreatePublishingJobInput): Promise<PublishingJob> {
    await sleep(300);
    const account = db.socialAccounts.find((a) => a.id === input.socialAccountId);
    if (!account) throw new Error('Social account not found');
    const video = db.videos.find((item) => item.id === input.videoProjectId);
    if (!video) throw new Error('Video project not found');
    if (video.productionStatus !== 'READY') throw new Error('Render the video before scheduling publishing');
    if (account.authorizationStatus !== 'CONNECTED') {
      throw new Error(`${account.accountName} authorization is ${account.authorizationStatus.toLowerCase()} — reconnect it first`);
    }
    if (Number.isNaN(new Date(input.scheduledAt).getTime())) throw new Error('Publish time is invalid');
    const duplicate = db.publishingJobs.some(
      (j) =>
        j.videoProjectId === input.videoProjectId &&
        j.socialAccountId === input.socialAccountId &&
        j.scheduledAt === input.scheduledAt &&
        j.status !== 'CANCELLED',
    );
    if (duplicate) throw new Error('Duplicate publishing request rejected (FR-AUTO-010 idempotency)');
    const job: PublishingJob = {
      id: nextId('pj'),
      workspaceId: db.activeWorkspaceId,
      videoProjectId: input.videoProjectId,
      socialAccountId: input.socialAccountId,
      platform: account.platform,
      scheduledAt: input.scheduledAt,
      status: input.requireApproval ? 'APPROVAL_REQUIRED' : 'SCHEDULED',
      approvalStatus: input.requireApproval ? 'PENDING' : 'NOT_REQUIRED',
      externalPostId: null,
      retryCount: 0,
      lastError: null,
      caption: input.caption,
      createdAt: nowIso(),
    };
    db.publishingJobs = [...db.publishingJobs, job];
    pushActivity('PUBLISH', `${job.id} created · ${account.platform} · ${input.requireApproval ? 'approval required' : 'scheduled'}`);
    return job;
  },

  /** POST /publishing/jobs/{id}/approve */
  async approve(id: string): Promise<void> {
    await sleep(240);
    const job = db.publishingJobs.find((j) => j.id === id);
    if (!job) return;
    job.approvalStatus = 'APPROVED';
    job.status = 'SCHEDULED';
    enqueue('PUBLISHING', `publishing-${job.platform.toLowerCase()}`, job.id, `Approved · will upload to ${job.platform} at ${new Date(job.scheduledAt).toLocaleString()}`, 'QUEUED');
    pushActivity('PUBLISH', `${job.id} approved → ${job.platform}`);
  },

  async reject(id: string): Promise<void> {
    await sleep(200);
    const job = db.publishingJobs.find((j) => j.id === id);
    if (!job) return;
    job.approvalStatus = 'REJECTED';
    job.status = 'CANCELLED';
    pushActivity('PUBLISH', `${job.id} rejected`);
  },

  /** POST /publishing/jobs/{id}/cancel */
  async cancel(id: string): Promise<void> {
    await sleep(180);
    const job = db.publishingJobs.find((j) => j.id === id);
    if (!job) return;
    job.status = 'CANCELLED';
    pushActivity('PUBLISH', `${job.id} cancelled`);
  },

  /** Drag-and-drop reschedule from the Publishing Calendar */
  async reschedule(id: string, scheduledAt: string): Promise<void> {
    await sleep(160);
    const job = db.publishingJobs.find((j) => j.id === id);
    if (!job) return;
    job.scheduledAt = scheduledAt;
    pushActivity('PUBLISH', `${job.id} rescheduled to ${new Date(scheduledAt).toLocaleDateString()}`);
  },

  /** POST /publishing/jobs/{id}/retry — reconciles remote state before retrying (§11.5) */
  async retry(id: string): Promise<void> {
    await sleep(320);
    const job = db.publishingJobs.find((j) => j.id === id);
    if (!job) return;
    const account = db.socialAccounts.find((a) => a.id === job.socialAccountId);
    if (!account || account.authorizationStatus !== 'CONNECTED') {
      job.lastError = 'Account authorization expired — reconnect the account before retrying';
      pushActivity('PUBLISH', `${job.id} retry blocked · token expired`);
      throw new Error(job.lastError);
    }
    job.retryCount += 1;
    job.lastError = null;
    job.status = 'SCHEDULED';
    pushNotification('INFO', `Retry queued for ${job.id}`, `Remote state reconciled for ${job.platform}; upload will be attempted again.`);
    enqueue('PUBLISHING', `publishing-${job.platform.toLowerCase()}`, job.id, `Retry #${job.retryCount} · ${job.platform}`, 'QUEUED');
    pushActivity('PUBLISH', `${job.id} retry #${job.retryCount} queued`);
  },
};

/* ------------------------------------------------------------------ */
/* settings + notifications + job ticks                                */
/* ------------------------------------------------------------------ */

export const settings = {
  async update(patch: Partial<Database['settings']>): Promise<void> {
    await sleep(160);
    Object.assign(db.settings, patch);
  },
  async rotateEncryptionKey(): Promise<string> {
    await sleep(500);
    const next = db.settings.encryptionKeyVersion === 'k1' ? 'k2' : 'k1';
    db.settings.encryptionKeyVersion = next;
    db.credentials = db.credentials.map((c) => ({ ...c, encryptionKeyVersion: next }));
    pushNotification('INFO', 'Demo key version changed', `The mock key version is now ${next}; no credentials are stored or encrypted.`);
    pushActivity('SECURITY', `Demo key version changed → ${next}`);
    return next;
  },
  /** FR-WS-005 — reset the demo workspace */
  async resetWorkspace(): Promise<void> {
    await sleep(600);
    demoAccounts.clear();
    accountDatabases.clear();
    seededDatabase = buildSeedDatabase();
    db = seededDatabase;
  },
};

export const notifications = {
  async markAllRead(): Promise<void> {
    await sleep(100);
    db.notifications = db.notifications.map((n) => ({ ...n, read: true }));
  },
};

/**
 * Advances the job runner one step. Called on an interval by the app store so render/publish
 * jobs progress the way a RabbitMQ worker would (progress → completion → side effects).
 */
export function tick(): boolean {
  let changed = false;
  for (const job of db.jobs) {
    if (job.status === 'QUEUED') {
      job.status = 'RUNNING';
      job.progress = 6;
      changed = true;
      continue;
    }
    if (job.status !== 'RUNNING') continue;
    job.progress = Math.min(100, job.progress + rnd(6, 19));
    changed = true;
    const queue = db.queues.find((q) => q.name === job.queue);
    if (job.progress < 100) continue;

    job.status = 'SUCCEEDED';
    if (queue && queue.pending > 0) queue.pending -= 1;

    if (job.jobType === 'VIDEO_RENDER') {
      const video = db.videos.find((v) => v.renders.some((r) => r.id === job.entityId));
      const render = video?.renders.find((r) => r.id === job.entityId);
      if (video && render) {
        render.status = 'SUCCEEDED';
        render.sizeMb = rnd(12, 24) + 0.4;
        video.productionStatus = 'READY';
        video.updatedAt = nowIso();
        const actual = 1.32;
        db.transactions = [
          { id: nextId('tx'), billingAccountId: 'ba-managed', ledger: 'MANAGED', transactionType: 'DEBIT', amount: -actual, currency: 'USD', referenceId: job.id, description: `Render worker usage · ${job.id}`, createdAt: nowIso() },
          { id: nextId('tx'), billingAccountId: 'ba-managed', ledger: 'MANAGED', transactionType: 'RELEASE', amount: 1.5 - actual, currency: 'USD', referenceId: job.id, description: `Release unused reservation · ${job.id}`, createdAt: nowIso() },
          ...db.transactions,
        ];
        pushNotification('SUCCESS', `Render ready · v${render.version}`, `${video.title} rendered at ${render.resolution} (${render.sizeMb.toFixed(1)} MB).`);
        pushActivity('RENDER', `Render ${render.id} finished · ${video.title}`);
      }
    }

    if (job.jobType === 'PUBLISHING') {
      const pj = db.publishingJobs.find((p) => p.id === job.entityId);
      if (pj) {
        pj.status = 'PUBLISHED';
        pj.externalPostId = `${pj.platform.slice(0, 2)}:${rnd(100000, 999999)}`;
        pushNotification('SUCCESS', `Published to ${pj.platform}`, `${pj.caption.slice(0, 48)}… → ${pj.externalPostId}`);
        pushActivity('PUBLISH', `${pj.id} published · ${pj.externalPostId}`);
      }
    }
  }
  return changed;
}

export const api = { auth, workspace, providers, models, series, topics, scripts, media, videos, social, publishing, settings, notifications, snapshot, tick, apiMode };
export default api;








