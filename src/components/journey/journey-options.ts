import type { JourneyOptionsDto } from '@/api/contracts';
import {
  JOURNEY_EFFECTS,
  findJourneyArtStyle,
  findJourneyMusicTrack,
  journeyFallbackGradient,
} from '@/data/journey-catalog';
import type { JourneyEffect, JourneyEffectId, JourneyOptions } from '@/data/journey-catalog';

/**
 * Maps the preset lists served by `GET /api/v1/journey/options` into the shape the journey steps
 * render. Presentation-only details the API does not carry (card gradients, effect badges) fall
 * back to the local catalogue, then to a neutral swatch, so an unknown preset still renders.
 */
export function journeyOptionsFromDto(dto: JourneyOptionsDto): JourneyOptions {
  const localEffects = new Map<string, JourneyEffect>(JOURNEY_EFFECTS.map((effect) => [effect.id, effect]));
  return {
    niches: dto.niches.map((niche) => ({
      id: niche.id,
      name: niche.name,
      description: niche.description,
      tone: niche.tone,
      audience: niche.audience,
    })),
    languages: dto.languages.map((language) => ({
      code: language.code,
      label: language.label,
      flag: language.flag,
      speech: language.speech,
    })),
    voices: dto.voices.map((voice) => ({
      id: voice.id,
      name: voice.name,
      gender: voice.gender,
      style: voice.style,
    })),
    musicTracks: dto.musicPresets.map((track, index) => ({
      id: track.id,
      name: track.name,
      description: track.description,
      gradient: findJourneyMusicTrack(track.id)?.gradient ?? journeyFallbackGradient(index),
    })),
    artStyles: dto.artStyles.map((style, index) => ({
      id: style.id,
      name: style.name,
      promptHint: style.promptHint,
      previewUrl: style.previewUrl ?? findJourneyArtStyle(style.id)?.previewUrl,
      gradient: findJourneyArtStyle(style.id)?.gradient ?? journeyFallbackGradient(index),
    })),
    captionStyles: dto.captionStyles.map((style) => ({
      id: style.id,
      name: style.name,
      wordByWord: style.wordByWord,
    })),
    effects: dto.visualEffects.map((effect) => {
      const id = effect.id as JourneyEffectId;
      return {
        id,
        name: effect.name,
        description: effect.description,
        badge: localEffects.get(effect.id)?.badge ?? 'NEW',
      };
    }),
    durations: dto.durations.map((duration) => ({
      id: duration.id,
      label: duration.label,
      targetSeconds: duration.targetSeconds,
    })),
  };
}
