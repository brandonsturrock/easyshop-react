/**
 * The eight shopper flows from BUILD-PLAN §9. Each one is a sequence of steps
 * with human pacing; the hard/soft navigation mix is handled inside steps.ts.
 *
 * A flow returns the session outcome. "abandoned" is the normal ending for
 * most personas — people leave.
 */

import type { PersonaId } from "./config.js";
import {
  randomCategorySlug,
  randomEmail,
  randomProductSlug,
  randomSearchTerm,
} from "./catalog.js";
import { chance } from "./human.js";
import {
  addToCart,
  checkoutPayment,
  checkoutShipping,
  goBack,
  hardNavigate,
  openAccount,
  openCart,
  openCategory,
  openCheckout,
  openHome,
  openOrderHistory,
  openProductFromGrid,
  openRelatedProduct,
  pause,
  placeOrder,
  readPage,
  searchFor,
  signIn,
  type Ctx,
} from "./steps.js";

export type SessionOutcome = "bounced" | "abandoned" | "completed" | "declined" | "failed";

export type PersonaFlow = (ctx: Ctx) => Promise<SessionOutcome>;

/** Every session starts with a hard navigation, often onto a deep link. */
async function enter(ctx: Ctx, path: string): Promise<void> {
  await hardNavigate(ctx, path);
  await readPage(ctx);
}

const bouncer: PersonaFlow = async (ctx) => {
  await enter(ctx, "/");
  await readPage(ctx);
  return "bounced";
};

const browser: PersonaFlow = async (ctx) => {
  await enter(ctx, "/");
  const first = randomCategorySlug();
  await openCategory(ctx, first);
  await readPage(ctx);

  if (await openProductFromGrid(ctx)) {
    await readPage(ctx);
    await goBack(ctx);
  }

  const second = randomCategorySlug();
  await openCategory(ctx, second);
  await readPage(ctx);
  if (await openProductFromGrid(ctx)) {
    await readPage(ctx);
  }
  return "abandoned";
};

const searcher: PersonaFlow = async (ctx) => {
  await enter(ctx, "/");
  await searchFor(ctx, randomSearchTerm());
  await readPage(ctx);

  if (await openProductFromGrid(ctx)) {
    await readPage(ctx);
    if (await openRelatedProduct(ctx)) {
      await readPage(ctx);
    }
  } else {
    // Empty result set — people try one more word before giving up.
    await searchFor(ctx, randomSearchTerm());
    await readPage(ctx);
  }
  return "abandoned";
};

const cartAbandoner: PersonaFlow = async (ctx) => {
  await enter(ctx, `/c/${randomCategorySlug()}`);
  if (!(await openProductFromGrid(ctx))) {
    await hardNavigate(ctx, `/p/${randomProductSlug()}`);
  }
  await readPage(ctx);
  await addToCart(ctx);
  await pause(ctx);
  await openCart(ctx);
  await readPage(ctx);
  return "abandoned";
};

const checkoutAbandoner: PersonaFlow = async (ctx) => {
  await enter(ctx, `/p/${randomProductSlug()}`);
  await addToCart(ctx);
  await pause(ctx);
  await openCart(ctx);
  await pause(ctx);
  if (await openCheckout(ctx)) {
    await readPage(ctx);
    // Stops at the shipping step — the classic drop-off.
    await pause(ctx, 1.4);
  }
  return "abandoned";
};

async function completeCheckout(ctx: Ctx): Promise<SessionOutcome> {
  if (!(await openCheckout(ctx))) return "abandoned";
  if (!(await checkoutShipping(ctx))) return "abandoned";
  if (!(await checkoutPayment(ctx))) return "abandoned";

  const outcome = await placeOrder(ctx);
  if (outcome === "completed") {
    await readPage(ctx);
    return "completed";
  }
  if (outcome === "declined") {
    // A declined card is retried about half the time, exactly once.
    if (chance(0.5)) {
      const retry = await placeOrder(ctx);
      if (retry === "completed") {
        await readPage(ctx);
        return "completed";
      }
    }
    return "declined";
  }
  return "failed";
}

const guestConverter: PersonaFlow = async (ctx) => {
  await enter(ctx, `/p/${randomProductSlug()}`);
  await addToCart(ctx);
  await pause(ctx);
  await openCart(ctx);
  await pause(ctx);
  return completeCheckout(ctx);
};

const memberConverter: PersonaFlow = async (ctx) => {
  await enter(ctx, "/login");
  const wrongFirst = chance(ctx.cfg.wrongPasswordRate);
  if (!(await signIn(ctx, randomEmail(), ctx.cfg.demoPassword, wrongFirst))) {
    return "abandoned";
  }
  await openHome(ctx);
  await readPage(ctx);
  await searchFor(ctx, randomSearchTerm());
  await readPage(ctx);

  if (!(await openProductFromGrid(ctx))) {
    await hardNavigate(ctx, `/p/${randomProductSlug()}`);
  }
  await readPage(ctx);
  await addToCart(ctx);
  await pause(ctx);
  await openCart(ctx);
  await pause(ctx);
  return completeCheckout(ctx);
};

const returningMember: PersonaFlow = async (ctx) => {
  await enter(ctx, "/login");
  const wrongFirst = chance(ctx.cfg.wrongPasswordRate);
  if (!(await signIn(ctx, randomEmail(), ctx.cfg.demoPassword, wrongFirst))) {
    return "abandoned";
  }
  await openAccount(ctx);
  await readPage(ctx);
  await openOrderHistory(ctx);
  await readPage(ctx);
  await openCategory(ctx, randomCategorySlug());
  await readPage(ctx);
  if (await openProductFromGrid(ctx)) {
    await readPage(ctx);
  }
  return "abandoned";
};

export const PERSONA_FLOWS: Record<PersonaId, PersonaFlow> = {
  bouncer,
  browser,
  searcher,
  cartAbandoner,
  checkoutAbandoner,
  guestConverter,
  memberConverter,
  returningMember,
};
