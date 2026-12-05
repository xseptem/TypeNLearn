import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Passage, type Vocab } from '../db';
import { chars, compareLine, norm, type CharState } from '../lib/text';
import { go } from '../lib/router';
import { buildVocabIndex, findVocab, type VocabIndex } from '../lib/vocab';
import { Popover } from './Popover';
import { VocabForm, type WordContext } from './VocabForm';
import { VocabCardCompact } from './VocabCard';

type Pop =
  /** Text is selected: show a small toolbar, keep the selection so normal copy still works. */
  | { kind: 'select'; word: string; anchor: DOMRect; ctx: WordContext; existingId?: number; overlap?: Vocab }
  | { kind: 'add'; anchor: DOMRect; ctx: WordContext }
  /** `ctx` = where the word sits in the line; `replacing` = editing a saved word to match a new selection. */
  | { kind: 'view'; id: number; anchor: DOMRect; ctx?: WordContext; editing?: boolean; replacing?: boolean };

/** Character range [start, end) of a DOM selection inside a line, using `data-i` on each character span. */
function selectionRange(range: Range, line: string): { start: number; end: number } | null {
  const cs = chars(line);
  const chOf = (n: Node) => (n instanceof Element ? n : n.parentElement)?.closest<HTMLElement>('.ch[data-i]');
  const s = chOf(range.startContainer);
  const e = chOf(range.endContainer);
  let start: number;
  let end: number;
  if (s && e && range.startContainer.nodeType === Node.TEXT_NODE && range.endContainer.nodeType === Node.TEXT_NODE) {
    const startLen = range.startContainer.textContent?.length ?? 1;
    start = Number(s.dataset.i) + (range.startOffset >= startLen ? 1 : 0);
    end = Number(e.dataset.i) + (range.endOffset > 0 ? 1 : 0);
  } else {
    // Fallback: find the selected text in the line.
    const text = norm(range.toString()).trim();
    const idx = text ? line.indexOf(text) : -1;
    if (idx === -1) return null;
    start = chars(line.slice(0, idx)).length;
    end = start + chars(text).length;
  }
  while (start < end && /\s/.test(cs[start])) start++;
  while (end > start && /\s/.test(cs[end - 1])) end--;
  return end > start ? { start, end } : null;
}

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
  const [pop, setPop] = useState<Pop | null>(null);

  const vocab = useLiveQuery(() => db.vocab.where('lang').equals(lang).toArray(), [lang]);
  const vocabIndex = useMemo(() => buildVocabIndex(vocab ?? []), [vocab]);

  // Hide the selection toolbar once the selection goes away.
  const popKind = pop?.kind;
  useEffect(() => {
    if (popKind !== 'select') return;
    const onSel = () => {
      if (window.getSelection()?.isCollapsed !== false) setPop(null);
    };
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  }, [popKind]);

  /** Selecting text in a reference line shows the Copy / + Vocab toolbar. */
  const onTargetMouseUp = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    const node = range.commonAncestorContainer;
    const el = node instanceof Element ? node : node.parentElement;
    const lineEl = el?.closest<HTMLElement>('.line[data-line]');
    if (!el?.closest('.target') || !lineEl) return; // selection spans more than one line
    const line = lines[Number(lineEl.dataset.line)];
    const span = selectionRange(range, line);
    if (!span) return;
    const ctx: WordContext = { chars: chars(line), ...span };
    const word = ctx.chars.slice(span.start, span.end).join('');
    const existing = vocab?.find((v) => v.word === word);
    // A saved word that overlaps the selection: offer to fix it instead of adding a second one.
    const overlap = existing
      ? undefined
      : findVocab(ctx.chars, vocabIndex).find((m) => m.start < span.end && span.start < m.end)?.vocab;
    setPop({ kind: 'select', word, ctx, anchor: range.getBoundingClientRect(), existingId: existing?.id, overlap });
  };

  const openVocab = (v: Vocab, e: MouseEvent, ctx: WordContext) => {
    e.stopPropagation();
    setPop({ kind: 'view', id: v.id, ctx, anchor: e.currentTarget.getBoundingClientRect() });
  };

  const closePop = () => {
    setPop(null);
    window.getSelection()?.removeAllRanges();
    document.querySelector<HTMLTextAreaElement>('.type-input')?.focus({ preventScroll: true });
  };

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

  const remove = async () => {
    if (!confirm(`Delete "${passage.title}"? Your vocab words are kept.`)) return;
    await db.passages.delete(passage.id);
    go('/');
  };

  const results = lines.map((l, i) => compareLine(l, typed[i]));
  const doneCount = results.filter((r) => r.finished).length;
  const finished = active >= lines.length;

  return (
    <section>
      <div className="row between">
        <h1 lang={lang}>{passage.title}</h1>
        <div className="row">
          <a className="btn ghost" href={`#/p/${passage.id}/edit`}>
            Edit text
          </a>
          <button className="btn ghost" onClick={restart}>
            Restart
          </button>
          <button className="btn ghost" onClick={remove}>
            Delete
          </button>
        </div>
      </div>
      <div className="progress" aria-label={`${doneCount} of ${lines.length} lines`}>
        <div style={{ width: `${(doneCount / lines.length) * 100}%` }} />
      </div>
      <p className="muted small">
        Type each line underneath it. <kbd>Enter</kbd> next line · <kbd>Shift</kbd>+<kbd>Enter</kbd> previous ·
        click any line to jump to it · <b>select a word</b> in the grey text to add it to your vocab.
      </p>

      <div className="lines">
        {lines.map((line, i) => {
          const r = results[i];
          const isActive = i === active;
          return (
            <div
              key={i}
              data-line={i}
              ref={(el) => {
                lineEls.current[i] = el;
              }}
              className={`line${isActive ? ' active' : ''}${r.perfect ? ' perfect' : r.finished ? ' finished' : ''}`}
              onClick={() => {
                // Don't jump lines when the click was the end of a text selection.
                if (!isActive && window.getSelection()?.isCollapsed !== false) setActive(i);
              }}
            >
              <div className="target" lang={lang} onMouseUp={onTargetMouseUp}>
                <TargetText line={line} states={r.states} index={vocabIndex} onVocabClick={openVocab} />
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

      {pop?.kind === 'select' && (
        <SelectionToolbar
          pop={pop}
          onAdd={() =>
            setPop(
              pop.existingId !== undefined
                ? { kind: 'view', id: pop.existingId, anchor: pop.anchor, ctx: pop.ctx }
                : { kind: 'add', anchor: pop.anchor, ctx: pop.ctx },
            )
          }
          onReplace={(v) =>
            setPop({ kind: 'view', id: v.id, anchor: pop.anchor, ctx: pop.ctx, editing: true, replacing: true })
          }
          onClose={() => setPop(null)}
        />
      )}

      {pop && pop.kind !== 'select' && (
        <Popover anchor={pop.anchor} onClose={closePop}>
          <VocabPopoverBody
            pop={pop}
            vocab={vocab ?? []}
            passage={passage}
            setPop={setPop}
            onClose={closePop}
          />
        </Popover>
      )}
    </section>
  );
}

/**
 * Small floating bar above a selection. Buttons use onMouseDown + preventDefault
 * so clicking them doesn't clear the selection (⌘C keeps working too).
 */
function SelectionToolbar({
  pop,
  onAdd,
  onReplace,
  onClose,
}: {
  pop: Extract<Pop, { kind: 'select' }>;
  onAdd: () => void;
  onReplace: (v: Vocab) => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copy = async () => {
    await navigator.clipboard.writeText(pop.word);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  const top = Math.max(8, pop.anchor.top - 44);
  const left = Math.max(8, Math.min(pop.anchor.left, window.innerWidth - 340));
  const press = (fn: () => void) => (e: MouseEvent) => {
    e.preventDefault();
    fn();
  };

  return (
    <div className="sel-toolbar" style={{ top, left }} role="toolbar">
      <button onMouseDown={press(copy)}>{copied ? 'Copied!' : 'Copy'}</button>
      {pop.overlap && (
        <button onMouseDown={press(() => onReplace(pop.overlap!))} lang={pop.overlap.lang}>
          Replace 「{pop.overlap.word}」
        </button>
      )}
      <button onMouseDown={press(onAdd)} className="primary">
        {pop.existingId !== undefined ? 'Open card' : '+ Vocab'}
      </button>
    </div>
  );
}

function VocabPopoverBody({
  pop,
  vocab,
  passage,
  setPop,
  onClose,
}: {
  pop: Exclude<Pop, { kind: 'select' }>;
  vocab: Vocab[];
  passage: Passage;
  setPop: (p: Pop) => void;
  onClose: () => void;
}) {
  if (pop.kind === 'add') {
    return (
      <>
        <h3>Add to vocab</h3>
        <VocabForm
          lang={passage.lang}
          initial={{ word: '' }}
          context={pop.ctx}
          sourcePassageId={passage.id}
          onSaved={(id) => setPop({ kind: 'view', id, anchor: pop.anchor })}
          onCancel={onClose}
        />
      </>
    );
  }
  const v = vocab.find((x) => x.id === pop.id);
  if (!v) return <p className="muted">This word was deleted.</p>;
  if (pop.editing) {
    return (
      <>
        <h3 lang={v.lang}>{pop.replacing ? `Replace 「${v.word}」` : 'Edit word'}</h3>
        <VocabForm
          lang={v.lang}
          initial={v}
          context={pop.ctx}
          onSaved={() => setPop({ ...pop, editing: false, replacing: false })}
          onCancel={pop.replacing ? onClose : () => setPop({ ...pop, editing: false })}
        />
      </>
    );
  }
  return <VocabCardCompact vocab={v} onEdit={() => setPop({ ...pop, editing: true })} />;
}

/** Reference line: per-character typing colours, with vocab words wrapped in a clickable underline. */
function TargetText({
  line,
  states,
  index,
  onVocabClick,
}: {
  line: string;
  states: CharState[];
  index: VocabIndex;
  onVocabClick: (v: Vocab, e: MouseEvent, ctx: WordContext) => void;
}) {
  const cs = chars(line);
  const ch = (j: number) => (
    <span key={j} data-i={j} className={`ch ${states[j]}`}>
      {cs[j]}
    </span>
  );
  const range = (from: number, to: number) => Array.from({ length: to - from }, (_, k) => ch(from + k));

  const out = [];
  let i = 0;
  for (const m of findVocab(cs, index)) {
    out.push(...range(i, m.start));
    out.push(
      <span
        key={`v${m.start}`}
        className={`vocab status-${m.vocab.status}`}
        onClick={(e) =>
          window.getSelection()?.isCollapsed !== false &&
          onVocabClick(m.vocab, e, { chars: cs, start: m.start, end: m.end })
        }
      >
        {range(m.start, m.end)}
      </span>,
    );
    i = m.end;
  }
  out.push(...range(i, cs.length));
  return <>{out}</>;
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
