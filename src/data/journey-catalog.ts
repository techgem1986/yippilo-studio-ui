/**
 * Predefined options for the guided "Create a video" journey (steps 1–8).
 *
 * These are the studio's curated choices: the creator never types a niche, a voice, a style or a
 * caption look — they pick one of the presets below. The wizard maps each choice onto the series,
 * automation, media and publishing APIs (see `src/screens/video-journey.tsx`).
 */

export interface JourneyNiche {
  id: string;
  name: string;
  description: string;
  /** Narration tone the series defaults to (the series API requires a tone). */
  tone: string;
  /** Target audience the series defaults to (the series API requires an audience). */
  audience: string;
}

const JOURNEY_NICHES: JourneyNiche[] = [
  {
    id: 'scary-stories',
    name: 'Scary stories',
    description: 'Scary stories that give you goosebumps',
    tone: 'Calm',
    audience: 'Horror and suspense fans',
  },
  {
    id: 'history',
    name: 'History',
    description: 'Viral videos about history spanning from ancient times to the modern day.',
    tone: 'Documentary',
    audience: 'History enthusiasts',
  },
  {
    id: 'greek-mythology',
    name: 'Greek Mythology',
    description: 'Shocking and dramatic stories from Greek mythology.',
    tone: 'Authoritative',
    audience: 'Mythology fans',
  },
  {
    id: 'historical-figures',
    name: 'Historical Figures',
    description: 'Life story in one minute videos about the most important historical figures.',
    tone: 'Documentary',
    audience: 'Curious learners',
  },
  {
    id: 'true-crime',
    name: 'True Crime',
    description: 'Viral videos about true crime stories.',
    tone: 'Calm',
    audience: 'True crime fans',
  },
  {
    id: 'stoic-motivation',
    name: 'Stoic Motivation',
    description: 'Viral videos about stoic philosophy and life lessons.',
    tone: 'Authoritative',
    audience: 'Self-improvement seekers',
  },
  {
    id: 'good-morals',
    name: 'Good morals',
    description: 'Viral videos that teach people good morals and life lessons.',
    tone: 'Conversational',
    audience: 'General audience',
  },
  {
    id: 'children-stories',
    name: 'Children stories',
    description: 'Heartwarming animal stories with a lesson, perfect for kids.',
    tone: 'Playful',
    audience: 'Parents and young children',
  },
];

export interface JourneyLanguage {
  code: string;
  label: string;
  flag: string;
  /** BCP-47 tag used for the browser voice preview. */
  speech: string;
}

const JOURNEY_LANGUAGES: JourneyLanguage[] = [
  { code: 'en', label: 'English', flag: '🇬🇧', speech: 'en-GB' },
  { code: 'es', label: 'Spanish', flag: '🇪🇸', speech: 'es-ES' },
  { code: 'de', label: 'German', flag: '🇩🇪', speech: 'de-DE' },
  { code: 'fr', label: 'French', flag: '🇫🇷', speech: 'fr-FR' },
  { code: 'hi', label: 'Hindi', flag: '🇮🇳', speech: 'hi-IN' },
  { code: 'pt', label: 'Portuguese', flag: '🇵🇹', speech: 'pt-PT' },
  { code: 'ja', label: 'Japanese', flag: '🇯🇵', speech: 'ja-JP' },
];

type VoiceGender = 'Male' | 'Female';

export interface JourneyVoice {
  id: string;
  name: string;
  gender: VoiceGender;
  /** Delivery style shown on the voice card. */
  style: string;
}

const JOURNEY_VOICES: JourneyVoice[] = [
  { id: 'adam', name: 'Adam', gender: 'Male', style: 'Confident' },
  { id: 'brittney', name: 'Brittney', gender: 'Female', style: 'Energetic' },
  { id: 'jonah', name: 'Jonah', gender: 'Male', style: 'Storyteller' },
  { id: 'hope', name: 'Hope', gender: 'Female', style: 'Bright' },
  { id: 'jamal', name: 'Jamal', gender: 'Male', style: 'Chill' },
  { id: 'zara', name: 'Zara', gender: 'Female', style: 'Conversational' },
  { id: 'peter', name: 'Peter', gender: 'Male', style: 'Confident' },
  { id: 'jessica', name: 'Jessica', gender: 'Female', style: 'Conversational' },
  { id: 'james', name: 'James', gender: 'Male', style: 'Husky' },
  { id: 'nora', name: 'Nora', gender: 'Female', style: 'Storyteller' },
  { id: 'eli', name: 'Eli', gender: 'Male', style: 'Bright' },
  { id: 'maya', name: 'Maya', gender: 'Female', style: 'Chill' },
];

