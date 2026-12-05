import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { compareLine } from '../lib/text';

export function PassageList() {
  const passages = useLiveQuery(() => db.passages.orderBy('updatedAt').reverse().toArray(), []);

  const remove = async (id: number, title: string) => {
    if (confirm(`Delete "${title}"? This cannot be undone.`)) await db.passages.delete(id);
  };

  return (
    <section>
      <div className="row between">
        <h1>Passages</h1>
        <a className="btn primary" href="#/new">
          + New passage
        </a>
      </div>

      {passages?.length === 0 && (
        <p className="muted">No passages yet. Paste a chapter or paragraph to get started.</p>
      )}

      <ul className="list">
        {passages?.map((p) => {
          const done = p.lines.filter((l, i) => compareLine(l, p.typed[i] ?? '').finished).length;
          return (
            <li key={p.id} className="card row between">
              <a href={`#/p/${p.id}`} className="grow">
                <strong lang={p.lang}>{p.title}</strong>
                <div className="muted small">
                  {p.lang} · {done}/{p.lines.length} lines
                </div>
              </a>
              <button className="btn ghost" onClick={() => remove(p.id, p.title)}>
                Delete
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
