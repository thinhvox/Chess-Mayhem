import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';

export const PASSWORD = 'e2e-password-123';
export const uniqueName = (prefix: string): string => `${prefix}_${randomBytes(4).toString('hex')}`;

export const square = (page: Page, sq: string) => page.locator(`[data-square="${sq}"]`);

/**
 * Registers through the real UI (register page), in the language currently selected. The 10
 * recovery codes shown once after registration (PLAN-M5 C-01) are returned.
 */
export async function registerViaUi(page: Page, username: string): Promise<string[]> {
  await page.goto('/#/register');
  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.locator('form button[type="submit"]').click();
  const codes = page.locator('.recovery-codes code');
  await expect(codes).toHaveCount(10);
  const list = await codes.allTextContents();
  await page.locator('.recovery-codes button').last().click();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.locator('.app-header .user')).toContainText(username);
  return list;
}

/** A logged-in browser context, registered through the API (with CSRF like the web client). */
export async function userContext(
  browser: Browser,
  baseURL: string,
  username: string,
  locale: 'en' | 'vi' = 'en',
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL });
  await context.addInitScript((l) => localStorage.setItem('chess.locale', l), locale);
  const origin = new URL(baseURL).origin;
  const csrf = await context.request.get('/api/v1/csrf');
  const { token } = (await csrf.json()) as { token: string };
  const res = await context.request.post('/api/v1/auth/register', {
    headers: { origin, 'x-csrf-token': token },
    data: { username, password: PASSWORD },
  });
  expect(res.status(), await res.text()).toBe(201);
  const page = await context.newPage();
  return { context, page };
}

/** Host creates a room from the lobby UI; returns the room code. */
export async function createRoom(
  page: Page,
  opts: { color: 'white' | 'black'; laws: boolean },
): Promise<string> {
  await page.goto('/#/');
  const form = page.locator('.lobby form').first();
  await form.locator(`input[name="color"][value="${opts.color}"]`).check();
  const laws = form.locator('input[type="checkbox"]');
  if (opts.laws) await laws.check();
  else await laws.uncheck();
  await form.locator('button[type="submit"]').click();
  const code = page.locator('.room-code');
  await expect(code).toHaveText(/^[2-9A-Z]{8}$/);
  return (await code.textContent())!.trim();
}

/** Both players reach the match page (guest through the invitation link). */
export async function startMatch(host: Page, guest: Page, code: string): Promise<void> {
  await guest.goto(`/#/join/${code}`);
  await expect(guest).toHaveURL(/#\/match\//);
  await expect(host).toHaveURL(/#\/match\//);
  await expect(host.locator('.board')).toBeVisible();
  await expect(guest.locator('.board')).toBeVisible();
}

/**
 * Plays one move by clicking (from, then a highlighted target), then waits until the other
 * player's board shows it: the server accepted the move and broadcast the new state.
 */
export async function play(mover: Page, other: Page, uci: string): Promise<void> {
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  await square(mover, from).click();
  await expect(square(mover, to)).toHaveClass(/target/);
  await square(mover, to).click();
  // Players may use different languages: compare "empty / not empty", not piece names.
  const EMPTY = /, (empty|trống)$/;
  await expect(square(other, from)).toHaveAttribute('aria-label', EMPTY);
  await expect(square(other, to)).not.toHaveAttribute('aria-label', EMPTY);
}
