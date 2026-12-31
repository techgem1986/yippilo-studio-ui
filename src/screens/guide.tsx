import { BookOpen, CalendarClock, ListChecks, PlayCircle, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Panel, PanelHeader, buttonClass } from '@/components/ui';

interface GuideStep {
  title: string;
  body: string;
}

interface Guide {
  id: string;
  title: string;
  summary: string;
  icon: typeof PlayCircle;
  /** Optional tutorial video once recorded (served from /guide-videos/<file>.mp4). */
  videoSrc?: string;
  steps: GuideStep[];
  cta: { label: string; to: string };
}

const GUIDES: Guide[] = [
  {
    id: 'one-time-video',
    title: 'Create and publish a one-time video',
    summary: 'Make one video now and post it to your connected accounts immediately.',
    icon: Sparkles,
    videoSrc: '/guide-videos/one-time-video.mp4',
    steps: [
      { title: 'Open Create Video', body: 'From the left menu choose Create Video (or the button on the home page).' },
      { title: 'Pick niche, voice and style', body: 'Choose a niche (required), then a language and voice. Pick a background music track if you want one, plus an art style, caption style and — optionally — effects.' },
      { title: 'Select your accounts', body: 'Tick one or more connected social accounts. If none are connected yet, use the Connect YouTube, Facebook or Instagram buttons right there, or connect accounts later in Settings.' },
      { title: 'Choose “Publish now”', body: 'On the last step switch to Publish now. Series name and schedule are hidden for one-time videos.' },
      { title: 'Generate and publish', body: 'Yippilo writes the script, creates the video, adds captions and publishes it. A caption, title and hashtags are generated for every account. Follow the result in Video Library.' },
    ],
    cta: { label: 'Create a video', to: '/journey' },
  },
  {
    id: 'series',
    title: 'Create a series that posts on a schedule',
    summary: 'Save a series once and let Yippilo generate and publish new videos automatically.',
    icon: CalendarClock,
    videoSrc: '/guide-videos/series.mp4',
    steps: [
      { title: 'Open Create Video', body: 'Start the same guided flow: niche, voice and language, music, art style, caption style, effects and accounts.' },
      { title: 'Choose “Schedule”', body: 'On the last step switch to Schedule, give the series a name, choose the video length, a publish time and how often — every day or specific weekdays.' },
      { title: 'Save the series', body: 'The series appears under Series with its schedule and next run.' },
      { title: 'Edit whenever you need', body: 'Use Edit on the Series page to change the name, length, style or publish schedule, or use Delete to stop it.' },
      { title: 'Watch it in Video Library', body: 'Each generated video appears in Video Library with the accounts it was published to, its status and any failure reason.' },
    ],
    cta: { label: 'Open Create Video', to: '/journey' },
  },
];

/** Guide: how-to tutorials for the two main creator flows (one-time video and scheduled series). */
export function GuideScreen() {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Guide</h1>
          <p className="mt-1 text-xs text-muted">
            Short walkthroughs for creating a one-time video and for building a series that posts on its own.
          </p>
        </div>
        <Link to="/journey" className={buttonClass('primary', 'sm')}>
          <Sparkles className="h-4 w-4" /> Create Video
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {GUIDES.map((guide) => (
          <Panel key={guide.id}>
            <PanelHeader
              title={
                <span className="flex items-center gap-2">
                  <guide.icon className="h-4 w-4 text-primary" /> {guide.title}
                </span>
              }
              subtitle={guide.summary}
              action={<Badge tone="neutral">Tutorial</Badge>}
            />
            <div className="space-y-4 px-4 py-4">
              {guide.videoSrc ? (
                <video controls preload="metadata" className="w-full max-w-full rounded-xl border border-line">
                  <source src={guide.videoSrc} type="video/mp4" />
                </video>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-dashed border-line bg-panel2 px-3 py-2.5 text-[11px] text-muted">
                  <PlayCircle className="h-4 w-4" />
                  Video tutorial recording is in progress — follow the written steps below in the meantime.
                </div>
              )}
              <ol className="space-y-3">
                {guide.steps.map((step, index) => (
                  <li key={step.title} className="flex gap-3">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold">{step.title}</div>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="flex items-center justify-between">
                <Link to={guide.cta.to} className={buttonClass('primary', 'sm')}>
                  <ListChecks className="h-4 w-4" /> {guide.cta.label}
                </Link>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                  <BookOpen className="h-3.5 w-3.5" /> Written walkthrough
                </span>
              </div>
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
