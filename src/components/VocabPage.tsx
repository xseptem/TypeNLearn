import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, deleteVocab, STATUSES, type Passage, type Vocab } from '../db';
import { go } from '../lib/router';
import { formatDate } from '../lib/vocab';
import { SentencePractice } from './SentencePractice';
import { Ruby, SpeakButton } from './VocabCard';
import { VocabForm } from './VocabForm';

type GroupBy = 'passage' | 'status';

interface Group {
  key: string;
  label: string;
  lang?: string;
  items: Vocab[];
}

const loadGroupBy = (): GroupBy => {
  try {
    return localStorage.getItem('vocab.groupBy') === 'status' ? 'status' : 'passage';
  } catch {
    return 'passage';
  }
};

/** Which passages contain this word (same language). */
const passagesWith = (v: Vocab, passages: Passage[]) =>
  passages.filter((p) => p.lang === v.lang && p.lines.some((l) => l.includes(v.word)));

export function VocabPage({ selectedId }: { selectedId?: number }) {
  const vocab = useLiveQuery(() => db.vocab.toArray(), []);
  const passages = useLiveQuery(() => db.passages.orderBy('createdAt').toArray(), []);
  const [query, setQuery] = useState('');
  const [groupBy, setGroupBy] = useState<GroupBy>(loadGroupBy);

  const changeGroupBy = (g: GroupBy) => {
    setGroupBy(g);
    try {
      localStorage.setItem('vocab.groupBy', g);
    } catch {
      /* storage unavailable: fine */
    }
  };

  const groups = useMemo<Group[]>(() => {
    if (!vocab || !passages) return [];
    const q = query.trim().toLowerCase();
    const items = vocab.filter(
      (v) => !q || [v.word, v.reading, v.meaning].some((f) => f.toLowerCase().includes(q)),
    );

    if (groupBy === 'status') {
      return STATUSES.map((s) => ({
        key: s.code,
        label: s.label,
        items: items.filter((v) => v.status === s.code).sort((a, b) => a.word.localeCompare(b.word, a.lang)),
      }));
    }

    // By passage, in reading order. A word can appear under several passages.
    const out: Group[] = passages
      .map((p) => {
        const text = p.lines.join('\n');
        return {
          key: `p${p.id}`,
          label: p.title,
          lang: p.lang,
          items: items
            .filter((v) => v.lang === p.lang && text.includes(v.word))
            .sort((a, b) => text.indexOf(a.word) - text.indexOf(b.word)),
        };
      })
      .filter((g) => g.items.length > 0);
    const used = new Set(out.flatMap((g) => g.items.map((v) => v.id)));
    const other = items.filter((v) => !used.has(v.id));
    if (other.length) out.push({ key: 'other', label: 'Not in any passage', items: other });
    return out;
  }, [vocab, passages, query, groupBy]);

  const selected = vocab?.find((v) => v.id === selectedId);

  return (
    <div className="vocab-page">
      <aside className="vocab-tree">
        <input
          className="search"
          type="search"
          placeholder="Search word, reading, meaning…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="segmented small">
          <button className={groupBy === 'passage' ? 'on' : ''} onClick={() => changeGroupBy('passage')}>
            By passage
          </button>
          <button className={groupBy === 'status' ? 'on' : ''} onClick={() => changeGroupBy('status')}>
            By status
          </button>
        </div>

        {vocab?.length === 0 && (
          <p className="muted small">No words yet. Select text while typing a passage to add one.</p>
        )}

        {groups.map((g) => (
          <details key={g.key} open>
            <summary>
              <span lang={g.lang}>{g.label}</span>
              <span className="count">{g.items.length}</span>
            </summary>
            <ul>
              {g.items.map((v) => (
                <li key={v.id}>
                  <a href={`#/vocab/${v.id}`} className={v.id === selectedId ? 'selected' : ''}>
                    <span className={`dot status-${v.status}`} />
                    <span lang={v.lang} className="tree-word">
                      {v.word}
                    </span>
                    <span className="muted tree-meaning">{v.meaning}</span>
                  </a>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </aside>

      <div className="vocab-main">
        {selected ? (
          <VocabDetail key={selected.id} vocab={selected} passages={passages ?? []} />
        ) : (
          <p className="muted">{selectedId ? 'Word not found.' : 'Select a word on the left.'}</p>
        )}
      </div>
    </div>
  );
}

function VocabDetail({ vocab: v, passages }: { vocab: Vocab; passages: Passage[] }) {
  const [editing, setEditing] = useState(false);
  const appearsIn = passagesWith(v, passages);
  const lastForgot = v.forgotLog.at(-1);

  const forgot = () =>
    db.vocab.update(v.id, {
      forgotLog: [...v.forgotLog, Date.now()],
      status: v.status === 'known' ? 'learning' : v.status,
      updatedAt: Date.now(),
    });

  const remove = async () => {
    if (!confirm(`Delete 「${v.word}」 and all its practice sentences?`)) return;
    await deleteVocab(v.id);
    go('/vocab');
  };

  return (
    <>
      <div className="card flashcard">
        {editing ? (
          <VocabForm lang={v.lang} initial={v} onSaved={() => setEditing(false)} onCancel={() => setEditing(false)} />
        ) : (
          <>
            <div className="row between top">
              <Ruby vocab={v} className="word-xl" />
              <div className="row">
                <SpeakButton vocab={v} />
                <button className="btn ghost" onClick={() => setEditing(true)}>
                  Edit
                </button>
                <button className="btn ghost" onClick={remove}>
                  Delete
                </button>
              </div>
            </div>
            {v.reading && (
              <p className="muted" lang={v.lang}>
                {v.reading}
              </p>
            )}
            <p className="meaning-lg">{v.meaning || <span className="muted">No meaning yet</span>}</p>
            {v.note && <p className="note">{v.note}</p>}
          </>
        )}

        <hr />

        <div className="row wrap between">
          <div className="segmented" role="radiogroup" aria-label="Status">
            {STATUSES.map((s) => (
              <button
                key={s.code}
                role="radio"
                aria-checked={v.status === s.code}
                className={v.status === s.code ? `on status-${s.code}` : ''}
                onClick={() => db.vocab.update(v.id, { status: s.code, updatedAt: Date.now() })}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="row small">
            <span className="muted">
              {v.forgotLog.length === 0
                ? 'Never forgotten'
                : `Forgot ${v.forgotLog.length}× · last ${formatDate(lastForgot!)}`}
            </span>
            <button className="btn" onClick={forgot}>
              I forgot it
            </button>
          </div>
        </div>

        <p className="small muted appears">
          Added {formatDate(v.createdAt)}
          {appearsIn.length > 0 && ' · Appears in: '}
          {appearsIn.map((p, i) => (
            <span key={p.id}>
              {i > 0 && ', '}
              <a href={`#/p/${p.id}`} lang={p.lang} className="link">
                {p.title}
              </a>
            </span>
          ))}
        </p>
      </div>

      <SentencePractice vocab={v} />
    </>
  );
}
