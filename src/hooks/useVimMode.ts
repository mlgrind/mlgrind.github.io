import { useCallback, useState } from 'react';
import { readStorage, writeStorage } from '../lib/storage';

const STORAGE_KEY = 'ml-grind-vim-mode';

/** Whether the code editor uses Vim keys. Off by default, remembered per browser. */
export function useVimMode() {
  const [vimMode, setVimMode] = useState(() => readStorage(STORAGE_KEY) === 'true');
  const toggleVimMode = useCallback(() => {
    setVimMode(on => {
      writeStorage(STORAGE_KEY, String(!on));
      return !on;
    });
  }, []);
  return { vimMode, toggleVimMode };
}
