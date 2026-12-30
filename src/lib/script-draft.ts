/**
 * Per-script draft storage so an edited-but-unsaved script survives navigation instead of being
 * silently discarded (FLOW-004). Keys are `${scriptId}:${version}`, so publishing a new version
 * starts from a clean slate.
 */
const KEY = 'yippilo-studio-ui.script-drafts';

function readAll(): Record<string, string> {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeAll(map: Record<string, string>) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(map));
  } catch {
    /* storage full or unavailable — the draft simply is not persisted */
  }
}

export function readScriptDraft(key: string): string | undefined {
  return readAll()[key];
}

export function writeScriptDraft(key: string, text: string) {
  const all = readAll();
  all[key] = text;
  writeAll(all);
}

export function clearScriptDraft(key: string) {
  const all = readAll();
  delete all[key];
  writeAll(all);
}
