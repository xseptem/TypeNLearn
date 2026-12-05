import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Sentence, type Verdict, type Vocab } from '../db';
import { formatDate } from '../lib/vocab';

const LANG_NAME: Record<string, string> = { ja: 'Japanese', 'zh-CN': 'Chinese', en: 'English' };

function aiPrompt(v: Vocab, sentence: string) {
  const gloss = [v.reading, v.meaning].filter(Boolean).join(': ');
  return (
    `I'm learning ${LANG_NAME[v.lang] ?? v.lang}. Please check my sentence using the word 「${v.word}」` +
    (gloss ? ` (${gloss})` : '') +
    `.\n\nSentence: ${sentence}\n\n` +
    `Is it grammatically correct and natural? Is the word used correctly? ` +
    `If not, give a corrected version and briefly explain why.`
  );
}

/** Bold every occurrence of the vocab word inside a sentence. */
function Highlight({ text, word }: { text: string; word: string }) {
  const parts = text.split(word);
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < parts.length - 1 && <mark>{word}</mark>}
        </span>
      ))}
    </>
  );
}

export function SentencePractice({ vocab }: { vocab: Vocab }) {
  const sentences = useLiveQuery(
    () => db.sentences.where('vocabId').equals(vocab.id).reverse().sortBy('createdAt'),
    [vocab.id],
  );
  const [draft, setDraft] = useState('');

  const add = async () => {
    const text = draft.trim();
    if (!text) return;
    const now = Date.now();
    await db.sentences.add({ vocabId: vocab.id, text, verdict: 'unchecked', feedback: '', createdAt: now, updatedAt: now });
    setDraft('');
  };

  const right = sentences?.filter((s) => s.verdict === 'right').length ?? 0;
  const wrong = sentences?.filter((s) => s.verdict === 'wrong').length ?? 0;

  return (
    <div className="practice">
      <div className="row between">
        <h2>Sentence practice</h2>
        <span className="muted small">
          <span className="ok">✓ {right}</span> · <span className="bad">✗ {wrong}</span> · {sentences?.length ?? 0} total
        </span>
      </div>

      <textarea
        lang={vocab.lang}
        className="sentence-input"
        rows={2}
        value={draft}
        placeholder={`Write a sentence using 「${vocab.word}」…  (Ctrl/⌘ + Enter to add)`}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing || e.keyCode === 229) return;
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            add();
          }
        }}
      />
      <div className="row end">
        <button className="btn primary" onClick={add} disabled={!draft.trim()}>
          Add sentence
        </button>
      </div>

      <ul className="sentences">
        {sentences?.map((s) => (
          <SentenceItem key={s.id} s={s} vocab={vocab} />
        ))}
      </ul>
    </div>
  );
}

function SentenceItem({ s, vocab }: { s: Sentence; vocab: Vocab }) {
  const [feedback, setFeedback] = useState(s.feedback);
  const [showFeedback, setShowFeedback] = useState(!!s.feedback);
  const [copied, setCopied] = useState(false);

  const setVerdict = (v: Verdict) =>
    db.sentences.update(s.id, { verdict: s.verdict === v ? 'unchecked' : v, updatedAt: Date.now() });

  const copyPrompt = async () => {
    await navigator.clipboard.writeText(aiPrompt(vocab, s.text));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const remove = () => {
    if (confirm('Delete this sentence?')) db.sentences.delete(s.id);
  };

  return (
    <li className={`sentence card verdict-${s.verdict}`}>
      <div className="row between top">
        <p className="sentence-text" lang={vocab.lang}>
          <Highlight text={s.text} word={vocab.word} />
        </p>
        <div className="row verdict-buttons">
          <button
            className={`btn icon${s.verdict === 'right' ? ' on-right' : ''}`}
            title="Mark as right"
            aria-pressed={s.verdict === 'right'}
            onClick={() => setVerdict('right')}
          >
            ✓
          </button>
          <button
            className={`btn icon${s.verdict === 'wrong' ? ' on-wrong' : ''}`}
            title="Mark as wrong"
            aria-pressed={s.verdict === 'wrong'}
            onClick={() => setVerdict('wrong')}
          >
            ✗
          </button>
        </div>
      </div>

      {showFeedback && (
        <textarea
          className="feedback"
          rows={3}
          value={feedback}
          placeholder="Paste the AI's answer or write your own correction…"
          onChange={(e) => setFeedback(e.target.value)}
          onBlur={() => feedback !== s.feedback && db.sentences.update(s.id, { feedback, updatedAt: Date.now() })}
        />
      )}

      <div className="row small sentence-actions">
        <span className="muted grow">{formatDate(s.createdAt)}</span>
        <button className="btn ghost" onClick={copyPrompt}>
          {copied ? 'Copied!' : 'Copy AI prompt'}
        </button>
        {!showFeedback && (
          <button className="btn ghost" onClick={() => setShowFeedback(true)}>
            Add feedback
          </button>
        )}
        <button className="btn ghost" onClick={remove}>
          Delete
        </button>
      </div>
    </li>
  );
}
