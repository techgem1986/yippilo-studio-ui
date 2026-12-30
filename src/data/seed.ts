import type {
  ActivityEvent,
  Credential,
  Database,
  Job,
  MediaAsset,
  Provider,
  ProviderModel,
  PublishingJob,
  Script,
  Series,
  SocialAccount,
  TaskMapping,
  Topic,
  User,
  VideoProject,
  VideoScene,
} from './types';

/* ------------------------------------------------------------------ */
/* date helpers — dates are relative to "now" so the prototype looks live */
/* ------------------------------------------------------------------ */

const NOW = new Date();

export function isoOffset(days: number, hour = 9, minute = 0): string {
  const d = new Date(NOW);
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function isoMinutesAgo(minutes: number): string {
  return new Date(NOW.getTime() - minutes * 60_000).toISOString();
}

const g = (a: string, b: string) => `linear-gradient(135deg, ${a} 0%, ${b} 100%)`;

export const GRADIENTS = {
  neon: g('#2b1055', '#7f5af0'),
  ember: g('#3b1721', '#f97316'),
  ocean: g('#0b2a4a', '#22d3ee'),
  forest: g('#0f2f24', '#34d399'),
  gold: g('#3a2a12', '#f5c451'),
  slate: g('#111a26', '#475569'),
  rose: g('#3a1030', '#f472b6'),
  ice: g('#12233a', '#93c5fd'),
} as const;

/* ------------------------------------------------------------------ */
/* providers (FR-AI-001…015)                                           */
/* ------------------------------------------------------------------ */

const providers: Provider[] = [
  {
    id: 'p-gemini',
    providerCode: 'google_gemini',
    providerName: 'Google Gemini',
    vendor: 'Google',
    baseUrl: 'https://generativelanguage.googleapis.com',
    authType: 'API_KEY',
    enabled: true,
    supportedCapabilities: ['TEXT', 'IMAGE', 'VIDEO'],
    health: 'HEALTHY',
    healthLatencyMs: 240,
    createdAt: isoOffset(-42, 10, 5),
    accent: '#4285F4',
  },
  {
    id: 'p-openrouter',
    providerCode: 'openrouter',
    providerName: 'OpenRouter',
    vendor: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    authType: 'API_KEY',
    enabled: true,
    supportedCapabilities: ['TEXT', 'IMAGE'],
    health: 'HEALTHY',
    healthLatencyMs: 380,
    createdAt: isoOffset(-41, 10, 22),
    accent: '#6366f1',
  },
  {
    id: 'p-hf',
    providerCode: 'huggingface',
    providerName: 'Hugging Face',
    vendor: 'Hugging Face',
    baseUrl: 'https://router.huggingface.co',
    authType: 'API_KEY',
    enabled: true,
    supportedCapabilities: ['TEXT', 'IMAGE', 'VIDEO'],
    health: 'DEGRADED',
    healthLatencyMs: 910,
    createdAt: isoOffset(-38, 11, 2),
    accent: '#f59e0b',
  },
  {
    id: 'p-pollinations',
    providerCode: 'pollinations',
    providerName: 'Pollinations AI',
    vendor: 'Pollinations',
    baseUrl: 'https://image.pollinations.ai',
    authType: 'API_KEY',
    enabled: false,
    supportedCapabilities: ['IMAGE'],
    health: 'UNKNOWN',
    healthLatencyMs: null,
    createdAt: isoOffset(-30, 16, 40),
    accent: '#22c55e',
  },
  {
    id: 'p-deepgram',
    providerCode: 'deepgram',
    providerName: 'Deepgram',
    vendor: 'Deepgram',
    baseUrl: 'https://api.deepgram.com/v1',
    authType: 'API_KEY',
    enabled: true,
    supportedCapabilities: ['TRANSCRIBE', 'SPEECH'],
    health: 'HEALTHY',
    healthLatencyMs: 190,
    createdAt: isoOffset(-27, 9, 12),
    accent: '#06b6d4',
  },
  {
    id: 'p-elevenlabs',
    providerCode: 'elevenlabs',
    providerName: 'ElevenLabs',
    vendor: 'ElevenLabs',
    baseUrl: 'https://api.elevenlabs.io/v1',
    authType: 'API_KEY',
    enabled: true,
    supportedCapabilities: ['SPEECH', 'MUSIC'],
    health: 'HEALTHY',
    healthLatencyMs: 300,
    createdAt: isoOffset(-26, 14, 3),
    accent: '#a855f7',
  },
  {
    id: 'p-openai-compat',
    providerCode: 'openai_compatible',
    providerName: 'Local vLLM (OpenAI-compatible)',
    vendor: 'Self-hosted',
    baseUrl: 'http://localhost:8000/v1',
    authType: 'API_KEY',
    enabled: false,
    supportedCapabilities: ['TEXT'],
    health: 'DOWN',
    healthLatencyMs: null,
    createdAt: isoOffset(-9, 20, 18),
    accent: '#94a3b8',
  },
];

const credentials: Credential[] = [
  {
    id: 'cred-gemini',
    workspaceId: 'ws-local',
    providerId: 'p-gemini',
    credentialName: 'Gemini — creator key',
    billingMode: 'BYOK',
    maskedSecret: 'AIza••••••••••••7Qm2',
    encryptionKeyVersion: 'k1',
    validationStatus: 'VALID',
    lastValidatedAt: isoMinutesAgo(42),
    enabled: true,
    monthlyBudgetUsd: 120,
    spentUsd: 38.4,
  },
  {
    id: 'cred-openrouter',
    workspaceId: 'ws-local',
    providerId: 'p-openrouter',
    credentialName: 'OpenRouter — pooled models',
    billingMode: 'BYOK',
    maskedSecret: 'sk-or-v1-••••••••••••b91f',
    encryptionKeyVersion: 'k1',
    validationStatus: 'VALID',
    lastValidatedAt: isoMinutesAgo(180),
    enabled: true,
    monthlyBudgetUsd: 80,
    spentUsd: 22.1,
  },
  {
    id: 'cred-elevenlabs',
    workspaceId: 'ws-local',
    providerId: 'p-elevenlabs',
    credentialName: 'ElevenLabs — narration',
    billingMode: 'BYOK',
    maskedSecret: 'sk_••••••••••••c4d0',
    encryptionKeyVersion: 'k1',
    validationStatus: 'VALID',
    lastValidatedAt: isoMinutesAgo(310),
    enabled: true,
    monthlyBudgetUsd: 60,
    spentUsd: 9.75,
  },
  {
    id: 'cred-deepgram',
    workspaceId: 'ws-local',
    providerId: 'p-deepgram',
    credentialName: 'Deepgram — platform credits',
    billingMode: 'MANAGED',
    maskedSecret: 'managed-gateway••••••••',
    encryptionKeyVersion: 'k1',
    validationStatus: 'VALID',
    lastValidatedAt: isoMinutesAgo(95),
    enabled: true,
    monthlyBudgetUsd: 40,
    spentUsd: 3.2,
  },
  {
    id: 'cred-hf',
    workspaceId: 'ws-local',
    providerId: 'p-hf',
    credentialName: 'Hugging Face — experiments',
    billingMode: 'BYOK',
    maskedSecret: 'hf_••••••••••••0a77',
    encryptionKeyVersion: 'k1',
    validationStatus: 'INVALID',
    lastValidatedAt: isoMinutesAgo(2880),
    enabled: true,
    monthlyBudgetUsd: 30,
    spentUsd: 1.1,
  },
  {
    id: 'cred-pollinations',
    workspaceId: 'ws-local',
    providerId: 'p-pollinations',
    credentialName: 'Pollinations — free tier',
    billingMode: 'BYOK',
    maskedSecret: '—— not set ——',
    encryptionKeyVersion: 'k1',
    validationStatus: 'UNVALIDATED',
    lastValidatedAt: null,
    enabled: false,
    monthlyBudgetUsd: 20,
    spentUsd: 0,
  },
];

type ModelInit = Pick<
  ProviderModel,
  'id' | 'providerId' | 'externalModelId' | 'displayName' | 'modelType' | 'capabilities' | 'pricing' | 'enabled' | 'latencyMs'
>;
const m = (x: ModelInit): ProviderModel => x;

const models: ProviderModel[] = [
  m({ id: 'm-gemini-pro', providerId: 'p-gemini', externalModelId: 'gemini-2.5-pro', displayName: 'Gemini 2.5 Pro', modelType: 'TEXT', capabilities: ['TEXT'], pricing: { unit: '1M tokens', inputPer1k: 1.25, outputPer1k: 10 }, enabled: true, latencyMs: 940 }),
  m({ id: 'm-gemini-flash', providerId: 'p-gemini', externalModelId: 'gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', modelType: 'TEXT', capabilities: ['TEXT'], pricing: { unit: '1M tokens', inputPer1k: 0.15, outputPer1k: 0.6 }, enabled: true, latencyMs: 410 }),
  m({ id: 'm-gemini-image', providerId: 'p-gemini', externalModelId: 'gemini-2.5-flash-image', displayName: 'Gemini Flash Image', modelType: 'IMAGE', capabilities: ['IMAGE'], pricing: { unit: 'image', perImage: 0.032 }, enabled: true, latencyMs: 2100 }),
  m({ id: 'm-veo', providerId: 'p-gemini', externalModelId: 'veo-3.0-fast', displayName: 'Veo 3 Fast', modelType: 'VIDEO', capabilities: ['VIDEO'], pricing: { unit: 'second', perSecond: 0.35 }, enabled: true, latencyMs: 32000 }),
  m({ id: 'm-llama', providerId: 'p-openrouter', externalModelId: 'meta-llama/llama-3.3-70b-instruct', displayName: 'Llama 3.3 70B', modelType: 'TEXT', capabilities: ['TEXT'], pricing: { unit: '1M tokens', inputPer1k: 0.12, outputPer1k: 0.35 }, enabled: true, latencyMs: 620 }),
  m({ id: 'm-flux', providerId: 'p-openrouter', externalModelId: 'black-forest-labs/flux-schnell', displayName: 'FLUX Schnell', modelType: 'IMAGE', capabilities: ['IMAGE'], pricing: { unit: 'image', perImage: 0.012 }, enabled: true, latencyMs: 1500 }),
  m({ id: 'm-sdxl', providerId: 'p-hf', externalModelId: 'stabilityai/stable-diffusion-xl-base-1.0', displayName: 'SDXL Base 1.0', modelType: 'IMAGE', capabilities: ['IMAGE'], pricing: { unit: 'image', perImage: 0.01 }, enabled: true, latencyMs: 3400 }),
  m({ id: 'm-wan', providerId: 'p-hf', externalModelId: 'Wan-AI/Wan2.1-T2V-1.3B', displayName: 'Wan 2.1 T2V', modelType: 'VIDEO', capabilities: ['VIDEO'], pricing: { unit: 'second', perSecond: 0.22 }, enabled: false, latencyMs: 28000 }),
  m({ id: 'm-pollinations', providerId: 'p-pollinations', externalModelId: 'flux', displayName: 'Pollinations FLUX', modelType: 'IMAGE', capabilities: ['IMAGE'], pricing: { unit: 'image', perImage: 0 }, enabled: true, latencyMs: 1900 }),
  m({ id: 'm-nova', providerId: 'p-deepgram', externalModelId: 'nova-3', displayName: 'Deepgram Nova 3', modelType: 'TRANSCRIBE', capabilities: ['TRANSCRIBE'], pricing: { unit: 'minute', perMinute: 0.0043 }, enabled: true, latencyMs: 160 }),
  m({ id: 'm-aura', providerId: 'p-deepgram', externalModelId: 'aura-2-thalia-en', displayName: 'Deepgram Aura 2', modelType: 'SPEECH', capabilities: ['SPEECH'], pricing: { unit: '1k chars', per1kChars: 0.03 }, enabled: true, latencyMs: 240 }),
  m({ id: 'm-eleven-turbo', providerId: 'p-elevenlabs', externalModelId: 'eleven_turbo_v2_5', displayName: 'ElevenLabs Turbo v2.5', modelType: 'SPEECH', capabilities: ['SPEECH'], pricing: { unit: '1k chars', per1kChars: 0.18 }, enabled: true, latencyMs: 380 }),
  m({ id: 'm-eleven-music', providerId: 'p-elevenlabs', externalModelId: 'eleven_music_v1', displayName: 'ElevenLabs Music', modelType: 'MUSIC', capabilities: ['MUSIC'], pricing: { unit: 'minute', perMinute: 0.15 }, enabled: true, latencyMs: 1200 }),
];

const taskMappings: TaskMapping[] = [
  { task: 'TOPIC_IDEATION', providerId: 'p-gemini', modelId: 'm-gemini-flash', fallbackModelId: 'm-llama', timeoutSeconds: 30, maxRetries: 2 },
  { task: 'SCRIPT_GENERATION', providerId: 'p-gemini', modelId: 'm-gemini-pro', fallbackModelId: 'm-llama', timeoutSeconds: 60, maxRetries: 2 },
  { task: 'IMAGE_GENERATION', providerId: 'p-gemini', modelId: 'm-gemini-image', fallbackModelId: 'm-flux', timeoutSeconds: 90, maxRetries: 3 },
  { task: 'VIDEO_GENERATION', providerId: 'p-gemini', modelId: 'm-veo', fallbackModelId: null, timeoutSeconds: 240, maxRetries: 1 },
  { task: 'VOICE_GENERATION', providerId: 'p-elevenlabs', modelId: 'm-eleven-turbo', fallbackModelId: 'm-aura', timeoutSeconds: 60, maxRetries: 2 },
  { task: 'SPEECH_TO_TEXT', providerId: 'p-deepgram', modelId: 'm-nova', fallbackModelId: null, timeoutSeconds: 45, maxRetries: 2 },
  { task: 'MUSIC_GENERATION', providerId: 'p-elevenlabs', modelId: 'm-eleven-music', fallbackModelId: null, timeoutSeconds: 120, maxRetries: 1 },
];

const series: Series[] = [
  {
    id: 's-tech',
    workspaceId: 'ws-local',
    projectId: 'proj-core',
    name: 'Tech in 60 Seconds',
    nicheName: 'AI & Consumer Tech',
    language: 'English',
    tone: 'Authoritative',
    audience: 'Tech-curious professionals',
    targetDurationSeconds: 60,
    aspectRatio: '9:16',
    visualStyle: 'Neon noir',
    narrationVoice: 'Serena · English (warm)',
    automationEnabled: true,
    approvalMode: 'REVIEW_BEFORE_PUBLISH',
    schedule: { frequency: 'DAILY', daysOfWeek: [], timeOfDay: '09:00' },
    budget: { dailyLimit: 5, monthlyLimit: 100, currency: 'USD' },
    createdAt: isoOffset(-40, 9, 30),
    accent: GRADIENTS.neon,
  },
  {
    id: 's-stoic',
    workspaceId: 'ws-local',
    projectId: 'proj-core',
    name: 'Stoic Mindset Shorts',
    nicheName: 'Philosophy & Self-Mastery',
    language: 'English',
    tone: 'Calm',
    audience: '25–40, self-improvement readers',
    targetDurationSeconds: 45,
    aspectRatio: '9:16',
    visualStyle: 'Golden hour',
    narrationVoice: 'Marcus · English (deep)',
    automationEnabled: true,
    approvalMode: 'AI_WITH_REVIEW',
    schedule: { frequency: 'WEEKLY', daysOfWeek: [1, 3, 5], timeOfDay: '18:30' },
    budget: { dailyLimit: 3, monthlyLimit: 60, currency: 'USD' },
    createdAt: isoOffset(-31, 15, 10),
    accent: GRADIENTS.gold,
  },
  {
    id: 's-travel',
    workspaceId: 'ws-local',
    projectId: 'proj-core',
    name: 'Hidden Places Travel Bites',
    nicheName: 'Travel & Culture',
    language: 'English',
    tone: 'Documentary',
    audience: 'Weekend travellers',
    targetDurationSeconds: 75,
    aspectRatio: '9:16',
    visualStyle: 'Cinematic',
    narrationVoice: 'Ava · English (bright)',
    automationEnabled: false,
    approvalMode: 'FULLY_CONTROLLED',
    schedule: { frequency: 'WEEKLY', daysOfWeek: [2, 6], timeOfDay: '12:00' },
    budget: { dailyLimit: 4, monthlyLimit: 80, currency: 'USD' },
    createdAt: isoOffset(-12, 12, 45),
    accent: GRADIENTS.ocean,
  },
];

const topics: Topic[] = [
  { id: 't-1', seriesId: 's-tech', title: 'Why on-device AI finally beat the cloud', angle: 'Benchmark flip', score: 92, status: 'SELECTED', createdAt: isoOffset(-2, 8, 5) },
  { id: 't-2', seriesId: 's-tech', title: 'The €99 gadget that replaced my €900 lens', angle: 'Cost shock', score: 88, status: 'IDEA', createdAt: isoOffset(-2, 8, 6) },
  { id: 't-3', seriesId: 's-tech', title: 'USB-C cables that quietly throttle your laptop', angle: 'Hidden gotcha', score: 81, status: 'IDEA', createdAt: isoOffset(-2, 8, 7) },
  { id: 't-4', seriesId: 's-tech', title: 'What the new battery chemistry means for your phone', angle: 'Explainer', score: 76, status: 'USED', createdAt: isoOffset(-9, 8, 5) },
  { id: 't-5', seriesId: 's-stoic', title: 'Marcus Aurelius on the 5-minute rule', angle: 'Actionable stoicism', score: 90, status: 'SELECTED', createdAt: isoOffset(-1, 7, 40) },
  { id: 't-6', seriesId: 's-stoic', title: 'Why silence is a competitive advantage', angle: 'Contrarian', score: 84, status: 'IDEA', createdAt: isoOffset(-1, 7, 41) },
  { id: 't-7', seriesId: 's-travel', title: 'The village that paints its houses every spring', angle: 'Visual story', score: 79, status: 'IDEA', createdAt: isoOffset(0, 10, 12) },
];

const TECH_SCRIPT_BODY = `[HOOK]
Your phone just got smarter than the data centre — and nobody noticed.

[SCENE 1]
For a decade, AI lived in the cloud. Every prompt travelled 3,000 km and waited in a queue. Latency was the tax you paid for intelligence.

[SCENE 2]
Then three things happened at once: 4-bit quantisation, miniature NPUs, and a generation of models small enough to fit in RAM but sharp enough to be useful.

[SCENE 3]
On-device models now answer in under 300 milliseconds, with zero network hops. Your photos, your notes, your messages — they never leave the laptop.

[SCENE 4]
The trade-off is honesty. Small models forget. So the winners route: tiny model first, cloud model when the task is genuinely hard.

[CTA]
Follow for the daily 60-second tech brief — tomorrow: the €99 gadget that replaced a €900 lens.`;

const scriptScenes = (prefix: string) => [
  { id: `${prefix}-sc-1`, index: 1, narration: 'Your phone just got smarter than the data centre — and nobody noticed.', visualPrompt: 'A glowing smartphone on a dark desk, holographic neural lattice rising from the screen, neon purple rim light, cinematic', durationSeconds: 6 },
  { id: `${prefix}-sc-2`, index: 2, narration: 'For a decade AI lived in the cloud. Every prompt travelled 3,000 km and queued. Latency was the tax you paid for intelligence.', visualPrompt: 'Abstract map of glowing data lines crossing an ocean at night, deep blue tones, motion blur, cinematic', durationSeconds: 12 },
  { id: `${prefix}-sc-3`, index: 3, narration: 'Then three things happened at once: 4-bit quantisation, miniature NPUs, and models small enough to fit in RAM but sharp enough to matter.', visualPrompt: 'Macro shot of a chip with luminous circuit traces, three light beams converging, teal and violet palette', durationSeconds: 12 },
  { id: `${prefix}-sc-4`, index: 4, narration: 'On-device models now answer in under 300 milliseconds with zero network hops. Your photos, your notes — they never leave the laptop.', visualPrompt: 'A laptop in a dark studio with a soft aura, floating particles, privacy lock icon subtle in background', durationSeconds: 12 },
  { id: `${prefix}-sc-5`, index: 5, narration: 'The trade-off is honesty: small models forget. So the winners route tiny model first, cloud model when the task is genuinely hard.', visualPrompt: 'Split screen visual: small glowing cube vs large glowing cube connected by a thin bright bridge, dark background', durationSeconds: 12 },
  { id: `${prefix}-sc-6`, index: 6, narration: 'Follow for the daily 60-second tech brief. Tomorrow: the 99-euro gadget that replaced a 900-euro lens.', visualPrompt: 'Camera lens beside a tiny clip-on gadget on a reflective surface, cinematic spotlight, golden rim light', durationSeconds: 6 },
];

const STOIC_SCRIPT_BODY = `[HOOK]
You do not need more time. You need a smaller commitment.

[SCENE 1]
Marcus Aurelius ran an empire and still wrote twelve lines a morning about patience. He was not chasing productivity. He was rehearsing character.

[SCENE 2]
The five-minute rule is simple: when a task feels heavy, commit to five minutes and nothing more. Permission to stop is what makes starting possible.

[SCENE 3]
Stoics called this the discipline of assent — choose the smallest action you can fully own, then own it completely.

[SCENE 4]
Do that once a day for a month and you will not have more time. You will have built a person who starts.

[CTA]
Save this for tomorrow morning's first five minutes.`;

const scripts: Script[] = [
  {
    id: 'scr-1',
    seriesId: 's-tech',
    topicId: 't-1',
    title: 'Why on-device AI finally beat the cloud',
    body: TECH_SCRIPT_BODY,
    version: 2,
    status: 'APPROVED',
    scenes: scriptScenes('scr-1'),
    versions: [
      { id: 'sv-1a', version: 1, note: 'First draft from topic', wordCount: 118, estimatedDurationSeconds: 47, body: TECH_SCRIPT_BODY, createdAt: isoOffset(-2, 9, 12) },
      { id: 'sv-1b', version: 2, note: 'Tightened hook, added CTA', wordCount: 146, estimatedDurationSeconds: 58, body: TECH_SCRIPT_BODY, createdAt: isoOffset(-2, 11, 30) },
    ],
    createdAt: isoOffset(-2, 9, 10),
    updatedAt: isoOffset(-1, 8, 15),
  },
  {
    id: 'scr-2',
    seriesId: 's-stoic',
    topicId: 't-5',
    title: 'Marcus Aurelius on the 5-minute rule',
    body: STOIC_SCRIPT_BODY,
    version: 1,
    status: 'DRAFT',
    scenes: [
      { id: 'scr-2-sc-1', index: 1, narration: 'You do not need more time. You need a smaller commitment.', visualPrompt: 'Marble bust of a Roman emperor in warm golden light, dust particles in air, shallow depth of field', durationSeconds: 5 },
      { id: 'scr-2-sc-2', index: 2, narration: 'Marcus Aurelius ran an empire and still wrote twelve lines a morning about patience.', visualPrompt: 'Ancient wax tablet and stylus on a stone desk, candlelight, golden hour tone', durationSeconds: 10 },
      { id: 'scr-2-sc-3', index: 3, narration: 'The five-minute rule: commit to five minutes and nothing more.', visualPrompt: 'Hourglass on a windowsill with warm sunset light through dust', durationSeconds: 10 },
      { id: 'scr-2-sc-4', index: 4, narration: 'Stoics called this the discipline of assent — own the smallest action completely.', visualPrompt: 'Silhouette of a person at a desk at dawn, soft golden haze, painterly', durationSeconds: 10 },
      { id: 'scr-2-sc-5', index: 5, narration: 'Save this for tomorrow morning, first five minutes.', visualPrompt: 'Sunrise over a quiet city horizon, warm gradient sky, minimal composition', durationSeconds: 6 },
    ],
    versions: [
      { id: 'sv-2a', version: 1, note: 'Generated from topic', wordCount: 96, estimatedDurationSeconds: 41, body: STOIC_SCRIPT_BODY, createdAt: isoOffset(-1, 8, 2) },
    ],
    createdAt: isoOffset(-1, 8, 0),
    updatedAt: isoOffset(-1, 8, 2),
  },
];

const assets: MediaAsset[] = [
  { id: 'a-1', workspaceId: 'ws-local', kind: 'IMAGE', label: 'Holographic phone', prompt: 'A glowing smartphone on a dark desk, holographic neural lattice rising from the screen, neon purple rim light, cinematic', providerId: 'p-gemini', modelId: 'm-gemini-image', source: 'AI', costUsd: 0.032, durationSeconds: null, createdAt: isoOffset(-1, 14, 2), gradient: GRADIENTS.neon, provenance: 'AI generated · Gemini Flash Image · no third-party source' },
  { id: 'a-2', workspaceId: 'ws-local', kind: 'IMAGE', label: 'Ocean data lines', prompt: 'Abstract map of glowing data lines crossing an ocean at night, deep blue tones, motion blur, cinematic', providerId: 'p-gemini', modelId: 'm-gemini-image', source: 'AI', costUsd: 0.032, durationSeconds: null, createdAt: isoOffset(-1, 14, 4), gradient: GRADIENTS.ocean, provenance: 'AI generated · Gemini Flash Image · no third-party source' },
  { id: 'a-3', workspaceId: 'ws-local', kind: 'IMAGE', label: 'Chip macro', prompt: 'Macro shot of a chip with luminous circuit traces, three light beams converging, teal and violet palette', providerId: 'p-gemini', modelId: 'm-gemini-image', source: 'AI', costUsd: 0.032, durationSeconds: null, createdAt: isoOffset(-1, 14, 6), gradient: GRADIENTS.ice, provenance: 'AI generated · Gemini Flash Image · no third-party source' },
  { id: 'a-4', workspaceId: 'ws-local', kind: 'IMAGE', label: 'Laptop aura', prompt: 'A laptop in a dark studio with a soft aura, floating particles, subtle privacy lock icon in background', providerId: 'p-gemini', modelId: 'm-gemini-image', source: 'AI', costUsd: 0.032, durationSeconds: null, createdAt: isoOffset(-1, 14, 8), gradient: GRADIENTS.slate, provenance: 'AI generated · Gemini Flash Image · no third-party source' },
  { id: 'a-5', workspaceId: 'ws-local', kind: 'VIDEO_CLIP', label: 'Cube bridge motion', prompt: 'Split screen: small glowing cube vs large glowing cube connected by a thin bright bridge, slow dolly', providerId: 'p-gemini', modelId: 'm-veo', source: 'AI', costUsd: 2.1, durationSeconds: 6, createdAt: isoOffset(-1, 14, 20), gradient: GRADIENTS.rose, provenance: 'AI generated · Veo 3 Fast · 6s clip' },
  { id: 'a-6', workspaceId: 'ws-local', kind: 'IMAGE', label: 'Lens + gadget', prompt: 'Camera lens beside a tiny clip-on gadget on a reflective surface, cinematic spotlight, golden rim light', providerId: 'p-gemini', modelId: 'm-gemini-image', source: 'AI', costUsd: 0.032, durationSeconds: null, createdAt: isoOffset(-1, 14, 26), gradient: GRADIENTS.gold, provenance: 'AI generated · Gemini Flash Image · no third-party source' },
  { id: 'a-7', workspaceId: 'ws-local', kind: 'AUDIO', label: 'Narration — Serena v2', prompt: 'Voice narration for scr-1 · English (warm)', providerId: 'p-elevenlabs', modelId: 'm-eleven-turbo', source: 'AI', costUsd: 0.26, durationSeconds: 58, createdAt: isoOffset(-1, 15, 1), gradient: GRADIENTS.forest, provenance: 'Synthesised · ElevenLabs Turbo v2.5 · voice clone consent on file' },
  { id: 'a-8', workspaceId: 'ws-local', kind: 'MUSIC', label: 'Ambient pulse (loop)', prompt: 'Minimal dark ambient bed, 90 BPM, no vocals, 60s loop', providerId: 'p-elevenlabs', modelId: 'm-eleven-music', source: 'AI', costUsd: 0.15, durationSeconds: 60, createdAt: isoOffset(-1, 15, 6), gradient: GRADIENTS.rose, provenance: 'AI generated · ElevenLabs Music · licensed for commercial use' },
  { id: 'a-9', workspaceId: 'ws-local', kind: 'IMAGE', label: 'Marble bust', prompt: 'Marble bust of a Roman emperor in warm golden light, dust particles in air, shallow depth of field', providerId: 'p-gemini', modelId: 'm-gemini-image', source: 'AI', costUsd: 0.032, durationSeconds: null, createdAt: isoOffset(-1, 16, 10), gradient: GRADIENTS.gold, provenance: 'AI generated · Gemini Flash Image · no third-party source' },
  { id: 'a-10', workspaceId: 'ws-local', kind: 'IMAGE', label: 'Hourglass dusk', prompt: 'Hourglass on a windowsill with warm sunset light through dust', providerId: 'p-gemini', modelId: 'm-gemini-image', source: 'AI', costUsd: 0.032, durationSeconds: null, createdAt: isoOffset(-1, 16, 14), gradient: GRADIENTS.ember, provenance: 'AI generated · Gemini Flash Image · no third-party source' },
];

type SceneDef = [
  assetId: string,
  visualType: VideoScene['visualType'],
  durationSeconds: number,
  motionEffect: VideoScene['motionEffect'],
  transition: VideoScene['transition'],
  narration: string,
  subtitle: string,
];

const sceneBuilder = (prefix: string, defs: SceneDef[]): VideoScene[] =>
  defs.map(([assetId, visualType, durationSeconds, motionEffect, transition, narration, subtitle], i) => ({
    id: `${prefix}-sc${i + 1}`,
    sceneNumber: i + 1,
    assetId,
    visualType,
    durationSeconds,
    motionEffect,
    transition,
    narration,
    subtitle,
  }));

const techScenes = sceneBuilder('vid-1', [
  ['a-1', 'IMAGE', 6, 'SLOW_ZOOM_IN', 'CUT', 'Your phone just got smarter than the data centre — and nobody noticed.', 'Your phone just got smarter than the data centre.'],
  ['a-2', 'IMAGE', 12, 'PAN_LEFT', 'FADE', 'For a decade AI lived in the cloud. Every prompt travelled 3,000 km and queued.', 'Every prompt travelled 3,000 km and queued.'],
  ['a-3', 'IMAGE', 12, 'SLOW_ZOOM_IN', 'CUT', 'Then three things happened at once: quantisation, mini NPUs, and small sharp models.', 'Quantisation, mini NPUs, small sharp models.'],
  ['a-4', 'IMAGE', 12, 'SLOW_ZOOM_OUT', 'FADE', 'On-device models answer in under 300 ms with zero network hops.', 'Under 300 ms. Zero network hops.'],
  ['a-5', 'VIDEO', 6, 'NONE', 'WIPE', 'The winners route: tiny model first, cloud model when the task is hard.', 'Tiny model first. Cloud when it is hard.'],
  ['a-6', 'IMAGE', 6, 'SLOW_ZOOM_IN', 'FADE', 'Follow for the daily 60-second tech brief.', 'Follow for the daily brief.'],
]);

const stoicScenes = sceneBuilder('vid-2', [
  ['a-9', 'IMAGE', 5, 'SLOW_ZOOM_IN', 'CUT', 'You do not need more time. You need a smaller commitment.', 'You need a smaller commitment.'],
  ['a-10', 'IMAGE', 10, 'PAN_RIGHT', 'FADE', 'Marcus Aurelius ran an empire and still wrote twelve lines a morning about patience.', 'He wrote twelve lines a morning about patience.'],
  ['a-9', 'IMAGE', 10, 'SLOW_ZOOM_OUT', 'CUT', 'The five-minute rule: commit to five minutes and nothing more.', 'Commit to five minutes. Nothing more.'],
  ['a-10', 'IMAGE', 10, 'SLOW_ZOOM_IN', 'FADE', 'Stoics called this the discipline of assent — own the smallest action completely.', 'Own the smallest action completely.'],
  ['a-9', 'IMAGE', 6, 'PAN_LEFT', 'FADE', 'Save this for tomorrow morning, first five minutes.', 'Save this for tomorrow morning.'],
]);

const videos: VideoProject[] = [
  {
    id: 'vid-1',
    workspaceId: 'ws-local',
    seriesId: 's-tech',
    scriptId: 'scr-1',
    title: 'Why on-device AI finally beat the cloud',
    productionStatus: 'READY',
    aspectRatio: '9:16',
    resolution: '1080p',
    fps: 30,
    scenes: techScenes,
    activeSceneId: 'vid-1-sc1',
    renders: [
      { id: 'rnd-1a', version: 1, createdAt: isoOffset(-1, 16, 20), status: 'SUCCEEDED', resolution: '1080p', durationSeconds: 54, sizeMb: 14.2, format: 'MP4 · H.264 · AAC', quality: 'STANDARD' },
      { id: 'rnd-1b', version: 2, createdAt: isoOffset(-1, 17, 5), status: 'SUCCEEDED', resolution: '1080p', durationSeconds: 54, sizeMb: 21.8, format: 'MP4 · H.264 · AAC', quality: 'HIGH' },
    ],
    createdAt: isoOffset(-1, 15, 30),
    updatedAt: isoOffset(-1, 17, 5),
    accent: GRADIENTS.neon,
    musicTrackId: 'a-8',
    subtitleStyle: 'CAPTION_BLOCK',
    brandWatermark: true,
  },
  {
    id: 'vid-2',
    workspaceId: 'ws-local',
    seriesId: 's-stoic',
    scriptId: 'scr-2',
    title: 'Marcus Aurelius on the 5-minute rule',
    productionStatus: 'DRAFT',
    aspectRatio: '9:16',
    resolution: '1080p',
    fps: 30,
    scenes: stoicScenes,
    activeSceneId: 'vid-2-sc1',
    renders: [],
    createdAt: isoOffset(0, 8, 40),
    updatedAt: isoOffset(0, 9, 5),
    accent: GRADIENTS.gold,
    musicTrackId: null,
    subtitleStyle: 'CAPTION_BLOCK',
    brandWatermark: false,
  },
  {
    id: 'vid-3',
    workspaceId: 'ws-local',
    seriesId: 's-tech',
    scriptId: null,
    title: 'USB-C cables that quietly throttle your laptop',
    productionStatus: 'RENDERING',
    aspectRatio: '9:16',
    resolution: '1080p',
    fps: 30,
    scenes: sceneBuilder('vid-3', [
      ['a-4', 'IMAGE', 7, 'SLOW_ZOOM_IN', 'CUT', 'That cable in your drawer might be capping your laptop at 480 megabits.', 'Is your cable capping your laptop?'],
      ['a-3', 'IMAGE', 12, 'PAN_LEFT', 'FADE', 'Not all USB-C cables carry the same wires, and the price tells you nothing.', 'Same plug. Completely different wires.'],
      ['a-2', 'IMAGE', 12, 'SLOW_ZOOM_IN', 'CUT', 'Look for 40 Gbps or Thunderbolt certification printed on the jacket.', 'Look for 40 Gbps on the jacket.'],
      ['a-1', 'IMAGE', 8, 'SLOW_ZOOM_OUT', 'FADE', 'Everything else is a charging cable pretending.', 'Everything else is just a charging cable.'],
    ]),
    activeSceneId: 'vid-3-sc1',
    renders: [
      { id: 'rnd-3a', version: 1, createdAt: isoOffset(0, 9, 22), status: 'RUNNING', resolution: '1080p', durationSeconds: 39, sizeMb: 0, format: 'MP4 · H.264 · AAC', quality: 'STANDARD' },
    ],
    createdAt: isoOffset(0, 9, 15),
    updatedAt: isoOffset(0, 9, 22),
    accent: GRADIENTS.ocean,
    musicTrackId: 'a-8',
    subtitleStyle: 'CAPTION_BLOCK',
    brandWatermark: false,
  },
  {
    id: 'vid-4',
    workspaceId: 'ws-local',
    seriesId: 's-tech',
    scriptId: null,
    title: 'What the new battery chemistry means for your phone',
    productionStatus: 'FAILED',
    aspectRatio: '9:16',
    resolution: '720p',
    fps: 30,
    scenes: sceneBuilder('vid-4', [
      ['a-3', 'IMAGE', 8, 'SLOW_ZOOM_IN', 'CUT', 'Silicon-carbon batteries are why your next phone can be thinner and last longer.', 'Silicon-carbon is coming to your phone.'],
      ['a-5', 'VIDEO', 8, 'NONE', 'FADE', 'Higher energy density, but the cells swell if the charging logic is careless.', 'Higher density. Higher swelling risk.'],
      ['a-1', 'IMAGE', 8, 'PAN_RIGHT', 'FADE', 'Expect 6,000 mAh in a body that used to hold 4,500.', '6,000 mAh in a 4,500 mAh body.'],
    ]),
    activeSceneId: 'vid-4-sc1',
    renders: [
      { id: 'rnd-4a', version: 1, createdAt: isoOffset(-4, 11, 40), status: 'FAILED', resolution: '720p', durationSeconds: 24, sizeMb: 0, format: 'MP4 · H.264 · AAC', quality: 'DRAFT', failedReason: 'FFmpeg exited 1: Invalid data found when processing input (scene 2 clip a-5)' },
    ],
    createdAt: isoOffset(-4, 11, 30),
    updatedAt: isoOffset(-4, 11, 41),
    accent: GRADIENTS.ember,
    musicTrackId: null,
    subtitleStyle: 'WORD_BY_WORD',
    brandWatermark: false,
  },
];

const socialAccounts: SocialAccount[] = [
  { id: 'sa-yt', workspaceId: 'ws-local', platform: 'YOUTUBE', externalAccountId: 'UC9xYippiloStudio', accountName: 'Yippilo Studio', accountType: 'Channel', authorizationStatus: 'CONNECTED', followers: 18400, tokenExpiresAt: isoOffset(21, 12), createdAt: isoOffset(-25, 11) },
  { id: 'sa-fb', workspaceId: 'ws-local', platform: 'FACEBOOK', externalAccountId: '1029384756', accountName: 'Yippilo Studio Page', accountType: 'Page', authorizationStatus: 'CONNECTED', followers: 6200, tokenExpiresAt: isoOffset(12, 12), createdAt: isoOffset(-24, 11) },
  { id: 'sa-ig', workspaceId: 'ws-local', platform: 'INSTAGRAM', externalAccountId: '17841400000000000', accountName: '@yippilo.studio', accountType: 'Professional account', authorizationStatus: 'CONNECTED', followers: 9130, tokenExpiresAt: isoOffset(5, 12), createdAt: isoOffset(-22, 11) },
  { id: 'sa-fb-lab', workspaceId: 'ws-local', platform: 'FACEBOOK', externalAccountId: '1029384099', accountName: 'Yippilo Studio Lab', accountType: 'Page', authorizationStatus: 'EXPIRED', followers: 940, tokenExpiresAt: isoOffset(-2, 12), createdAt: isoOffset(-60, 11) },
];

const publishingJobs: PublishingJob[] = [
  { id: 'pj-1', workspaceId: 'ws-local', videoProjectId: 'vid-1', socialAccountId: 'sa-yt', platform: 'YOUTUBE', scheduledAt: isoOffset(-6, 9), status: 'PUBLISHED', approvalStatus: 'APPROVED', externalPostId: 'YT:9fX2kLpQ7a', retryCount: 0, lastError: null, caption: 'Your phone is now smarter than the data centre. 60-second brief on #OnDeviceAI', createdAt: isoOffset(-6, 9, 2) },
  { id: 'pj-2', workspaceId: 'ws-local', videoProjectId: 'vid-1', socialAccountId: 'sa-ig', platform: 'INSTAGRAM', scheduledAt: isoOffset(-6, 9, 5), status: 'PUBLISHED', approvalStatus: 'APPROVED', externalPostId: 'IG:17841400000123456', retryCount: 0, lastError: null, caption: 'On-device AI just caught up. #ai #tech #reels', createdAt: isoOffset(-6, 9, 8) },
  { id: 'pj-3', workspaceId: 'ws-local', videoProjectId: 'vid-1', socialAccountId: 'sa-fb', platform: 'FACEBOOK', scheduledAt: isoOffset(-5, 10), status: 'PUBLISHED', approvalStatus: 'APPROVED', externalPostId: 'FB:1029384756_9981', retryCount: 0, lastError: null, caption: 'Why on-device AI finally beat the cloud', createdAt: isoOffset(-5, 10, 1) },
  { id: 'pj-4', workspaceId: 'ws-local', videoProjectId: 'vid-3', socialAccountId: 'sa-yt', platform: 'YOUTUBE', scheduledAt: isoOffset(0, 18), status: 'APPROVAL_REQUIRED', approvalStatus: 'PENDING', externalPostId: null, retryCount: 0, lastError: null, caption: 'That cable in your drawer might be capping your laptop.', createdAt: isoOffset(0, 9, 30) },
  { id: 'pj-5', workspaceId: 'ws-local', videoProjectId: 'vid-3', socialAccountId: 'sa-fb', platform: 'FACEBOOK', scheduledAt: isoOffset(0, 18, 5), status: 'APPROVAL_REQUIRED', approvalStatus: 'PENDING', externalPostId: null, retryCount: 0, lastError: null, caption: 'Same plug. Completely different wires.', createdAt: isoOffset(0, 9, 31) },
  { id: 'pj-6', workspaceId: 'ws-local', videoProjectId: 'vid-2', socialAccountId: 'sa-ig', platform: 'INSTAGRAM', scheduledAt: isoOffset(1, 9), status: 'DRAFT', approvalStatus: 'NOT_REQUIRED', externalPostId: null, retryCount: 0, lastError: null, caption: 'The 5-minute rule. Save this one.', createdAt: isoOffset(0, 8, 45) },
  { id: 'pj-7', workspaceId: 'ws-local', videoProjectId: 'vid-2', socialAccountId: 'sa-yt', platform: 'YOUTUBE', scheduledAt: isoOffset(2, 9), status: 'SCHEDULED', approvalStatus: 'APPROVED', externalPostId: null, retryCount: 0, lastError: null, caption: 'Marcus Aurelius on the 5-minute rule', createdAt: isoOffset(0, 8, 50) },
  { id: 'pj-8', workspaceId: 'ws-local', videoProjectId: 'vid-1', socialAccountId: 'sa-ig', platform: 'INSTAGRAM', scheduledAt: isoOffset(3, 12), status: 'SCHEDULED', approvalStatus: 'NOT_REQUIRED', externalPostId: null, retryCount: 0, lastError: null, caption: 'Repost: the 60-second tech brief', createdAt: isoOffset(-1, 18, 2) },
  { id: 'pj-9', workspaceId: 'ws-local', videoProjectId: 'vid-4', socialAccountId: 'sa-yt', platform: 'YOUTUBE', scheduledAt: isoOffset(-3, 9), status: 'FAILED', approvalStatus: 'APPROVED', externalPostId: null, retryCount: 2, lastError: 'Upload failed: video file invalid (render rnd-4a failed)', caption: 'Silicon-carbon batteries explained', createdAt: isoOffset(-4, 12) },
  { id: 'pj-10', workspaceId: 'ws-local', videoProjectId: 'vid-4', socialAccountId: 'sa-fb-lab', platform: 'FACEBOOK', scheduledAt: isoOffset(-3, 9, 5), status: 'FAILED', approvalStatus: 'APPROVED', externalPostId: null, retryCount: 1, lastError: 'Page access token expired — reconnect the account', caption: 'Silicon-carbon batteries explained', createdAt: isoOffset(-4, 12, 2) },
  { id: 'pj-11', workspaceId: 'ws-local', videoProjectId: 'vid-2', socialAccountId: 'sa-fb', platform: 'FACEBOOK', scheduledAt: isoOffset(5, 15, 30), status: 'APPROVAL_REQUIRED', approvalStatus: 'PENDING', externalPostId: null, retryCount: 0, lastError: null, caption: 'You need a smaller commitment, not more time.', createdAt: isoOffset(0, 9, 10) },
  { id: 'pj-12', workspaceId: 'ws-local', videoProjectId: 'vid-1', socialAccountId: 'sa-yt', platform: 'YOUTUBE', scheduledAt: isoOffset(7, 9), status: 'SCHEDULED', approvalStatus: 'NOT_REQUIRED', externalPostId: null, retryCount: 0, lastError: null, caption: 'Evergreen repost: on-device AI', createdAt: isoOffset(-1, 18, 5) },
  { id: 'pj-13', workspaceId: 'ws-local', videoProjectId: 'vid-3', socialAccountId: 'sa-ig', platform: 'INSTAGRAM', scheduledAt: isoOffset(9, 9), status: 'SCHEDULED', approvalStatus: 'APPROVED', externalPostId: null, retryCount: 0, lastError: null, caption: 'Look for 40 Gbps printed on the jacket. #usbc', createdAt: isoOffset(0, 9, 40) },
];

type TxInit = [id: string, ledger: 'BYOK' | 'MANAGED', type: 'RESERVE' | 'DEBIT' | 'RELEASE' | 'REFUND' | 'TOPUP', amount: number, referenceId: string, description: string, createdAt: string];

const tx = ([id, ledger, transactionType, amount, referenceId, description, createdAt]: TxInit) => ({
  id,
  billingAccountId: ledger === 'BYOK' ? 'ba-byok' : 'ba-managed',
  ledger,
  transactionType,
  amount,
  currency: 'USD',
  referenceId,
  description,
  createdAt,
});

const transactions = [
  tx(['tx-1', 'MANAGED', 'TOPUP', 50, 'topup-001', 'Managed credit top-up — card ••••4242', isoOffset(-18, 10, 4)]),
  tx(['tx-2', 'BYOK', 'DEBIT', -0.032, 'a-1', 'Image generation · a-1 · Gemini Flash Image', isoOffset(-1, 14, 2)]),
  tx(['tx-3', 'BYOK', 'DEBIT', -0.032, 'a-2', 'Image generation · a-2 · Gemini Flash Image', isoOffset(-1, 14, 4)]),
  tx(['tx-4', 'BYOK', 'DEBIT', -0.032, 'a-3', 'Image generation · a-3 · Gemini Flash Image', isoOffset(-1, 14, 6)]),
  tx(['tx-5', 'BYOK', 'DEBIT', -2.1, 'a-5', 'Video clip generation · a-5 · Veo 3 Fast · 6s', isoOffset(-1, 14, 20)]),
  tx(['tx-6', 'BYOK', 'DEBIT', -0.26, 'a-7', 'Voice narration · a-7 · ElevenLabs Turbo v2.5', isoOffset(-1, 15, 1)]),
  tx(['tx-7', 'BYOK', 'DEBIT', -0.15, 'a-8', 'Background music · a-8 · ElevenLabs Music · 60s', isoOffset(-1, 15, 6)]),
  tx(['tx-8', 'BYOK', 'REFUND', 0.032, 'a-4', 'Regenerated asset a-4 — first attempt refunded by provider', isoOffset(-1, 14, 10)]),
  tx(['tx-9', 'MANAGED', 'RESERVE', -1.5, 'job-tr-991', 'Reserve for render job job-tr-991', isoOffset(0, 9, 22)]),
  tx(['tx-10', 'MANAGED', 'DEBIT', -1.32, 'job-tr-991', 'Deepgram transcription · render job job-tr-991', isoOffset(0, 9, 25)]),
  tx(['tx-11', 'MANAGED', 'RELEASE', 0.18, 'job-tr-991', 'Release unused reservation · job-tr-991', isoOffset(0, 9, 26)]),
  tx(['tx-12', 'BYOK', 'DEBIT', -0.024, 'scr-1', 'Script generation · scr-1 · Gemini 2.5 Pro (1.9k tokens)', isoOffset(-2, 9, 12)]),
];

const jobs: Job[] = [
  { id: 'job-render-3a', jobType: 'VIDEO_RENDER', status: 'RUNNING', progress: 42, createdAt: isoOffset(0, 9, 22), entityId: 'rnd-3a', message: 'Encoding scene 2 of 4 · ffmpeg -c:v libx264 -crf 20', queue: 'video-rendering' },
  { id: 'job-topic-9', jobType: 'TOPIC_GENERATION', status: 'SUCCEEDED', progress: 100, createdAt: isoOffset(-2, 8, 5), entityId: 's-tech', message: '3 topics generated for Tech in 60 Seconds', queue: 'topic-generation' },
  { id: 'job-publish-4', jobType: 'PUBLISHING', status: 'QUEUED', progress: 0, createdAt: isoOffset(0, 9, 30), entityId: 'pj-4', message: 'Awaiting approval before upload to YouTube', queue: 'publishing-youtube' },
  { id: 'job-usage-1', jobType: 'USAGE_RECONCILIATION', status: 'SUCCEEDED', progress: 100, createdAt: isoOffset(0, 9, 26), entityId: 'cred-deepgram', message: 'Reservation reconciled: 1.50 reserved · 1.32 actual · 0.18 released', queue: 'usage-reconciliation' },
];

const automationRuns: Database['automationRuns'] = [
  { id: 'run-1', seriesId: 's-tech', startedAt: isoOffset(0, 9), trigger: 'schedule · daily 09:00', outcome: 'SUCCEEDED', producedVideoId: 'vid-3', note: 'Topic → script → 4 scenes generated · render queued' },
  { id: 'run-2', seriesId: 's-stoic', startedAt: isoOffset(-1, 18, 30), trigger: 'schedule · Mon/Wed/Fri 18:30', outcome: 'SUCCEEDED', producedVideoId: 'vid-2', note: '5 scenes composed · awaiting video approval (AI_WITH_REVIEW)' },
  { id: 'run-3', seriesId: 's-tech', startedAt: isoOffset(-4, 9), trigger: 'schedule · daily 09:00', outcome: 'FAILED', producedVideoId: 'vid-4', note: 'Render failed on scene 2 clip · budget untouched · 1 retry used' },
];

const notifications: Database['notifications'] = [
  { id: 'n-1', title: '2 publishing jobs need approval', body: 'USB-C cables that quietly throttle your laptop is queued for YouTube and Facebook at 18:00.', level: 'WARNING', createdAt: isoOffset(0, 9, 32), read: false },
  { id: 'n-2', title: 'Render failed', body: 'vid-4 · scene 2 clip a-5 is invalid. Manifest preserved — retry from the editor.', level: 'ERROR', createdAt: isoOffset(-4, 11, 41), read: false },
  { id: 'n-3', title: 'Instagram token expires in 5 days', body: '@yippilo.studio authorization expires soon. Reconnect to avoid paused publishing.', level: 'WARNING', createdAt: isoOffset(-1, 7, 0), read: false },
  { id: 'n-4', title: 'Daily automation completed', body: 'Tech in 60 Seconds produced 1 video and queued 1 render.', level: 'SUCCESS', createdAt: isoOffset(0, 9, 5), read: true },
];

const activity: ActivityEvent[] = [
  { id: 'ev-1', at: isoMinutesAgo(6), kind: 'RENDER', message: 'Render rnd-3a started · vid-3 · 1080p · queue video-rendering' },
  { id: 'ev-2', at: isoMinutesAgo(41), kind: 'BILLING', message: 'Managed reservation reconciled: $1.50 reserved → $1.32 actual → $0.18 released' },
  { id: 'ev-3', at: isoMinutesAgo(70), kind: 'PUBLISH', message: 'pj-4 created for YouTube · approval required' },
  { id: 'ev-4', at: isoMinutesAgo(180), kind: 'PROVIDER', message: 'Gemini credentials re-validated (k1) · latency 240 ms' },
  { id: 'ev-5', at: isoMinutesAgo(300), kind: 'SCRIPT', message: 'scr-1 approved by Local Admin · v2' },
  { id: 'ev-6', at: isoMinutesAgo(900), kind: 'SOCIAL', message: 'YouTube upload finished · YT:9fX2kLpQ7a' },
];

const queues: Database['queues'] = [
  { name: 'topic-generation', pending: 0, consumers: 2, concurrency: 4 },
  { name: 'script-generation', pending: 0, consumers: 2, concurrency: 2 },
  { name: 'image-generation', pending: 3, consumers: 3, concurrency: 6 },
  { name: 'video-generation', pending: 1, consumers: 1, concurrency: 2 },
  { name: 'audio-generation', pending: 0, consumers: 2, concurrency: 4 },
  { name: 'subtitle-generation', pending: 0, consumers: 2, concurrency: 4 },
  { name: 'video-rendering', pending: 1, consumers: 1, concurrency: 1 },
  { name: 'publishing-youtube', pending: 1, consumers: 1, concurrency: 1 },
  { name: 'publishing-facebook', pending: 1, consumers: 1, concurrency: 1 },
  { name: 'publishing-instagram', pending: 0, consumers: 1, concurrency: 1 },
  { name: 'analytics-sync', pending: 0, consumers: 1, concurrency: 1 },
  { name: 'usage-reconciliation', pending: 0, consumers: 1, concurrency: 2 },
];

const dayLabel = (offset: number) =>
  new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + offset).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

