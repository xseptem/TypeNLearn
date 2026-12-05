import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Passage } from '../db';
import { chars, compareLine } from '../lib/text';

export function TypingView({ id }: { id: number }) {
  // `null` = not found, `undefined` = still loading.
  const passage = useLiveQuery(async () => (await db.passages.get(id)) ?? null, [id]);
  if (passage === undefined) return <p className="muted">Loading…</p>;
  if (passage === null)
    return (
      <p>
        Passage not found. <a href="#/">Back</a>
      </p>
    );
  return <Typer passage={passage} />;
}

function Typer({ passage }: { passage: Passage }) {
  const { lines, lang } = passage;
  const [typed, setTyped] = useState<string[]>(() => lines.map((_, i) => passage.typed[i] ?? ''));
  const [active, setActive] = useState(() => {
    const i = lines.findIndex((l, i) => !compareLine(l, passage.typed[i] ?? '').finished);
    return i === -1 ? lines.length : i;
  });
  const lineEls = useRef<(HTMLDivElement | null)[]>([]);

  // Save progress (debounced), and flush when leaving the page.
  const latest = useRef(typed);
  useEffect(() => {
    latest.current = typed;
    const t = setTimeout(() => db.passages.update(passage.id, { typed, updatedAt: Date.now() }), 400);
    return () => clearTimeout(t);
  }, [typed, passage.id]);
  useEffect(
    () => () => {
      db.passages.update(passage.id, { typed: latest.current, updatedAt: Date.now() });
    },
    [passage.id],
  );

  useEffect(() => {
    lineEls.current[active]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [active]);

  const commit = (i: number, value: string) => {
    setTyped((prev) => prev.map((v, j) => (j === i ? value : v)));
    // Auto-advance once the line is typed perfectly.
    if (compareLine(lines[i], value).perfect) setActive(i + 1);
  };

  const restart = () => {
    if (!confirm('Clear everything you typed and start again?')) return;
    setTyped(lines.map(() => ''));
    setActive(0);
  };

  const results = lines.map((l, i) => compareLine(l, typed[i]));
  const doneCount = results.filter((r) => r.finished).length;
  const finished = active >= lines.length;

  return (
    <section>
      <div className="row between">
        <h1 lang={lang}>{passage.title}</h1>
        <button className="btn ghost" onClick={restart}>
          Restart
        </button>
      </div>
      <div className="progress" aria-label={`${doneCount} of ${lines.length} lines`}>
        <div style={{ width: `${(doneCount / lines.length) * 100}%` }} />
      </div>
      <p className="muted small">
        Type each line underneath it. <kbd>Enter</kbd> next line · <kbd>Shift</kbd>+<kbd>Enter</kbd> previous ·
        click any line to jump to it.
      </p>

      <div className="lines">
        {lines.map((line, i) => {
          const r = results[i];
          const isActive = i === active;
          return (
            <div
              key={i}
              ref={(el) => {
                lineEls.current[i] = el;
              }}
              className={`line${isActive ? ' active' : ''}${r.perfect ? ' perfect' : r.finished ? ' finished' : ''}`}
              onClick={() => !isActive && setActive(i)}
            >
              <div className="target" lang={lang}>
                {chars(line).map((c, j) => (
                  <span key={j} className={`ch ${r.states[j]}`}>
                    {c}
                  </span>
                ))}
                {r.extra > 0 && <span className="ch extra">+{r.extra}</span>}
              </div>
              {isActive ? (
                <LineInput
                  key={i}
                  lang={lang}
                  initial={typed[i]}
                  onCommit={(v) => commit(i, v)}
                  onNext={() => setActive(i + 1)}
                  onPrev={() => setActive(Math.max(0, i - 1))}
                />
              ) : (
                typed[i] && (
                  <div className="typed" lang={lang}>
                    {typed[i]}
                  </div>
                )
              )}
            </div>
          );
        })}
      </div>

      {finished && <Summary results={results} onRestart={restart} />}
    </section>
  );
}

function LineInput(props: {
  lang: string;
  initial: string;
  onCommit: (value: string) => void;
  onNext: () => void;
  onPrev: () => void;
}) {
  const [value, setValue] = useState(props.initial);
  const composing = useRef(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  return (
    <textarea
      ref={ref}
      lang={props.lang}
      className="type-input"
      rows={1}
      spellCheck={false}
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      value={value}
      onChange={(e) => {
        const v = e.target.value.replace(/\n/g, '');
        setValue(v);
        // While the IME is converting (e.g. "neko" → ねこ → 猫), don't check yet.
        if (!composing.current) props.onCommit(v);
      }}
      onCompositionStart={() => {
        composing.current = true;
      }}
      onCompositionEnd={(e) => {
        composing.current = false;
        props.onCommit(e.currentTarget.value.replace(/\n/g, ''));
      }}
      onKeyDown={(e) => {
        // Enter that confirms an IME conversion must not move to the next line.
        if (e.nativeEvent.isComposing || e.keyCode === 229) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          if (e.shiftKey) props.onPrev();
          else props.onNext();
        }
      }}
    />
  );
}

function Summary({ results, onRestart }: { results: ReturnType<typeof compareLine>[]; onRestart: () => void }) {
  const total = results.reduce((n, r) => n + r.states.length, 0);
  const correct = results.reduce((n, r) => n + r.correct, 0);
  const mistakes = results.reduce((n, r) => n + r.wrong + r.extra + r.states.filter((s) => s === 'pending').length, 0);
  const perfect = results.filter((r) => r.perfect).length;
  const accuracy = total ? Math.round((correct / total) * 100) : 0;

  return (
    <div className="card summary">
      <h2>Finished 🎉</h2>
      <div className="stats">
        <div>
          <b>{accuracy}%</b>
          <span>accuracy</span>
        </div>
        <div>
          <b>
            {correct}/{total}
          </b>
          <span>characters</span>
        </div>
        <div>
          <b>{mistakes}</b>
          <span>mistakes</span>
        </div>
        <div>
          <b>
            {perfect}/{results.length}
          </b>
          <span>perfect lines</span>
        </div>
      </div>
      <div className="row">
        <a className="btn" href="#/">
          Back to passages
        </a>
        <button className="btn primary" onClick={onRestart}>
          Type again
        </button>
      </div>
    </div>
  );
}
