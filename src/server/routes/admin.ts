import { asc, desc, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import {
  brands,
  categories,
  coupons,
  inventory,
  newsletterSubscribers,
  orderItems,
  orders,
  productImages,
  products,
  promoBanners,
  users,
} from '../../db/schema';
import { resolveSessionUser } from '../auth';
import type { RouteEnv } from './public';

export function createAdminRoutes() {
  const router = new Hono<RouteEnv>();

  // Strict server-side admin guard on every route under /api/admin/*
  router.use('*', async (c, next) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    if (!user) {
      return c.json({ error: 'Authentication required.' }, 401);
    }
    if (user.role !== 'admin') {
      return c.json({ error: 'Forbidden: Administrator access required.' }, 403);
    }
    await next();
  });

  // 1. Overview & Analytics
  router.get('/overview', async (c) => {
    const db = c.get('db');
    const [
      allOrders,
      allOrderItems,
      allProducts,
      allCategories,
      allUsers,
      allInventory,
      subscriberRows,
    ] = await Promise.all([
      db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select().from(orderItems),
      db.select().from(products),
      db.select().from(categories),
      db.select().from(users),
      db.select().from(inventory),
      db.select().from(newsletterSubscribers),
    ]);

    const nonCancelledOrders = allOrders.filter((o) => o.status !== 'cancelled');
    const totalRevenueInr = nonCancelledOrders.reduce((sum, o) => sum + o.totalInr, 0);
    const totalOrders = allOrders.length;
    const avgOrderValueInr =
      nonCancelledOrders.length > 0
        ? Math.round(totalRevenueInr / nonCancelledOrders.length)
        : 0;

    const statusCounts: Record<string, number> = {};
    for (const o of allOrders) {
      statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1;
    }

    const invMap = new Map(allInventory.map((i) => [i.productId, i]));
    const lowStockProducts = allProducts
      .map((p) => {
        const inv = invMap.get(p.id);
        return {
          id: p.id,
          name: p.name,
          sku: p.sku,
          quantity: inv?.quantity ?? 0,
          lowStockThreshold: inv?.lowStockThreshold ?? 5,
        };
      })
      .filter((p) => p.quantity <= p.lowStockThreshold);

    // Revenue by category
    const prodCatMap = new Map(allProducts.map((p) => [p.id, p.categoryId]));
    const catNameMap = new Map(allCategories.map((cat) => [cat.id, cat.name]));
    const categoryRevenue = new Map<string, number>();

    for (const item of allOrderItems) {
      const catId = item.productId ? prodCatMap.get(item.productId) : undefined;
      const catName = (catId ? catNameMap.get(catId) : undefined) ?? 'Other';
      categoryRevenue.set(catName, (categoryRevenue.get(catName) ?? 0) + item.lineTotalInr);
    }

    // Revenue timeline grouped by date (sorted ascending)
    const dailyMap = new Map<string, { date: string; revenueInr: number; orders: number }>();
    for (const o of nonCancelledOrders) {
      const day = new Date(o.createdAt).toISOString().slice(0, 10);
      const curr = dailyMap.get(day) ?? { date: day, revenueInr: 0, orders: 0 };
      curr.revenueInr += o.totalInr;
      curr.orders += 1;
      dailyMap.set(day, curr);
    }
    const revenueSeries = Array.from(dailyMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date),
    );

    return c.json({
      stats: {
        totalRevenueInr,
        totalOrders,
        avgOrderValueInr,
        totalCustomers: allUsers.filter((u) => u.role === 'customer').length,
        totalProducts: allProducts.length,
        lowStockCount: lowStockProducts.length,
        newsletterCount: subscriberRows.length,
      },
      statusCounts,
      lowStockProducts,
      categoryRevenue: Array.from(categoryRevenue.entries()).map(([category, revenueInr]) => ({
        category,
        revenueInr,
      })),
      revenueSeries,
      recentOrders: allOrders.slice(0, 6),
    });
  });

  // 2. Product Management + Inventory
  router.get('/products', async (c) => {
    const db = c.get('db');
    const [prodRows, catRows, brandRows, imgRows, invRows] = await Promise.all([
      db.select().from(products).orderBy(desc(products.id)),
      db.select().from(categories).orderBy(asc(categories.sortOrder)),
      db.select().from(brands),
      db.select().from(productImages).orderBy(asc(productImages.sortOrder)),
      db.select().from(inventory),
    ]);

    const catMap = new Map(catRows.map((x) => [x.id, x]));
    const brandMap = new Map(brandRows.map((x) => [x.id, x]));
    const invMap = new Map(invRows.map((x) => [x.productId, x]));
    const imgMap = new Map<number, typeof imgRows>();
    for (const img of imgRows) {
      const list = imgMap.get(img.productId) ?? [];
      list.push(img);
      imgMap.set(img.productId, list);
    }

    return c.json({
      products: prodRows.map((p) => ({
        ...p,
        categoryName: catMap.get(p.categoryId)?.name ?? '',
        brandName: brandMap.get(p.brandId)?.name ?? '',
        images: imgMap.get(p.id) ?? [],
        stockQty: invMap.get(p.id)?.quantity ?? 0,
        lowStockThreshold: invMap.get(p.id)?.lowStockThreshold ?? 5,
      })),
      categories: catRows,
      brands: brandRows,
    });
  });

  router.post('/products', async (c) => {
    const db = c.get('db');
    const schema = z.object({
      sku: z.string().trim().min(2).max(40),
      name: z.string().trim().min(2).max(160),
      slug: z.string().trim().min(2).max(160),
      shortDescription: z.string().trim().min(4).max(300),
      description: z.string().trim().min(4).max(4000),
      categoryId: z.number().int().positive(),
      brandId: z.number().int().positive(),
      priceInr: z.number().int().nonnegative(),
      mrpInr: z.number().int().nonnegative(),
      badge: z.string().trim().max(30).nullable().optional(),
      isFeatured: z.boolean().default(false),
      isBestseller: z.boolean().default(false),
      isTrending: z.boolean().default(false),
      isNewArrival: z.boolean().default(true),
      isDemo: z.boolean().default(true),
      stockQty: z.number().int().nonnegative().default(10),
      lowStockThreshold: z.number().int().nonnegative().default(5),
      imageUrl: z.string().trim().min(1),
      specs: z.record(z.string()).default({}),
      highlights: z.array(z.string()).default([]),
    });

    const parsed = schema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? 'Invalid product fields.' }, 400);
    }
    if (parsed.data.mrpInr < parsed.data.priceInr) {
      return c.json({ error: 'MRP must be greater than or equal to selling price.' }, 400);
    }

    const [created] = await db
      .insert(products)
      .values({
        sku: parsed.data.sku,
        name: parsed.data.name,
        slug: parsed.data.slug.toLowerCase(),
        shortDescription: parsed.data.shortDescription,
        description: parsed.data.description,
        categoryId: parsed.data.categoryId,
        brandId: parsed.data.brandId,
        priceInr: parsed.data.priceInr,
        mrpInr: parsed.data.mrpInr,
        badge: parsed.data.badge ?? null,
        isFeatured: parsed.data.isFeatured,
        isBestseller: parsed.data.isBestseller,
        isTrending: parsed.data.isTrending,
        isNewArrival: parsed.data.isNewArrival,
        isDemo: parsed.data.isDemo,
        specs: parsed.data.specs,
        highlights: parsed.data.highlights,
        variants: [{ id: 'standard', label: 'Standard Edition', priceDeltaInr: 0, skuSuffix: 'STD' }],
      })
      .returning();

    await Promise.all([
      db.insert(productImages).values({
        productId: created.id,
        url: parsed.data.imageUrl,
        altText: parsed.data.name,
        sortOrder: 0,
        isPrimary: true,
      }),
      db.insert(inventory).values({
        productId: created.id,
        quantity: parsed.data.stockQty,
        lowStockThreshold: parsed.data.lowStockThreshold,
      }),
    ]);

    return c.json({ product: created }, 201);
  });

  router.patch('/products/:id', async (c) => {
    const db = c.get('db');
    const id = Number.parseInt(c.req.param('id'), 10);
    if (!Number.isFinite(id)) return c.json({ error: 'Invalid product id.' }, 400);

    const body = await c.req.json().catch(() => null);
    if (!body || typeof body !== 'object') return c.json({ error: 'Invalid body.' }, 400);

    const updatePayload: Partial<typeof products.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (typeof body.name === 'string') updatePayload.name = body.name.trim();
    if (typeof body.shortDescription === 'string') updatePayload.shortDescription = body.shortDescription.trim();
    if (typeof body.priceInr === 'number') updatePayload.priceInr = Math.max(0, Math.round(body.priceInr));
    if (typeof body.mrpInr === 'number') updatePayload.mrpInr = Math.max(0, Math.round(body.mrpInr));
    if (typeof body.isActive === 'boolean') updatePayload.isActive = body.isActive;
    if (typeof body.isFeatured === 'boolean') updatePayload.isFeatured = body.isFeatured;
    if (typeof body.isBestseller === 'boolean') updatePayload.isBestseller = body.isBestseller;
    if (typeof body.isTrending === 'boolean') updatePayload.isTrending = body.isTrending;
    if (typeof body.isNewArrival === 'boolean') updatePayload.isNewArrival = body.isNewArrival;
    if (typeof body.badge === 'string' || body.badge === null) updatePayload.badge = body.badge;

    const [updated] = await db
      .update(products)
      .set(updatePayload)
      .where(eq(products.id, id))
      .returning();

    if (!updated) return c.json({ error: 'Product not found.' }, 404);

    if (typeof body.stockQty === 'number') {
      await db
        .update(inventory)
        .set({
          quantity: Math.max(0, Math.round(body.stockQty)),
          updatedAt: new Date(),
        })
        .where(eq(inventory.productId, id));
    }

    return c.json({ product: updated });
  });

  router.delete('/products/:id', async (c) => {
    const db = c.get('db');
    const id = Number.parseInt(c.req.param('id'), 10);
    if (!Number.isFinite(id)) return c.json({ error: 'Invalid product id.' }, 400);

    // Preserve historical order references by deactivating instead of breaking order lines if referenced
    const refs = await db
      .select({ id: orderItems.id })
      .from(orderItems)
      .where(eq(orderItems.productId, id))
      .limit(1);

    if (refs.length > 0) {
      await db.update(products).set({ isActive: false }).where(eq(products.id, id));
      return c.json({ archived: true });
    }

    await db.delete(products).where(eq(products.id, id));
    return c.json({ deleted: true });
  });

  // 3. Inventory Management
  router.patch('/inventory/:productId', async (c) => {
    const db = c.get('db');
    const productId = Number.parseInt(c.req.param('productId'), 10);
    const body = await c.req.json().catch(() => null);
    const parsed = z
      .object({
        quantity: z.number().int().nonnegative(),
        lowStockThreshold: z.number().int().nonnegative().optional(),
        warehouseLocation: z.string().trim().min(2).max(160).optional(),
      })
      .safeParse(body);

    if (!Number.isFinite(productId) || !parsed.success) {
      return c.json({ error: 'Invalid inventory update payload.' }, 400);
    }

    const [updated] = await db
      .update(inventory)
      .set({
        quantity: parsed.data.quantity,
        lowStockThreshold: parsed.data.lowStockThreshold,
        warehouseLocation: parsed.data.warehouseLocation,
        updatedAt: new Date(),
      })
      .where(eq(inventory.productId, productId))
      .returning();

    if (!updated) return c.json({ error: 'Inventory record not found.' }, 404);
    return c.json({ inventory: updated });
  });

  // 4. Category Management
  router.get('/categories', async (c) => {
    const db = c.get('db');
    const list = await db.select().from(categories).orderBy(asc(categories.sortOrder));
    return c.json({ categories: list });
  });

  router.post('/categories', async (c) => {
    const db = c.get('db');
    const schema = z.object({
      name: z.string().trim().min(2).max(80),
      slug: z.string().trim().min(2).max(80),
      description: z.string().trim().max(400).optional(),
      imageUrl: z.string().trim().optional(),
      sortOrder: z.number().int().default(10),
    });
    const parsed = schema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Invalid category payload.' }, 400);

    const [created] = await db
      .insert(categories)
      .values({
        name: parsed.data.name,
        slug: parsed.data.slug.toLowerCase(),
        description: parsed.data.description ?? '',
        imageUrl: parsed.data.imageUrl || '/images/brotech-logo-original.jpg',
        sortOrder: parsed.data.sortOrder,
        isFeatured: true,
        isActive: true,
      })
      .returning();

    return c.json({ category: created }, 201);
  });

  router.patch('/categories/:id', async (c) => {
    const db = c.get('db');
    const id = Number.parseInt(c.req.param('id'), 10);
    const body = await c.req.json().catch(() => null);
    if (!Number.isFinite(id) || !body) return c.json({ error: 'Invalid request.' }, 400);

    const [updated] = await db
      .update(categories)
      .set({
        name: typeof body.name === 'string' ? body.name.trim() : undefined,
        description: typeof body.description === 'string' ? body.description.trim() : undefined,
        isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined,
        sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : undefined,
      })
      .where(eq(categories.id, id))
      .returning();

    if (!updated) return c.json({ error: 'Category not found.' }, 404);
    return c.json({ category: updated });
  });

  // 5. Order Processing
  router.get('/orders', async (c) => {
    const db = c.get('db');
    const orderRows = await db.select().from(orders).orderBy(desc(orders.createdAt));
    const ids = orderRows.map((o) => o.id);
    const itemRows =
      ids.length > 0
        ? await db.select().from(orderItems).where(inArray(orderItems.orderId, ids))
        : [];
    const itemMap = new Map<number, typeof itemRows>();
    for (const item of itemRows) {
      const arr = itemMap.get(item.orderId) ?? [];
      arr.push(item);
      itemMap.set(item.orderId, arr);
    }

    return c.json({
      orders: orderRows.map((o) => ({ ...o, items: itemMap.get(o.id) ?? [] })),
    });
  });

  router.patch('/orders/:id', async (c) => {
    const db = c.get('db');
    const id = Number.parseInt(c.req.param('id'), 10);
    const schema = z.object({
      status: z.enum([
        'placed',
        'confirmed',
        'packed',
        'shipped',
        'out_for_delivery',
        'delivered',
        'cancelled',
      ]),
      trackingNumber: z.string().trim().max(80).optional(),
      carrierName: z.string().trim().max(120).optional(),
      note: z.string().trim().max(240).optional(),
    });

    const parsed = schema.safeParse(await c.req.json().catch(() => null));
    if (!Number.isFinite(id) || !parsed.success) {
      return c.json({ error: 'Invalid order status update.' }, 400);
    }

    const [existing] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
    if (!existing) return c.json({ error: 'Order not found.' }, 404);

    const statusLabelMap: Record<string, string> = {
      placed: 'Order Placed',
      confirmed: 'Order Confirmed',
      packed: 'Packed & QC Passed',
      shipped: 'Shipped from Jaleswar Hub',
      out_for_delivery: 'Out for Delivery',
      delivered: 'Delivered',
      cancelled: 'Cancelled',
    };

    const nextHistory = [
      ...(existing.statusHistory ?? []),
      {
        status: parsed.data.status,
        label: statusLabelMap[parsed.data.status] ?? parsed.data.status,
        timestamp: new Date().toISOString(),
        note: parsed.data.note || `Updated by admin to ${statusLabelMap[parsed.data.status]}`,
      },
    ];

    const [updated] = await db
      .update(orders)
      .set({
        status: parsed.data.status,
        trackingNumber: parsed.data.trackingNumber ?? existing.trackingNumber,
        carrierName: parsed.data.carrierName ?? existing.carrierName,
        statusHistory: nextHistory,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, id))
      .returning();

    return c.json({ order: updated });
  });

  // 6. Customer Management
  router.get('/customers', async (c) => {
    const db = c.get('db');
    const [allUsers, allOrders] = await Promise.all([
      db.select().from(users).orderBy(desc(users.createdAt)),
      db.select().from(orders),
    ]);

    const orderAgg = new Map<string, { count: number; totalSpentInr: number }>();
    for (const o of allOrders) {
      if (!o.userId || o.status === 'cancelled') continue;
      const cur = orderAgg.get(o.userId) ?? { count: 0, totalSpentInr: 0 };
      cur.count += 1;
      cur.totalSpentInr += o.totalInr;
      orderAgg.set(o.userId, cur);
    }

    return c.json({
      customers: allUsers.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        isActive: u.isActive,
        createdAt: u.createdAt,
        orderCount: orderAgg.get(u.id)?.count ?? 0,
        totalSpentInr: orderAgg.get(u.id)?.totalSpentInr ?? 0,
      })),
    });
  });

  router.patch('/customers/:id', async (c) => {
    const db = c.get('db');
    const id = c.req.param('id');
    const body = await c.req.json().catch(() => null);
    if (typeof body?.isActive !== 'boolean') {
      return c.json({ error: 'isActive boolean required.' }, 400);
    }

    const [updated] = await db
      .update(users)
      .set({ isActive: body.isActive, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        isActive: users.isActive,
      });

    if (!updated) return c.json({ error: 'Customer not found.' }, 404);
    return c.json({ customer: updated });
  });

  // 7. Coupon Management
  router.get('/coupons', async (c) => {
    const db = c.get('db');
    const list = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
    return c.json({ coupons: list });
  });

  router.post('/coupons', async (c) => {
    const db = c.get('db');
    const schema = z.object({
      code: z.string().trim().min(3).max(32),
      description: z.string().trim().min(3).max(200),
      discountType: z.enum(['percent', 'flat']),
      discountValue: z.number().int().positive(),
      minOrderInr: z.number().int().nonnegative().default(0),
      maxDiscountInr: z.number().int().positive().nullable().optional(),
      usageLimit: z.number().int().positive().nullable().optional(),
    });

    const parsed = schema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Invalid coupon details.' }, 400);

    const [created] = await db
      .insert(coupons)
      .values({
        code: parsed.data.code.toUpperCase(),
        description: parsed.data.description,
        discountType: parsed.data.discountType,
        discountValue: parsed.data.discountValue,
        minOrderInr: parsed.data.minOrderInr,
        maxDiscountInr: parsed.data.maxDiscountInr ?? null,
        usageLimit: parsed.data.usageLimit ?? null,
        isActive: true,
      })
      .returning();

    return c.json({ coupon: created }, 201);
  });

  router.patch('/coupons/:id', async (c) => {
    const db = c.get('db');
    const id = Number.parseInt(c.req.param('id'), 10);
    const body = await c.req.json().catch(() => null);
    if (!Number.isFinite(id) || typeof body?.isActive !== 'boolean') {
      return c.json({ error: 'Invalid coupon update.' }, 400);
    }

    const [updated] = await db
      .update(coupons)
      .set({ isActive: body.isActive })
      .where(eq(coupons.id, id))
      .returning();
    if (!updated) return c.json({ error: 'Coupon not found.' }, 404);
    return c.json({ coupon: updated });
  });

  router.delete('/coupons/:id', async (c) => {
    const db = c.get('db');
    const id = Number.parseInt(c.req.param('id'), 10);
    if (!Number.isFinite(id)) return c.json({ error: 'Invalid coupon id.' }, 400);
    await db.delete(coupons).where(eq(coupons.id, id));
    return c.json({ deleted: true });
  });

  // 8. Promotional Banner Management
  router.get('/banners', async (c) => {
    const db = c.get('db');
    const list = await db
      .select()
      .from(promoBanners)
      .orderBy(asc(promoBanners.placement), asc(promoBanners.sortOrder));
    return c.json({ banners: list });
  });

  router.post('/banners', async (c) => {
    const db = c.get('db');
    const schema = z.object({
      title: z.string().trim().min(2).max(160),
      subtitle: z.string().trim().min(2).max(300),
      badgeText: z.string().trim().max(60).optional(),
      ctaLabel: z.string().trim().min(1).max(40).default('Shop Now'),
      ctaLink: z.string().trim().min(1).max(200).default('/catalogue'),
      imageUrl: z.string().trim().min(1),
      placement: z.enum(['hero', 'featured_collection', 'special_offer']),
      sortOrder: z.number().int().default(1),
    });

    const parsed = schema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Invalid banner details.' }, 400);

    const [created] = await db
      .insert(promoBanners)
      .values({ ...parsed.data, isActive: true })
      .returning();
    return c.json({ banner: created }, 201);
  });

  router.patch('/banners/:id', async (c) => {
    const db = c.get('db');
    const id = Number.parseInt(c.req.param('id'), 10);
    const body = await c.req.json().catch(() => null);
    if (!Number.isFinite(id) || !body) return c.json({ error: 'Invalid banner update.' }, 400);

    const [updated] = await db
      .update(promoBanners)
      .set({
        title: typeof body.title === 'string' ? body.title.trim() : undefined,
        subtitle: typeof body.subtitle === 'string' ? body.subtitle.trim() : undefined,
        badgeText: typeof body.badgeText === 'string' ? body.badgeText.trim() : undefined,
        isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined,
      })
      .where(eq(promoBanners.id, id))
      .returning();
    if (!updated) return c.json({ error: 'Banner not found.' }, 404);
    return c.json({ banner: updated });
  });

  router.delete('/banners/:id', async (c) => {
    const db = c.get('db');
    const id = Number.parseInt(c.req.param('id'), 10);
    if (!Number.isFinite(id)) return c.json({ error: 'Invalid banner id.' }, 400);
    await db.delete(promoBanners).where(eq(promoBanners.id, id));
    return c.json({ deleted: true });
  });

  // 9. CSV Reports Export
  router.get('/reports/orders.csv', async (c) => {
    const db = c.get('db');
    const rows = await db.select().from(orders).orderBy(desc(orders.createdAt));
    const header = [
      'Order Number',
      'Date',
      'Customer',
      'Email',
      'Phone',
      'City',
      'State',
      'Status',
      'Payment Status',
      'Subtotal INR',
      'Discount INR',
      'Shipping INR',
      'GST Included INR',
      'Total INR',
      'Coupon',
    ].join(',');

    const escapeCsv = (val: string | number | null | undefined) => {
      const s = String(val ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };

    const lines = rows.map((o) =>
      [
        escapeCsv(o.orderNumber),
        escapeCsv(new Date(o.createdAt).toISOString()),
        escapeCsv(o.customerName),
        escapeCsv(o.customerEmail),
        escapeCsv(o.customerPhone),
        escapeCsv(o.shippingAddress.city),
        escapeCsv(o.shippingAddress.state),
        escapeCsv(o.status),
        escapeCsv(o.paymentStatus),
        o.subtotalInr,
        o.discountInr,
        o.shippingInr,
        o.taxInr,
        o.totalInr,
        escapeCsv(o.couponCode),
      ].join(','),
    );

    const csv = [header, ...lines].join('\n');
    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="brotech-orders-report.csv"',
      },
    });
  });

  return router;
}