const analytics: Database['analytics'] = {
  videoPerformance: [
    { label: dayLabel(-7), renders: 2, publishes: 1 },
    { label: dayLabel(-6), renders: 3, publishes: 2 },
    { label: dayLabel(-5), renders: 1, publishes: 1 },
    { label: dayLabel(-4), renders: 4, publishes: 2 },
    { label: dayLabel(-3), renders: 2, publishes: 0 },
    { label: dayLabel(-2), renders: 3, publishes: 2 },
    { label: dayLabel(-1), renders: 5, publishes: 3 },
    { label: dayLabel(0), renders: 2, publishes: 1 },
  ],
  expenditureByProvider: [
    { providerName: 'Google Gemini', amountUsd: 24.8 },
    { providerName: 'OpenRouter', amountUsd: 12.4 },
    { providerName: 'ElevenLabs', amountUsd: 6.9 },
    { providerName: 'Hugging Face', amountUsd: 1.1 },
    { providerName: 'Deepgram', amountUsd: 0.32 },
  ],
  audienceGrowth: [
    { platform: 'YOUTUBE', followers: 18400, delta: 412 },
    { platform: 'FACEBOOK', followers: 6200, delta: 96 },
    { platform: 'INSTAGRAM', followers: 9130, delta: 388 },
  ],
  publishedPosts: [
    { id: 'pp-1', title: 'Why on-device AI finally beat the cloud', platform: 'YOUTUBE', externalPostId: 'YT:9fX2kLpQ7a', publishedAt: isoOffset(-6, 9), views: 41200, likes: 2860, comments: 214, watchTimeMinutes: 3180 },
    { id: 'pp-2', title: 'Why on-device AI finally beat the cloud', platform: 'INSTAGRAM', externalPostId: 'IG:17841400000123456', publishedAt: isoOffset(-6, 9, 5), views: 28900, likes: 3410, comments: 132, watchTimeMinutes: 1740 },
    { id: 'pp-3', title: 'Why on-device AI finally beat the cloud', platform: 'FACEBOOK', externalPostId: 'FB:1029384756_9981', publishedAt: isoOffset(-5, 10), views: 11800, likes: 640, comments: 58, watchTimeMinutes: 720 },
    { id: 'pp-4', title: 'USB-C cables that quietly throttle your laptop', platform: 'YOUTUBE', externalPostId: 'YT:2bQ8mNvT1x', publishedAt: isoOffset(-13, 9), views: 22400, likes: 1180, comments: 91, watchTimeMinutes: 1520 },
    { id: 'pp-5', title: 'Marcus Aurelius on the 5-minute rule', platform: 'INSTAGRAM', externalPostId: 'IG:17841400000887766', publishedAt: isoOffset(-11, 18, 30), views: 17600, likes: 2490, comments: 143, watchTimeMinutes: 980 },
    { id: 'pp-6', title: 'What the new battery chemistry means for your phone', platform: 'YOUTUBE', externalPostId: 'YT:7kLm4xQpZ2', publishedAt: isoOffset(-17, 9), views: 6500, likes: 320, comments: 27, watchTimeMinutes: 500 },
  ],
  totalViews: 128400,
  totalWatchTimeMinutes: 8640,
  publishSuccessRate: 0.87,
};

