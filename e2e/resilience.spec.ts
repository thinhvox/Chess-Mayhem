import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { io } from 'socket.io-client';
import { createRoom, play, startMatch, uniqueName, userContext } from './helpers.js';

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
});
