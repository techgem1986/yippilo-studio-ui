import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, Pause, Play, Trash2, Upload } from 'lucide-react';
import { StepHeading } from '@/components/journey/journey-chrome';
import { Badge, Button, Tabs } from '@/components/ui';
import type { JourneyMusicTrack } from '@/data/journey-catalog';

type MusicTab = 'PRESET' | 'CUSTOM';

/** Bundled studio-music loop served by the backend (the same file the renderer mixes in). */
function journeyMusicPreviewUrl(trackId: string): string {
  return `/api/v1/journey/music/${encodeURIComponent(trackId)}/preview`;
}

/**
 * Step 3 — pick the background music beds. Several presets can be selected: each video in the
 * series gets one of them at random. Every preset is a real bundled loop: the Play button streams
 * that loop from the studio and the renderer mixes the same file into the video. Custom files stay
 * on this device (they are not uploaded), so they are listed as a reminder of what to use in the
 * editor.
 */
export function MusicStep({
  tracks,
  selectedTrackIds,
  customMusicNames,
  onToggleTrack,
  onAddCustomMusic,
  onRemoveCustomMusic,
}: {
  tracks: JourneyMusicTrack[];
  selectedTrackIds: string[];
  customMusicNames: string[];
  onToggleTrack: (trackId: string, selected: boolean) => void;
  onAddCustomMusic: (names: string[]) => void;
  onRemoveCustomMusic: (name: string) => void;
}) {
  const [tab, setTab] = useState<MusicTab>('PRESET');
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [loadingTrackId, setLoadingTrackId] = useState<string | null>(null);
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  function stopPlayback() {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlayingTrackId(null);
  }

  useEffect(() => stopPlayback, []);

  function selectTab(next: MusicTab) {
    stopPlayback();
    setPreviewNotice(null);
    setTab(next);
  }

  async function togglePreview(track: JourneyMusicTrack) {
    if (playingTrackId === track.id) {
      stopPlayback();
      return;
    }
    stopPlayback();
    setPreviewNotice(null);
    setLoadingTrackId(track.id);
    try {
      const audio = new Audio(journeyMusicPreviewUrl(track.id));
      audioRef.current = audio;
      audio.onended = () => {
        if (audioRef.current === audio) stopPlayback();
      };
      await audio.play();
      setPlayingTrackId(track.id);
    } catch (err) {
      setPlayingTrackId(null);
      setPreviewNotice(
        `Could not play ${track.name}: ${err instanceof Error ? err.message : 'unknown error'}`,
      );
    } finally {
      setLoadingTrackId(null);
    }
  }

  return (
    <div className="space-y-5">
      <StepHeading
        step={3}
        title="Background Music"
        optional
        hint="Choose as many songs as you like and we will pick one at random for each video."
      />
      <Tabs
        value={tab}
        onChange={selectTab}
        items={[
          { value: 'PRESET', label: 'Preset music' },
          { value: 'CUSTOM', label: 'Custom' },
        ]}
      />

      {tab === 'PRESET' ? (
        <div className="space-y-2.5" role="group" aria-label="Preset music">
          {tracks.map((track) => {
            const selected = selectedTrackIds.includes(track.id);
            return (
              <div
                key={track.id}
                className={`flex items-center gap-3 rounded-xl border p-3 transition ${
                  selected ? 'border-primary bg-primary/10' : 'border-line bg-panel2/40 hover:border-primary/40'
                }`}
              >
                <span aria-hidden className="h-10 w-10 shrink-0 rounded-lg" style={{ background: track.gradient }} />
                <label className="relative min-w-0 flex-1 cursor-pointer">
                  <input
                    type="checkbox"
                    name="journey-music"
                    value={track.id}
                    checked={selected}
                    onChange={(event) => onToggleTrack(track.id, event.target.checked)}
                    className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                  />
                  <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {track.name}
                    {selected ? (
                      <Badge tone="primary" className="normal-case tracking-normal">
                        Selected
                      </Badge>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">{track.description}</span>
                </label>
                <button
                  type="button"
                  onClick={() => void togglePreview(track)}
                  aria-label={`${playingTrackId === track.id ? 'Pause' : 'Play'} ${track.name}`}
                  aria-pressed={playingTrackId === track.id}
                  title={`${playingTrackId === track.id ? 'Pause' : 'Play'} ${track.name}`}
                  disabled={loadingTrackId !== null && loadingTrackId !== track.id}
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border transition focus:outline-none focus-ring disabled:cursor-wait ${
                    playingTrackId === track.id
                      ? 'border-primary bg-primary text-white'
                      : 'border-line text-fg hover:border-primary/50 hover:bg-panel2'
                  }`}
                >
                  {loadingTrackId === track.id ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
                  ) : playingTrackId === track.id ? (
                    <Pause className="h-4 w-4" aria-hidden />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-xl border border-dashed border-line bg-panel2/40 p-4">
            <p className="text-sm font-medium">Use your own track</p>
            <p className="mt-1 text-xs text-muted">
              Custom files stay on this device — upload the same file in the editor after the video is
              generated. The scheduled series uses the preset styles you pick here.
            </p>
            <input
              ref={fileInput}
              type="file"
              accept="audio/*"
              multiple
              className="sr-only"
              aria-label="Add custom music files"
              onChange={(event) => {
                const names = Array.from(event.target.files ?? []).map((file) => file.name);
                if (names.length) onAddCustomMusic(names);
                if (fileInput.current) fileInput.current.value = '';
              }}
            />
            <Button className="mt-3" size="sm" onClick={() => fileInput.current?.click()}>
              <Upload className="h-3.5 w-3.5" aria-hidden /> Choose audio files
            </Button>
          </div>
          {customMusicNames.length ? (
            <ul className="space-y-2" aria-label="Custom music files">
              {customMusicNames.map((name) => (
                <li
                  key={name}
                  className="flex items-center justify-between gap-3 rounded-lg border border-line bg-panel2/40 px-3 py-2 text-xs"
                >
                  <span className="min-w-0 truncate">{name}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveCustomMusic(name)}
                    aria-label={`Remove ${name}`}
                    className="rounded-md p-1 text-muted transition hover:bg-panel2 hover:text-danger focus:outline-none focus-ring"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[11px] text-muted">No custom files added yet.</p>
          )}
        </div>
      )}
      <p className="text-[11px] text-muted">
        {selectedTrackIds.length === 0
          ? 'No preset music selected — your video will have no background music.'
          : `${selectedTrackIds.length} ${selectedTrackIds.length === 1 ? 'song' : 'songs'} selected. We pick one at random for each video.`}{' '}
        Each preset is a studio-owned loop: the Play button streams the exact track that is mixed
        into your video.
      </p>
      {previewNotice ? (
        <p role="status" className="rounded-lg border border-line bg-panel2 p-3 text-[11px] text-muted">
          {previewNotice}
        </p>
      ) : null}
    </div>
  );
}
