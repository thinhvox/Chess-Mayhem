import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AnalysisProgress, AnalysisView, Notification } from '@chess/shared';
import { createTestApp, type TestApp } from './helpers/app.js';
import { Player, listen, play, startMatch } from './helpers/socket.js';

// PLAN-M7 M7.4: post-match analysis in a worker thread, FIFO, progress, cancel (real Postgres).
let t: TestApp;
let url: string;
const people: Player[] = [];
beforeAll(async () => {
  t = await createTestApp();
  url = await listen(t);
});
afterAll(async () => {
  for (const p of people) p.close();
  await t?.close();
});

type Watcher = Player & { notes: Notification[]; progress: AnalysisProgress[] };
let n = 0;
function watch(p: Player): Watcher {
  const w = p as Watcher;
  w.notes = [];
  w.progress = [];
  p.socket.on('notify', (x) => w.notes.push(x));
  p.socket.on('analysis:progress', (x) => w.progress.push(x));
  people.push(p);
  return w;
}
/** A finished match (White resigns after the moves). */
async function finished(ucis: string[]): Promise<[Watcher, Watcher, string]> {
  const [w, b] = await startMatch(t, url, [`aw_${n++}`, `ab_${n++}`], { laws: false });
  const pair: [Watcher, Watcher] = [watch(w), watch(b)];
  await play(t, w, b, ucis);
  expect((await w.simple('match:resign')).ok).toBe(true);
  await w.waitFor((s) => s.status === 'finished');
  return [...pair, w.matchId];
}
const list = async (p: Player, id: string): Promise<AnalysisView[]> =>
  ((await p.http.get(`/matches/${id}/analysis`)).body as { analyses: AnalysisView[] }).analyses;
async function until<T>(get: () => Promise<T>, ok: (v: T) => boolean, ms = 30_000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const v = await get();
    if (ok(v)) return v;
    if (Date.now() > end) throw new Error(`timed out: ${JSON.stringify(v).slice(0, 300)}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}
const SHORT = ['e2e4', 'e7e5', 'g1f3', 'd8g5', 'f3g5'];
const LONG = [
  'e2e4',
  'e7e5',
  'g1f3',
  'b8c6',
  'f1c4',
  'g8f6',
  'd2d3',
  'f8c5',
  'c2c3',
  'd7d6',
  'b1d2',
  'a7a6',
  'b2b4',
  'c5a7',
  'a2a4',
  'c8e6',
];

describe('basic analysis (F-11)', () => {
  it('runs by itself when a match finishes; only the players see it', async () => {
    const [w, b, id] = await finished(SHORT);
    const [basic] = await until(
      () => list(b, id),
      (a) => a[0]?.status === 'done',
    );
    expect(basic).toMatchObject({ level: 'basic', status: 'done', requestedBy: null });
    expect(basic!.result!.moves.map((m) => m.san)).toEqual(['e4', 'e5', 'Nf3', 'Qg5', 'Nxg5']);
    expect(basic!.result!.moves[3]).toMatchObject({ label: 'blunder', explanation: 'hangs_piece' });
    expect(await list(w, id)).toEqual([basic]);
    expect(w.progress.some((p) => p.matchId === id && p.level === 'basic')).toBe(true);
    // Basic belongs to nobody: it cannot be cancelled or deleted.
    expect((await w.http.request('DELETE', `/matches/${id}/analysis/basic`)).status).toBe(404);
    const stranger = watch(await Player.create(t, url, `as_${n++}`));
    expect((await stranger.http.get(`/matches/${id}/analysis`)).status).toBe(404);
    expect(
      (await stranger.http.post(`/matches/${id}/analysis`, { level: 'advanced' })).status,
    ).toBe(404);
  });

  it('a match in progress cannot be analysed yet', async () => {
    const [w, b] = await startMatch(t, url, [`aw_${n++}`, `ab_${n++}`], { laws: false });
    people.push(w, b);
    const res = await w.http.post(`/matches/${w.matchId}/analysis`, { level: 'advanced' });
    expect(res.body).toEqual({ code: 'MATCH_NOT_FINISHED' });
    expect(await list(w, w.matchId)).toEqual([]);
  });
});

describe('requested analysis (F-11)', () => {
  it('Advanced on request: busy while running, notifies the requester, may be deleted', async () => {
    const [w, b, id] = await finished(SHORT);
    const res = await w.http.post(`/matches/${id}/analysis`, { level: 'advanced' });
    expect(res.status).toBe(202);
    expect((res.body as { analysis: AnalysisView }).analysis).toMatchObject({
      level: 'advanced',
      status: 'queued',
      requestedBy: w.name,
    });
    expect((await w.http.post(`/matches/${id}/analysis`, { level: 'advanced' })).body).toEqual({
      code: 'ANALYSIS_BUSY',
    });
    expect((await w.http.post(`/matches/${id}/analysis`, { level: 'basic' })).status).toBe(400);
    const all = await until(
      () => list(b, id),
      (a) => a.length === 2 && a.every((x) => x.status === 'done'),
    );
    expect(all.map((a) => a.level)).toEqual(['basic', 'advanced']);
    await until(
      async () => w.notes,
      (notes) => notes.some((x) => x.type === 'analysis_done'),
    );
    expect(w.notes).toContainEqual({ type: 'analysis_done', matchId: id, level: 'advanced' });
    expect(b.notes.filter((x) => x.type === 'analysis_done')).toEqual([]);
    // Only the requester deletes it.
    expect((await b.http.request('DELETE', `/matches/${id}/analysis/advanced`)).status).toBe(404);
    expect((await w.http.request('DELETE', `/matches/${id}/analysis/advanced`)).status).toBe(204);
    expect((await list(w, id)).map((a) => a.level)).toEqual(['basic']);
  });

  it('one job at a time, first come first served; cancelling frees the queue', async () => {
    const [w1, , long] = await finished(LONG);
    const [w2, , short] = await finished(SHORT);
    // Let both Basic analyses finish first.
    await until(
      () => list(w1, long),
      (a) => a[0]?.status === 'done',
    );
    await until(
      () => list(w2, short),
      (a) => a[0]?.status === 'done',
    );

    expect((await w1.http.post(`/matches/${long}/analysis`, { level: 'deep' })).status).toBe(202);
    expect((await w2.http.post(`/matches/${short}/analysis`, { level: 'advanced' })).status).toBe(
      202,
    );
    const running = await until(
      () => list(w1, long),
      (a) => a.find((x) => x.level === 'deep')?.progress !== null && a[1]?.status === 'running',
    );
    expect(running[1]!.progress!.total).toBe(LONG.length);
    // The second job waits behind the first.
    expect((await list(w2, short)).find((a) => a.level === 'advanced')!.status).toBe('queued');
    const cancelled = await w1.http.post(`/matches/${long}/analysis/deep/cancel`);
    expect((cancelled.body as { analysis: AnalysisView }).analysis.status).toBe('cancelled');
    await until(
      () => list(w2, short),
      (a) => a.find((x) => x.level === 'advanced')?.status === 'done',
    );
    expect((await list(w1, long)).find((a) => a.level === 'deep')).toMatchObject({
      status: 'cancelled',
      result: null,
    });
    // A new request replaces the cancelled one.
    expect((await w1.http.post(`/matches/${long}/analysis`, { level: 'deep' })).status).toBe(202);
    expect((await w1.http.post(`/matches/${long}/analysis/deep/cancel`)).status).toBe(200);
  }, 60_000);
});
