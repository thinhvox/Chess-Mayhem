import { useEffect, useState } from 'react';

export type Route =
  | { readonly name: 'lobby' }
  | { readonly name: 'login' }
  | { readonly name: 'register' }
  | { readonly name: 'room'; readonly code: string }
  | { readonly name: 'join'; readonly code: string }
  | { readonly name: 'match'; readonly id: string }
  | { readonly name: 'notFound' };

/** Hash routes: #/, #/login, #/register, #/room/CODE, #/join/CODE, #/match/ID. */
export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const [head, arg] = parts;
  if (!head) return { name: 'lobby' };
  if (head === 'login' && !arg) return { name: 'login' };
  if (head === 'register' && !arg) return { name: 'register' };
  if (head === 'room' && arg) return { name: 'room', code: arg };
  if (head === 'join' && arg) return { name: 'join', code: arg };
  if (head === 'match' && arg) return { name: 'match', id: arg };
  return { name: 'notFound' };
}

export function hrefOf(route: Route): string {
  switch (route.name) {
    case 'lobby':
    case 'notFound':
      return '#/';
    case 'login':
    case 'register':
      return `#/${route.name}`;
    case 'room':
    case 'join':
      return `#/${route.name}/${encodeURIComponent(route.code)}`;
    case 'match':
      return `#/match/${encodeURIComponent(route.id)}`;
  }
}

export function navigate(route: Route): void {
  window.location.hash = hrefOf(route);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
