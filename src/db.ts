import Dexie, { type EntityTable } from 'dexie';

/** BCP-47 language code. Japanese first; others can be added later. */
export type Lang = 'ja' | 'zh-CN' | 'en' | (string & {});

export const LANGS: { code: Lang; label: string }[] = [
  { code: 'ja', label: '日本語 (Japanese)' },
  { code: 'zh-CN', label: '中文 (Chinese)' },
  { code: 'en', label: 'English' },
];

export interface Passage {
  id: number;
  title: string;
  lang: Lang;
  /** The reference text, one sentence/line per entry. */
  lines: string[];
  /** What the user has typed for each line (same length as `lines`). */
  typed: string[];
  createdAt: number;
  updatedAt: number;
}

export type VocabStatus = 'new' | 'learning' | 'known';

export const STATUSES: { code: VocabStatus; label: string }[] = [
  { code: 'new', label: 'New' },
  { code: 'learning', label: 'Learning' },
  { code: 'known', label: 'Known' },
];

/** One entry per (lang, word): marked once, underlined in every passage. */
export interface Vocab {
  id: number;
  lang: Lang;
  word: string;
  /** Furigana / pinyin / IPA. */
  reading: string;
  meaning: string;
  note: string;
  status: VocabStatus;
  /** Timestamps of every time the user said "I forgot this". */
  forgotLog: number[];
  /** Passage where the word was first marked. */
  sourcePassageId?: number;
  createdAt: number;
  updatedAt: number;
}

export type Verdict = 'unchecked' | 'right' | 'wrong';

/** A practice sentence the user wrote for a vocab word. */
export interface Sentence {
  id: number;
  vocabId: number;
  text: string;
  /** Set by the user after checking (e.g. with AI). */
  verdict: Verdict;
  /** Pasted AI answer or the user's own correction. */
  feedback: string;
  createdAt: number;
  updatedAt: number;
}

export const db = new Dexie('typenlearn') as Dexie & {
  passages: EntityTable<Passage, 'id'>;
  vocab: EntityTable<Vocab, 'id'>;
  sentences: EntityTable<Sentence, 'id'>;
};

db.version(1).stores({
  passages: '++id, lang, createdAt, updatedAt',
});

db.version(2).stores({
  passages: '++id, lang, createdAt, updatedAt',
  vocab: '++id, &[lang+word], lang, status, updatedAt',
  sentences: '++id, vocabId, createdAt',
});

/** Delete a vocab word together with its practice sentences. */
export async function deleteVocab(id: number) {
  await db.transaction('rw', db.vocab, db.sentences, async () => {
    await db.sentences.where('vocabId').equals(id).delete();
    await db.vocab.delete(id);
  });
}
