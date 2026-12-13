import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { ExtendScriptSnippets } from '../src/api/extendscript.js';
import { createSelectionTools } from '../src/tools/selection-tools.js';
import { runSnippet } from '../src/tools/atomic-shared.js';
import type { PhotoshopConnection } from '../src/platform/connection.js';

vi.mock('../src/tools/atomic-shared.js', async (original) => ({
  ...(await original<typeof import('../src/tools/atomic-shared.js')>()),
  runSnippet: vi.fn(),
}));

describe('pixel mask operations', () => {
  // 模拟 Photoshop 已执行命令但蒙版仍存在，以及无蒙版时的保护逻辑。
  it.each([false, true])('targets only the pixel mask, apply=%s', (apply) => {
    const script = apply
      ? ExtendScriptSnippets.applyLayerMask()
      : ExtendScriptSnippets.deleteLayerMask();
    const getBoolean = vi.fn(() => false);
    const putEnumerated = vi.fn();
    const putBoolean = vi.fn();
    const executeAction = vi.fn();
    const execute = () =>
      runInNewContext('(function(){' + script + '})()', {
        app: { documents: [{}], charIDToTypeID: String, stringIDToTypeID: String },
        ActionReference: class {
          putEnumerated = putEnumerated;
        },
        ActionDescriptor: class {
          putReference() {}
          putBoolean = putBoolean;
        },
        DialogModes: { NO: 0 },
        executeAction,
        executeActionGet: () => ({ getBoolean }),
      });
    expect(execute).toThrow(/no pixel mask/);
    expect(executeAction).not.toHaveBeenCalled();
    getBoolean.mockReturnValueOnce(true).mockReturnValueOnce(true);
    expect(execute).toThrow(/still present/);
    getBoolean.mockReturnValueOnce(true);
    expect(execute()).toEqual(apply ? { maskApplied: true } : { maskDeleted: true });
    expect(getBoolean).toHaveBeenCalledWith('hasUserMask');
    expect(putEnumerated).toHaveBeenCalledWith('Chnl', 'Chnl', 'Msk ');
    expect(putBoolean).toHaveBeenCalledWith('Aply', apply);
  });

  it.each([
    ['create', 'maskCreated'],
    ['delete', 'maskDeleted'],
    ['apply', 'maskApplied'],
  ])('requires explicit confirmation for %s', async (action, key) => {
    const tools = createSelectionTools({} as PhotoshopConnection);
    const tool = tools.find((t) => t.tool.name === 'photoshop_' + action + '_layer_mask')!;
    for (const value of [null, {}, { [key]: false }, { ok: false, [key]: true }]) {
      vi.mocked(runSnippet).mockResolvedValueOnce(value);
      expect((await tool.handler({})).isError).toBe(true);
    }
    vi.mocked(runSnippet).mockResolvedValueOnce({ [key]: true });
    expect((await tool.handler({})).isError).toBeFalsy();
  });
});
