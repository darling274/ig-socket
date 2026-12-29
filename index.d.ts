import { EventEmitter } from 'events';

export interface Creds { username: string | null; userId: string | null; viewerFbid: string | null; cookies: Record<string, string>; userCache: Record<string, string>; decoded?: Record<string, string> }
export interface AuthState { folder?: string; load(): Promise<Creds | null>; save(creds: Creds): Promise<void>; clear(): Promise<void> }
export interface LoginGuardOptions { cooldownMs?: number; maxPerDay?: number }
export interface SocketOptions {
  auth: AuthState;
  cookies?: Record<string, string>;
  /** Ruta a un export de cookies del navegador (JSON con sessionid) — vía recomendada */
  cookieFile?: string;
  credentials?: { username: string; password: string; onTwoFactor?: (x: any) => Promise<string>; onCheckpoint?: (x: any) => Promise<string> };
  logger?: { warn(message: string): void; log?(message: string): void };
  followBack?: boolean;
  markOwnMessages?: boolean;
  clientOptions?: { userAgent?: string; timeoutMs?: number; retries?: number };
  /** v0.5 anti-ban: false = este socket jamás hace login por contraseña (default true) */
  allowPasswordLogin?: boolean;
  /** v0.5 anti-ban: sin reconexión automática con re-login (default false) */
  autoReconnect?: boolean;
  /** v0.5: buscar solo un export de cookies (*.json con cookies/session en el nombre) junto al proyecto */
  autoFindCookieFile?: boolean;
  /** v0.5: ajustes del guard de logins por contraseña */
  loginGuard?: LoginGuardOptions;
}
import { IGMessage } from './packages/ig-proto'
export { IGMessage, proto } from './packages/ig-proto'
export type Media = Buffer | string;
export type Content =
  | { text: string; mentions?: { username: string; offset: number }[] }
  | { mentionAll: string }
  | { askMetaAI: string }
  | { image: Media; viewOnce: true; viewMode?: 'once' | 'replayable'; filename?: string; mimeType?: string }
  | { gifUrl: string }
  | { music: string }
  | { reel: string; caption?: string }
  | { image: Media; filename?: string; mimeType?: string }
  | { video: Media; filename?: string; mimeType?: string }
  | { audio: Media; filename?: string; mimeType?: string }
  | { sticker: string }
  | { gif: string }
  | { react: { text: string; key: { id: string } } };
export interface IGSocket {
  ev: EventEmitter;
  client: any;
  connect(): Promise<void>;
  /** v0.5: reanuda SOLO reutilizando la sesión guardada (nunca re-login por contraseña) */
  reconnect(): Promise<void>;
  sendMessage(from: string, content: Content, options?: { quoted?: { id: string } }): Promise<unknown>;
  chats: Record<string, (...args: any[]) => Promise<any>>;
  groups: Record<string, (...args: any[]) => Promise<any>>;
  users: Record<string, (...args: any[]) => Promise<any>>;
  posts: Record<string, (...args: any[]) => Promise<any>>;
  stories: Record<string, (...args: any[]) => Promise<any>>;
  notes: Record<string, (...args: any[]) => Promise<any>>;
  search: Record<string, (...args: any[]) => Promise<any>>;
  notifications: Record<string, (...args: any[]) => Promise<any>>;
  end(): void;
  logout(): Promise<void>;
}
export function makeIGSocket(options: SocketOptions): IGSocket;
export function useFileAuthState(folder: string): AuthState;
export function useMultiUserAuthState(root: string, username: string): AuthState;
export class InstagramError extends Error { kind: string }
export class Client { constructor(options?: object) }
export default makeIGSocket;
