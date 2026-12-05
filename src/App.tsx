import { useRoute } from './lib/router';
import { PassageList } from './components/PassageList';
import { NewPassage } from './components/NewPassage';
import { TypingView } from './components/TypingView';

export default function App() {
  const route = useRoute();
  return (
    <div className="app">
      <header className="topbar">
        <a href="#/" className="brand">
          TypeNLearn
        </a>
      </header>
      <main>
        {route.name === 'home' && <PassageList />}
        {route.name === 'new' && <NewPassage />}
        {route.name === 'type' && <TypingView key={route.id} id={route.id} />}
      </main>
    </div>
  );
}
