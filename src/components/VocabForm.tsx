import { useState, type KeyboardEvent } from 'react';
import { db, type Lang, type Vocab } from '../db';
import { norm } from '../lib/text';

interface Props {
  lang: Lang;
  /** Existing vocab (edit) or just a word (new). */
  initial: Partial<Vocab> & { word: string };
  sourcePassageId?: number;
  onSaved: (id: number) => void;
  onCancel: () => void;
}

export function VocabForm({ lang, initial, sourcePassageId, onSaved, onCancel }: Props) {
  const [word, setWord] = useState(initial.word);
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
        <input lang={lang} value={word} onChange={(e) => setWord(e.target.value)} />
      </label>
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
