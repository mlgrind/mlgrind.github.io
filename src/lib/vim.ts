// Loaded on demand when Vim keys are turned on. The app ships Monaco's bare
// editor API, so register the one extra feature monaco-vim relies on: `o`
// runs editor.action.insertLineAfter.
import 'monaco-editor/features/linesOperations/register';
import type { editor } from 'monaco-editor';
import { initVimMode as init, VimMode } from 'monaco-vim';

type Vim = ReturnType<typeof init>;

// Text versions seen while in normal mode. Monaco splits typing into one undo
// step per word; Vim's `u` takes back the whole insert, so undo and redo step
// until they land on one of these.
const normalVersions = new WeakMap<editor.ITextModel, Set<number>>();

function stepHistory(cm: Vim, direction: 'undo' | 'redo') {
  const model = (cm as unknown as { editor: editor.IStandaloneCodeEditor }).editor.getModel();
  if (!model) return;
  const canStep = () => (direction === 'undo' ? model.canUndo() : model.canRedo());
  while (canStep()) {
    void model[direction]();
    if (normalVersions.get(model)?.has(model.getAlternativeVersionId())) break;
  }
}

VimMode.commands.undo = (cm: Vim) => stepHistory(cm, 'undo');
VimMode.commands.redo = (cm: Vim) => stepHistory(cm, 'redo');
// `=` needs a formatter, and there is none for Python here.
VimMode.prototype.smartIndent = function (this: Vim) {
  this.openNotification('= is not available. Use >> and << to indent.');
};

export function initVimMode(instance: editor.IStandaloneCodeEditor, status: HTMLElement | null) {
  let inserting = false;
  // Registered before Vim's own listener, so it sees the text before each command.
  const keys = instance.onKeyDown(event => {
    // Vim swallows Shift+Enter outside insert mode; keep it running the code.
    if (event.shiftKey && event.browserEvent.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      void instance.getAction('run-tests')?.run();
      return;
    }
    const model = instance.getModel();
    if (inserting || !model) return;
    const versions = normalVersions.get(model) ?? new Set<number>();
    normalVersions.set(model, versions.add(model.getAlternativeVersionId()));
  });
  const vim = init(instance, status);
  vim.on('vim-mode-change', ({ mode }: { mode: string }) => {
    inserting = mode === 'insert' || mode === 'replace';
  });
  // Otherwise "<Esc>" lingers in the pending-keys display after leaving insert mode.
  vim.on('vim-keypress', (key: string) => {
    if (key === '<Esc>') vim.dispatch('vim-command-done');
  });
  return {
    dispose() {
      keys.dispose();
      vim.dispose();
    },
  };
}
