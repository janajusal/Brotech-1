import { and, eq } from 'drizzle-orm';
import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { AppDatabase, ApiBindings } from '../db/types';
import { cartItems, carts, inventory, productImages, products } from '../db/schema';
import { GUEST_CART_COOKIE_NAME, getAuthSecret } from './auth';
import { generateOpaqueToken, signToken, verifySignedToken } from './crypto';

export async function resolveOrCreateCart(
  c: Context,
  db: AppDatabase,
  env: ApiBindings,
  userId: string | null,
  createIfMissing = false,
): Promise<{ cartId: string | null }> {
  if (userId) {
    const existing = await db
      .select()
      .from(carts)
      .where(eq(carts.userId, userId))
      .limit(1);
    if (existing.length > 0) {
      return { cartId: existing[0].id };
    }
    if (!createIfMissing) return { cartId: null };
    const [created] = await db.insert(carts).values({ userId }).returning();
    return { cartId: created.id };
  }

  const rawCookie = getCookie(c, GUEST_CART_COOKIE_NAME);
  if (rawCookie) {
    const token = await verifySignedToken(rawCookie, getAuthSecret(env));
    if (token) {
      const existing = await db
        .select()
        .from(carts)
        .where(eq(carts.guestToken, token))
        .limit(1);
      if (existing.length > 0) {
        return { cartId: existing[0].id };
      }
    }
  }

  if (!createIfMissing) return { cartId: null };

  const guestToken = generateOpaqueToken(24);
  const [created] = await db.insert(carts).values({ guestToken }).returning();
  const signed = await signToken(guestToken, getAuthSecret(env));
  const isSecure = new URL(c.req.url).protocol === 'https:';
  setCookie(c, GUEST_CART_COOKIE_NAME, signed, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: isSecure,
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return { cartId: created.id };
}

export async function mergeGuestCartIntoUserCart(
  c: Context,
  db: AppDatabase,
  env: ApiBindings,
  userId: string,
): Promise<void> {
  const rawCookie = getCookie(c, GUEST_CART_COOKIE_NAME);
  if (!rawCookie) return;
  const guestToken = await verifySignedToken(rawCookie, getAuthSecret(env));
  if (!guestToken) return;

  const [guestCart] = await db
    .select()
    .from(carts)
    .where(eq(carts.guestToken, guestToken))
    .limit(1);

  if (!guestCart) return;

  const guestItems = await db
    .select()
    .from(cartItems)
    .where(eq(cartItems.cartId, guestCart.id));

  if (guestItems.length > 0) {
    const { cartId: userCartId } = await resolveOrCreateCart(c, db, env, userId, true);
    if (userCartId) {
      for (const item of guestItems) {
        const [existingItem] = await db
          .select()
          .from(cartItems)
          .where(
            and(
              eq(cartItems.cartId, userCartId),
              eq(cartItems.productId, item.productId),
              eq(cartItems.variantId, item.variantId),
            ),
          )
          .limit(1);

        if (existingItem) {
          await db
            .update(cartItems)
            .set({ quantity: existingItem.quantity + item.quantity, updatedAt: new Date() })
            .where(eq(cartItems.id, existingItem.id));
        } else {
          await db.insert(cartItems).values({
            cartId: userCartId,
            productId: item.productId,
            variantId: item.variantId,
            variantLabel: item.variantLabel,
            quantity: item.quantity,
            unitPriceInr: item.unitPriceInr,
          });
        }
      }
    }
  }

  await db.delete(carts).where(eq(carts.id, guestCart.id));
  deleteCookie(c, GUEST_CART_COOKIE_NAME, { path: '/' });
}

export async function loadHydratedCart(db: AppDatabase, cartId: string | null) {
  if (!cartId) {
    return {
      cartId: null,
      items: [],
      itemCount: 0,
      subtotalInr: 0,
    };
  }

  const rows = await db
    .select({
      id: cartItems.id,
      productId: cartItems.productId,
      variantId: cartItems.variantId,
      variantLabel: cartItems.variantLabel,
      quantity: cartItems.quantity,
      unitPriceInr: cartItems.unitPriceInr,
      productName: products.name,
      productSlug: products.slug,
      productSku: products.sku,
      mrpInr: products.mrpInr,
      isDemo: products.isDemo,
      stockQty: inventory.quantity,
    })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .leftJoin(inventory, eq(products.id, inventory.productId))
    .where(eq(cartItems.cartId, cartId));

  const images = await db.select().from(productImages);
  const primaryImageMap = new Map<number, string>();
  for (const img of images) {
    if (img.isPrimary || !primaryImageMap.has(img.productId)) {
      primaryImageMap.set(img.productId, img.url);
    }
  }

  const hydrated = rows.map((r) => ({
    id: r.id,
    productId: r.productId,
    variantId: r.variantId,
    variantLabel: r.variantLabel,
    quantity: r.quantity,
    unitPriceInr: r.unitPriceInr,
    lineTotalInr: r.unitPriceInr * r.quantity,
    productName: r.productName,
    productSlug: r.productSlug,
    productSku: r.productSku,
    mrpInr: r.mrpInr,
    isDemo: r.isDemo,
    stockQty: r.stockQty ?? 0,
    imageUrl: primaryImageMap.get(r.productId) ?? '/images/brotech-logo-original.jpg',
  }));

  const subtotalInr = hydrated.reduce((sum, item) => sum + item.lineTotalInr, 0);
  const itemCount = hydrated.reduce((sum, item) => sum + item.quantity, 0);

  return {
    cartId,
    items: hydrated,
    itemCount,
    subtotalInr,
  };
}
