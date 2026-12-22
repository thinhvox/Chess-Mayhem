import { expect, test } from '@playwright/test';
import { createRoom, play, registerViaUi, startMatch, uniqueName } from './helpers.js';

// PLAN-M3 acceptance 1–2: two browsers register, create a private room, join by link, play a
// game with a special-law vote (announced, then in force one round later: D-019), and see the
// result. One player uses English, the other Vietnamese.
test('two browsers play a full game with a law vote (EN + VI)', async ({ browser, baseURL }) => {
  const aliceCtx = await browser.newContext({ baseURL: baseURL! });
  const bobCtx = await browser.newContext({ baseURL: baseURL! });
  const alice = await aliceCtx.newPage();
  const bob = await bobCtx.newPage();

  // Alice: English. Bob: switches the interface to Vietnamese before registering.
  await alice.goto('/');
  await alice.locator('.lang select').selectOption('en');
  await registerViaUi(alice, uniqueName('alice'));
  await bob.goto('/');
  await bob.locator('.lang select').selectOption('vi');
  await expect(bob.locator('html')).toHaveAttribute('lang', 'vi');
  await registerViaUi(bob, uniqueName('bob'));
  await expect(bob.locator('.app-header')).toContainText('Đăng xuất');

  const code = await createRoom(alice, { color: 'white', laws: true });
  await expect(alice.locator('.room h1')).toHaveText('Waiting for your opponent');
  await startMatch(alice, bob, code);
  await expect(alice.getByTestId('status')).toContainText('White must make a first move');

  // Rounds 1–5: quiet pawn moves (legal whatever law is voted later).
  for (const [w, b] of [
    ['a2a3', 'a7a6'],
    ['b2b3', 'b7b6'],
    ['c2c3', 'c7c6'],
    ['d2d3', 'd7d6'],
    ['e2e3', 'e7e6'],
  ] as const) {
    await play(alice, bob, w);
    await play(bob, alice, b);
  }

  // After round 5: both see the vote with 4 laws; clocks stop; votes are public.
  for (const p of [alice, bob]) {
    await expect(p.locator('.vote-panel')).toBeVisible();
    await expect(p.locator('.vote-option')).toHaveCount(4);
  }
  await expect(alice.getByTestId('status')).toContainText('vote');
  await alice.locator('.vote-option button').first().click();
  await expect(bob.locator('.vote-option').first().locator('.mark')).toBeVisible();
  await bob.locator('.vote-option button').nth(1).click();

  // The law is announced and only takes effect after round 6 (D-019).
  await expect(alice.getByText(/takes effect after round 6/).first()).toBeVisible();
  await expect(bob.getByText(/có hiệu lực sau lượt 6/).first()).toBeVisible();
  await expect(alice.locator('.vote-panel')).toHaveCount(0);
  await expect(alice.locator('.laws-panel li.pending')).toHaveCount(1);
  await expect(bob.locator('.laws-panel li.pending')).toHaveCount(1);

  // Round 6, then the law is in force.
  await play(alice, bob, 'h2h3');
  await play(bob, alice, 'h7h6');
  await expect(alice.getByText(/is now in force for/).first()).toBeVisible();
  await expect(bob.getByText(/có hiệu lực trong/).first()).toBeVisible();
  await expect(alice.locator('.laws-panel li:not(.pending)')).toHaveCount(1);
  await expect(bob.locator('.laws-panel li:not(.pending)')).toHaveCount(1);

  // White resigns: both see the final result in their own language.
  await alice.getByRole('button', { name: 'Resign' }).click();
  await alice.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(alice.getByTestId('status')).toContainText('Black wins');
  await expect(bob.getByTestId('status')).toContainText('Đen thắng');
  await expect(alice.getByRole('link', { name: 'Back to the lobby' })).toBeVisible();
  // The board no longer accepts moves.
  await alice.locator('[data-square="g2"]').click();
  await expect(alice.locator('.square.target')).toHaveCount(0);

  await aliceCtx.close();
  await bobCtx.close();
});