/** Badge tone per delivery style (uses the theme's contrast-checked tones). */
export const VOICE_STYLE_TONES: Record<string, 'primary' | 'violet' | 'success' | 'warning'> = {
  Confident: 'primary',
  Energetic: 'violet',
  Storyteller: 'warning',
  Bright: 'success',
  Chill: 'primary',
  Conversational: 'success',
  Husky: 'warning',
};

export interface JourneyMusicTrack {
  id: string;
  name: string;
  description: string;
  gradient: string;
}

const JOURNEY_MUSIC_TRACKS: JourneyMusicTrack[] = [
  {
    id: 'creepy-melody',
    name: 'Creepy melody',
    description: 'Haunting and unsettling melody',
    gradient: 'linear-gradient(135deg,#7c3aed,#db2777)',
  },
  {
    id: 'horror-piano',
    name: 'Horror piano',
    description: 'Dark and chilling piano keys',
    gradient: 'linear-gradient(135deg,#b91c1c,#7f1d1d)',
  },
  {
    id: 'unsolved-mystery',
    name: 'Unsolved mystery',
    description: 'Suspenseful and intriguing atmosphere',
    gradient: 'linear-gradient(135deg,#f59e0b,#c2410c)',
  },
  {
    id: '8bit-slowed',
    name: '8-bit slowed',
    description: 'Eerie chiptune with a haunting retro feel',
    gradient: 'linear-gradient(135deg,#0f766e,#34d399)',
  },
  {
    id: 'quiet-before-storm',
    name: 'Quiet before storm',
    description: 'Building tension and anticipation for dramatic reveals',
    gradient: 'linear-gradient(135deg,#4f46e5,#7c3aed)',
  },
  {
    id: 'epic-rise',
    name: 'Epic rise',
    description: 'Big cinematic swell for dramatic stories',
    gradient: 'linear-gradient(135deg,#0f172a,#f59e0b)',
  },
  {
    id: 'soft-piano',
    name: 'Soft piano',
    description: 'Gentle emotional piano for heartfelt stories',
    gradient: 'linear-gradient(135deg,#334155,#93c5fd)',
  },
  {
    id: 'lofi-loop',
    name: 'Lo-fi loop',
    description: 'Relaxed beat that stays out of the narration’s way',
    gradient: 'linear-gradient(135deg,#1f2937,#f472b6)',
  },
];

export function findJourneyMusicTrack(id: string): JourneyMusicTrack | undefined {
  return JOURNEY_MUSIC_TRACKS.find((track) => track.id === id);
}

export interface JourneyArtStyle {
  id: string;
  name: string;
  gradient: string;
  /** Added to generated image prompts so the style is visible in every frame. */
  promptHint: string;
  /**
   * Preview thumbnail of the style: the bundled copy shipped with the UI (demo transport) or the
   * studio endpoint `/api/v1/journey/art-styles/{styleId}/preview` (HTTP transport).
   */
  previewUrl?: string;
}

/**
 * Preview thumbnail of the style: the bundled copy served from `public/art-styles/<styleId>.jpg`,
 * which the studio reuses for every art-style card.
 */
function journeyArtStylePreviewPath(styleId: string): string {
  return `/art-styles/${styleId}.jpg`;
}