const settings: Database['settings'] = {
  apiMode: 'mock',
  encryptionKeyVersion: 'k1',
  renderWorkerConcurrency: 2,
  aiBillingMode: 'HYBRID',
  videoRenderer: 'FFMPEG',
  storageBucket: 'yippilo-media',
};

/* ------------------------------------------------------------------ */
/* database factory                                                    */
/* ------------------------------------------------------------------ */

export function buildSeedDatabase(): Database {
  // Clone every seeded collection: callers (and "reset demo workspace") get a pristine dataset,
  // and in-place mutations from a previous session never leak into the next one.
  return structuredClone({
    user: { id: 'u-admin', email: 'admin@yippilo.local', displayName: 'Local Admin', role: 'ADMIN' as const },
    workspaces: [
      { id: 'ws-local', name: 'Yippilo Studio', workspaceType: 'LOCAL' as const, ownerId: 'u-admin', timezone: 'Asia/Kolkata', currency: 'USD' },
      { id: 'ws-agency', name: 'Creator Agency', workspaceType: 'TEAM' as const, ownerId: 'u-admin', timezone: 'Europe/Berlin', currency: 'EUR' },
    ],
    activeWorkspaceId: 'ws-local',
    providers,
    credentials,
    models,
    taskMappings,
    series,
    topics,
    scripts,
    assets,
    videos,
    socialAccounts,
    publishingJobs,
    transactions,
    managedBalanceUsd: 46.28,
    jobs,
    automationRuns,
    notifications,
    activity,
    queues,
    analytics,
    settings,
  });
}

