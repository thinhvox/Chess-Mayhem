import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Loads the repository's .env (if present) without overriding variables already set. */
export function loadEnvFile(): void {
  const path = fileURLToPath(new URL('../../../../.env', import.meta.url));
  if (existsSync(path)) process.loadEnvFile(path);
}
