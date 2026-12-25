import { History, Scissors } from 'lucide-react';
import { Badge, Panel, PanelHeader } from '@/components/ui';
import type { Script } from '@/data/types';
import { hoursMinutes, relative } from '@/lib/format';

export function ScriptSide({ script }: { script: Script }) {
  return (
    <div className="space-y-5">
      <Panel>
        <PanelHeader title="Scene breakdown" subtitle="Derived from the script · drives the video manifest" action={<Scissors className="h-4 w-4 text-muted" />} />
        <div className="max-h-[420px] space-y-2 overflow-y-auto px-3 py-3">
          {script.scenes.map((scene) => (
            <div key={scene.id} className="rounded-lg border border-line bg-panel2 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold">Scene {scene.index}</span>
                <Badge tone="neutral">{scene.durationSeconds}s</Badge>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed">{scene.narration}</p>
              <p className="mt-1.5 text-[10px] leading-relaxed text-muted">
                <span className="font-semibold uppercase tracking-wide">visual</span> · {scene.visualPrompt}
              </p>
            </div>
          ))}
          {script.scenes.length === 0 ? <div className="px-2 py-6 text-center text-xs text-muted">Add [SCENE n] blocks to generate the breakdown.</div> : null}
        </div>
      </Panel>

      <Panel>
        <PanelHeader
          title="Version history"
          subtitle={`current v${script.version}`}
          action={<History className="h-4 w-4 text-muted" />}
        />
        <div className="space-y-2 px-3 py-3">
          {[...script.versions].reverse().map((version) => (
            <div key={version.id} className="rounded-lg border border-line bg-panel2 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold">v{version.version}</span>
                <span className="text-[10px] text-muted">{relative(version.createdAt)}</span>
              </div>
              <div className="mt-1 text-[11px] text-muted">{version.note}</div>
              <div className="mt-1 text-[10px] text-muted">
                {version.wordCount} words · {hoursMinutes(version.estimatedDurationSeconds)} narration
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
