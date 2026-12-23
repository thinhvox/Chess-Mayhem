import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { io } from 'socket.io-client';
import { loadEnvFile } from '../apps/server/src/db/env.js';
import { createRoom, play, square, startMatch, uniqueName, userContext } from './helpers.js';

// Registrations are rate limited per IP (5 per 10 min): this file registers 3 accounts and the
// game spec 2, all from the same machine. Accounts are shared by the tests below.
interface Player {
  readonly name: string;
  readonly context: BrowserContext;
  readonly page: Page;
}
// One shared match: a failure skips the rest instead of re-registering (rate limit).
test.describe.configure({ mode: 'serial' });

let carol: Player;
let dave: Player;
let eve: Player;

test.beforeAll(async ({ browser, baseURL }) => {
  const make = async (prefix: string): Promise<Player> => {
    const name = uniqueName(prefix);
    return { name, ...(await userContext(browser, baseURL!, name)) };
  };
  carol = await make('carol');
  dave = await make('dave');
  eve = await make('eve');
});

test.afterAll(async () => {
  for (const p of [carol, dave, eve]) await p?.context.close();
});

test('a player goes offline, the opponent is told, the player comes back and play goes on', async () => {
  const code = await createRoom(carol.page, { color: 'white', laws: false });
  await startMatch(carol.page, dave.page, code);
  // Both first moves are made (otherwise the first-move timer would abort the match), then Dave,
  // to move, loses the network: his clock keeps running, the server notices and tells Carol.
  await play(carol.page, dave.page, 'e2e4');
  await play(dave.page, carol.page, 'e7e5');
  await play(carol.page, dave.page, 'g1f3');

  await dave.context.setOffline(true);
  await expect(dave.page.locator('.banner.warn')).toContainText('reconnecting', {
    timeout: 60_000,
  });
  await expect(carol.page.getByText(`${dave.name} lost connection.`)).toBeVisible({
    timeout: 60_000,
  });
  await expect(carol.page.locator('.player-bar .presence.off')).toHaveCount(1);

  await dave.context.setOffline(false);
  await expect(dave.page.locator('.banner.warn')).toHaveCount(0, { timeout: 30_000 });
  await expect(carol.page.getByText(`${dave.name} is back.`)).toBeVisible({ timeout: 30_000 });
  await expect(carol.page.locator('.player-bar .presence.off')).toHaveCount(0);
  // The state was resynchronised: Dave still sees 2. Nf3 and can answer.
  await play(dave.page, carol.page, 'b8c6');
  await play(carol.page, dave.page, 'f1c4');
});

test('opening the match on a second device moves control there', async () => {
  const matchUrl = dave.page.url();
  const second = await dave.context.newPage();
  await second.goto(matchUrl);
  await expect(second.locator('.board')).toBeVisible();
  await expect(dave.page.locator('.banner.warn')).toContainText('another', { timeout: 15_000 });
  // The old tab cannot move any more; the new one can.
  await play(second, carol.page, 'g8f6');
  // Take control back on the first tab.
  await dave.page.locator('.banner.warn button').click();
  await expect(dave.page.locator('.banner.warn')).toHaveCount(0);
  await expect(second.locator('.banner.warn')).toBeVisible();
  await second.close();
});

