import { useEffect, useState } from 'react';

export type Route =
  | { readonly name: 'lobby' }
  | { readonly name: 'login' }
  | { readonly name: 'register' }
  | { readonly name: 'recover' }
  | { readonly name: 'settings' }
  | { readonly name: 'friends' }
  | { readonly name: 'chat'; readonly username: string }
  | { readonly name: 'profile'; readonly username: string }
  | { readonly name: 'replay'; readonly id: string }
  | { readonly name: 'room'; readonly code: string }
  | { readonly name: 'join'; readonly code: string }
  | { readonly name: 'match'; readonly id: string }
  | { readonly name: 'admin' }
  | { readonly name: 'watch' }
  | { readonly name: 'watchMatch'; readonly id: string }
  | { readonly name: 'changelog' }
  | { readonly name: 'help' }
  | { readonly name: 'laws' }
  | { readonly name: 'tutorial' }
  | { readonly name: 'notFound' };

/**
 * Hash routes: #/, #/login, #/register, #/recover, #/settings, #/friends, #/room/CODE,
 * #/join/CODE, #/match/ID, #/profile/NAME, #/replay/ID, #/chat/NAME.
 */
export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const [head, arg] = parts;
  if (!head) return { name: 'lobby' };
  if (head === 'login' && !arg) return { name: 'login' };
  if (head === 'register' && !arg) return { name: 'register' };
  if (head === 'recover' && !arg) return { name: 'recover' };
  if (head === 'settings' && !arg) return { name: 'settings' };
  if (head === 'friends' && !arg) return { name: 'friends' };
  if (head === 'admin' && !arg) return { name: 'admin' };
  if (head === 'changelog' && !arg) return { name: 'changelog' };
  if (head === 'help' && !arg) return { name: 'help' };
  if (head === 'laws' && !arg) return { name: 'laws' };
  if (head === 'tutorial' && !arg) return { name: 'tutorial' };
  if (head === 'watch') return arg ? { name: 'watchMatch', id: arg } : { name: 'watch' };
  if (head === 'chat' && arg) return { name: 'chat', username: arg };
  if (head === 'profile' && arg) return { name: 'profile', username: arg };
  if (head === 'replay' && arg) return { name: 'replay', id: arg };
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
    case 'recover':
    case 'settings':
    case 'friends':
    case 'admin':
    case 'watch':
    case 'changelog':
    case 'help':
    case 'laws':
    case 'tutorial':
      return `#/${route.name}`;
    case 'watchMatch':
      return `#/watch/${encodeURIComponent(route.id)}`;
    case 'chat':
      return `#/chat/${encodeURIComponent(route.username)}`;
    case 'profile':
      return `#/profile/${encodeURIComponent(route.username)}`;
    case 'replay':
      return `#/replay/${encodeURIComponent(route.id)}`;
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
