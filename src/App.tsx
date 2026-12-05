import { useRoute } from './lib/router';
import { Home, PassageSidebar } from './components/PassageList';
import { EditPassage, NewPassage } from './components/NewPassage';
import { TypingView } from './components/TypingView';
import { VocabPage } from './components/VocabPage';
import { SplitLayout } from './components/SplitLayout';

export default function App() {
  const route = useRoute();
  const passageId = route.name === 'type' || route.name === 'edit' ? route.id : undefined;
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
          <SplitLayout
            id="passages"
            title="Passages"
            actions={
              <a className="btn icon" href="#/new" title="New passage">
                +
              </a>
            }
            sidebar={<PassageSidebar selectedId={passageId} />}
          >
            <div className="page">
              {route.name === 'home' && <Home />}
              {route.name === 'new' && <NewPassage />}
              {route.name === 'edit' && <EditPassage key={route.id} id={route.id} />}
              {route.name === 'type' && <TypingView key={route.id} id={route.id} />}
            </div>
          </SplitLayout>
        )}
      </main>
    </div>
  );
}
