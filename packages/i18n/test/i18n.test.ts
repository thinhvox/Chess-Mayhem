import { describe, expect, it } from 'vitest';
import { checkDictionaries, dictionaries, hasKey, isLocale, translate } from '../src/index.js';

describe('i18n', () => {
  it('all locales have the same non-empty keys and placeholders', () => {
    expect(checkDictionaries(dictionaries)).toEqual([]);
  });

  it('detects missing, empty and mismatched entries', () => {
    const issues = checkDictionaries({
      en: { a: 'A', b: 'Hi {{name}}', c: 'C' },
      vi: { a: '', b: 'Chào {{ten}}' },
    });
    expect(issues).toEqual([
      { locale: 'vi', key: 'a', problem: 'empty' },
      { locale: 'vi', key: 'b', problem: 'placeholders' },
      { locale: 'vi', key: 'c', problem: 'missing' },
    ]);
  });

  it('translates with placeholders in both languages', () => {
    expect(translate('en', 'cli.toMove', { color: 'White' })).toBe('White to move.');
    expect(translate('vi', 'cli.toMove', { color: 'Trắng' })).toBe('Trắng đi.');
    expect(translate('vi', 'errors.MOVE_ILLEGAL')).toBe(
      'Nước đi này không hợp lệ ở thế cờ hiện tại.',
    );
  });

  it('returns the key for unknown keys and leaves unknown placeholders', () => {
    expect(translate('vi', 'no.such.key')).toBe('no.such.key');
    expect(translate('en', 'cli.toMove')).toBe('{{color}} to move.');
  });

  it('validates locale names', () => {
    expect(isLocale('vi')).toBe(true);
    expect(isLocale('fr')).toBe(false);
    expect(hasKey('en', 'color.w')).toBe(true);
    expect(hasKey('en', 'color')).toBe(false);
  });
});
