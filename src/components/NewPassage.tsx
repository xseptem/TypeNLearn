import { useState } from 'react';
import { db, LANGS, type Lang } from '../db';
import { go } from '../lib/router';
import { splitLines, splitSentences } from '../lib/text';

export function NewPassage() {
  const [title, setTitle] = useState('');
  const [lang, setLang] = useState<Lang>('ja');
  const [text, setText] = useState('');

  const lines = splitLines(text);

  const save = async () => {
    if (lines.length === 0) return;
    const now = Date.now();
    const id = await db.passages.add({
      title: title.trim() || lines[0].slice(0, 20),
      lang,
      lines,
      typed: lines.map(() => ''),
      createdAt: now,
      updatedAt: now,
    });
    go(`/p/${id}`);
  };

  return (
    <section>
      <h1>New passage</h1>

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

      <div className="row wrap">
        <button className="btn" onClick={() => setText(splitSentences(text).join('\n'))} disabled={!text.trim()}>
          Split into sentences (。！？)
        </button>
        <span className="muted grow">{lines.length} lines</span>
        <a className="btn ghost" href="#/">
          Cancel
        </a>
        <button className="btn primary" onClick={save} disabled={lines.length === 0}>
          Save &amp; start typing
        </button>
      </div>
    </section>
  );
}