const JOURNEY_ART_STYLES: JourneyArtStyle[] = [
  { id: 'comic', name: 'Comic', gradient: 'linear-gradient(160deg,#0b2545,#1d4ed8 55%,#e2e8f0)', promptHint: 'comic book illustration, bold ink outlines, flat vibrant colours, halftone shading', previewUrl: journeyArtStylePreviewPath('comic') },
  { id: 'creepy-comic', name: 'Creepy Comic', gradient: 'linear-gradient(160deg,#0b0f19,#3f1d2e 55%,#a855f7)', promptHint: 'creepy comic illustration, heavy shadows, desaturated palette, unsettling mood', previewUrl: journeyArtStylePreviewPath('creepy-comic') },
  { id: 'modern-cartoon', name: 'Modern Cartoon', gradient: 'linear-gradient(160deg,#f59e0b,#ef4444 45%,#22d3ee)', promptHint: 'modern cartoon illustration, clean vector shapes, soft shading', previewUrl: journeyArtStylePreviewPath('modern-cartoon') },
  { id: 'disney', name: 'Disney', gradient: 'linear-gradient(160deg,#f9a8d4,#fcd34d 50%,#60a5fa)', promptHint: 'classic animated film style, expressive eyes, soft cinematic lighting, painterly backgrounds', previewUrl: journeyArtStylePreviewPath('disney') },
  { id: 'mythology', name: 'Mythology', gradient: 'linear-gradient(160deg,#b45309,#fcd34d 55%,#fef3c7)', promptHint: 'epic mythology illustration, heroic figures, marble and gold, dramatic god rays', previewUrl: journeyArtStylePreviewPath('mythology') },
  { id: 'pixel-art', name: 'Pixel Art', gradient: 'linear-gradient(160deg,#1d4ed8,#22c55e 60%,#fde047)', promptHint: '16-bit pixel art, crisp pixels, limited palette, retro video game scene', previewUrl: journeyArtStylePreviewPath('pixel-art') },
  { id: 'ghibli', name: 'Ghibli', gradient: 'linear-gradient(160deg,#38bdf8,#bbf7d0 60%,#4ade80)', promptHint: 'hand-painted animated film background, lush nature, soft clouds, warm nostalgic light', previewUrl: journeyArtStylePreviewPath('ghibli') },
  { id: 'anime', name: 'Anime', gradient: 'linear-gradient(160deg,#f97316,#be185d 55%,#1e1b4b)', promptHint: 'modern anime illustration, cel shading, detailed eyes, dynamic composition', previewUrl: journeyArtStylePreviewPath('anime') },
  { id: 'painting', name: 'Painting', gradient: 'linear-gradient(160deg,#3b82f6,#a3a37a 55%,#14532d)', promptHint: 'expressive oil painting, visible brush strokes, rich texture, classical composition', previewUrl: journeyArtStylePreviewPath('painting') },
  { id: 'dark-fantasy', name: 'Dark Fantasy', gradient: 'linear-gradient(160deg,#0b0712,#4c1d95 55%,#b91c1c)', promptHint: 'dark fantasy digital painting, ominous atmosphere, glowing embers, gothic detail', previewUrl: journeyArtStylePreviewPath('dark-fantasy') },
  { id: 'lego', name: 'Lego', gradient: 'linear-gradient(160deg,#fde047,#f97316 55%,#38bdf8)', promptHint: 'LEGO minifigure scene, plastic bricks, studio lighting', previewUrl: journeyArtStylePreviewPath('lego') },
  { id: 'polaroid', name: 'Polaroid', gradient: 'linear-gradient(160deg,#f5d0a9,#e11d48 60%,#fbbf24)', promptHint: 'vintage polaroid photograph, soft grain, warm light leaks, instant film look', previewUrl: journeyArtStylePreviewPath('polaroid') },
  { id: 'realism', name: 'Realism', gradient: 'linear-gradient(160deg,#0f172a,#64748b 55%,#e2e8f0)', promptHint: 'photorealistic photograph, 50mm lens, natural light, shallow depth of field', previewUrl: journeyArtStylePreviewPath('realism') },
  { id: 'fantastic', name: 'Fantastic', gradient: 'linear-gradient(160deg,#1e3a8a,#7c3aed 55%,#ec4899)', promptHint: 'fantastical surreal scene, glowing magical light, vivid colours, dreamlike detail', previewUrl: journeyArtStylePreviewPath('fantastic') },
];

export function findJourneyArtStyle(id: string): JourneyArtStyle | undefined {
  return JOURNEY_ART_STYLES.find((style) => style.id === id);
}


