/**
 * The vocabulary of shopper actions. Every step drives the real SPA through
 * real selectors — never page.goto for something a person would click, and
 * never an API call the browser would not make.
 *
 * SELECTORS MIRROR apps/web MARKUP. If a heading, aria-label or button label
 * changes there, it changes here. They are deliberately anchored to accessible
 * names and hrefs (not classes), which is what survives styling changes.
 */

import type { Page } from "playwright";
import type { Config } from "./config.js";
import { chance, pickOne, randomInt, scroll, scrollUp, sleep, think } from "./human.js";

export interface Ctx {
  page: Page;
  cfg: Config;
  /** Ordered list of the steps this session actually performed. */
  steps: string[];
  hardNavs: number;
  softNavs: number;
}

export function createCtx(page: Page, cfg: Config): Ctx {
  return { page, cfg, steps: [], hardNavs: 0, softNavs: 0 };
}

function record(ctx: Ctx, step: string): void {
  ctx.steps.push(step);
}

export function pause(ctx: Ctx, factor = 1): Promise<void> {
  return think(ctx.cfg.think, factor);
}

/** The SPA shell is up once the header is painted. */
async function waitForShell(ctx: Ctx): Promise<void> {
  await ctx.page.locator("header").first().waitFor({ state: "visible" });
}

/** A hard navigation: address bar, bookmark, reload — a full page load. */
export async function hardNavigate(ctx: Ctx, path: string): Promise<void> {
  await ctx.page.goto(`${ctx.cfg.targetUrl}${path}`, { waitUntil: "domcontentloaded" });
  ctx.hardNavs += 1;
  record(ctx, `goto ${path}`);
  await waitForShell(ctx);
}

/**
 * Within a session ~25% of transitions are another hard navigation (a new tab,
 * a reload, a bookmark), the rest are clicks the SPA router handles. That mix
 * is what produces both page-load LCP samples and route-change views.
 */
async function transition(
  ctx: Ctx,
  path: string,
  softClick: () => Promise<boolean>,
): Promise<void> {
  if (chance(ctx.cfg.hardNavRate)) {
    await hardNavigate(ctx, path);
    return;
  }
  const clicked = await softClick();
  if (clicked) {
    ctx.softNavs += 1;
    return;
  }
  // The link a shopper would have used is not on this page (a mobile menu that
  // failed to open, an empty grid). Fall back to a hard navigation.
  await hardNavigate(ctx, path);
}

/**
 * Clicks a link if it is on screen, and waits for the SPA to route.
 *
 * `waitMs` is short by default: a missing link usually means "this shopper is
 * on mobile and the menu is closed", and the caller has a fallback ready. Steps
 * whose link only appears after an API call (the cart's Checkout button) pass a
 * longer wait.
 */
async function clickAndRoute(
  ctx: Ctx,
  selector: string,
  expectUrl: RegExp,
  waitMs = 2000,
): Promise<boolean> {
  const link = ctx.page.locator(selector).filter({ visible: true }).first();
  await link.waitFor({ state: "visible", timeout: waitMs }).catch(() => undefined);
  if ((await link.count()) === 0) return false;
  await link.scrollIntoViewIfNeeded();
  await link.click();
  await ctx.page.waitForURL(expectUrl);
  record(ctx, `click ${selector}`);
  return true;
}

// ── Browsing ────────────────────────────────────────────────────────────────

export async function readPage(ctx: Ctx): Promise<void> {
  await scroll(ctx.page, randomInt(2, 6));
  await pause(ctx);
}

export async function openHome(ctx: Ctx): Promise<void> {
  await transition(ctx, "/", () => clickAndRoute(ctx, 'header a[href="/"]', /\/$/));
}

/**
 * Category nav lives in the desktop header and behind the hamburger on mobile;
 * home also has category tiles. Try whatever is visible, open the menu if
 * nothing is.
 */
export async function openCategory(ctx: Ctx, slug: string): Promise<void> {
  const href = `a[href="/c/${slug}"]`;
  await transition(ctx, `/c/${slug}`, async () => {
    if (await clickAndRoute(ctx, href, new RegExp(`/c/${slug}`))) return true;

    const menu = ctx.page.locator('header button[aria-label="Toggle menu"]').first();
    if ((await menu.count()) === 0 || !(await menu.isVisible())) return false;
    await menu.click();
    await sleep(randomInt(200, 600));
    return clickAndRoute(ctx, href, new RegExp(`/c/${slug}`));
  });
}

