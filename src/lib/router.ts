import { useEffect, useState } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'new' }
  | { name: 'type'; id: number }
  | { name: 'edit'; id: number }
  | { name: 'vocab'; id?: number };

function parse(hash: string): Route {
  if (hash === '#/new') return { name: 'new' };
  let m = hash.match(/^#\/p\/(\d+)$/);
  if (m) return { name: 'type', id: Number(m[1]) };
  m = hash.match(/^#\/p\/(\d+)\/edit$/);
  if (m) return { name: 'edit', id: Number(m[1]) };
  m = hash.match(/^#\/vocab(?:\/(\d+))?$/);
  if (m) return { name: 'vocab', id: m[1] ? Number(m[1]) : undefined };
  return { name: 'home' };
}

/** Tiny hash router: '#/', '#/new', '#/p/:id', '#/vocab', '#/vocab/:id'. */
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
