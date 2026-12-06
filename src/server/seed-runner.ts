import { count, eq } from 'drizzle-orm';
import type { AppDatabase, ApiBindings } from '../db/types';
import {
  addresses,
  brands,
  categories,
  coupons,
  inventory,
  orderItems,
  orders,
  productImages,
  products,
  promoBanners,
  reviews,
  users,
} from '../db/schema';
import { hashPassword } from './crypto';
import {
  SEED_BANNERS,
  SEED_BRANDS,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_PRODUCTS,
} from './seed-data';

/**
 * Idempotent database seed helper usable from `npm run db:seed`, local dev DB init,
 * and test suites. Seeds only if core tables are empty (unless force = true is unsupported;
 * checks individually by unique slug/email/code).
 */
export async function seedDatabase(db: AppDatabase, env: ApiBindings = {}) {
  const existingProducts = await db.select({ value: count() }).from(products);
  if ((existingProducts[0]?.value ?? 0) > 0) {
    return { seeded: false, reason: 'already_seeded' };
  }

  // 1. Seed Admin & Sample Customer Users
  const adminEmail = (env.ADMIN_EMAIL || 'admin@brotech.in').toLowerCase();
  const adminPassword = env.ADMIN_PASSWORD || 'BroTechAdmin!2026';
  const adminPasswordHash = await hashPassword(adminPassword);
  const customerPasswordHash = await hashPassword('Customer!2026');

  await db
    .insert(users)
    .values([
      {
        name: 'BRO TECH Admin (Jaleswar)',
        email: adminEmail,
        passwordHash: adminPasswordHash,
        phone: '+91 8847806091',
        role: 'admin',
        emailVerified: new Date(),
      },
      {
        name: 'Aarav Mohanty',
        email: 'aarav@example.com',
        passwordHash: customerPasswordHash,
        phone: '+91 9861045120',
        role: 'customer',
        emailVerified: new Date(),
      },
    ])
    .onConflictDoNothing();

  const [sampleCustomer] = await db
    .select()
    .from(users)
    .where(eq(users.email, 'aarav@example.com'))
    .limit(1);

  if (sampleCustomer) {
    await db
      .insert(addresses)
      .values({
        userId: sampleCustomer.id,
        fullName: 'Aarav Mohanty',
        phone: '+91 9861045120',
        line1: 'Plot 42, Sahid Nagar Main Road',
        line2: 'Near Station Square',
        landmark: 'Opposite Tech Plaza',
        city: 'Bhubaneswar',
        state: 'Odisha',
        postalCode: '751007',
        label: 'Home',
        isDefault: true,
      })
      .onConflictDoNothing();
  }

  // 2. Seed Categories
  const categoryMap = new Map<string, number>();
  for (const cat of SEED_CATEGORIES) {
    const [inserted] = await db
      .insert(categories)
      .values(cat)
      .onConflictDoNothing()
      .returning();
    if (inserted) {
      categoryMap.set(cat.slug, inserted.id);
    } else {
      const [existing] = await db
        .select()
        .from(categories)
        .where(eq(categories.slug, cat.slug))
        .limit(1);
      if (existing) categoryMap.set(cat.slug, existing.id);
    }
  }

  // 3. Seed Brands
  const brandMap = new Map<string, number>();
  for (const brand of SEED_BRANDS) {
    const [inserted] = await db
      .insert(brands)
      .values(brand)
      .onConflictDoNothing()
      .returning();
    if (inserted) {
      brandMap.set(brand.slug, inserted.id);
    } else {
      const [existing] = await db
        .select()
        .from(brands)
        .where(eq(brands.slug, brand.slug))
        .limit(1);
      if (existing) brandMap.set(brand.slug, existing.id);
    }
  }

  // 4. Seed Products, Images, Inventory & Reviews
  const seededProductIds: number[] = [];
  for (const item of SEED_PRODUCTS) {
    const categoryId = categoryMap.get(item.categorySlug);
    const brandId = brandMap.get(item.brandSlug);
    if (!categoryId || !brandId) continue;

    const [prod] = await db
      .insert(products)
      .values({
        sku: item.sku,
        name: item.name,
        slug: item.slug,
        shortDescription: item.shortDescription,
        description: item.description,
        categoryId,
        brandId,
        priceInr: item.priceInr,
        mrpInr: item.mrpInr,
        badge: item.badge,
        isFeatured: item.isFeatured,
        isBestseller: item.isBestseller,
        isTrending: item.isTrending,
        isNewArrival: item.isNewArrival,
        isActive: true,
        isDemo: item.isDemo,
        ratingAvg: item.ratingAvg,
        ratingCount: item.ratingCount,
        specs: item.specs,
        variants: item.variants,
        highlights: item.highlights,
      })
      .onConflictDoNothing()
      .returning();

    if (!prod) continue;
    seededProductIds.push(prod.id);

    if (item.images.length > 0) {
      await db.insert(productImages).values(
        item.images.map((img, idx) => ({
          productId: prod.id,
          url: img.url,
          altText: img.altText,
          sortOrder: idx,
          isPrimary: img.isPrimary,
        })),
      );
    }

    await db.insert(inventory).values({
      productId: prod.id,
      quantity: item.stockQty,
      reservedQuantity: 0,
      lowStockThreshold: item.lowStockThreshold,
      warehouseLocation: 'BRO TECH Hub — Station Bazar, Jaleswar, Odisha',
    });

    if (item.reviews.length > 0) {
      await db.insert(reviews).values(
        item.reviews.map((rev) => ({
          productId: prod.id,
          userId: sampleCustomer?.id ?? null,
          authorName: rev.authorName,
          authorLocation: rev.authorLocation,
          rating: rev.rating,
          title: rev.title,
          comment: rev.comment,
          isVerifiedPurchase: rev.isVerifiedPurchase,
          isApproved: true,
        })),
      );
    }
  }

  // 5. Seed Coupons
  for (const c of SEED_COUPONS) {
    await db.insert(coupons).values(c).onConflictDoNothing();
  }

  // 6. Seed Promotional Banners
  const existingBanners = await db.select({ value: count() }).from(promoBanners);
  if ((existingBanners[0]?.value ?? 0) === 0) {
    await db.insert(promoBanners).values(SEED_BANNERS);
  }

  // 7. Seed Realistic Historical Orders for Admin Analytics & Customer Order Tracking Demo
  if (sampleCustomer && seededProductIds.length >= 2) {
    const sampleOrders = [
      {
        orderNumber: 'BT-2026-1041',
        userId: sampleCustomer.id,
        customerName: 'Aarav Mohanty',
        customerEmail: 'aarav@example.com',
        customerPhone: '+91 9861045120',
        shippingAddress: {
          fullName: 'Aarav Mohanty',
          phone: '+91 9861045120',
          line1: 'Plot 42, Sahid Nagar Main Road',
          landmark: 'Opposite Tech Plaza',
          city: 'Bhubaneswar',
          state: 'Odisha',
          postalCode: '751007',
        },
        status: 'delivered' as const,
        paymentStatus: 'deferred_cod_or_invoice' as const,
        subtotalInr: 74999,
        discountInr: 3000,
        shippingInr: 0,
        taxInr: 10983,
        totalInr: 71999,
        couponCode: 'BROTECH10',
        trackingNumber: 'BTE-OD-984210',
        carrierName: 'BRO TECH Express Dispatch',
        statusHistory: [
          { status: 'placed', label: 'Order Placed', timestamp: '2026-11-20T09:15:00.000Z', note: 'Received at Jaleswar Hub' },
          { status: 'confirmed', label: 'Confirmed & Calibrated', timestamp: '2026-11-20T12:00:00.000Z', note: 'Pre-dispatch QC passed' },
          { status: 'shipped', label: 'Shipped via Express Air', timestamp: '2026-11-21T07:30:00.000Z', note: 'Tracking BTE-OD-984210' },
          { status: 'delivered', label: 'Delivered', timestamp: '2026-11-22T15:40:00.000Z', note: 'Signed by recipient' },
        ],
        createdAt: new Date('2026-11-20T09:15:00.000Z'),
        productIdx: 1,
        prodName: SEED_PRODUCTS[1].name,
        prodSku: SEED_PRODUCTS[1].sku,
        prodImg: SEED_PRODUCTS[1].images[0].url,
        qty: 1,
        unitPrice: 74999,
      },
      {
        orderNumber: 'BT-2026-1088',
        userId: sampleCustomer.id,
        customerName: 'Aarav Mohanty',
        customerEmail: 'aarav@example.com',
        customerPhone: '+91 9861045120',
        shippingAddress: {
          fullName: 'Aarav Mohanty',
          phone: '+91 9861045120',
          line1: 'Plot 42, Sahid Nagar Main Road',
          city: 'Bhubaneswar',
          state: 'Odisha',
          postalCode: '751007',
        },
        status: 'shipped' as const,
        paymentStatus: 'deferred_cod_or_invoice' as const,
        subtotalInr: 34999,
        discountInr: 1500,
        shippingInr: 0,
        taxInr: 5110,
        totalInr: 33499,
        couponCode: 'FLYBEYOND',
        trackingNumber: 'BTE-OD-991402',
        carrierName: 'BRO TECH Express Dispatch',
        statusHistory: [
          { status: 'placed', label: 'Order Placed', timestamp: '2026-12-03T10:15:00.000Z', note: 'Order confirmed at Station Bazar' },
          { status: 'packed', label: 'Packed & Insured', timestamp: '2026-12-03T16:40:00.000Z', note: 'Foam-sealed dispatch' },
          { status: 'shipped', label: 'In Transit to Bhubaneswar', timestamp: '2026-12-04T08:15:00.000Z', note: 'Departed Balasore Hub' },
        ],
        createdAt: new Date('2026-12-03T10:15:00.000Z'),
        productIdx: 4,
        prodName: SEED_PRODUCTS[4].name,
        prodSku: SEED_PRODUCTS[4].sku,
        prodImg: SEED_PRODUCTS[4].images[0].url,
        qty: 1,
        unitPrice: 34999,
      },
    ];

    for (const o of sampleOrders) {
      const [insertedOrder] = await db
        .insert(orders)
        .values({
          orderNumber: o.orderNumber,
          userId: o.userId,
          customerName: o.customerName,
          customerEmail: o.customerEmail,
          customerPhone: o.customerPhone,
          shippingAddress: o.shippingAddress,
          status: o.status,
          paymentStatus: o.paymentStatus,
          subtotalInr: o.subtotalInr,
          discountInr: o.discountInr,
          shippingInr: o.shippingInr,
          taxInr: o.taxInr,
          totalInr: o.totalInr,
          couponCode: o.couponCode,
          trackingNumber: o.trackingNumber,
          carrierName: o.carrierName,
          statusHistory: o.statusHistory,
          createdAt: o.createdAt,
        })
        .onConflictDoNothing()
        .returning();

      if (insertedOrder) {
        const pid = seededProductIds[o.productIdx] ?? seededProductIds[0];
        await db.insert(orderItems).values({
          orderId: insertedOrder.id,
          productId: pid,
          productName: o.prodName,
          productSku: o.prodSku,
          productImage: o.prodImg,
          variantLabel: 'Standard Edition',
          quantity: o.qty,
          unitPriceInr: o.unitPrice,
          lineTotalInr: o.unitPrice * o.qty,
        });
      }
    }
  }

  return { seeded: true, productsSeeded: seededProductIds.length };
}