export interface JourneyCaptionStyle {
  id: string;
  name: string;
  /** True when the style reveals captions word by word instead of as a block. */
  wordByWord: boolean;
}

const JOURNEY_CAPTION_STYLES: JourneyCaptionStyle[] = [
  { id: 'bold-stroke', name: 'Bold Stroke', wordByWord: true },
  { id: 'red-highlight', name: 'Red Highlight', wordByWord: true },
  { id: 'sleek', name: 'Sleek', wordByWord: false },
  { id: 'karaoke', name: 'Karaoke', wordByWord: true },
  { id: 'majestic', name: 'Majestic', wordByWord: true },
  { id: 'beast', name: 'Beast', wordByWord: false },
  { id: 'classic', name: 'Classic', wordByWord: false },
  { id: 'minimal', name: 'Minimal', wordByWord: false },
  { id: 'shadow-pop', name: 'Shadow Pop', wordByWord: true },
];

export type JourneyEffectId = 'GLITCH' | 'ANIMATED_HOOK';

export interface JourneyEffect {
  id: JourneyEffectId;
  name: string;
  description: string;
  badge: 'NEW' | 'PREMIUM';
}

export const JOURNEY_EFFECTS: JourneyEffect[] = [
  {
    id: 'GLITCH',
    name: 'Glitch effect',
    description:
      'Glitches the subject with chromatic distortion and eerie shake — perfect for horror, thrillers, and scary content.',
    badge: 'NEW',
  },
  {
    id: 'ANIMATED_HOOK',
    name: 'Animated hook',
    description: 'Generate a 5-second motion video for the first scene to hook viewers instantly.',
    badge: 'PREMIUM',
  },
];

export interface JourneyDuration {
  id: string;
  label: string;
  /** Target length handed to the series (seconds). */
  targetSeconds: number;
}

const JOURNEY_DURATIONS: JourneyDuration[] = [
  { id: '30-40', label: '30–40 seconds', targetSeconds: 40 },
  { id: '40-60', label: '40–60 seconds', targetSeconds: 60 },
  { id: '60-90', label: '60–90 seconds', targetSeconds: 90 },
  { id: '90-120', label: '90–120 seconds', targetSeconds: 120 },
];

/** Default publish time shown in the publish step (local wall-clock, HH:mm). */
export const JOURNEY_DEFAULT_PUBLISH_TIME = '12:00';


/** Swatches for presets served by the API that the local catalogue does not know about. */
const FALLBACK_GRADIENTS = [
  'linear-gradient(135deg,#1f2937,#4b5563)',
  'linear-gradient(135deg,#312e81,#6d28d9)',
  'linear-gradient(135deg,#7c2d12,#f59e0b)',
  'linear-gradient(135deg,#064e3b,#34d399)',
  'linear-gradient(135deg,#1e3a8a,#60a5fa)',
];

export function journeyFallbackGradient(index: number): string {
  return FALLBACK_GRADIENTS[index % FALLBACK_GRADIENTS.length];
}

/**
 * Every predefined journey list in one object: the bundled catalogue the wizard starts from while
 * `GET /api/v1/journey/options` is loading (and whenever the studio serves a preset the local
 * catalogue does not know about).
 */
export interface JourneyOptions {
  niches: JourneyNiche[];
  languages: JourneyLanguage[];
  voices: JourneyVoice[];
  musicTracks: JourneyMusicTrack[];
  artStyles: JourneyArtStyle[];
  captionStyles: JourneyCaptionStyle[];
  effects: JourneyEffect[];
  durations: JourneyDuration[];
}

export const LOCAL_JOURNEY_OPTIONS: JourneyOptions = {
  niches: JOURNEY_NICHES,
  languages: JOURNEY_LANGUAGES,
  voices: JOURNEY_VOICES,
  musicTracks: JOURNEY_MUSIC_TRACKS,
  artStyles: JOURNEY_ART_STYLES,
  captionStyles: JOURNEY_CAPTION_STYLES,
  effects: JOURNEY_EFFECTS,
  durations: JOURNEY_DURATIONS,
};

