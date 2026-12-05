import type { Vocab } from '../db';
import { speakVocab } from '../lib/vocab';

/** Word with its reading on top (furigana style). */
export function Ruby({ vocab, className }: { vocab: Pick<Vocab, 'word' | 'reading' | 'lang'>; className?: string }) {
  return (
    <ruby lang={vocab.lang} className={className}>
      {vocab.word}
      {vocab.reading && <rt>{vocab.reading}</rt>}
    </ruby>
  );
}

export function StatusBadge({ status }: { status: Vocab['status'] }) {
  return <span className={`badge status-${status}`}>{status}</span>;
}

export function SpeakButton({ vocab }: { vocab: Pick<Vocab, 'word' | 'reading' | 'lang'> }) {
  return (
    <button className="btn icon" title="Pronounce" aria-label="Pronounce" onClick={() => speakVocab(vocab)}>
      🔊
    </button>
  );
}

/** Compact flash card shown when clicking an underlined word. */
export function VocabCardCompact({ vocab, onEdit }: { vocab: Vocab; onEdit: () => void }) {
  return (
    <div className="vocab-compact">
      <div className="row between">
        <Ruby vocab={vocab} className="word-lg" />
        <div className="row">
          <StatusBadge status={vocab.status} />
          <SpeakButton vocab={vocab} />
        </div>
      </div>
      <p className="meaning">{vocab.meaning || <span className="muted">No meaning yet</span>}</p>
      {vocab.note && <p className="note small">{vocab.note}</p>}
      <div className="row end">
        <button className="btn ghost" onClick={onEdit}>
          Edit
        </button>
        <a className="btn" href={`#/vocab/${vocab.id}`}>
          Open in vocab list →
        </a>
      </div>
    </div>
  );
}
