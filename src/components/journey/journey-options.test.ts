import { describe, expect, it } from 'vitest';
import type { JourneyOptionsDto } from '@/api/contracts';
import { journeyOptionsFromDto } from './journey-options';

const dto: JourneyOptionsDto = {
  niches: [
    { id: 'scary-stories', name: 'Scary stories', description: 'Goosebumps', tone: 'Calm', audience: 'Horror fans' },
    { id: 'brand-new-niche', name: 'Brand new niche', description: 'Server only', tone: 'Energetic', audience: 'Everyone' },
  ],
  languages: [{ code: 'en', label: 'English', flag: '🇬🇧', speech: 'en-GB' }],
  voices: [{ id: 'adam', name: 'Adam', gender: 'Male', style: 'Confident' }],
  musicPresets: [
    { id: 'creepy-melody', name: 'Creepy melody', description: 'Haunting' },
    { id: 'brand-new-track', name: 'Brand new track', description: 'Server only' },
  ],
  artStyles: [
    {
      id: 'creepy-comic',
      name: 'Creepy Comic',
      promptHint: 'creepy comic',
      previewUrl: '/api/v1/journey/art-styles/creepy-comic/preview',
    },
  ],
  captionStyles: [{ id: 'karaoke', name: 'Karaoke', wordByWord: true }],
  visualEffects: [
    { id: 'ANIMATED_HOOK', name: 'Animated hook', description: 'Motion hook' },
    { id: 'FUTURE_EFFECT', name: 'Future effect', description: 'Unknown to this UI build' },
  ],
  durations: [{ id: '30-40', label: '30–40 seconds', targetSeconds: 40 }],
};

describe('journeyOptionsFromDto', () => {
  it('maps the server presets and keeps the presentation details the API does not send', () => {
    const options = journeyOptionsFromDto(dto);

    expect(options.niches.map((niche) => niche.name)).toEqual(['Scary stories', 'Brand new niche']);
    expect(options.musicTracks[1].gradient).toMatch(/^linear-gradient/);
    expect(options.artStyles[0]).toMatchObject({
      id: 'creepy-comic',
      name: 'Creepy Comic',
      promptHint: 'creepy comic',
      previewUrl: '/api/v1/journey/art-styles/creepy-comic/preview',
    });
    expect(options.captionStyles).toEqual([{ id: 'karaoke', name: 'Karaoke', wordByWord: true }]);
    expect(options.effects[0]).toMatchObject({ id: 'ANIMATED_HOOK', badge: 'PREMIUM' });
    expect(options.effects[1]).toMatchObject({ id: 'FUTURE_EFFECT', badge: 'NEW' });
    expect(options.durations).toEqual([{ id: '30-40', label: '30–40 seconds', targetSeconds: 40 }]);
  });
});
