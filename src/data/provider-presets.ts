import type { Capability } from './types';

export interface ProviderPreset {
  providerName: string;
  providerCode: string;
  vendor: string;
  baseUrl: string;
  capabilities: Capability[];
}

/** §4.2 "initial provider integration matrix" — the quick-start templates in the Add provider wizard. */
export const PROVIDER_PRESETS: ProviderPreset[] = [
  { providerName: 'Google Gemini', providerCode: 'google_gemini', vendor: 'Google', baseUrl: 'https://generativelanguage.googleapis.com', capabilities: ['TEXT', 'IMAGE', 'VIDEO'] },
  { providerName: 'OpenRouter', providerCode: 'openrouter', vendor: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', capabilities: ['TEXT', 'IMAGE'] },
  { providerName: 'Hugging Face', providerCode: 'huggingface', vendor: 'Hugging Face', baseUrl: 'https://router.huggingface.co', capabilities: ['TEXT', 'IMAGE'] },
  { providerName: 'Pollinations AI', providerCode: 'pollinations', vendor: 'Pollinations', baseUrl: 'https://image.pollinations.ai', capabilities: ['IMAGE'] },
  { providerName: 'Deepgram', providerCode: 'deepgram', vendor: 'Deepgram', baseUrl: 'https://api.deepgram.com/v1', capabilities: ['TRANSCRIBE', 'SPEECH'] },
  { providerName: 'ElevenLabs', providerCode: 'elevenlabs', vendor: 'ElevenLabs', baseUrl: 'https://api.elevenlabs.io/v1', capabilities: ['SPEECH', 'MUSIC'] },
  { providerName: 'Cloudflare Workers AI', providerCode: 'cloudflare_workers_ai', vendor: 'Cloudflare', baseUrl: 'https://api.cloudflare.com/client/v4/accounts/YOUR_ACCOUNT_ID/ai', capabilities: ['TEXT', 'IMAGE'] },
  { providerName: 'OpenAI-compatible endpoint', providerCode: 'openai_compatible', vendor: 'Custom', baseUrl: 'https://api.openai.com/v1', capabilities: ['TEXT', 'IMAGE'] },
];

export const ALL_CAPABILITIES: Capability[] = ['TEXT', 'IMAGE', 'VIDEO', 'SPEECH', 'TRANSCRIBE', 'MUSIC'];