test('malicious clients: outsider, forged session, missing CSRF, foreign origin', async ({
  browser,
  baseURL,
}) => {
  // A logged-in outsider opening someone else's match.
  const matchUrl = carol.page.url();
  await eve.page.goto(matchUrl);
  await expect(eve.page.getByRole('alert')).toHaveText('You are not a player in this match.');
  await expect(eve.page.locator('.board')).toHaveCount(0);

  // A forged session cookie is not a session: the app asks to log in.
  const forged = await browser.newContext({ baseURL: baseURL! });
  await forged.addCookies([{ name: 'sid', value: 'A'.repeat(43), url: baseURL! }]);
  const fp = await forged.newPage();
  await fp.goto('/#/');
  await expect(fp).toHaveURL(/#\/login/);
  expect((await forged.request.get('/api/v1/me')).status()).toBe(401);
  await forged.close();

  // State-changing requests need our Origin and the CSRF token.
  const origin = new URL(baseURL!).origin;
  const noToken = await eve.context.request.post('/api/v1/rooms', {
    headers: { origin },
    data: { timeControl: { initialMs: 300_000, incrementMs: 0 }, colorPref: 'white', laws: true },
  });
  expect(noToken.status()).toBe(403);
  const token = (
    (await (await eve.context.request.get('/api/v1/csrf')).json()) as { token: string }
  ).token;
  const foreign = await eve.context.request.post('/api/v1/rooms', {
    headers: { origin: 'http://evil.example', 'x-csrf-token': token },
    data: { timeControl: { initialMs: 300_000, incrementMs: 0 }, colorPref: 'white', laws: true },
  });
  expect(foreign.status()).toBe(403);

  // A WebSocket opened from another site is refused, even with a valid session cookie.
  const cookies = await eve.context.cookies();
  const cookie = cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  const refused = await new Promise<string>((resolve) => {
    const s = io(origin, {
      path: '/socket.io',
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: { origin: 'http://evil.example', cookie },
    });
    s.on('connect', () => {
      s.close();
      resolve('connected');
    });
    s.on('connect_error', () => {
      s.close();
      resolve('refused');
    });
  });
  expect(refused).toBe('refused');
});

// PLAN-M4 M4.4 (here to reuse an account: registrations are rate limited per IP).
test('playing the computer from the lobby: it answers moves, its name is translated', async () => {
  const page = eve.page;
  await page.goto('/#/');
  const form = page.locator('.ai-form');
  await form.locator('input[name="ai-level"][value="easy"]').check();
  await form.locator('input[name="ai-color"][value="white"]').check();
  await form.locator('input[name="ai-laws"]').uncheck();
  await form.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/#\/match\//);
  await expect(page.locator('.player-bar').first()).toContainText('Computer (Easy)');
  await page.locator('[data-square="e2"]').click();
  await page.locator('[data-square="e4"]').click();
  // The computer's reply arrives by itself: two moves in the list, White to move again.
  await expect(page.locator('.move-list li')).toHaveCount(1); // one row: "1. e4 …"
  await expect(page.getByTestId('status')).toContainText('Your move', { timeout: 15_000 });
  // Language switch renames the computer.
  await page.locator('.lang select').selectOption('vi');
  await expect(page.locator('.player-bar').first()).toContainText('Máy (Dễ)');
  await page.getByRole('button', { name: 'Đầu hàng' }).click();
  await page.getByRole('button', { name: 'Đồng ý', exact: true }).click();
  await expect(page.getByTestId('status')).toContainText('Đen thắng');
  await page.locator('.lang select').selectOption('en');
  // A rematch with the computer starts at once, with the other colour: it plays first now.
  const old = page.url();
  await page.getByRole('dialog').getByRole('button', { name: 'Rematch' }).click();
  await expect(page).not.toHaveURL(old);
  await expect(page.getByTestId('status')).toContainText('Black must make a first move', {
    timeout: 15_000,
  });
  await expect(page.locator('.square').first()).toHaveAttribute('data-square', 'h1');
  await page.getByRole('button', { name: 'Resign' }).click();
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(page.getByTestId('status')).toContainText('White wins');
});

test('tutorial, and a board look that follows the account to another browser', async ({
  browser,
  baseURL,
}) => {
  const page = eve.page;
  await page.goto('/#/tutorial');
  await page.getByRole('button', { name: 'Continue' }).click();
  await square(page, 'e2').click();
  await square(page, 'e4').click();
  await expect(page.locator('.tutorial-result')).toContainText('That’s it!');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'The rook' })).toBeVisible();

  await page.goto('/#/settings');
  await page.getByRole('radio', { name: 'Wood' }).click();
  await page.getByRole('radio', { name: 'Modern' }).click();
  await expect(page.getByRole('status')).toContainText('Saved');
  const other = await browser.newContext({ baseURL: baseURL! });
  await other.addCookies(await eve.context.cookies());
  const fresh = await other.newPage();
  await fresh.goto('/#/tutorial');
  await expect(fresh.locator('html')).toHaveAttribute('data-board', 'wood');
  await expect(square(fresh, 'e1').locator('svg')).toHaveClass(/look-modern/);
  await other.close();
});