/** Clicks one of the product tiles on the current grid. */
export async function openProductFromGrid(ctx: Ctx): Promise<boolean> {
  const tiles = ctx.page.locator('a[href^="/p/"]').filter({ visible: true });
  // The grid is a skeleton until the XHR lands — wait for it like a shopper does.
  await tiles.first().waitFor({ state: "visible" }).catch(() => undefined);
  const count = await tiles.count();
  if (count === 0) {
    record(ctx, "no products to click");
    return false;
  }

  // Shoppers click near the top of a grid far more often than the bottom.
  const index = Math.min(count - 1, Math.floor(Math.abs(Math.random() - Math.random()) * count));
  const tile = tiles.nth(index);
  const href = await tile.getAttribute("href");

  if (href && chance(ctx.cfg.hardNavRate)) {
    await hardNavigate(ctx, href);
    return true;
  }

  await tile.scrollIntoViewIfNeeded();
  await sleep(randomInt(150, 700));
  await tile.click();
  await ctx.page.waitForURL(/\/p\//);
  ctx.softNavs += 1;
  record(ctx, `open product ${href ?? "?"}`);
  return true;
}

/** "You might also like" sits at the bottom of a product page. */
export async function openRelatedProduct(ctx: Ctx): Promise<boolean> {
  const current = new URL(ctx.page.url()).pathname;
  await scroll(ctx.page, randomInt(3, 7));
  const related = ctx.page
    .locator(`a[href^="/p/"]:not([href="${current}"])`)
    .filter({ visible: true });
  await related.first().waitFor({ state: "visible" }).catch(() => undefined);
  if ((await related.count()) === 0) return false;

  const tile = related.nth(randomInt(0, Math.min(3, (await related.count()) - 1)));
  await tile.scrollIntoViewIfNeeded();
  await tile.click();
  await ctx.page.waitForURL(/\/p\//);
  ctx.softNavs += 1;
  record(ctx, "open related product");
  return true;
}

export async function searchFor(ctx: Ctx, term: string): Promise<void> {
  const input = ctx.page.locator("#site-search").first();
  if ((await input.count()) === 0 || !(await input.isVisible())) {
    await hardNavigate(ctx, `/search?q=${encodeURIComponent(term)}`);
    return;
  }
  await scrollUp(ctx.page, 2);
  await input.click();
  await input.fill("");
  await input.pressSequentially(term, { delay: randomInt(60, 160) });
  await sleep(randomInt(200, 900));
  await input.press("Enter");
  await ctx.page.waitForURL(/\/search\?/);
  ctx.softNavs += 1;
  record(ctx, `search "${term}"`);
}

export async function goBack(ctx: Ctx): Promise<void> {
  await ctx.page.goBack();
  ctx.softNavs += 1;
  record(ctx, "back");
  await pause(ctx, 0.6);
}

// ── Cart and checkout ───────────────────────────────────────────────────────

export async function addToCart(ctx: Ctx): Promise<boolean> {
  const button = ctx.page.getByRole("button", { name: "Add to cart" }).first();
  // The product detail XHR has to land before the button exists.
  await button.waitFor({ state: "visible" }).catch(() => undefined);
  if ((await button.count()) === 0) {
    record(ctx, "add to cart unavailable");
    return false;
  }
  if (await button.isDisabled()) {
    record(ctx, "add to cart skipped (out of stock)");
    return false;
  }

  if (chance(0.25)) {
    const increase = ctx.page.getByRole("button", { name: /increase quantity/i }).first();
    if ((await increase.count()) > 0) {
      await increase.click();
      await sleep(randomInt(150, 500));
    }
  }

  await button.scrollIntoViewIfNeeded();
  await button.click();
  // Success and failure are both alerts; either one ends the wait.
  await ctx.page.locator('[role="alert"]').first().waitFor({ state: "visible" });
  const added = (await ctx.page.getByText(/added to your cart/i).count()) > 0;
  record(ctx, added ? "add to cart" : "add to cart failed");
  return added;
}

export async function openCart(ctx: Ctx): Promise<void> {
  await transition(ctx, "/cart", () => clickAndRoute(ctx, 'header a[href="/cart"]', /\/cart/));
}

export async function openCheckout(ctx: Ctx): Promise<boolean> {
  // The Checkout button only renders once the cart XHR has returned.
  const clicked = await clickAndRoute(ctx, 'a[href="/checkout"]', /\/checkout/, ctx.cfg.actionTimeoutMs);
  if (!clicked) return false;
  await ctx.page.getByRole("heading", { name: "Checkout" }).first().waitFor({ state: "visible" });
  return true;
}

/** Shipping step. The form is prefilled, so a shopper reviews and continues. */
export async function checkoutShipping(ctx: Ctx): Promise<boolean> {
  const button = ctx.page.getByRole("button", { name: "Continue to payment" }).first();
  await button.waitFor({ state: "visible" }).catch(() => undefined);
  if ((await button.count()) === 0) return false;
  await pause(ctx, 0.8);
  await button.click();
  await ctx.page.getByRole("button", { name: "Review order" }).first().waitFor({ state: "visible" });
  record(ctx, "checkout shipping");
  return true;
}

/** Payment step — the click here is the one that calls checkout validate. */
export async function checkoutPayment(ctx: Ctx): Promise<boolean> {
  const button = ctx.page.getByRole("button", { name: "Review order" }).first();
  if ((await button.count()) === 0) return false;
  await pause(ctx, 0.8);
  await button.click();
  await ctx.page.getByRole("button", { name: "Place order" }).first().waitFor({ state: "visible" });
  record(ctx, "checkout payment");
  return true;
}

export type OrderOutcome = "completed" | "declined" | "failed";

/**
 * Places the order and reads the outcome from the submit response itself:
 * 200 means the confirmation route is coming, 402 is payment-sim's injected
 * decline, anything else is a real failure. Watching the response rather than
 * the DOM matters on a retry, where the previous attempt's error alert is
 * still on screen and would otherwise be mistaken for a fresh decline.
 */
export async function placeOrder(ctx: Ctx): Promise<OrderOutcome> {
  const button = ctx.page.getByRole("button", { name: "Place order" }).first();
  if ((await button.count()) === 0) return "failed";
  await pause(ctx, 0.6);

  const submitted = ctx.page
    .waitForResponse((response) => response.url().includes("/api/checkout/submit"), {
      timeout: 60_000,
    })
    .catch(() => undefined);

  await button.click();
  record(ctx, "place order");

  const response = await submitted;
  if (!response) {
    record(ctx, "order failed (no response)");
    return "failed";
  }

  if (response.ok()) {
    await ctx.page.waitForURL(/\/order\//, { timeout: 30_000 }).catch(() => undefined);
    record(ctx, "order completed");
    return "completed";
  }

  const outcome: OrderOutcome = response.status() === 402 ? "declined" : "failed";
  record(ctx, `order ${outcome} (${response.status()})`);
  return outcome;
}

// ── Account ─────────────────────────────────────────────────────────────────

/**
 * Signs in. `wrongFirst` mistypes the password once so the demo has genuine
 * 401s — auth-service returns a real status, and the SPA shows the error.
 */
export async function signIn(
  ctx: Ctx,
  email: string,
  password: string,
  wrongFirst: boolean,
): Promise<boolean> {
  if (!/\/login/.test(new URL(ctx.page.url()).pathname)) {
    await transition(ctx, "/login", () => clickAndRoute(ctx, 'header a[href="/login"]', /\/login/));
  }

  const emailField = ctx.page.getByLabel("Email").first();
  const passwordField = ctx.page.getByLabel("Password").first();
  if ((await emailField.count()) === 0) return false;

  await emailField.fill("");
  await emailField.pressSequentially(email, { delay: randomInt(40, 110) });

  if (wrongFirst) {
    await passwordField.fill("");
    await passwordField.pressSequentially(pickOne(["easyshop1", "Easyshop", "letmein"]), {
      delay: randomInt(40, 110),
    });
    await ctx.page.getByRole("button", { name: "Sign in" }).first().click();
    await ctx.page
      .locator('[role="alert"]')
      .first()
      .waitFor({ state: "visible" })
      .catch(() => undefined);
    record(ctx, "login rejected (wrong password)");
    await pause(ctx, 0.7);
  }

  await passwordField.fill("");
  await passwordField.pressSequentially(password, { delay: randomInt(40, 110) });
  await ctx.page.getByRole("button", { name: "Sign in" }).first().click();

  try {
    await ctx.page.waitForURL((url) => !/\/login/.test(url.pathname), { timeout: 30_000 });
    record(ctx, "login");
    return true;
  } catch {
    record(ctx, "login failed");
    return false;
  }
}

export async function openAccount(ctx: Ctx): Promise<void> {
  await transition(ctx, "/account", () => clickAndRoute(ctx, 'header a[href="/account"]', /\/account/));
}

export async function openOrderHistory(ctx: Ctx): Promise<void> {
  await transition(ctx, "/account/orders", () =>
    clickAndRoute(ctx, 'a[href="/account/orders"]', /\/account\/orders/),
  );
}
