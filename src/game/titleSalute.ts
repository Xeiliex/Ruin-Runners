// Presentation-only input recognizer. Keep this out of the gameplay input stream.
const RHYTHM = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft',
  'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA', 'Enter'] as const;
const MAX_GAP_MS = 3000;

export const TITLE_SALUTE_EVENT = 'rr:title-salute';

export function createTitleSalute() {
  let prefix: string[] = [];
  let lastAt = -Infinity;

  const reset = () => {
    prefix = [];
    lastAt = -Infinity;
  };

  return {
    reset,
    press(code: string, now: number): { matched: boolean; complete: boolean } {
      if (now - lastAt > MAX_GAP_MS || now < lastAt) reset();
      lastAt = now;
      prefix.push(code);
      // Retain the longest valid suffix so an extra opening Up can restart the rhythm.
      while (prefix.length && !prefix.every((key, i) => key === RHYTHM[i])) {
        prefix.shift();
      }
      const matched = prefix.length > 0;
      const complete = prefix.length === RHYTHM.length;
      if (complete) reset();
      return { matched, complete };
    },
  };
}

export const TITLE_PAD_KEYS: Readonly<Record<number, string>> = {
  12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight',
  1: 'KeyB', 0: 'KeyA', 9: 'Enter',
};
