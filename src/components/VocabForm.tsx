import { useState, type KeyboardEvent } from 'react';
import { db, type Lang, type Vocab } from '../db';
import { norm } from '../lib/text';

/** Where the word sits in a line, so its edges can be nudged one character at a time. */
export interface WordContext {
  chars: string[];
  start: number;
  /** Exclusive. */
  end: number;
}

interface Props {
  lang: Lang;
  /** Existing vocab (edit) or just a word (new). */
  initial: Partial<Vocab> & { word: string };
  /** The line the word came from. When given, the word is taken from it and its edges can be adjusted. */
  context?: WordContext;
  sourcePassageId?: number;
  onSaved: (id: number) => void;
  onCancel: () => void;
}

export function VocabForm({ lang, initial, context, sourcePassageId, onSaved, onCancel }: Props) {
  const [span, setSpan] = useState(context ? { start: context.start, end: context.end } : null);
  const [word, setWord] = useState(context ? context.chars.slice(context.start, context.end).join('') : initial.word);
  const moveEdge = (start: number, end: number) => {
    if (!context || start < 0 || end > context.chars.length || end <= start) return;
    setSpan({ start, end });
    setWord(context.chars.slice(start, end).join(''));
  };
  const [reading, setReading] = useState(initial.reading ?? '');
  const [meaning, setMeaning] = useState(initial.meaning ?? '');
  const [note, setNote] = useState(initial.note ?? '');
  const [error, setError] = useState('');
  const isEdit = initial.id !== undefined;

  const save = async () => {
    const w = norm(word.trim());
    if (!w) return setError('Word is empty.');
    const fields = { word: w, reading: reading.trim(), meaning: meaning.trim(), note: note.trim(), updatedAt: Date.now() };
    try {
      if (isEdit) {
        await db.vocab.update(initial.id!, fields);
        onSaved(initial.id!);
      } else {
        const id = await db.vocab.add({
          ...fields,
          lang,
          status: 'new',
          forgotLog: [],
          sourcePassageId,
          createdAt: Date.now(),
        });
        onSaved(id);
      }
    } catch (e) {
      setError(e instanceof Error && e.name === 'ConstraintError' ? `「${w}」 is already in your vocab list.` : String(e));
    }
  };

  // Enter saves, Escape cancels; but never while the IME is converting.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
      e.preventDefault();
      save();
    }
  };

  return (
    <div className="vocab-form" onKeyDown={onKeyDown}>
      <label className="field">
        <span>Word</span>
        <input
          lang={lang}
          value={word}
          onChange={(e) => {
            setWord(e.target.value);
            setSpan(null); // typed by hand: no longer tied to the line
          }}
        />
      </label>
      {context && span && <EdgeAdjuster context={context} span={span} lang={lang} move={moveEdge} />}
      <label className="field">
        <span>Reading</span>
        <input lang={lang} value={reading} onChange={(e) => setReading(e.target.value)} placeholder="ねこ" autoFocus />
      </label>
      <label className="field">
        <span>Meaning</span>
        <input value={meaning} onChange={(e) => setMeaning(e.target.value)} placeholder="cat" />
      </label>
      <label className="field">
        <span>Note (optional)</span>
        <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {error && <p className="error small">{error}</p>}
      <div className="row end">
        <button className="btn ghost" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn primary" onClick={save}>
          {isEdit ? 'Save' : 'Add word'}
        </button>
      </div>
    </div>
  );
}

const SHOW = 8;

/** Shows the word inside its line, with buttons to grow/shrink it from either side. */
function EdgeAdjuster({
  context: { chars },
  span: { start, end },
  lang,
  move,
}: {
  context: WordContext;
  span: { start: number; end: number };
  lang: Lang;
  move: (start: number, end: number) => void;
}) {
  const before = chars.slice(Math.max(0, start - SHOW), start).join('');
  const after = chars.slice(end, end + SHOW).join('');
  const single = end - start <= 1;
  return (
    <div className="edge-adjust">
      <div className="ctx" lang={lang}>
        <span className="muted">
          {start > SHOW && '…'}
          {before}
        </span>
        <mark>{chars.slice(start, end).join('')}</mark>
        <span className="muted">
          {after}
          {end + SHOW < chars.length && '…'}
        </span>
      </div>
      <div className="row between small">
        <span className="edge">
          <span className="muted">Start</span>
          <button className="btn icon" title="Add a character on the left" disabled={start === 0} onClick={() => move(start - 1, end)}>
            ◀
          </button>
          <button className="btn icon" title="Remove the first character" disabled={single} onClick={() => move(start + 1, end)}>
            ▶
          </button>
        </span>
        <span className="edge">
          <button className="btn icon" title="Remove the last character" disabled={single} onClick={() => move(start, end - 1)}>
            ◀
          </button>
          <button className="btn icon" title="Add a character on the right" disabled={end >= chars.length} onClick={() => move(start, end + 1)}>
            ▶
          </button>
          <span className="muted">End</span>
        </span>
      </div>
    </div>
  );
}
