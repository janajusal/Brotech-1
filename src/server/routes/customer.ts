import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import {
  addresses,
  cartItems,
  coupons,
  inventory,
  orderItems,
  orders,
  productImages,
  products,
  wishlists,
} from '../../db/schema';
import { resolveSessionUser } from '../auth';
import { loadHydratedCart, resolveOrCreateCart } from '../cart-service';
import { computeCouponDiscount, computeOrderTotals } from '../pricing';
import type { RouteEnv } from './public';

export function createCustomerRoutes() {
  const router = new Hono<RouteEnv>();

  // --- CART ---
  router.get('/cart', async (c) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    const { cartId } = await resolveOrCreateCart(c, db, c.env, user?.id ?? null, false);
    const cart = await loadHydratedCart(db, cartId);
    return c.json(cart);
  });

  router.post('/cart/items', async (c) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    const body = await c.req.json().catch(() => null);
    const schema = z.object({
      productId: z.number().int().positive(),
      variantId: z.string().trim().min(1).max(60).default('default'),
      quantity: z.number().int().min(1).max(50).default(1),
    });

    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid cart item payload.' }, 400);
    }

    const [product] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, parsed.data.productId), eq(products.isActive, true)))
      .limit(1);

    if (!product) {
      return c.json({ error: 'Product is unavailable.' }, 404);
    }

    const [inv] = await db
      .select()
      .from(inventory)
      .where(eq(inventory.productId, product.id))
      .limit(1);

    const availableStock = inv?.quantity ?? 0;
    if (availableStock <= 0) {
      return c.json({ error: `${product.name} is currently out of stock.` }, 409);
    }

    const { cartId } = await resolveOrCreateCart(c, db, c.env, user?.id ?? null, true);
    if (!cartId) {
      return c.json({ error: 'Unable to initialize cart.' }, 500);
    }

    const variants = product.variants ?? [];
    const chosenVariant =
      variants.find((v) => v.id === parsed.data.variantId) ?? variants[0] ?? null;
    const effectiveVariantId = chosenVariant ? chosenVariant.id : 'default';
    const effectiveVariantLabel = chosenVariant ? chosenVariant.label : 'Standard Edition';
    const unitPriceInr = product.priceInr + (chosenVariant?.priceDeltaInr ?? 0);

    const [existingItem] = await db
      .select()
      .from(cartItems)
      .where(
        and(
          eq(cartItems.cartId, cartId),
          eq(cartItems.productId, product.id),
          eq(cartItems.variantId, effectiveVariantId),
        ),
      )
      .limit(1);

    const nextQty = (existingItem?.quantity ?? 0) + parsed.data.quantity;
    if (nextQty > availableStock) {
      return c.json(
        { error: `Only ${availableStock} unit(s) of ${product.name} available in stock.` },
        409,
      );
    }

    if (existingItem) {
      await db
        .update(cartItems)
        .set({
          quantity: nextQty,
          unitPriceInr,
          variantLabel: effectiveVariantLabel,
          updatedAt: new Date(),
        })
        .where(eq(cartItems.id, existingItem.id));
    } else {
      await db.insert(cartItems).values({
        cartId,
        productId: product.id,
        variantId: effectiveVariantId,
        variantLabel: effectiveVariantLabel,
        quantity: parsed.data.quantity,
        unitPriceInr,
      });
    }

    const cart = await loadHydratedCart(db, cartId);
    return c.json(cart);
  });

  router.patch('/cart/items/:id', async (c) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    const { cartId } = await resolveOrCreateCart(c, db, c.env, user?.id ?? null, false);
    if (!cartId) return c.json({ error: 'Cart not found.' }, 404);

    const itemId = Number.parseInt(c.req.param('id'), 10);
    const body = await c.req.json().catch(() => null);
    const parsed = z.object({ quantity: z.number().int().min(0).max(50) }).safeParse(body);
    if (!Number.isFinite(itemId) || !parsed.success) {
      return c.json({ error: 'Invalid quantity.' }, 400);
    }

    const [existing] = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cartId)))
      .limit(1);

    if (!existing) {
      return c.json({ error: 'Cart item not found.' }, 404);
    }

    if (parsed.data.quantity === 0) {
      await db.delete(cartItems).where(eq(cartItems.id, itemId));
    } else {
      const [inv] = await db
        .select()
        .from(inventory)
        .where(eq(inventory.productId, existing.productId))
        .limit(1);
      const maxStock = inv?.quantity ?? 0;
      if (parsed.data.quantity > maxStock) {
        return c.json({ error: `Only ${maxStock} unit(s) available.` }, 409);
      }
      await db
        .update(cartItems)
        .set({ quantity: parsed.data.quantity, updatedAt: new Date() })
        .where(eq(cartItems.id, itemId));
    }

    const cart = await loadHydratedCart(db, cartId);
    return c.json(cart);
  });

  router.delete('/cart/items/:id', async (c) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    const { cartId } = await resolveOrCreateCart(c, db, c.env, user?.id ?? null, false);
    if (!cartId) return c.json({ error: 'Cart not found.' }, 404);

    const itemId = Number.parseInt(c.req.param('id'), 10);
    if (!Number.isFinite(itemId)) return c.json({ error: 'Invalid item id.' }, 400);

    await db
      .delete(cartItems)
      .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cartId)));

    const cart = await loadHydratedCart(db, cartId);
    return c.json(cart);
  });

  // --- COUPON VALIDATION ---
  router.post('/coupons/validate', async (c) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    const body = await c.req.json().catch(() => null);
    const parsed = z
      .object({
        code: z.string().trim().min(2).max(40),
        subtotalInr: z.number().int().nonnegative().optional(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return c.json({ error: 'Please enter a valid coupon code.' }, 400);
    }

    const { cartId } = await resolveOrCreateCart(c, db, c.env, user?.id ?? null, false);
    const cart = await loadHydratedCart(db, cartId);
    const subtotalInr = cart.subtotalInr > 0 ? cart.subtotalInr : (parsed.data.subtotalInr ?? 0);

    const codeUpper = parsed.data.code.toUpperCase();
    const [coupon] = await db
      .select()
      .from(coupons)
      .where(eq(coupons.code, codeUpper))
      .limit(1);

    const evalResult = computeCouponDiscount(subtotalInr, coupon ?? null);
    if (!evalResult.valid) {
      return c.json({ valid: false, error: evalResult.reason, discountInr: 0 }, 400);
    }

    return c.json({
      valid: true,
      code: coupon.code,
      description: coupon.description,
      discountInr: evalResult.discountInr,
    });
  });

  // --- WISHLIST ---
  router.get('/wishlist', async (c) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    if (!user) return c.json({ error: 'Authentication required' }, 401);

    const rows = await db
      .select({
        wishlistId: wishlists.id,
        productId: products.id,
        name: products.name,
        slug: products.slug,
        sku: products.sku,
        shortDescription: products.shortDescription,
        priceInr: products.priceInr,
        mrpInr: products.mrpInr,
        badge: products.badge,
        ratingAvg: products.ratingAvg,
        ratingCount: products.ratingCount,
        isDemo: products.isDemo,
        stockQty: inventory.quantity,
      })
      .from(wishlists)
      .innerJoin(products, eq(wishlists.productId, products.id))
      .leftJoin(inventory, eq(products.id, inventory.productId))
      .where(eq(wishlists.userId, user.id))
      .orderBy(desc(wishlists.createdAt));

    const ids = rows.map((r) => r.productId);
    const imgs =
      ids.length > 0
        ? await db.select().from(productImages).where(inArray(productImages.productId, ids))
        : [];
    const primaryMap = new Map<number, string>();
    for (const img of imgs) {
      if (img.isPrimary || !primaryMap.has(img.productId)) {
        primaryMap.set(img.productId, img.url);
      }
    }

    return c.json({
      items: rows.map((r) => ({
        ...r,
        ratingAvg: Number(r.ratingAvg),
        stockQty: r.stockQty ?? 0,
        primaryImage: primaryMap.get(r.productId) ?? '/images/brotech-logo-original.jpg',
      })),
    });
  });

  router.post('/wishlist/toggle', async (c) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    if (!user) return c.json({ error: 'Please sign in to save items to your wishlist.' }, 401);

    const body = await c.req.json().catch(() => null);
    const parsed = z.object({ productId: z.number().int().positive() }).safeParse(body);
    if (!parsed.success) return c.json({ error: 'Invalid product id.' }, 400);

    const [existing] = await db
      .select()
      .from(wishlists)
      .where(and(eq(wishlists.userId, user.id), eq(wishlists.productId, parsed.data.productId)))
      .limit(1);

    if (existing) {
      await db.delete(wishlists).where(eq(wishlists.id, existing.id));
      return c.json({ wishlisted: false });
    }

    await db.insert(wishlists).values({
      userId: user.id,
      productId: parsed.data.productId,
    });
    return c.json({ wishlisted: true });
  });

  // --- CUSTOMER SAVED ADDRESSES ---
  router.get('/account/addresses', async (c) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    if (!user) return c.json({ error: 'Authentication required' }, 401);

    const list = await db
      .select()
      .from(addresses)
      .where(eq(addresses.userId, user.id))
      .orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
    return c.json({ addresses: list });
  });

  router.post('/account/addresses', async (c) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    if (!user) return c.json({ error: 'Authentication required' }, 401);

    const schema = z.object({
      fullName: z.string().trim().min(2).max(100),
      phone: z.string().trim().min(8).max(20),
      line1: z.string().trim().min(4).max(200),
      line2: z.string().trim().max(200).optional(),
      landmark: z.string().trim().max(120).optional(),
      city: z.string().trim().min(2).max(80),
      state: z.string().trim().min(2).max(80),
      postalCode: z.string().trim().min(4).max(12),
      label: z.string().trim().min(1).max(30).default('Home'),
      isDefault: z.boolean().default(false),
    });

    const parsed = schema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? 'Invalid address fields.' }, 400);
    }

    if (parsed.data.isDefault) {
      await db
        .update(addresses)
        .set({ isDefault: false })
        .where(eq(addresses.userId, user.id));
    }

    const [created] = await db
      .insert(addresses)
      .values({
        userId: user.id,
        ...parsed.data,
      })
      .returning();

    return c.json({ address: created }, 201);
  });

  router.patch('/account/addresses/:id', async (c) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    if (!user) return c.json({ error: 'Authentication required' }, 401);

    const id = Number.parseInt(c.req.param('id'), 10);
    if (!Number.isFinite(id)) return c.json({ error: 'Invalid address id' }, 400);

    const body = await c.req.json().catch(() => null);
    if (body?.isDefault) {
      await db
        .update(addresses)
        .set({ isDefault: false })
        .where(eq(addresses.userId, user.id));
    }

    const [updated] = await db
      .update(addresses)
      .set({
        isDefault: typeof body?.isDefault === 'boolean' ? body.isDefault : undefined,
        label: typeof body?.label === 'string' ? body.label : undefined,
      })
      .where(and(eq(addresses.id, id), eq(addresses.userId, user.id)))
      .returning();

    if (!updated) return c.json({ error: 'Address not found' }, 404);
    return c.json({ address: updated });
  });

  router.delete('/account/addresses/:id', async (c) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    if (!user) return c.json({ error: 'Authentication required' }, 401);

    const id = Number.parseInt(c.req.param('id'), 10);
    if (!Number.isFinite(id)) return c.json({ error: 'Invalid address id' }, 400);

    await db
      .delete(addresses)
      .where(and(eq(addresses.id, id), eq(addresses.userId, user.id)));

    return c.json({ deleted: true });
  });

  // --- CUSTOMER ORDERS & TRACKING ---
  router.get('/account/orders', async (c) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    if (!user) return c.json({ error: 'Authentication required' }, 401);

    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, user.id))
      .orderBy(desc(orders.createdAt));

    if (userOrders.length === 0) return c.json({ orders: [] });

    const orderIds = userOrders.map((o) => o.id);
    const items = await db
      .select()
      .from(orderItems)
      .where(inArray(orderItems.orderId, orderIds));

    const itemMap = new Map<number, typeof items>();
    for (const item of items) {
      const arr = itemMap.get(item.orderId) ?? [];
      arr.push(item);
      itemMap.set(item.orderId, arr);
    }

    return c.json({
      orders: userOrders.map((o) => ({
        ...o,
        items: itemMap.get(o.id) ?? [],
      })),
    });
  });

  router.get('/orders/track', async (c) => {
    const db = c.get('db');
    const orderNumber = (c.req.query('orderNumber') ?? '').trim().toUpperCase();
    const contact = (c.req.query('contact') ?? '').trim().toLowerCase();

    if (!orderNumber) {
      return c.json({ error: 'Order number is required (e.g., BT-2026-1041).' }, 400);
    }

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);

    if (!order) {
      return c.json({ error: `No order found matching ${orderNumber}.` }, 404);
    }

    const { user } = await resolveSessionUser(c, db, c.env);
    const isOwnerOrAdmin =
      user && (user.role === 'admin' || (order.userId && order.userId === user.id));

    if (!isOwnerOrAdmin) {
      const normalizedPhone = order.customerPhone.replace(/\D/g, '');
      const normalizedInputPhone = contact.replace(/\D/g, '');
      const emailMatches = contact && contact === order.customerEmail.toLowerCase();
      const phoneMatches =
        normalizedInputPhone.length >= 6 &&
        normalizedPhone.endsWith(normalizedInputPhone);

      if (!emailMatches && !phoneMatches) {
        return c.json(
          {
            error:
              'Please provide the email address or phone number used for this order to view tracking details.',
          },
          403,
        );
      }
    }

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id));

    return c.json({ order: { ...order, items } });
  });

  // --- CHECKOUT ORDER CREATION (PAYMENT GATEWAY DEFERRED) ---
  router.post('/checkout/orders', async (c) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    const { cartId } = await resolveOrCreateCart(c, db, c.env, user?.id ?? null, false);
    const cart = await loadHydratedCart(db, cartId);

    if (!cart.cartId || cart.items.length === 0) {
      return c.json({ error: 'Your cart is empty. Add products before placing an order.' }, 400);
    }

    const schema = z.object({
      customerName: z.string().trim().min(2).max(100),
      customerEmail: z.string().trim().email(),
      customerPhone: z.string().trim().min(8).max(20),
      shippingAddress: z.object({
        fullName: z.string().trim().min(2).max(100),
        phone: z.string().trim().min(8).max(20),
        line1: z.string().trim().min(4).max(200),
        line2: z.string().trim().max(200).optional(),
        landmark: z.string().trim().max(120).optional(),
        city: z.string().trim().min(2).max(80),
        state: z.string().trim().min(2).max(80),
        postalCode: z.string().trim().min(4).max(12),
      }),
      shippingMethod: z.enum(['standard', 'express']).default('standard'),
      couponCode: z.string().trim().max(40).optional(),
      notes: z.string().trim().max(500).optional(),
      saveAddress: z.boolean().optional(),
    });

    const parsed = schema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? 'Please check your checkout form fields.' },
        400,
      );
    }

    // Evaluate coupon server-side
    let appliedCoupon: typeof coupons.$inferSelect | null = null;
    let discountInr = 0;
    if (parsed.data.couponCode) {
      const codeUpper = parsed.data.couponCode.toUpperCase();
      const [found] = await db
        .select()
        .from(coupons)
        .where(eq(coupons.code, codeUpper))
        .limit(1);
      const evalRes = computeCouponDiscount(cart.subtotalInr, found ?? null);
      if (!evalRes.valid) {
        return c.json({ error: evalRes.reason ?? 'Invalid coupon code.' }, 400);
      }
      appliedCoupon = found;
      discountInr = evalRes.discountInr;
    }

    const totals = computeOrderTotals({
      subtotalInr: cart.subtotalInr,
      discountInr,
      shippingMethod: parsed.data.shippingMethod,
      state: parsed.data.shippingAddress.state,
    });

    // Atomic conditional stock decrement across all cart items
    const decremented: Array<{ productId: number; quantity: number }> = [];
    for (const item of cart.items) {
      const [updatedInv] = await db
        .update(inventory)
        .set({
          quantity: sql`${inventory.quantity} - ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(inventory.productId, item.productId),
            gte(inventory.quantity, item.quantity),
          ),
        )
        .returning();

      if (!updatedInv) {
        // Compensate any items decremented earlier in this checkout call
        for (const prev of decremented) {
          await db
            .update(inventory)
            .set({ quantity: sql`${inventory.quantity} + ${prev.quantity}` })
            .where(eq(inventory.productId, prev.productId));
        }
        return c.json(
          {
            error: `Insufficient stock for ${item.productName}. Please adjust quantity in your cart.`,
          },
          409,
        );
      }
      decremented.push({ productId: item.productId, quantity: item.quantity });
    }

    const orderNumber = `BT-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
    const trackingNumber = `BTE-${Math.floor(10000000 + Math.random() * 90000000)}`;
    const nowIso = new Date().toISOString();

    const [createdOrder] = await db
      .insert(orders)
      .values({
        orderNumber,
        userId: user?.id ?? null,
        customerName: parsed.data.customerName,
        customerEmail: parsed.data.customerEmail.toLowerCase(),
        customerPhone: parsed.data.customerPhone,
        shippingAddress: parsed.data.shippingAddress,
        status: 'placed',
        paymentStatus: 'deferred_cod_or_invoice',
        subtotalInr: totals.subtotalInr,
        discountInr: totals.discountInr,
        shippingInr: totals.shippingInr,
        taxInr: totals.taxInr,
        totalInr: totals.totalInr,
        couponCode: appliedCoupon?.code ?? null,
        trackingNumber,
        carrierName:
          parsed.data.shippingMethod === 'express'
            ? 'BRO TECH Express Air Dispatch'
            : 'BRO TECH Standard Pan-India Logistics',
        notes: parsed.data.notes || null,
        statusHistory: [
          {
            status: 'placed',
            label: 'Order Placed (Payment Deferred)',
            timestamp: nowIso,
            note: 'Confirmed for processing at BRO TECH Station Bazar Hub, Jaleswar. Payment collection deferred to dispatch/invoice.',
          },
        ],
      })
      .returning();

    const orderItemValues = cart.items.map((item) => ({
      orderId: createdOrder.id,
      productId: item.productId,
      productName: item.productName,
      productSku: item.productSku,
      productImage: item.imageUrl,
      variantLabel: item.variantLabel ?? 'Standard Edition',
      quantity: item.quantity,
      unitPriceInr: item.unitPriceInr,
      lineTotalInr: item.lineTotalInr,
    }));

    const insertedItems = await db
      .insert(orderItems)
      .values(orderItemValues)
      .returning();

    if (appliedCoupon) {
      await db
        .update(coupons)
        .set({ usedCount: sql`${coupons.usedCount} + 1` })
        .where(eq(coupons.id, appliedCoupon.id));
    }

    if (user && parsed.data.saveAddress) {
      await db.insert(addresses).values({
        userId: user.id,
        fullName: parsed.data.shippingAddress.fullName,
        phone: parsed.data.shippingAddress.phone,
        line1: parsed.data.shippingAddress.line1,
        line2: parsed.data.shippingAddress.line2,
        landmark: parsed.data.shippingAddress.landmark,
        city: parsed.data.shippingAddress.city,
        state: parsed.data.shippingAddress.state,
        postalCode: parsed.data.shippingAddress.postalCode,
        label: 'Checkout Saved',
        isDefault: false,
      });
    }

    // Clear active cart items
    await db.delete(cartItems).where(eq(cartItems.cartId, cart.cartId));

    return c.json(
      {
        order: {
          ...createdOrder,
          items: insertedItems,
        },
      },
      201,
    );
  });

  return router;
}
