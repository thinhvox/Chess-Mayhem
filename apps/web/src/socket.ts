import type { ClientToServerEvents, ServerToClientEvents } from '@chess/shared';
import { io, type Socket } from 'socket.io-client';

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: GameSocket | null = null;

/** The app's single socket (same origin, session cookie). Reconnects automatically. */
export function getSocket(): GameSocket {
  socket ??= io({ path: '/socket.io', withCredentials: true, transports: ['websocket'] });
  return socket;
}

export function closeSocket(): void {
  socket?.disconnect();
  socket = null;
}

/** Ids for idempotent commands (shared protocol: 8–64 of [A-Za-z0-9_-]). */
export const newActionId = (): string => crypto.randomUUID().replaceAll('-', '');
