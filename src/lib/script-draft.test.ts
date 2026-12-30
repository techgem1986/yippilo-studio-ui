import { afterEach, describe, expect, it } from 'vitest';
import { clearScriptDraft, readScriptDraft, writeScriptDraft } from './script-draft';

afterEach(() => sessionStorage.clear());

describe('script drafts (FLOW-004)', () => {
  it('keeps an unsaved edit keyed by script id and version', () => {
    writeScriptDraft('scr-1:2', '[HOOK] edited');
    expect(readScriptDraft('scr-1:2')).toBe('[HOOK] edited');
    expect(readScriptDraft('scr-1:3')).toBeUndefined();

    clearScriptDraft('scr-1:2');
    expect(readScriptDraft('scr-1:2')).toBeUndefined();
  });
});
