import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { AppDatabase, ApiBindings } from '../../db/types';
import {
  brands,
  categories,
  newsletterSubscribers,
  orders,
  orderItems,
  productImages,
  products,
  promoBanners,
  reviews,
  inventory,
} from '../../db/schema';
import { resolveSessionUser } from '../auth';

export interface RouteEnv {
  Bindings: ApiBindings;
  Variables: {
    db: AppDatabase;
  };
}

export function createPublicRoutes() {
  const router = new Hono<RouteEnv>();

  async function hydrateProducts(db: AppDatabase, productRows: Array<typeof products.$inferSelect>) {
    if (productRows.length === 0) return [];
    const ids = productRows.map((p) => p.id);

    const [catRows, brandRows, imgRows, invRows] = await Promise.all([
      db.select().from(categories),
      db.select().from(brands),
      db.select().from(productImages).where(inArray(productImages.productId, ids)).orderBy(asc(productImages.sortOrder)),
      db.select().from(inventory).where(inArray(inventory.productId, ids)),
    ]);

    const catMap = new Map(catRows.map((c) => [c.id, c]));
    const brandMap = new Map(brandRows.map((b) => [b.id, b]));
    const invMap = new Map(invRows.map((i) => [i.productId, i]));
    const imgMap = new Map<number, Array<typeof productImages.$inferSelect>>();
    for (const img of imgRows) {
      const arr = imgMap.get(img.productId) ?? [];
      arr.push(img);
      imgMap.set(img.productId, arr);
    }

    return productRows.map((p) => {
      const imgs = imgMap.get(p.id) ?? [];
      const inv = invMap.get(p.id);
      const cat = catMap.get(p.categoryId);
      const brand = brandMap.get(p.brandId);
      const discountPercent =
        p.mrpInr > p.priceInr
          ? Math.round(((p.mrpInr - p.priceInr) / p.mrpInr) * 100)
          : 0;

      return {
        ...p,
        ratingAvg: Number(p.ratingAvg),
        discountPercent,
        category: cat ? { id: cat.id, name: cat.name, slug: cat.slug } : null,
        brand: brand ? { id: brand.id, name: brand.name, slug: brand.slug } : null,
        images: imgs,
        primaryImage: imgs.find((i) => i.isPrimary)?.url ?? imgs[0]?.url ?? '/images/brotech-logo-original.jpg',
        secondaryImage: imgs.find((i) => !i.isPrimary)?.url ?? imgs[1]?.url ?? imgs[0]?.url ?? '/images/brotech-logo-original.jpg',
        stockQty: inv?.quantity ?? 0,
        lowStockThreshold: inv?.lowStockThreshold ?? 5,
      };
    });
  }

  // Homepage data bundle
  router.get('/storefront/home', async (c) => {
    const db = c.get('db');

    const [allBanners, allCategories, allBrands, allActiveProducts, topReviews] = await Promise.all([
      db.select().from(promoBanners).where(eq(promoBanners.isActive, true)).orderBy(asc(promoBanners.sortOrder)),
      db.select().from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.sortOrder)),
      db.select().from(brands).where(eq(brands.isFeatured, true)),
      db.select().from(products).where(eq(products.isActive, true)).orderBy(desc(products.isFeatured), asc(products.id)),
      db.select().from(reviews).where(eq(reviews.isApproved, true)).orderBy(desc(reviews.createdAt)).limit(6),
    ]);

    const hydrated = await hydrateProducts(db, allActiveProducts);
    const categoryCounts = new Map<number, number>();
    for (const p of hydrated) {
      categoryCounts.set(p.categoryId, (categoryCounts.get(p.categoryId) ?? 0) + 1);
    }

    return c.json({
      banners: {
        hero: allBanners.filter((b) => b.placement === 'hero'),
        featuredCollections: allBanners.filter((b) => b.placement === 'featured_collection'),
        specialOffers: allBanners.filter((b) => b.placement === 'special_offer'),
      },
      categories: allCategories.map((cat) => ({
        ...cat,
        productCount: categoryCounts.get(cat.id) ?? 0,
      })),
      brands: allBrands,
      bestsellers: hydrated.filter((p) => p.isBestseller).slice(0, 8),
      trending: hydrated.filter((p) => p.isTrending).slice(0, 8),
      newArrivals: hydrated.filter((p) => p.isNewArrival).slice(0, 8),
      allFeatured: hydrated.slice(0, 8),
      reviews: topReviews,
    });
  });

  // Live Search Suggestions
  router.get('/products/suggest', async (c) => {
    const db = c.get('db');
    const q = (c.req.query('q') ?? '').trim();
    if (!q) {
      return c.json({ products: [], categories: [] });
    }
    const pattern = `%${q}%`;

    const [matchingProducts, matchingCats] = await Promise.all([
      db
        .select()
        .from(products)
        .where(
          and(
            eq(products.isActive, true),
            or(
              ilike(products.name, pattern),
              ilike(products.shortDescription, pattern),
              ilike(products.sku, pattern),
            ),
          ),
        )
        .limit(6),
      db
        .select()
        .from(categories)
        .where(and(eq(categories.isActive, true), ilike(categories.name, pattern)))
        .limit(4),
    ]);

    const hydrated = await hydrateProducts(db, matchingProducts);
    return c.json({
      products: hydrated.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        priceInr: p.priceInr,
        mrpInr: p.mrpInr,
        primaryImage: p.primaryImage,
        categoryName: p.category?.name ?? '',
      })),
      categories: matchingCats,
    });
  });

  // Product Comparison endpoint
  router.get('/products/compare', async (c) => {
    const db = c.get('db');
    const rawIds = c.req.query('ids') ?? '';
    const ids = rawIds
      .split(',')
      .map((s) => Number.parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n > 0)
      .slice(0, 4);

    if (ids.length === 0) {
      return c.json({ products: [] });
    }

    const rows = await db
      .select()
      .from(products)
      .where(and(eq(products.isActive, true), inArray(products.id, ids)));
    const hydrated = await hydrateProducts(db, rows);
    return c.json({ products: hydrated });
  });

  // Advanced Marketplace Catalogue Query
  router.get('/products', async (c) => {
    const db = c.get('db');
    const q = (c.req.query('q') ?? '').trim();
    const categoryParam = (c.req.query('category') ?? '').trim();
    const brandParam = (c.req.query('brand') ?? '').trim();
    const minPrice = Number.parseInt(c.req.query('minPrice') ?? '', 10);
    const maxPrice = Number.parseInt(c.req.query('maxPrice') ?? '', 10);
    const inStockOnly = c.req.query('inStock') === 'true';
    const offersOnly = c.req.query('offers') === 'true';
    const tag = (c.req.query('tag') ?? '').trim();
    const sort = (c.req.query('sort') ?? 'featured').trim();
    const page = Math.max(1, Number.parseInt(c.req.query('page') ?? '1', 10) || 1);
    const limit = Math.min(24, Math.max(1, Number.parseInt(c.req.query('limit') ?? '12', 10) || 12));

    const [allCats, allBrands] = await Promise.all([
      db.select().from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.sortOrder)),
      db.select().from(brands),
    ]);

    const conditions = [eq(products.isActive, true)];

    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(products.name, pattern),
          ilike(products.shortDescription, pattern),
          ilike(products.description, pattern),
          ilike(products.sku, pattern),
        )!,
      );
    }

    if (categoryParam && categoryParam !== 'all') {
      const slugs = categoryParam.split(',').map((s) => s.trim()).filter(Boolean);
      const catIds = allCats.filter((cat) => slugs.includes(cat.slug)).map((cat) => cat.id);
      if (catIds.length > 0) {
        conditions.push(inArray(products.categoryId, catIds));
      } else {
        return c.json({
          items: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
          facets: { categories: allCats, brands: allBrands, minPrice: 0, maxPrice: 200000 },
        });
      }
    }

    if (brandParam && brandParam !== 'all') {
      const slugs = brandParam.split(',').map((s) => s.trim()).filter(Boolean);
      const brandIds = allBrands.filter((b) => slugs.includes(b.slug)).map((b) => b.id);
      if (brandIds.length > 0) {
        conditions.push(inArray(products.brandId, brandIds));
      } else {
        return c.json({
          items: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
          facets: { categories: allCats, brands: allBrands, minPrice: 0, maxPrice: 200000 },
        });
      }
    }

    if (Number.isFinite(minPrice) && minPrice >= 0) {
      conditions.push(gte(products.priceInr, minPrice));
    }
    if (Number.isFinite(maxPrice) && maxPrice > 0) {
      conditions.push(lte(products.priceInr, maxPrice));
    }
    if (offersOnly) {
      conditions.push(sql`${products.mrpInr} > ${products.priceInr}`);
    }
    if (tag === 'bestseller') conditions.push(eq(products.isBestseller, true));
    if (tag === 'trending') conditions.push(eq(products.isTrending, true));
    if (tag === 'new') conditions.push(eq(products.isNewArrival, true));

    const orderByClause =
      sort === 'price_asc'
        ? [asc(products.priceInr)]
        : sort === 'price_desc'
          ? [desc(products.priceInr)]
          : sort === 'rating'
            ? [desc(products.ratingAvg), desc(products.ratingCount)]
            : sort === 'newest'
              ? [desc(products.isNewArrival), desc(products.createdAt)]
              : [desc(products.isFeatured), desc(products.isBestseller), asc(products.id)];

    const matchedRows = await db
      .select()
      .from(products)
      .where(and(...conditions))
      .orderBy(...orderByClause);

    let hydrated = await hydrateProducts(db, matchedRows);

    if (inStockOnly) {
      hydrated = hydrated.filter((p) => p.stockQty > 0);
    }
    if (sort === 'discount') {
      hydrated.sort((a, b) => b.discountPercent - a.discountPercent);
    }

    const total = hydrated.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const paged = hydrated.slice((safePage - 1) * limit, safePage * limit);

    return c.json({
      items: paged,
      pagination: {
        page: safePage,
        limit,
        total,
        totalPages,
      },
      facets: {
        categories: allCats,
        brands: allBrands,
        minPrice: 0,
        maxPrice: 180000,
      },
    });
  });

  // Single Product Detail by slug
  router.get('/products/:slug', async (c) => {
    const db = c.get('db');
    const slug = c.req.param('slug');
    const [prod] = await db
      .select()
      .from(products)
      .where(and(eq(products.slug, slug), eq(products.isActive, true)))
      .limit(1);

    if (!prod) {
      return c.json({ error: 'Product not found' }, 404);
    }

    const [hydratedList, productReviews, relatedRows] = await Promise.all([
      hydrateProducts(db, [prod]),
      db
        .select()
        .from(reviews)
        .where(and(eq(reviews.productId, prod.id), eq(reviews.isApproved, true)))
        .orderBy(desc(reviews.createdAt)),
      db
        .select()
        .from(products)
        .where(
          and(
            eq(products.categoryId, prod.categoryId),
            eq(products.isActive, true),
            sql`${products.id} != ${prod.id}`,
          ),
        )
        .limit(4),
    ]);

    const related = await hydrateProducts(db, relatedRows);

    return c.json({
      product: hydratedList[0],
      reviews: productReviews,
      related,
    });
  });

  // Submit Product Review (Authenticated Customers)
  router.post('/products/:id/reviews', async (c) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    if (!user) {
      return c.json({ error: 'Please sign in to submit a product review.' }, 401);
    }

    const productId = Number.parseInt(c.req.param('id'), 10);
    if (!Number.isFinite(productId)) {
      return c.json({ error: 'Invalid product id' }, 400);
    }

    const schema = z.object({
      rating: z.number().int().min(1).max(5),
      title: z.string().trim().min(3).max(120),
      comment: z.string().trim().min(10).max(1200),
      authorLocation: z.string().trim().max(80).optional(),
    });

    const parsed = schema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: 'Please provide a valid rating (1-5), title, and review comment.' }, 400);
    }

    // Check if verified purchase
    const userOrders = await db
      .select({ orderId: orders.id })
      .from(orders)
      .innerJoin(orderItems, eq(orders.id, orderItems.orderId))
      .where(
        and(
          eq(orders.userId, user.id),
          eq(orderItems.productId, productId),
          sql`${orders.status} != 'cancelled'`,
        ),
      )
      .limit(1);

    const [created] = await db
      .insert(reviews)
      .values({
        productId,
        userId: user.id,
        authorName: user.name,
        authorLocation: parsed.data.authorLocation || 'India',
        rating: parsed.data.rating,
        title: parsed.data.title,
        comment: parsed.data.comment,
        isVerifiedPurchase: userOrders.length > 0,
        isApproved: true,
      })
      .returning();

    // Recompute aggregate product rating cleanly
    const allProductReviews = await db
      .select({ rating: reviews.rating })
      .from(reviews)
      .where(and(eq(reviews.productId, productId), eq(reviews.isApproved, true)));

    if (allProductReviews.length > 0) {
      const sum = allProductReviews.reduce((acc, r) => acc + r.rating, 0);
      const avg = (sum / allProductReviews.length).toFixed(2);
      await db
        .update(products)
        .set({ ratingAvg: avg, ratingCount: allProductReviews.length })
        .where(eq(products.id, productId));
    }

    return c.json({ review: created }, 201);
  });

  // Newsletter subscription
  router.post('/newsletter', async (c) => {
    const db = c.get('db');
    const body = await c.req.json().catch(() => null);
    const parsed = z.object({ email: z.string().trim().email() }).safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Please enter a valid email address.' }, 400);
    }

    const email = parsed.data.email.toLowerCase();
    await db
      .insert(newsletterSubscribers)
      .values({ email })
      .onConflictDoNothing();

    return c.json({ subscribed: true, email }, 201);
  });

  return router;
}
