import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, LANGS, type Lang, type Passage } from '../db';
import { go } from '../lib/router';
import { splitLines, splitSentences } from '../lib/text';

export function NewPassage() {
  return <PassageEditor />;
}

export function EditPassage({ id }: { id: number }) {
  const passage = useLiveQuery(async () => (await db.passages.get(id)) ?? null, [id]);
  if (passage === undefined) return <p className="muted">Loading…</p>;
  if (passage === null) return <p>Passage not found.</p>;
  return <PassageEditor passage={passage} />;
}

/**
 * Keep typing progress for lines whose text didn't change.
 * Each old line can be reused once, so duplicated lines map in order.
 */
function remapTyped(oldLines: string[], oldTyped: string[], newLines: string[]): string[] {
  const used = new Set<number>();
  return newLines.map((line) => {
    const i = oldLines.findIndex((l, k) => l === line && !used.has(k));
    if (i === -1) return '';
    used.add(i);
    return oldTyped[i] ?? '';
  });
}

function PassageEditor({ passage }: { passage?: Passage }) {
  const [title, setTitle] = useState(passage?.title ?? '');
  const [lang, setLang] = useState<Lang>(passage?.lang ?? 'ja');
  const [text, setText] = useState(passage?.lines.join('\n') ?? '');

  const lines = splitLines(text);

  const save = async () => {
    if (lines.length === 0) return;
    const now = Date.now();
    const fallbackTitle = title.trim() || lines[0].slice(0, 20);
    if (passage) {
      // Re-read so we don't lose typing saved just before opening the editor.
      const current = (await db.passages.get(passage.id)) ?? passage;
      await db.passages.update(passage.id, {
        title: fallbackTitle,
        lang,
        lines,
        typed: remapTyped(current.lines, current.typed, lines),
        updatedAt: now,
      });
      go(`/p/${passage.id}`);
    } else {
      const id = await db.passages.add({
        title: fallbackTitle,
        lang,
        lines,
        typed: lines.map(() => ''),
        createdAt: now,
        updatedAt: now,
      });
      go(`/p/${id}`);
    }
  };

  return (
    <section>
      <h1>{passage ? 'Edit passage' : 'New passage'}</h1>

      <div className="row wrap">
        <label className="field grow">
          <span>Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. 吾輩は猫である 第一章" />
        </label>
        <label className="field">
          <span>Language</span>
          <select value={lang} onChange={(e) => setLang(e.target.value)}>
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="field">
        <span>Text: one line = one typing line. Edit line breaks freely to merge or split.</span>
        <textarea
          lang={lang}
          className="source"
          rows={14}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste a paragraph or chapter here…"
        />
      </label>
      {passage && (
        <p className="muted small">Lines you don't change keep what you've already typed. Edited lines start empty.</p>
      )}

      <div className="row wrap">
        <button className="btn" onClick={() => setText(splitSentences(text).join('\n'))} disabled={!text.trim()}>
          Split into sentences (。！？)
        </button>
        <span className="muted grow">{lines.length} lines</span>
        <a className="btn ghost" href={passage ? `#/p/${passage.id}` : '#/'}>
          Cancel
        </a>
        <button className="btn primary" onClick={save} disabled={lines.length === 0}>
          {passage ? 'Save changes' : 'Save & start typing'}
        </button>
      </div>
    </section>
  );
}
