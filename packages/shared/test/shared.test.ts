import { describe, expect, it } from 'vitest';
import { LOCALES, hasKey } from '@chess/i18n';
import {
  ALL_ERROR_CODES,
  ROOM_CODE_ALPHABET,
  TIME_PRESETS,
  createRoomBodySchema,
  isErrorCode,
  loginBodySchema,
  movePayloadSchema,
  registerBodySchema,
  roomCodeSchema,
  timeControlSchema,
  votePayloadSchema,
} from '../src/index.js';

const MATCH = '0b6f3c1e-8a4d-4f7e-9c2a-1d5e6f7a8b9c';

describe('error codes', () => {
  it('every code (server and engine) is translated in every locale', () => {
    for (const locale of LOCALES)
      for (const code of ALL_ERROR_CODES) expect(hasKey(locale, `errors.${code}`), code).toBe(true);
  });
  it('isErrorCode', () => {
    expect(isErrorCode('ROOM_FULL')).toBe(true);
    expect(isErrorCode('MOVE_ILLEGAL')).toBe(true);
    expect(isErrorCode('nope')).toBe(false);
  });
});

describe('REST schemas', () => {
  it('register: username 3–20 of [A-Za-z0-9_], password 8–128', () => {
    expect(registerBodySchema.safeParse({ username: 'an_1', password: '12345678' }).success).toBe(
      true,
    );
    for (const username of ['ab', 'a'.repeat(21), 'có dấu', 'a b', '<script>'])
      expect(registerBodySchema.safeParse({ username, password: '12345678' }).success).toBe(false);
    for (const password of ['1234567', 'x'.repeat(129)])
      expect(registerBodySchema.safeParse({ username: 'abc', password }).success).toBe(false);
  });
  it('rejects unknown fields (strict objects)', () => {
    expect(
      registerBodySchema.safeParse({ username: 'abc', password: '12345678', role: 'admin' })
        .success,
    ).toBe(false);
    expect(loginBodySchema.safeParse({ username: 'abc', password: 'x', extra: 1 }).success).toBe(
      false,
    );
  });
  it('time control: presets are valid; out-of-range values are not', () => {
    for (const tc of TIME_PRESETS) expect(timeControlSchema.safeParse(tc).success).toBe(true);
    for (const tc of [
      { initialMs: 59_000, incrementMs: 0 },
      { initialMs: 181 * 60_000, incrementMs: 0 },
      { initialMs: 60_000, incrementMs: 61_000 },
      { initialMs: 60_500, incrementMs: 0 },
      { initialMs: 60_000, incrementMs: -1_000 },
    ])
      expect(timeControlSchema.safeParse(tc).success).toBe(false);
  });
  it('create room', () => {
    const ok = { timeControl: TIME_PRESETS[0], colorPref: 'random', laws: true };
    expect(createRoomBodySchema.safeParse(ok).success).toBe(true);
    expect(createRoomBodySchema.safeParse({ ...ok, colorPref: 'red' }).success).toBe(false);
  });
  it('room code: normalised to upper case, only the unambiguous alphabet', () => {
    expect(roomCodeSchema.parse(' abcd2345 ')).toBe('ABCD2345');
    for (const bad of ['ABCD234', 'ABCD23450', 'ABCD234O', 'ABCD2341', 'ABCD234U'])
      expect(roomCodeSchema.safeParse(bad).success).toBe(false);
    expect(ROOM_CODE_ALPHABET).toHaveLength(30);
  });
});

describe('socket payload schemas', () => {
  const base = { matchId: MATCH, clientActionId: 'abcDEF12_-' };
  it('move', () => {
    expect(movePayloadSchema.safeParse({ ...base, expectedVersion: 3, uci: 'e7e8q' }).success).toBe(
      true,
    );
    for (const uci of ['e7e8k', 'e9e8', 'e2-e4', 'O-O', ''])
      expect(movePayloadSchema.safeParse({ ...base, expectedVersion: 3, uci }).success).toBe(false);
    expect(movePayloadSchema.safeParse({ ...base, expectedVersion: -1, uci: 'e2e4' }).success).toBe(
      false,
    );
    expect(
      movePayloadSchema.safeParse({ ...base, expectedVersion: 0, uci: 'e2e4', at: 0 }).success,
    ).toBe(false); // the client cannot send a time (the server's clock decides)
  });
  it('vote, ids', () => {
    expect(votePayloadSchema.safeParse({ ...base, lawId: 'L-001' }).success).toBe(true);
    expect(votePayloadSchema.safeParse({ ...base, lawId: 'L-1' }).success).toBe(false);
    expect(votePayloadSchema.safeParse({ ...base, matchId: 'x', lawId: 'L-001' }).success).toBe(
      false,
    );
    expect(
      votePayloadSchema.safeParse({ ...base, clientActionId: 'short', lawId: 'L-001' }).success,
    ).toBe(false);
  });
});
