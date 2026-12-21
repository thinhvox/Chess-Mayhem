import { createHash } from 'node:crypto';

/** IP addresses are stored only as salted hashes (ARCHITECTURE §8). */
export function hashIp(ip: string, salt: string): string {
  return createHash('sha256').update(`${salt}:${ip}`).digest('base64url');
}