// PLAN-M6 M6.7: friends, notifications, direct chat, blocking and the random queue (accounts
// reused: registrations are rate limited per IP).
test('friends, notifications, chat, random opponent and blocking', async () => {
  // End the Carol–Dave match first: nobody with an unfinished match may join the queue.
  await carol.page.getByRole('button', { name: 'Resign' }).click();
  await carol.page.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(carol.page.getByTestId('status')).toContainText('Black wins');

  // Rematch: Carol asks, Dave agrees, both land in a new match with the colours swapped.
  const old = carol.page.url();
  const dialog = (p: Page) => p.getByRole('dialog');
  await dialog(carol.page).getByRole('button', { name: 'Rematch' }).click();
  await expect(dialog(carol.page)).toContainText(`Waiting for ${dave.name}`);
  await expect(dialog(dave.page)).toContainText(`${carol.name} wants a rematch.`);
  await dialog(dave.page).getByRole('button', { name: 'Accept' }).click();
  for (const p of [carol.page, dave.page]) {
    await expect(p).not.toHaveURL(old);
    await expect(p.locator('.board')).toBeVisible();
  }
  expect(carol.page.url()).toBe(dave.page.url());
  await play(dave.page, carol.page, 'd2d4');
  await play(carol.page, dave.page, 'd7d5');
  await carol.page.getByRole('button', { name: 'Resign' }).click();
  await carol.page.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(carol.page.getByTestId('status')).toContainText('White wins');

  // Carol finds Dave and sends a friend request; Dave is told at once.
  await carol.page.goto('/#/friends');
  await carol.page.getByLabel(/Username/).fill(dave.name.slice(0, 6));
  await carol.page.getByRole('button', { name: 'Search' }).click();
  const found = carol.page.locator('.people li', { hasText: dave.name });
  await found.getByRole('button', { name: 'Add friend' }).click();
  await expect(carol.page.getByText(`Friend request sent to ${dave.name}.`)).toBeVisible();
  await expect(dave.page.getByText(`${carol.name} sent you a friend request.`)).toBeVisible();

  // Dave accepts from the friends page; Carol is told; both lists show the friend online.
  await dave.page.goto('/#/friends');
  await dave.page.getByRole('button', { name: 'Accept' }).click();
  await expect(carol.page.getByText(`${dave.name} accepted your friend request.`)).toBeVisible();
  await carol.page.reload();
  await expect(
    carol.page.locator('.people li', { hasText: dave.name }).locator('.dot.online'),
  ).toHaveCount(1);

  // Direct chat: Carol writes, Dave gets a notification, opens it and reads it.
  await carol.page
    .locator('.people li', { hasText: dave.name })
    .getByRole('link', { name: /Message/ })
    .click();
  await expect(carol.page).toHaveURL(/#\/chat\//);
  await carol.page.getByPlaceholder(/Write a message/).fill('hello 👋');
  await carol.page.getByRole('button', { name: 'Send' }).click();
  await expect(dave.page.getByText(`New message from ${carol.name}.`)).toBeVisible();
  await dave.page.goto(`/#/chat/${carol.name}`);
  await expect(dave.page.locator('.chat-text')).toHaveText('hello 👋');
  await expect(carol.page.locator('.chat-messages li.own')).toContainText('Read');

  // Random opponent: both search with the same choices and land in the same match.
  for (const p of [carol.page, dave.page]) {
    await p.goto('/#/');
    await p.getByRole('button', { name: 'Find an opponent' }).click();
  }
  // Carol lost and Dave won their match (score gap 1, distance 2): the allowed distance
  // reaches 2 after 30 s of waiting (E-03), so allow up to the 60 s "anyone" limit.
  await expect(carol.page).toHaveURL(/#\/match\//, { timeout: 70_000 });
  await expect(dave.page).toHaveURL(/#\/match\//, { timeout: 70_000 });
  expect(carol.page.url().split('#')[1]).toBe(dave.page.url().split('#')[1]);
  await expect(carol.page.locator('.board')).toBeVisible();
  // Match chat between the two players.
  await carol.page.getByPlaceholder(/Write a message/).fill('good luck');
  await carol.page.getByRole('button', { name: 'Send' }).click();
  await expect(dave.page.locator('.chat-text', { hasText: 'good luck' })).toBeVisible();

  // Eve blocks Carol from her profile: they no longer find each other.
  eve.page.once('dialog', (d) => void d.accept());
  await eve.page.goto(`/#/profile/${carol.name}`);
  await eve.page.getByRole('button', { name: 'Block' }).click();
  await expect(eve.page).toHaveURL(/#\/friends/);
  await expect(eve.page.locator('.people li', { hasText: carol.name })).toBeVisible();
  await carol.page.goto('/#/friends');
  await carol.page.getByLabel(/Username/).fill(eve.name);
  await carol.page.getByRole('button', { name: 'Search' }).click();
  await expect(carol.page.getByText('No players found.')).toBeVisible();
  await carol.page.goto(`/#/profile/${eve.name}`);
  await expect(carol.page.getByRole('alert')).toBeVisible();
});

/** Runs the real `admin:grant` CLI against the E2E database (the first Admin, PLAN-M7 F-01). */
async function grantAdmin(username: string): Promise<void> {
  loadEnvFile();
  const url = new URL(process.env.TEST_DATABASE_URL!);
  url.pathname = '/chess_e2e';
  const { stdout } = await promisify(execFile)(
    process.execPath,
    ['--import', 'tsx', 'src/admin/grant-cli.ts', username],
    {
      cwd: fileURLToPath(new URL('../apps/server/', import.meta.url)),
      env: { ...process.env, DATABASE_URL: url.toString() },
    },
  );
  expect(stdout).toContain('is now an Admin');
}

// PLAN-M7 M7.7: administration, watching, reports, sanctions, appeals, analysis, maintenance,
// changelog (same accounts: Carol and Dave are in their random match, Eve blocked Carol).
test('admin, watching, report, suspension and appeal, analysis, maintenance, changelog', async () => {
  test.skip(!!process.env.E2E_BASE_URL, 'needs the E2E database to make an Admin');
  test.setTimeout(240_000);
  await grantAdmin(eve.name);
  const ep = eve.page;
  await ep.goto('/#/friends');
  await ep.reload();
  await expect(ep.getByRole('link', { name: 'Admin' })).toBeVisible();
  // Unblock Carol, so Eve may watch her match.
  await ep.getByRole('button', { name: 'Unblock' }).click();
  await expect(ep.getByText(/is unblocked/)).toBeVisible();

  // Admin settings: no viewer delay for this test; a changelog entry.
  await ep.goto('/#/admin');
  await ep.getByRole('tab', { name: 'Settings' }).click();
  await ep.getByLabel('Viewer delay (seconds)').fill('0');
  await ep.getByRole('button', { name: 'Save' }).click();
  await ep.getByRole('tab', { name: 'Changelog' }).click();
  const admin = ep.locator('.admin');
  await admin.getByLabel('Version').fill('0.7.0');
  await admin.getByLabel('Title (Vietnamese)').fill('Kiểm duyệt');
  await admin.getByLabel('Title (English)').fill('Moderation');
  await admin.getByLabel('Text (Vietnamese)').fill('Báo cáo và kháng nghị.');
  await admin.getByLabel('Text (English)').fill('Reports and appeals.');
  await admin.getByRole('button', { name: 'Add' }).click();
  await expect(admin.getByText('0.7.0 — Kiểm duyệt / Moderation')).toBeVisible();

  // Eve watches the random match (public) and sees the moves.
  await ep.goto('/#/watch');
  await ep.locator('.live-list a', { hasText: carol.name }).click();
  await expect(ep.getByText(/Shown 0 s late/)).toBeVisible();
  // The previous test left Carol on Eve's profile: back to the match (Dave is still on it).
  await carol.page.goto(dave.page.url());
  await expect(carol.page.locator('.board')).toBeVisible();
  const carolColor = await carol.page.locator('.player-bar').last().getAttribute('data-color');
  const [white, black] = carolColor === 'w' ? [carol, dave] : [dave, carol];
  await play(white.page, black.page, 'e2e4');
  await play(black.page, white.page, 'e7e5');
  await expect(ep.locator('.watch .move-list')).toContainText('e4 e5', { timeout: 15_000 });

  // Carol reports Dave from the match, then resigns.
  await carol.page.getByRole('button', { name: 'Report' }).click();
  await carol.page.getByLabel('Reason').selectOption({ label: 'Spam' });
  await carol.page.getByRole('button', { name: 'Send report' }).click();
  await expect(carol.page.getByText('Report sent. Thank you.')).toBeVisible();
  await carol.page.getByRole('button', { name: 'Resign' }).click();
  await carol.page.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(ep.locator('.watch')).toContainText('Match over', { timeout: 15_000 });

  // The basic analysis ran by itself; Carol sees it on the replay.
  await carol.page.getByRole('link', { name: 'Analyse this game' }).click();
  const analysis = carol.page.locator('.analysis');
  await expect(analysis.getByRole('status')).toHaveText('Done', { timeout: 30_000 });
  await expect(analysis.locator('.analysis-moves li')).toHaveCount(2);

  // Eve handles the report and suspends Dave.
  await ep.goto('/#/admin');
  await expect(admin.locator('.report', { hasText: dave.name })).toContainText('Spam');
  await admin
    .locator('.report', { hasText: dave.name })
    .getByRole('button', { name: 'Resolve' })
    .click();
  await expect(admin.locator('.report', { hasText: dave.name })).toHaveCount(0);
  await ep.getByRole('tab', { name: 'Sanctions' }).click();
  await admin.getByLabel('Username').fill(dave.name);
  await admin.getByRole('button', { name: 'Look up' }).click();
  await admin.getByLabel('Type').selectOption({ label: 'Suspension' });
  await admin.getByLabel('Reason').fill('test suspension');
  await admin.getByRole('button', { name: 'Apply' }).click();
  await expect(admin.getByText(/Suspension — test suspension/)).toBeVisible();

  // Dave only sees the notice; he appeals; Eve accepts; Dave is back.
  await dave.page.reload();
  await expect(
    dave.page.getByRole('heading', { name: 'Your account is restricted' }),
  ).toBeVisible();
  await expect(dave.page.getByText('Reason: test suspension')).toBeVisible();
  await dave.page.getByRole('textbox').fill('It was a test.');
  await dave.page.getByRole('button', { name: 'Send appeal' }).click();
  await expect(dave.page.getByText('Your appeal is waiting for a decision.')).toBeVisible();
  await ep.getByRole('tab', { name: 'Appeals' }).click();
  await expect(admin.getByText('It was a test.')).toBeVisible();
  await admin.getByRole('button', { name: 'Accept' }).click();
  await expect(admin.getByText('It was a test.')).toHaveCount(0);
  await dave.page.goto('/#/');
  await dave.page.reload();
  await expect(dave.page.getByRole('button', { name: 'Find an opponent' })).toBeVisible();

  // Maintenance banner for everyone, then off again.
  await ep.getByRole('tab', { name: 'Settings' }).click();
  await admin.getByLabel('Maintenance').selectOption({ label: 'No new matches' });
  await admin.getByLabel('Notice shown to everyone').fill('Back soon');
  await admin.getByRole('button', { name: 'Save' }).click();
  await carol.page.goto('/#/');
  await carol.page.reload();
  await expect(carol.page.locator('.banner[role="status"]')).toContainText('Back soon');
  await admin.getByLabel('Maintenance').selectOption({ label: 'Off' });
  await admin.getByRole('button', { name: 'Save' }).click();

  // Changelog and help are public pages.
  await carol.page.goto('/#/changelog');
  await expect(carol.page.getByRole('heading', { name: '0.7.0 — Moderation' })).toBeVisible();
  await carol.page.goto('/#/help');
  await expect(carol.page.getByRole('heading', { name: 'Special laws' })).toBeVisible();
});
