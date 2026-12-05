import type { Lang, Vocab } from '../db';
import { chars } from './text';

export interface VocabMatch {
  /** Character indices (as in `chars()`), end exclusive. */
  start: number;
  end: number;
  vocab: Vocab;
}

/** Map first character → words starting with it, longest first. Build once per vocab list. */
export type VocabIndex = Map<string, { cs: string[]; vocab: Vocab }[]>;

export function buildVocabIndex(vocab: Vocab[]): VocabIndex {
  const index: VocabIndex = new Map();
  for (const v of vocab) {
    const cs = chars(v.word);
    if (cs.length === 0) continue;
    const list = index.get(cs[0]) ?? [];
    list.push({ cs, vocab: v });
    index.set(cs[0], list);
  }
  for (const list of index.values()) list.sort((a, b) => b.cs.length - a.cs.length);
  return index;
}

/** Find vocab words in a line. Longest match wins; matches never overlap. */
export function findVocab(lineChars: string[], index: VocabIndex): VocabMatch[] {
  const out: VocabMatch[] = [];
  let i = 0;
  while (i < lineChars.length) {
    const hit = index
      .get(lineChars[i])
      ?.find(({ cs }) => cs.every((c, k) => lineChars[i + k] === c));
    if (hit) {
      out.push({ start: i, end: i + hit.cs.length, vocab: hit.vocab });
      i += hit.cs.length;
    } else {
      i++;
    }
  }
  return out;
}

const SPEECH_LANG: Record<string, string> = { ja: 'ja-JP', 'zh-CN': 'zh-CN', en: 'en-US' };

/** Read text aloud with the browser's built-in voice for that language. */
export function speak(text: string, lang: Lang) {
  if (!('speechSynthesis' in window) || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = SPEECH_LANG[lang] ?? lang;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-') === u.lang);
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}

/** Kana reading is pronounced reliably; kanji alone can be misread by TTS. */
export const speakVocab = (v: Pick<Vocab, 'word' | 'reading' | 'lang'>) =>
  speak(v.lang === 'ja' && v.reading ? v.reading : v.word, v.lang);

export function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}