/**
 * A brand-new creator's own empty studio (FLOW-001): no demo videos, series, providers or accounts.
 * Used for accounts created through the mock sign-up flow so they never inherit the seeded demo
 * workspace that belongs to `admin@yippilo.local`.
 */
export function buildEmptyDatabase(user: User): Database {
  const workspaceId = `ws-${user.id}`;
  const firstName = user.displayName.trim().split(/\s+/)[0] || 'My';
  return {
    user,
    workspaces: [
      {
        id: workspaceId,
        name: `${firstName}'s studio`,
        workspaceType: 'LOCAL',
        ownerId: user.id,
        timezone: 'UTC',
        currency: 'USD',
      },
    ],
    activeWorkspaceId: workspaceId,
    providers: [],
    credentials: [],
    models: [],
    taskMappings: [],
    series: [],
    topics: [],
    scripts: [],
    assets: [],
    videos: [],
    socialAccounts: [],
    publishingJobs: [],
    transactions: [],
    managedBalanceUsd: 0,
    jobs: [],
    automationRuns: [],
    notifications: [],
    activity: [],
    queues: queues.map((q) => ({ ...q, pending: 0 })),
    analytics: {
      videoPerformance: [],
      expenditureByProvider: [],
      audienceGrowth: [],
      publishedPosts: [],
      totalViews: 0,
      totalWatchTimeMinutes: 0,
      publishSuccessRate: 0,
    },
    settings: { ...settings },
  };
}











