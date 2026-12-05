import { useRoute } from './lib/router';
import { PassageList } from './components/PassageList';
import { EditPassage, NewPassage } from './components/NewPassage';
import { TypingView } from './components/TypingView';
import { VocabPage } from './components/VocabPage';

export default function App() {
  const route = useRoute();
  return (
    <div className="app">
      <header className="topbar row">
        <a href="#/" className="brand">
          TypeNLearn
        </a>
        <nav className="row">
          <a href="#/" className={route.name === 'vocab' ? '' : 'on'}>
            Passages
          </a>
          <a href="#/vocab" className={route.name === 'vocab' ? 'on' : ''}>
            Vocab
          </a>
        </nav>
      </header>
      <main>
        {route.name === 'vocab' ? (
          <VocabPage selectedId={route.id} />
        ) : (
          // Reading-width column, left-aligned so it lines up with the top bar.
          <div className="page">
            {route.name === 'home' && <PassageList />}
            {route.name === 'new' && <NewPassage />}
            {route.name === 'edit' && <EditPassage key={route.id} id={route.id} />}
            {route.name === 'type' && <TypingView key={route.id} id={route.id} />}
          </div>
        )}
      </main>
    </div>
  );
}
