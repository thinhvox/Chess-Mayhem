import en from '../locales/en.json' with { type: 'json' };
import vi from '../locales/vi.json' with { type: 'json' };

/** Supported locales. Vietnamese is the default (project owner's language). */
export const LOCALES = ['vi', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'vi';
/** Locale used when a key is missing (should never happen: CI runs the missing-key check). */
export const FALLBACK_LOCALE: Locale = 'en';

export type Dictionary = { [key: string]: string | Dictionary };

export const dictionaries: Record<Locale, Dictionary> = { vi, en };

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

function lookup(dict: Dictionary, key: string): string | undefined {
  let node: string | Dictionary | undefined = dict;
  for (const part of key.split('.')) {
    if (typeof node !== 'object') return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
}

/**
 * Translates `key` (dot path, e.g. "errors.MOVE_ILLEGAL") and fills {{name}} placeholders.
 * Format is compatible with i18next so the web app can load the same JSON files.
 */
export function translate(
  locale: Locale,
  key: string,
  params: Record<string, string | number> = {},
): string {
  const template = lookup(dictionaries[locale], key) ?? lookup(dictionaries[FALLBACK_LOCALE], key);
  if (template === undefined) return key;
  return template.replace(/\{\{(\w+)\}\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

export function hasKey(locale: Locale, key: string): boolean {
  return lookup(dictionaries[locale], key) !== undefined;
}

export { checkDictionaries, flattenDictionary, type I18nIssue } from './check.js';
