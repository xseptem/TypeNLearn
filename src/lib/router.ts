import { useEffect, useState } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'new' }
  | { name: 'type'; id: number };

function parse(hash: string): Route {
  if (hash === '#/new') return { name: 'new' };
  const m = hash.match(/^#\/p\/(\d+)$/);
  if (m) return { name: 'type', id: Number(m[1]) };
  return { name: 'home' };
}

/** Tiny hash router: '#/', '#/new', '#/p/:id'. Refreshing keeps you on the same page. */
export function useRoute(): Route {
  const [route, setRoute] = useState(() => parse(location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parse(location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export const go = (path: string) => {
  location.hash = path;
};
