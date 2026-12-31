import { ArrowRight, BookOpen, Film, Layers, PlayCircle, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { SeriesDto, VideoLibraryItemDto } from '@/api/contracts';
import { toErrorBanner } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, ErrorBanner, Panel, PanelHeader, buttonClass } from '@/components/ui';
import type { BannerError } from '@/components/ui';
import { PLATFORM_META } from '@/data/platforms';
import { useDocumentTitle } from '@/lib/document-title';
import { dtShort, mmss } from '@/lib/format';
import { useSession } from '@/screens/session-context';
import { useApp } from '@/store/app-context';

function HeroImage() {
  return (
    <img
      src="/landing/hero.svg"
      alt="A vertical AI video beside the steps that created it: niche to script, voice and visuals, then publish to YouTube, Facebook and Instagram"
      className="h-auto w-full rounded-2xl border border-line shadow-pop"
      width={800}
      height={560}
    />
  );
}

function PublicLanding() {
  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-primary to-violet text-white">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-sm font-semibold">Yippilo Studio</span>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/login" className={buttonClass('ghost', 'sm')}>
            Sign in
          </Link>
          <Link to="/signup" className={buttonClass('primary', 'sm')}>
            Start creating
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-6 pb-20">
        <section className="grid items-center gap-10 py-10 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <Badge tone="primary">AI faceless videos</Badge>
            <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight">
              Turn a niche into ready-to-post videos
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted">
              Pick a niche, a voice and a look. Yippilo Studio writes the script, creates the visuals,
              narrates it, adds captions and publishes to your social accounts — or schedules a series
              that keeps posting for you.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/signup" className={buttonClass('primary', 'md')}>
                <PlayCircle className="h-4 w-4" /> Start creating
              </Link>
              <Link to="/login" className={buttonClass('secondary', 'md')}>
                Sign in <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
          <HeroImage />
        </section>

        <section className="grid gap-4 py-6 sm:grid-cols-3">
          {[
            { title: '1 · Choose your niche', body: 'Pick the topic and tone. The script, hook and scenes are written for you.' },
            { title: '2 · Style it your way', body: 'Voice, language, art style, captions and effects — or leave the defaults.' },
            { title: '3 · Publish or schedule', body: 'Send to YouTube, Facebook and Instagram now, or save a series to post on a schedule.' },
          ].map((item) => (
            <Panel key={item.title} className="p-4">
              <div className="text-sm font-semibold">{item.title}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{item.body}</p>
            </Panel>
          ))}
        </section>
      </main>
    </div>
  );
}

function statusTone(status: string): 'success' | 'danger' | 'primary' | 'neutral' {
  if (status === 'READY' || status === 'PUBLISHED') return 'success';
  if (status === 'FAILED') return 'danger';
  if (['GENERATING', 'RENDERING', 'RENDER_QUEUED', 'PUBLISHING'].includes(status)) return 'primary';
  return 'neutral';
}

function CreatorHome() {
  const { isAdmin } = useSession();
  const [series, setSeries] = useState<SeriesDto[]>([]);
  const [videos, setVideos] = useState<VideoLibraryItemDto[]>([]);
  const [error, setError] = useState<string | BannerError | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([httpClient.listSeries('SERIES'), httpClient.videoLibrary({ limit: 4 })])
      .then(([seriesList, library]) => {
        if (!active) return;
        setSeries(seriesList.slice(0, 3));
        setVideos(library.slice(0, 4));
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(toErrorBanner(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <section className="grid items-center gap-8 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <Badge tone={isAdmin ? 'violet' : 'primary'}>
            {isAdmin ? 'Administrator · create content' : 'Your studio'}
          </Badge>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight">
            What will you create today?
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
            Create a one-time video and publish it right away, or save a series that generates and
            posts on your schedule.
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link to="/journey" className={buttonClass('primary', 'md')}>
              <Sparkles className="h-4 w-4" /> Create Video
            </Link>
            <Link to="/series" className={buttonClass('secondary', 'md')}>
              <Layers className="h-4 w-4" /> Series
            </Link>
            <Link to="/videos" className={buttonClass('secondary', 'md')}>
              <Film className="h-4 w-4" /> Video Library
            </Link>
            <Link to="/guide" className={buttonClass('ghost', 'md')}>
              <BookOpen className="h-4 w-4" /> Guide
            </Link>
          </div>
        </div>
        <HeroImage />
      </section>

      {error ? <ErrorBanner error={error} /> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Recent series"
            subtitle="Scheduled series that keep posting"
            action={
              <Link
                to="/series"
                className="-my-1.5 inline-block px-1 py-1.5 text-xs font-semibold text-primary hover:underline"
              >
                View all
              </Link>
            }
          />
          <div className="space-y-2 px-4 py-4">
            {loading ? (
              <p className="text-xs text-muted">Loading…</p>
            ) : series.length === 0 ? (
              <p className="text-xs text-muted">No series yet — create one from the Create Video flow.</p>
            ) : (
              series.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-panel2 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{item.name}</div>
                    <div className="text-[11px] text-muted">
                      {item.nicheName || 'No niche'} · {item.schedule.frequency === 'DAILY' ? 'Daily' : 'Weekly'} at {item.schedule.timeOfDay}
                    </div>
                  </div>
                  <Badge tone="neutral">{item.language}</Badge>
                </div>
              ))
            )}
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title="Recent videos"
            subtitle="Generated and published videos"
            action={
              <Link
                to="/videos"
                className="-my-1.5 inline-block px-1 py-1.5 text-xs font-semibold text-primary hover:underline"
              >
                Open library
              </Link>
            }
          />
          <div className="space-y-2 px-4 py-4">
            {loading ? (
              <p className="text-xs text-muted">Loading…</p>
            ) : videos.length === 0 ? (
              <p className="text-xs text-muted">No videos yet — your first one is two clicks away.</p>
            ) : (
              videos.map((video) => (
                <div key={video.videoId} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-panel2 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{video.title}</div>
                    <div className="text-[11px] text-muted">
                      {dtShort(video.createdAt)}
                      {video.durationSeconds ? ` · ${mmss(Math.round(video.durationSeconds))}` : ''}
                      {video.publishTargets.length > 0
                        ? ` · ${video.publishTargets.map((t) => PLATFORM_META[t.platform]?.label ?? t.platform).join(', ')}`
                        : ''}
                    </div>
                  </div>
                  <Badge tone={statusTone(video.productionStatus)}>
                    {video.productionStatus.toLowerCase().replace(/_/g, ' ')}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}

/** Home: marketing landing when signed out, creator home when signed in. */
export function LandingScreen() {
  const { isAuthed } = useApp();
  useDocumentTitle(isAuthed ? null : 'Home');
  return isAuthed ? <CreatorHome /> : <PublicLanding />;
}

