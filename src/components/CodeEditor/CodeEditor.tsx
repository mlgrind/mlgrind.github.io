import Editor, { OnMount } from '@monaco-editor/react';
import { useCallback, useRef, useEffect, useState } from 'react';
import type { editor } from 'monaco-editor';
import { useVimMode } from '../../hooks/useVimMode';

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  height?: string;
  onRun?: () => void;
  darkMode?: boolean;
}

export default function CodeEditor({ value, onChange, height = '400px', onRun, darkMode }: CodeEditorProps) {
  const [editorReady, setEditorReady] = useState(false);
  const [editorError, setEditorError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    import('../../lib/monaco').then(() => { if (!cancelled) setEditorReady(true); })
      .catch(() => { if (!cancelled) setEditorError(true); });
    return () => { cancelled = true; };
  }, []);
  const [editorInstance, setEditorInstance] = useState<editor.IStandaloneCodeEditor | null>(null);
  const { vimMode, toggleVimMode } = useVimMode();
  const [vimError, setVimError] = useState(false);
  const vimStatusRef = useRef<HTMLDivElement>(null);
  const onRunRef = useRef(onRun);

  useEffect(() => {
    onRunRef.current = onRun;
  }, [onRun]);

  const handleChange = useCallback((newValue: string | undefined) => {
    onChange(newValue || '');
  }, [onChange]);

  const handleEditorMount: OnMount = useCallback((editor, monaco) => {
    setEditorInstance(editor);

    editor.addAction({
      id: 'run-tests',
      label: 'Run',
      keybindings: [monaco.KeyMod.Shift | monaco.KeyCode.Enter],
      run: () => {
        if (onRunRef.current) {
          onRunRef.current();
        }
      },
    });
  }, []);

  // Vim keys are a separate download, fetched only when the mode is on.
  useEffect(() => {
    if (!vimMode || !editorInstance) return;
    let cancelled = false;
    let vim: { dispose: () => void } | undefined;
    setVimError(false);
    import('../../lib/vim').then(({ initVimMode }) => {
      if (cancelled) return;
      vim = initVimMode(editorInstance, vimStatusRef.current);
      editorInstance.focus();
    }).catch(() => { if (!cancelled) setVimError(true); });
    return () => {
      cancelled = true;
      vim?.dispose();
    };
  }, [vimMode, editorInstance]);

  const theme = darkMode ? 'vs-dark' : 'light';

  if (!editorReady) return <div role="status" className="p-4 text-gray-500 dark:text-dark-200">{editorError ? 'The editor could not load. Refresh to retry; your saved code is preserved.' : 'Loading editor…'}</div>;

  return (
    <div className="h-full flex flex-col border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden shadow-sm">
      <div className="flex-1 min-h-0">
        <Editor
          height={height}
          defaultLanguage="python"
          theme={theme}
          value={value}
          onChange={handleChange}
          onMount={handleEditorMount}
          options={{
            editContext: false,
            minimap: { enabled: false },
            fontSize: 14,
            lineNumbers: 'on',
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 4,
            wordWrap: 'on',
            padding: { top: 16, bottom: 16 },
            scrollbar: {
              verticalScrollbarSize: 8,
              horizontalScrollbarSize: 8,
            },
          }}
        />
      </div>
      {/* Hidden on phones, where there is no Esc key, unless Vim is already on. */}
      <div className={`${vimMode ? 'flex' : 'hidden sm:flex'} shrink-0 items-center gap-3 px-3 py-1 border-t border-gray-200 dark:border-dark-500 bg-gray-50 dark:bg-dark-900 text-xs text-gray-600 dark:text-dark-200`}>
        <div ref={vimStatusRef} className="vim-status flex-1 min-w-0 font-mono" />
        {vimMode && vimError && <span role="alert">Vim keys could not load. Turn Vim off and on to retry.</span>}
        <button
          type="button"
          onClick={toggleVimMode}
          aria-pressed={vimMode}
          title={vimMode ? 'Switch back to standard keys' : 'Use Vim keys in the editor'}
          className={`ml-auto shrink-0 px-2 py-0.5 rounded border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
            vimMode
              ? 'border-primary-400 text-primary-700 dark:text-primary-200'
              : 'border-gray-300 dark:border-dark-500 hover:text-gray-900 dark:hover:text-dark-100'
          }`}
        >
          Vim: {vimMode ? 'on' : 'off'}
        </button>
      </div>
    </div>
  );
}
