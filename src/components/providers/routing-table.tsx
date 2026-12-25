import api from '@/api/client';
import { Panel, PanelHeader, Select } from '@/components/ui';
import { TASK_LABELS } from '@/data/types';
import type { TaskMapping } from '@/data/types';
import { useApp } from '@/store/app-context';

export function RoutingTable() {
  const { db, act } = useApp();

  return (
    <Panel>
      <PanelHeader
        title="Model routing"
        subtitle="PUT /models/task-mapping · capability check happens before every generation (§5.4)"
      />
      <div className="overflow-x-auto">
        <table className="table-base">
          <thead>
            <tr>
              <th>Task</th>
              <th>Primary model</th>
              <th>Fallback</th>
              <th className="w-24">Timeout</th>
              <th className="w-20">Retries</th>
            </tr>
          </thead>
          <tbody>
            {db.taskMappings.map((mapping) => (
              <MappingRow key={mapping.task} mapping={mapping} onChange={(modelId, fallbackModelId) =>
                act('mapping', () => api.models.setTaskMapping(mapping.task, modelId, fallbackModelId))
              } />
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function MappingRow({
  mapping,
  onChange,
}: {
  mapping: TaskMapping;
  onChange: (modelId: string | null, fallbackModelId?: string | null) => void;
}) {
  const { db } = useApp();
  const candidates = db.models.filter((m) => {
    const capabilityForTask: Record<string, string> = {
      TOPIC_IDEATION: 'TEXT',
      SCRIPT_GENERATION: 'TEXT',
      IMAGE_GENERATION: 'IMAGE',
      VIDEO_GENERATION: 'VIDEO',
      VOICE_GENERATION: 'SPEECH',
      SPEECH_TO_TEXT: 'TRANSCRIBE',
      MUSIC_GENERATION: 'MUSIC',
    };
    return m.capabilities.includes(capabilityForTask[mapping.task] as never) && m.enabled;
  });

  return (
    <tr className="hover:bg-panel2/50">
      <td>
        <div className="text-xs font-medium">{TASK_LABELS[mapping.task]}</div>
        <div className="text-[10px] text-muted">{mapping.task}</div>
      </td>
      <td>
        <Select
          className="h-8 text-xs"
          value={mapping.modelId ?? ''}
          onChange={(e) => onChange(e.target.value || null)}
        >
          <option value="">— unset —</option>
          {candidates.map((m) => (
            <option key={m.id} value={m.id}>
              {m.displayName} · {db.providers.find((p) => p.id === m.providerId)?.providerName}
            </option>
          ))}
        </Select>
      </td>
      <td>
        <Select
          className="h-8 text-xs"
          value={mapping.fallbackModelId ?? ''}
          onChange={(e) => onChange(mapping.modelId, e.target.value || null)}
        >
          <option value="">No fallback (never silently switch)</option>
          {candidates
            .filter((m) => m.id !== mapping.modelId)
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
              </option>
            ))}
        </Select>
      </td>
      <td className="text-xs text-muted">{mapping.timeoutSeconds}s</td>
      <td className="text-xs text-muted">{mapping.maxRetries}</td>
    </tr>
  );
}
