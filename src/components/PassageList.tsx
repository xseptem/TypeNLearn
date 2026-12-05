import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { compareLine } from '../lib/text';

/** Passage list for the left sidebar. */
export function PassageSidebar({ selectedId }: { selectedId?: number }) {
  const passages = useLiveQuery(() => db.passages.orderBy('updatedAt').reverse().toArray(), []);

  if (passages?.length === 0) return <p className="muted small">No passages yet.</p>;

  return (
    <ul className="passage-nav">
      {passages?.map((p) => {
        const done = p.lines.filter((l, i) => compareLine(l, p.typed[i] ?? '').finished).length;
        return (
          <li key={p.id}>
            <a href={`#/p/${p.id}`} className={p.id === selectedId ? 'selected' : ''}>
              <span className="title" lang={p.lang}>
                {p.title}
              </span>
              <span className="muted small">
                {p.lang} · {done}/{p.lines.length} lines
              </span>
              <div className="mini-progress">
                <div style={{ width: `${(done / p.lines.length) * 100}%` }} />
              </div>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** Main area when no passage is open. */
export function Home() {
  const count = useLiveQuery(() => db.passages.count(), []);
  return (
    <section>
      <h1>Welcome</h1>
      <p className="muted">
        {count === 0
          ? 'Paste a chapter or paragraph to get started.'
          : 'Pick a passage on the left, or add a new one.'}
      </p>
      <a className="btn primary" href="#/new">
        + New passage
      </a>
    </section>
  );
}
