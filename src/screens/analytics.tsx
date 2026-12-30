import { Eye, Heart, PlayCircle, Timer } from 'lucide-react';
import { LineChart, Ring } from '@/components/charts';
import { Badge, Panel, PanelHeader, StatTile, type Tone } from '@/components/ui';
import { PLATFORM_LABELS } from '@/data/labels';
import type { Platform } from '@/data/types';
import { compact, dayShort, num } from '@/lib/format';
import { useApp } from '@/store/app-context';

const PLATFORM_TONE: Record<Platform, Tone> = { YOUTUBE: 'danger', FACEBOOK: 'primary', INSTAGRAM: 'violet' };
const PLATFORM_COLOR: Record<Platform, string> = { YOUTUBE: '#ff4d4d', FACEBOOK: '#3b82f6', INSTAGRAM: '#e1306c' };

export function AnalyticsScreen() {
  const { db } = useApp();
  const a = db.analytics;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Analytics</h1>
        <p className="mt-1 text-xs text-muted">Numbers from YouTube, Facebook and Instagram.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Total views" value={compact(a.totalViews)} icon={<Eye className="h-4 w-4" />} tone="primary" />
        <StatTile label="Watch time" value={`${compact(a.totalWatchTimeMinutes)} min`} icon={<Timer className="h-4 w-4" />} tone="violet" />
        <StatTile label="Published posts" value={a.publishedPosts.length} icon={<PlayCircle className="h-4 w-4" />} tone="success" />
        <StatTile label="Publish success" value={`${Math.round(a.publishSuccessRate * 100)}%`} icon={<Heart className="h-4 w-4" />} tone="warning" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Panel>
          <PanelHeader title="Content throughput" subtitle="Renders vs publishes by day" action={<Badge tone="success">On track</Badge>} />
          <div className="px-3 pb-3 pt-2">
            <LineChart
              data={a.videoPerformance}
              series={[
                { key: 'renders', label: 'Renders', color: 'hsl(var(--primary))' },
                { key: 'publishes', label: 'Publishes', color: 'hsl(var(--violet))' },
              ]}
              height={230}
            />
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel>
            <PanelHeader title="Audience growth" subtitle="Followers per platform" />
            <div className="space-y-3 px-4 py-4">
              {a.audienceGrowth.map((g) => (
                <div key={g.platform}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium">{PLATFORM_LABELS[g.platform]}</span>
                    <span className="text-muted">
                      {num(g.followers)} <span className="text-success">+{num(g.delta)}</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-line/60">
                    <div className="h-full rounded-full" style={{ width: `${Math.min(100, (g.followers / 20000) * 100)}%`, background: PLATFORM_COLOR[g.platform] }} />
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Publish reliability" subtitle="Successful uploads vs attempts" />
            <div className="flex items-center gap-5 px-4 py-4">
              <Ring value={a.publishSuccessRate} />              <div className="text-[11px] leading-relaxed text-muted">
                {db.publishingJobs.filter((j) => j.status === 'FAILED').length} failed posts need attention — we check the platform before trying
                again, so nothing is posted twice.
              </div>
            </div>
          </Panel>
        </div>
      </div>

      <Panel className="overflow-hidden">
        <PanelHeader title="Published posts" subtitle="Every post we published, with its numbers." />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Title</th>
                <th>Platform</th>
                <th>External ID</th>
                <th className="text-right">Views</th>
                <th className="text-right">Likes</th>
                <th className="text-right">Comments</th>
                <th>Published</th>
              </tr>
            </thead>
            <tbody>
              {a.publishedPosts.map((post) => (
                <tr key={post.id} className="hover:bg-panel2/50">
                  <td className="max-w-[280px] truncate font-medium">{post.title}</td>
                  <td>
                    <Badge tone={PLATFORM_TONE[post.platform]}>{PLATFORM_LABELS[post.platform]}</Badge>
                  </td>
                  <td className="font-mono text-[11px] text-muted">{post.externalPostId}</td>
                  <td className="text-right">{num(post.views)}</td>
                  <td className="text-right">{num(post.likes)}</td>
                  <td className="text-right">{num(post.comments)}</td>
                  <td className="text-[11px] text-muted">{dayShort(post.publishedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
