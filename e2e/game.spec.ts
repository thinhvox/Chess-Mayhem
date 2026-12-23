import { expect, test } from '@playwright/test';
import { createRoom, play, registerViaUi, startMatch, uniqueName } from './helpers.js';

// PLAN-M3 acceptance 1–2: two browsers register, create a private room, join by link, play a
// game with a special-law vote (announced, then in force one round later: D-019), and see the
// result. One player uses English, the other Vietnamese. Then (PLAN-M5) replay, profile,
// privacy settings, avatar and password reset with a recovery code.
test('two browsers play a full game with a law vote (EN + VI)', async ({ browser, baseURL }) => {
  const aliceCtx = await browser.newContext({ baseURL: baseURL! });
  const bobCtx = await browser.newContext({ baseURL: baseURL! });
  const alice = await aliceCtx.newPage();
  const bob = await bobCtx.newPage();

  // Alice: English. Bob: switches the interface to Vietnamese before registering.
  await alice.goto('/');
  await alice.locator('.lang select').selectOption('en');
  const aliceName = uniqueName('alice');
  const aliceCodes = await registerViaUi(alice, aliceName);
  await bob.goto('/');
  await bob.locator('.lang select').selectOption('vi');
  await expect(bob.locator('html')).toHaveAttribute('lang', 'vi');
  const bobName = uniqueName('bob');
  await registerViaUi(bob, bobName);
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
  // Black answers with a premove: entered now, played by itself once White has moved.
  await bob.locator('[data-square="h7"]').click();
  await bob.locator('[data-square="h6"]').click();
  await expect(bob.locator('.square.premove')).toHaveCount(2);
  await alice.locator('[data-square="h2"]').click();
  await alice.locator('[data-square="h3"]').click();
  for (const page of [alice, bob]) {
    await expect(page.locator('[data-square="h6"] svg')).toHaveCount(1);
    await expect(page.locator('[data-square="h7"] svg')).toHaveCount(0);
  }
  await expect(bob.locator('.square.premove')).toHaveCount(0);
  await expect(alice.getByText(/is now in force for/).first()).toBeVisible();
  await expect(bob.getByText(/có hiệu lực trong/).first()).toBeVisible();
  await expect(alice.locator('.laws-panel li:not(.pending)')).toHaveCount(1);
  await expect(bob.locator('.laws-panel li:not(.pending)')).toHaveCount(1);

  // White resigns: both see the final result in their own language.
  await alice.getByRole('button', { name: 'Resign' }).click();
  await alice.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(alice.getByTestId('status')).toContainText('Black wins');
  await expect(bob.getByTestId('status')).toContainText('Đen thắng');
  await expect(alice.getByRole('dialog')).toContainText('You lost');
  await expect(bob.getByRole('dialog')).toContainText('Bạn thắng!');
  await alice.getByRole('button', { name: 'Close' }).click();
  await expect(alice.getByRole('link', { name: 'Back to the lobby' })).toBeVisible();
  // The board no longer accepts moves.
  await alice.locator('[data-square="g2"]').click();
  await expect(alice.locator('.square.target')).toHaveCount(0);

  // PLAN-M5: the replay is rebuilt by the server — moves, every vote, the law, the resignation.
  await alice.getByRole('link', { name: 'Watch the replay' }).click();
  await expect(alice).toHaveURL(/#\/replay\//);
  const position = alice.locator('.replay-position');
  await expect(position).toHaveText('Move 12 of 12 · h6');
  const timeline = alice.locator('.timeline');
  await expect(timeline).toContainText('White voted for');
  await expect(timeline).toContainText('Black voted for');
  await expect(timeline).toContainText('White resigned');
  await expect(alice.locator('.stats')).toContainText('Moves played12');
  await alice.getByRole('button', { name: 'Go to start' }).click();
  await expect(position).toHaveText('Starting position');
  await alice.getByRole('button', { name: 'Next move' }).click();
  await expect(position).toHaveText('Move 1 of 12 · a3');
  await expect(alice.locator('[data-square="a3"]')).toHaveAttribute('aria-label', 'a3, white pawn');

  // Profile: one loss against a person; the history links to the replay.
  await alice.getByRole('link', { name: 'My profile' }).click();
  await expect(alice.locator('.records')).toContainText('Against peopleWins0Losses1Draws0');
  const row = alice.locator('table.history tbody tr');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(bobName);
  await expect(row).toContainText('Loss');

  // Privacy: Bob cannot see Alice's history until she makes it public in Settings.
  await bob.goto(`/#/profile/${aliceName}`);
  await expect(
    bob.getByText('Lịch sử trận của người chơi này đang ở chế độ riêng tư.'),
  ).toBeVisible();
  await alice.getByRole('link', { name: 'Settings' }).click();
  await alice.getByLabel('Who can see my match history and replays').selectOption('public');
  await expect(alice.getByRole('status')).toHaveText('Saved');
  await alice.getByRole('radio', { name: 'Avatar: queen, blue' }).click();
  await expect(alice.getByRole('radio', { name: 'Avatar: queen, blue' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await bob.reload();
  await expect(bob.locator('table.history tbody tr')).toContainText('Thua');
  await expect(bob.getByRole('img', { name: 'Ảnh đại diện: hậu, xanh dương' })).toBeVisible();

  // Forgotten password: a recovery code resets it once.
  await alice.getByRole('button', { name: 'Log out' }).first().click();
  await expect(alice).toHaveURL(/#\/login/);
  await alice.getByRole('link', { name: 'Forgot your password?' }).click();
  // The login page has a "username" field too: wait until the next page is really there.
  await expect(alice.locator('input[name="code"]')).toBeVisible();
  await alice.locator('input[name="username"]').fill(aliceName);
  await alice.locator('input[name="code"]').fill(aliceCodes[0]!);
  await alice.locator('input[name="newPassword"]').fill('a brand new password');
  await alice.getByRole('button', { name: 'Reset password' }).click();
  await expect(alice.locator('.app-header .user')).toContainText(aliceName);

  await aliceCtx.close();
  await bobCtx.close();
});
