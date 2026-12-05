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

export const db = new Dexie('typenlearn') as Dexie & {
  passages: EntityTable<Passage, 'id'>;
};

db.version(1).stores({
  passages: '++id, lang, createdAt, updatedAt',
});
