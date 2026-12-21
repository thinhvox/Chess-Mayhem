import type { Dictionary } from './index.js';

export interface I18nIssue {
  readonly locale: string;
  readonly key: string;
  readonly problem: 'missing' | 'empty' | 'placeholders' | 'not_a_string';
}

/** Flattens a nested dictionary to "a.b.c" => value. */
export function flattenDictionary(dict: Dictionary, prefix = ''): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const [k, v] of Object.entries(dict)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      for (const [ck, cv] of flattenDictionary(v, key)) out.set(ck, cv);
    } else {
      out.set(key, v);
    }
  }
  return out;
}

const placeholders = (s: string): string =>
  [...s.matchAll(/\{\{(\w+)\}\}/g)]
    .map((m) => m[1])
    .sort()
    .join(',');

/**
 * Compares all locales: every key must exist in every locale, be a non-empty string, and use the
 * same {{placeholders}}. Returns the list of problems (empty = OK).
 */
export function checkDictionaries(dicts: Record<string, Dictionary>): I18nIssue[] {
  const flat = Object.entries(dicts).map(([locale, d]) => [locale, flattenDictionary(d)] as const);
  const allKeys = new Set<string>();
  for (const [, f] of flat) for (const k of f.keys()) allKeys.add(k);

  const issues: I18nIssue[] = [];
  for (const key of [...allKeys].sort()) {
    let reference: string | undefined;
    for (const [locale, f] of flat) {
      if (!f.has(key)) {
        issues.push({ locale, key, problem: 'missing' });
        continue;
      }
      const value = f.get(key);
      if (typeof value !== 'string') {
        issues.push({ locale, key, problem: 'not_a_string' });
        continue;
      }
      if (value.trim() === '') {
        issues.push({ locale, key, problem: 'empty' });
        continue;
      }
      const ph = placeholders(value);
      if (reference === undefined) reference = ph;
      else if (ph !== reference) issues.push({ locale, key, problem: 'placeholders' });
    }
  }
  return issues;
}
