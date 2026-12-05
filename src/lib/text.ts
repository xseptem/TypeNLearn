/** Normalize so visually identical text compares equal (e.g. composed vs decomposed が). */
export const norm = (s: string) => s.normalize('NFC');

/** Split into real characters (handles rare kanji stored as surrogate pairs). */
export const chars = (s: string) => Array.from(norm(s));

// A sentence = text up to and including 。！？!? plus any closing quotes/brackets after it.
const SENTENCE = /[^。！？!?]+(?:[。！？!?]+[」』）)"”’]*)?|[。！？!?]+[」』）)"”’]*/g;

/** Split pasted text into one sentence per line. Existing line breaks are kept. */
export function splitSentences(text: string): string[] {
  return norm(text)
    .split(/\r?\n/)
    .flatMap((line) => line.match(SENTENCE) ?? [])
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Split text on line breaks only (used when saving the edited textarea). */
export function splitLines(text: string): string[] {
  return norm(text)
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export type CharState = 'correct' | 'wrong' | 'pending';

export interface LineResult {
  states: CharState[];
  correct: number;
  wrong: number;
  /** Characters typed beyond the end of the target. */
  extra: number;
  /** Typed at least as many characters as the target has. */
  finished: boolean;
  /** Finished with every character correct and nothing extra. */
  perfect: boolean;
}

/** Strict, character-by-character comparison. */
export function compareLine(target: string, typed: string): LineResult {
  const t = chars(target);
  const u = chars(typed);
  const states: CharState[] = t.map((c, i) =>
    i >= u.length ? 'pending' : u[i] === c ? 'correct' : 'wrong',
  );
  const correct = states.filter((s) => s === 'correct').length;
  const wrong = states.filter((s) => s === 'wrong').length;
  const extra = Math.max(0, u.length - t.length);
  const finished = u.length >= t.length;
  return { states, correct, wrong, extra, finished, perfect: finished && wrong === 0 && extra === 0 };
}
