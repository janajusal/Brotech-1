import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import type { ApiBindings } from '../db/types';
import { getAuthSecret } from './auth';
import { generateOpaqueToken, signToken, verifySignedToken } from './crypto';
import {
  computeCouponDiscount,
  computeOrderTotals,
  type CouponCandidate,
} from './pricing';
import {
  SEED_BANNERS,
  SEED_BRANDS,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_PRODUCTS,
} from './seed-data';

interface DemoUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: 'customer' | 'admin';
  image: string | null;
  createdAt: string;
}

interface DemoCartCookieItem {
  id: number;
  productId: number;
  variantId: string;
  quantity: number;
}

interface DemoAddress {
  id: number;
  userId: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  postalCode: string;
  label: string;
  isDefault: boolean;
}

interface DemoOrder {
  id: number;
  orderNumber: string;
  userId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    fullName: string;
    phone: string;
    line1: string;
    line2?: string;
    landmark?: string;
    city: string;
    state: string;
    postalCode: string;
  };
  status: string;
  paymentStatus: string;
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  taxInr: number;
  totalInr: number;
  couponCode: string | null;
  trackingNumber: string | null;
  carrierName: string | null;
  notes: string | null;
  statusHistory: Array<{ status: string; label: string; timestamp: string; note?: string }>;
  createdAt: string;
  items: Array<{
    id: number;
    orderId: number;
    productId: number | null;
    productName: string;
    productSku: string;
    productImage: string | null;
    variantLabel: string | null;
    quantity: number;
    unitPriceInr: number;
    lineTotalInr: number;
  }>;
}

const DEMO_SESSION_COOKIE = 'brotech.demo-session';
const DEMO_CART_COOKIE = 'brotech.demo-cart';
const DEMO_WISHLIST_COOKIE = 'brotech.demo-wishlist';
const DEMO_ORDERS_COOKIE = 'brotech.demo-orders';
const DEMO_ADDR_COOKIE = 'brotech.demo-addresses';

function buildBaseDataset() {
  const categories = SEED_CATEGORIES.map((c, idx) => ({
    id: idx + 1,
    name: c.name,
    slug: c.slug,
    description: c.description,
    imageUrl: c.imageUrl,
    icon: c.icon,
    sortOrder: c.sortOrder,
    isFeatured: c.isFeatured,
    isActive: true,
  }));

  const brands = SEED_BRANDS.map((b, idx) => ({
    id: idx + 1,
    name: b.name,
    slug: b.slug,
    logoUrl: null as string | null,
    description: b.description,
    isFeatured: b.isFeatured,
  }));

  const catBySlug = new Map(categories.map((c) => [c.slug, c]));
  const brandBySlug = new Map(brands.map((b) => [b.slug, b]));

  const products = SEED_PRODUCTS.map((p, idx) => {
    const id = idx + 1;
    const cat = catBySlug.get(p.categorySlug) ?? categories[0];
    const brand = brandBySlug.get(p.brandSlug) ?? brands[0];
    const discountPercent =
      p.mrpInr > p.priceInr
        ? Math.round(((p.mrpInr - p.priceInr) / p.mrpInr) * 100)
        : 0;
    return {
      id,
      sku: p.sku,
      name: p.name,
      slug: p.slug,
      shortDescription: p.shortDescription,
      description: p.description,
      categoryId: cat.id,
      brandId: brand.id,
      priceInr: p.priceInr,
      mrpInr: p.mrpInr,
      discountPercent,
      badge: p.badge,
      isFeatured: p.isFeatured,
      isBestseller: p.isBestseller,
      isTrending: p.isTrending,
      isNewArrival: p.isNewArrival,
      isActive: true,
      isDemo: p.isDemo,
      ratingAvg: Number(p.ratingAvg),
      ratingCount: p.ratingCount,
      specs: p.specs,
      variants: p.variants,
      highlights: p.highlights,
      category: { id: cat.id, name: cat.name, slug: cat.slug },
      brand: { id: brand.id, name: brand.name, slug: brand.slug },
      images: p.images.map((img, iIdx) => ({
        id: idx * 10 + iIdx + 1,
        productId: id,
        url: img.url,
        altText: img.altText,
        sortOrder: iIdx,
        isPrimary: img.isPrimary,
      })),
      primaryImage: p.images.find((i) => i.isPrimary)?.url ?? p.images[0]?.url ?? '/images/brotech-logo-original.jpg',
      secondaryImage: p.images.find((i) => !i.isPrimary)?.url ?? p.images[1]?.url ?? p.images[0]?.url ?? '/images/brotech-logo-original.jpg',
      stockQty: p.stockQty,
      lowStockThreshold: p.lowStockThreshold,
      createdAt: '2026-11-15T10:00:00.000Z',
    };
  });

  const reviews = SEED_PRODUCTS.flatMap((p, pIdx) =>
    p.reviews.map((r, rIdx) => ({
      id: pIdx * 10 + rIdx + 1,
      productId: pIdx + 1,
      userId: 'demo-customer-aarav',
      authorName: r.authorName,
      authorLocation: r.authorLocation,
      rating: r.rating,
      title: r.title,
      comment: r.comment,
      isVerifiedPurchase: r.isVerifiedPurchase,
      isApproved: true,
      createdAt: '2026-11-28T10:00:00.000Z',
    })),
  );

  const banners = SEED_BANNERS.map((b, idx) => ({
    id: idx + 1,
    ...b,
  }));

  const coupons: Array<CouponCandidate & { id: number; description: string }> =
    SEED_COUPONS.map((c, idx) => ({
      id: idx + 1,
      ...c,
      usedCount: 0,
      expiresAt: null as Date | null,
    }));

  const seededOrders: DemoOrder[] = [
    {
      id: 1,
      orderNumber: 'BT-2026-1041',
      userId: 'demo-customer-aarav',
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
      status: 'delivered',
      paymentStatus: 'deferred_cod_or_invoice',
      subtotalInr: 74999,
      discountInr: 3000,
      shippingInr: 0,
      taxInr: 10983,
      totalInr: 71999,
      couponCode: 'BROTECH10',
      trackingNumber: 'BTE-OD-984210',
      carrierName: 'BRO TECH Express Dispatch',
      notes: null,
      statusHistory: [
        { status: 'placed', label: 'Order Placed', timestamp: '2026-11-20T09:15:00.000Z', note: 'Received at Jaleswar Hub' },
        { status: 'confirmed', label: 'Confirmed & Calibrated', timestamp: '2026-11-20T12:00:00.000Z', note: 'Pre-dispatch QC passed' },
        { status: 'shipped', label: 'Shipped via Express Air', timestamp: '2026-11-21T07:30:00.000Z', note: 'Tracking BTE-OD-984210' },
        { status: 'delivered', label: 'Delivered', timestamp: '2026-11-22T15:40:00.000Z', note: 'Signed by recipient' },
      ],
      createdAt: '2026-11-20T09:15:00.000Z',
      items: [
        {
          id: 1,
          orderId: 1,
          productId: 2,
          productName: products[1].name,
          productSku: products[1].sku,
          productImage: products[1].primaryImage,
          variantLabel: 'Standard Edition',
          quantity: 1,
          unitPriceInr: 74999,
          lineTotalInr: 74999,
        },
      ],
    },
    {
      id: 2,
      orderNumber: 'BT-2026-1088',
      userId: 'demo-customer-aarav',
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
      status: 'shipped',
      paymentStatus: 'deferred_cod_or_invoice',
      subtotalInr: 34999,
      discountInr: 1500,
      shippingInr: 0,
      taxInr: 5110,
      totalInr: 33499,
      couponCode: 'FLYBEYOND',
      trackingNumber: 'BTE-OD-991402',
      carrierName: 'BRO TECH Express Dispatch',
      notes: null,
      statusHistory: [
        { status: 'placed', label: 'Order Placed', timestamp: '2026-12-03T10:15:00.000Z', note: 'Order confirmed at Station Bazar' },
        { status: 'packed', label: 'Packed & Insured', timestamp: '2026-12-03T16:40:00.000Z', note: 'Foam-sealed dispatch' },
        { status: 'shipped', label: 'In Transit to Bhubaneswar', timestamp: '2026-12-04T08:15:00.000Z', note: 'Departed Balasore Hub' },
      ],
      createdAt: '2026-12-03T10:15:00.000Z',
      items: [
        {
          id: 2,
          orderId: 2,
          productId: 5,
          productName: products[4].name,
          productSku: products[4].sku,
          productImage: products[4].primaryImage,
          variantLabel: 'Electric Blue Edition',
          quantity: 1,
          unitPriceInr: 34999,
          lineTotalInr: 34999,
        },
      ],
    },
  ];

  const defaultAddresses: DemoAddress[] = [
    {
      id: 1,
      userId: 'demo-customer-aarav',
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
    },
  ];

  return {
    categories,
    brands,
    products,
    reviews,
    banners,
    coupons,
    seededOrders,
    defaultAddresses,
  };
}

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function readSignedJsonCookie<T>(
  c: any,
  cookieName: string,
  env: ApiBindings,
  fallback: T,
): Promise<T> {
  const raw = getCookie(c, cookieName);
  if (!raw) return fallback;
  const payloadB64 = await verifySignedToken(raw, getAuthSecret(env));
  if (!payloadB64) return fallback;
  try {
    return JSON.parse(base64UrlToUtf8(payloadB64)) as T;
  } catch {
    return fallback;
  }
}

async function writeSignedJsonCookie<T>(
  c: any,
  cookieName: string,
  env: ApiBindings,
  value: T,
) {
  const encoded = utf8ToBase64Url(JSON.stringify(value));
  const signed = await signToken(encoded, getAuthSecret(env));
  const isSecure = new URL(c.req.url).protocol === 'https:';
  setCookie(c, cookieName, signed, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: isSecure,
    path: '/',
    maxAge: 60 * 60 * 24 * 14,
  });
}

/**
 * Edge Demo API app used automatically on Cloudflare Pages when DATABASE_URL is not yet configured.
 * Ensures the entire storefront, images, filters, cart, checkout, tracking, and admin dashboard work seamlessly.
 */
export function createEdgeDemoApp() {
  const data = buildBaseDataset();
  const registeredUsers = new Map<string, { user: DemoUser; password: string }>();
  const extraOrders: DemoOrder[] = [];
  let newsletterCount = 12;

  const app = new Hono<{ Bindings: ApiBindings }>().basePath('/api');

  async function getSessionUser(c: any): Promise<DemoUser | null> {
    return readSignedJsonCookie<DemoUser | null>(c, DEMO_SESSION_COOKIE, c.env ?? {}, null);
  }

  function hydrateCartItems(items: DemoCartCookieItem[]) {
    const hydrated = items
      .map((item) => {
        const p = data.products.find((prod) => prod.id === item.productId);
        if (!p) return null;
        const variant = p.variants.find((v) => v.id === item.variantId) ?? p.variants[0] ?? null;
        const unitPriceInr = p.priceInr + (variant?.priceDeltaInr ?? 0);
        return {
          id: item.id,
          productId: p.id,
          variantId: variant?.id ?? 'default',
          variantLabel: variant?.label ?? 'Standard Edition',
          quantity: item.quantity,
          unitPriceInr,
          lineTotalInr: unitPriceInr * item.quantity,
          productName: p.name,
          productSlug: p.slug,
          productSku: p.sku,
          mrpInr: p.mrpInr,
          isDemo: p.isDemo,
          stockQty: p.stockQty,
          imageUrl: p.primaryImage,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return {
      cartId: 'edge-demo-cart',
      items: hydrated,
      itemCount: hydrated.reduce((s, i) => s + i.quantity, 0),
      subtotalInr: hydrated.reduce((s, i) => s + i.lineTotalInr, 0),
    };
  }

  app.get('/health', (c) =>
    c.json({
      ok: true,
      service: 'BRO TECH Ultra Modern API',
      runtime: 'cloudflare-pages-edge-demo',
      neonConfigured: false,
      timestamp: new Date().toISOString(),
    }),
  );

  // --- AUTH ---
  app.get('/auth/providers', (c) =>
    c.json({
      credentials: {
        id: 'credentials',
        name: 'Email & Password',
        type: 'credentials',
        signinUrl: '/api/auth/signin',
        callbackUrl: '/api/auth/callback/credentials',
      },
    }),
  );

  app.get('/auth/csrf', (c) => {
    const csrfToken = generateOpaqueToken(24);
    setCookie(c, 'brotech.csrf-token', csrfToken, { path: '/', maxAge: 86400 });
    return c.json({ csrfToken });
  });

  app.get('/auth/session', async (c) => {
    const user = await getSessionUser(c);
    return c.json({ user });
  });

  app.post('/auth/register', async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = z
      .object({
        name: z.string().trim().min(2).max(80),
        email: z.string().trim().email(),
        password: z.string().min(8).max(128),
        phone: z.string().trim().max(20).optional().or(z.literal('')),
      })
      .safeParse(body);

    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? 'Invalid registration details.' }, 400);
    }

    const email = parsed.data.email.toLowerCase();
    const adminEmail = (c.env?.ADMIN_EMAIL || 'admin@brotech.in').toLowerCase();
    if (email === adminEmail || email === 'aarav@example.com' || registeredUsers.has(email)) {
      return c.json({ error: 'An account with this email already exists.' }, 409);
    }

    const user: DemoUser = {
      id: `demo-user-${crypto.randomUUID()}`,
      name: parsed.data.name,
      email,
      phone: parsed.data.phone || null,
      role: 'customer',
      image: null,
      createdAt: new Date().toISOString(),
    };
    registeredUsers.set(email, { user, password: parsed.data.password });
    await writeSignedJsonCookie(c, DEMO_SESSION_COOKIE, c.env ?? {}, user);
    return c.json({ user }, 201);
  });

  app.post('/auth/signin', async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = z.object({ email: z.string().trim().email(), password: z.string().min(1) }).safeParse(body);
    if (!parsed.success) return c.json({ error: 'Valid email and password are required.' }, 400);

    const email = parsed.data.email.toLowerCase();
    const adminEmail = (c.env?.ADMIN_EMAIL || 'admin@brotech.in').toLowerCase();
    const adminPassword = c.env?.ADMIN_PASSWORD || 'BroTechAdmin!2026';

    let matchedUser: DemoUser | null = null;
    if (email === adminEmail && parsed.data.password === adminPassword) {
      matchedUser = {
        id: 'demo-admin',
        name: 'BRO TECH Admin (Jaleswar)',
        email: adminEmail,
        phone: '+91 8847806091',
        role: 'admin',
        image: null,
        createdAt: '2026-11-01T00:00:00.000Z',
      };
    } else if (email === 'aarav@example.com' && parsed.data.password === 'Customer!2026') {
      matchedUser = {
        id: 'demo-customer-aarav',
        name: 'Aarav Mohanty',
        email: 'aarav@example.com',
        phone: '+91 9861045120',
        role: 'customer',
        image: null,
        createdAt: '2026-11-10T00:00:00.000Z',
      };
    } else {
      const reg = registeredUsers.get(email);
      if (reg && reg.password === parsed.data.password) {
        matchedUser = reg.user;
      }
    }

    if (!matchedUser) return c.json({ error: 'Invalid email or password.' }, 401);
    await writeSignedJsonCookie(c, DEMO_SESSION_COOKIE, c.env ?? {}, matchedUser);
    return c.json({ user: matchedUser });
  });

  app.post('/auth/signout', (c) => {
    deleteCookie(c, DEMO_SESSION_COOKIE, { path: '/' });
    return c.json({ signedOut: true });
  });

  // --- STOREFRONT & PRODUCTS ---
  app.get('/storefront/home', (c) => {
    const activeProducts = data.products.filter((p) => p.isActive);
    const counts = new Map<number, number>();
    for (const p of activeProducts) {
      counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
    }

    return c.json({
      banners: {
        hero: data.banners.filter((b) => b.isActive && b.placement === 'hero'),
        featuredCollections: data.banners.filter((b) => b.isActive && b.placement === 'featured_collection'),
        specialOffers: data.banners.filter((b) => b.isActive && b.placement === 'special_offer'),
      },
      categories: data.categories
        .filter((cat) => cat.isActive)
        .map((cat) => ({ ...cat, productCount: counts.get(cat.id) ?? 0 })),
      brands: data.brands.filter((b) => b.isFeatured),
      bestsellers: activeProducts.filter((p) => p.isBestseller).slice(0, 8),
      trending: activeProducts.filter((p) => p.isTrending).slice(0, 8),
      newArrivals: activeProducts.filter((p) => p.isNewArrival).slice(0, 8),
      allFeatured: activeProducts.slice(0, 8),
      reviews: data.reviews.slice(0, 6),
    });
  });

  app.get('/products/suggest', (c) => {
    const q = (c.req.query('q') ?? '').trim().toLowerCase();
    if (!q) return c.json({ products: [], categories: [] });
    return c.json({
      products: data.products
        .filter(
          (p) =>
            p.isActive &&
            (p.name.toLowerCase().includes(q) ||
              p.shortDescription.toLowerCase().includes(q) ||
              p.sku.toLowerCase().includes(q)),
        )
        .slice(0, 6)
        .map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          priceInr: p.priceInr,
          mrpInr: p.mrpInr,
          primaryImage: p.primaryImage,
          categoryName: p.category.name,
        })),
      categories: data.categories
        .filter((cat) => cat.isActive && cat.name.toLowerCase().includes(q))
        .slice(0, 4),
    });
  });

  app.get('/products/compare', (c) => {
    const ids = (c.req.query('ids') ?? '')
      .split(',')
      .map((s) => Number.parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n))
      .slice(0, 4);
    return c.json({
      products: data.products.filter((p) => p.isActive && ids.includes(p.id)),
    });
  });

  app.get('/products', (c) => {
    const q = (c.req.query('q') ?? '').trim().toLowerCase();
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

    let list = data.products.filter((p) => p.isActive);

    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand.name.toLowerCase().includes(q) ||
          p.category.name.toLowerCase().includes(q),
      );
    }

    if (categoryParam && categoryParam !== 'all') {
      const slugs = categoryParam.split(',').map((s) => s.trim()).filter(Boolean);
      list = list.filter((p) => slugs.includes(p.category.slug));
    }

    if (brandParam && brandParam !== 'all') {
      const slugs = brandParam.split(',').map((s) => s.trim()).filter(Boolean);
      list = list.filter((p) => slugs.includes(p.brand.slug));
    }

    if (Number.isFinite(minPrice) && minPrice >= 0) {
      list = list.filter((p) => p.priceInr >= minPrice);
    }
    if (Number.isFinite(maxPrice) && maxPrice > 0) {
      list = list.filter((p) => p.priceInr <= maxPrice);
    }
    if (inStockOnly) list = list.filter((p) => p.stockQty > 0);
    if (offersOnly) list = list.filter((p) => p.mrpInr > p.priceInr);
    if (tag === 'bestseller') list = list.filter((p) => p.isBestseller);
    if (tag === 'trending') list = list.filter((p) => p.isTrending);
    if (tag === 'new') list = list.filter((p) => p.isNewArrival);

    list = [...list];
    if (sort === 'price_asc') list.sort((a, b) => a.priceInr - b.priceInr);
    else if (sort === 'price_desc') list.sort((a, b) => b.priceInr - a.priceInr);
    else if (sort === 'rating') list.sort((a, b) => b.ratingAvg - a.ratingAvg);
    else if (sort === 'newest') list.sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival));
    else if (sort === 'discount') list.sort((a, b) => b.discountPercent - a.discountPercent);
    else list.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || a.id - b.id);

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const paged = list.slice((safePage - 1) * limit, safePage * limit);

    return c.json({
      items: paged,
      pagination: { page: safePage, limit, total, totalPages },
      facets: {
        categories: data.categories.filter((cat) => cat.isActive),
        brands: data.brands,
        minPrice: 0,
        maxPrice: 180000,
      },
    });
  });

  app.get('/products/:slug', (c) => {
    const slug = c.req.param('slug');
    const prod = data.products.find((p) => p.slug === slug && p.isActive);
    if (!prod) return c.json({ error: 'Product not found' }, 404);
    const prodReviews = data.reviews.filter((r) => r.productId === prod.id);
    const related = data.products
      .filter((p) => p.isActive && p.categoryId === prod.categoryId && p.id !== prod.id)
      .slice(0, 4);
    return c.json({ product: prod, reviews: prodReviews, related });
  });

  app.post('/products/:id/reviews', async (c) => {
    const user = await getSessionUser(c);
    if (!user) return c.json({ error: 'Please sign in to submit a product review.' }, 401);
    const productId = Number.parseInt(c.req.param('id'), 10);
    const parsed = z
      .object({
        rating: z.number().int().min(1).max(5),
        title: z.string().trim().min(3).max(120),
        comment: z.string().trim().min(10).max(1200),
        authorLocation: z.string().trim().max(80).optional(),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Invalid review submission.' }, 400);

    const rev = {
      id: Date.now(),
      productId,
      userId: user.id,
      authorName: user.name,
      authorLocation: parsed.data.authorLocation || 'India',
      rating: parsed.data.rating,
      title: parsed.data.title,
      comment: parsed.data.comment,
      isVerifiedPurchase: false,
      isApproved: true,
      createdAt: new Date().toISOString(),
    };
    data.reviews.unshift(rev);
    return c.json({ review: rev }, 201);
  });

  app.post('/newsletter', async (c) => {
    const parsed = z.object({ email: z.string().trim().email() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Please enter a valid email address.' }, 400);
    newsletterCount += 1;
    return c.json({ subscribed: true, email: parsed.data.email.toLowerCase() }, 201);
  });

  // --- CART ---
  app.get('/cart', async (c) => {
    const items = await readSignedJsonCookie<DemoCartCookieItem[]>(c, DEMO_CART_COOKIE, c.env ?? {}, []);
    return c.json(hydrateCartItems(items));
  });

  app.post('/cart/items', async (c) => {
    const parsed = z
      .object({
        productId: z.number().int().positive(),
        variantId: z.string().trim().min(1).max(60).default('default'),
        quantity: z.number().int().min(1).max(50).default(1),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Invalid cart item payload.' }, 400);

    const prod = data.products.find((p) => p.id === parsed.data.productId && p.isActive);
    if (!prod) return c.json({ error: 'Product is unavailable.' }, 404);
    if (prod.stockQty <= 0) return c.json({ error: `${prod.name} is currently out of stock.` }, 409);

    const variant = prod.variants.find((v) => v.id === parsed.data.variantId) ?? prod.variants[0] ?? null;
    const effectiveVariantId = variant?.id ?? 'default';

    const items = await readSignedJsonCookie<DemoCartCookieItem[]>(c, DEMO_CART_COOKIE, c.env ?? {}, []);
    const existing = items.find(
      (i) => i.productId === prod.id && i.variantId === effectiveVariantId,
    );
    const nextQty = (existing?.quantity ?? 0) + parsed.data.quantity;
    if (nextQty > prod.stockQty) {
      return c.json({ error: `Only ${prod.stockQty} unit(s) available.` }, 409);
    }

    if (existing) {
      existing.quantity = nextQty;
    } else {
      items.push({
        id: Math.floor(Date.now() % 1000000) + items.length,
        productId: prod.id,
        variantId: effectiveVariantId,
        quantity: parsed.data.quantity,
      });
    }

    await writeSignedJsonCookie(c, DEMO_CART_COOKIE, c.env ?? {}, items);
    return c.json(hydrateCartItems(items));
  });

  app.patch('/cart/items/:id', async (c) => {
    const id = Number.parseInt(c.req.param('id'), 10);
    const parsed = z.object({ quantity: z.number().int().min(0).max(50) }).safeParse(await c.req.json().catch(() => null));
    if (!Number.isFinite(id) || !parsed.success) return c.json({ error: 'Invalid quantity.' }, 400);

    let items = await readSignedJsonCookie<DemoCartCookieItem[]>(c, DEMO_CART_COOKIE, c.env ?? {}, []);
    const existing = items.find((i) => i.id === id);
    if (!existing) return c.json({ error: 'Cart item not found.' }, 404);

    if (parsed.data.quantity === 0) {
      items = items.filter((i) => i.id !== id);
    } else {
      const prod = data.products.find((p) => p.id === existing.productId);
      if (prod && parsed.data.quantity > prod.stockQty) {
        return c.json({ error: `Only ${prod.stockQty} unit(s) available.` }, 409);
      }
      existing.quantity = parsed.data.quantity;
    }

    await writeSignedJsonCookie(c, DEMO_CART_COOKIE, c.env ?? {}, items);
    return c.json(hydrateCartItems(items));
  });

  app.delete('/cart/items/:id', async (c) => {
    const id = Number.parseInt(c.req.param('id'), 10);
    let items = await readSignedJsonCookie<DemoCartCookieItem[]>(c, DEMO_CART_COOKIE, c.env ?? {}, []);
    items = items.filter((i) => i.id !== id);
    await writeSignedJsonCookie(c, DEMO_CART_COOKIE, c.env ?? {}, items);
    return c.json(hydrateCartItems(items));
  });

  // --- COUPONS ---
  app.post('/coupons/validate', async (c) => {
    const parsed = z
      .object({
        code: z.string().trim().min(2).max(40),
        subtotalInr: z.number().int().nonnegative().optional(),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Please enter a valid coupon code.' }, 400);

    const cartItems = await readSignedJsonCookie<DemoCartCookieItem[]>(c, DEMO_CART_COOKIE, c.env ?? {}, []);
    const cart = hydrateCartItems(cartItems);
    const subtotalInr = cart.subtotalInr > 0 ? cart.subtotalInr : (parsed.data.subtotalInr ?? 0);

    const coupon = data.coupons.find((cp) => cp.code === parsed.data.code.toUpperCase()) ?? null;
    const evalRes = computeCouponDiscount(subtotalInr, coupon);
    if (!evalRes.valid || !coupon) {
      return c.json({ valid: false, error: evalRes.reason, discountInr: 0 }, 400);
    }
    return c.json({
      valid: true,
      code: coupon.code,
      description: coupon.description,
      discountInr: evalRes.discountInr,
    });
  });

  // --- WISHLIST ---
  app.get('/wishlist', async (c) => {
    const user = await getSessionUser(c);
    if (!user) return c.json({ error: 'Authentication required' }, 401);
    const ids = await readSignedJsonCookie<number[]>(c, DEMO_WISHLIST_COOKIE, c.env ?? {}, []);
    return c.json({
      items: ids
        .map((pid, idx) => {
          const p = data.products.find((prod) => prod.id === pid);
          if (!p) return null;
          return {
            wishlistId: idx + 1,
            productId: p.id,
            name: p.name,
            slug: p.slug,
            sku: p.sku,
            shortDescription: p.shortDescription,
            priceInr: p.priceInr,
            mrpInr: p.mrpInr,
            badge: p.badge,
            ratingAvg: p.ratingAvg,
            ratingCount: p.ratingCount,
            isDemo: p.isDemo,
            stockQty: p.stockQty,
            primaryImage: p.primaryImage,
          };
        })
        .filter(Boolean),
    });
  });

  app.post('/wishlist/toggle', async (c) => {
    const user = await getSessionUser(c);
    if (!user) return c.json({ error: 'Please sign in to save items to your wishlist.' }, 401);
    const parsed = z.object({ productId: z.number().int().positive() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Invalid product id.' }, 400);

    let ids = await readSignedJsonCookie<number[]>(c, DEMO_WISHLIST_COOKIE, c.env ?? {}, []);
    const exists = ids.includes(parsed.data.productId);
    ids = exists ? ids.filter((id) => id !== parsed.data.productId) : [...ids, parsed.data.productId];
    await writeSignedJsonCookie(c, DEMO_WISHLIST_COOKIE, c.env ?? {}, ids);
    return c.json({ wishlisted: !exists });
  });

  // --- ADDRESSES ---
  app.get('/account/addresses', async (c) => {
    const user = await getSessionUser(c);
    if (!user) return c.json({ error: 'Authentication required' }, 401);
    const saved = await readSignedJsonCookie<DemoAddress[]>(
      c,
      DEMO_ADDR_COOKIE,
      c.env ?? {},
      user.id === 'demo-customer-aarav' ? data.defaultAddresses : [],
    );
    return c.json({ addresses: saved });
  });

  app.post('/account/addresses', async (c) => {
    const user = await getSessionUser(c);
    if (!user) return c.json({ error: 'Authentication required' }, 401);
    const parsed = z
      .object({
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
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Invalid address fields.' }, 400);

    const existing = await readSignedJsonCookie<DemoAddress[]>(
      c,
      DEMO_ADDR_COOKIE,
      c.env ?? {},
      user.id === 'demo-customer-aarav' ? data.defaultAddresses : [],
    );
    const nextList = parsed.data.isDefault
      ? existing.map((a) => ({ ...a, isDefault: false }))
      : [...existing];

    const created: DemoAddress = {
      id: Date.now(),
      userId: user.id,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone,
      line1: parsed.data.line1,
      line2: parsed.data.line2 ?? null,
      landmark: parsed.data.landmark ?? null,
      city: parsed.data.city,
      state: parsed.data.state,
      postalCode: parsed.data.postalCode,
      label: parsed.data.label,
      isDefault: parsed.data.isDefault,
    };
    nextList.unshift(created);
    await writeSignedJsonCookie(c, DEMO_ADDR_COOKIE, c.env ?? {}, nextList);
    return c.json({ address: created }, 201);
  });

  app.patch('/account/addresses/:id', async (c) => {
    const user = await getSessionUser(c);
    if (!user) return c.json({ error: 'Authentication required' }, 401);
    const id = Number.parseInt(c.req.param('id'), 10);
    const body = await c.req.json().catch(() => null);
    const list = await readSignedJsonCookie<DemoAddress[]>(
      c,
      DEMO_ADDR_COOKIE,
      c.env ?? {},
      user.id === 'demo-customer-aarav' ? data.defaultAddresses : [],
    );
    const updated = list.map((a) =>
      body?.isDefault ? { ...a, isDefault: a.id === id } : a,
    );
    await writeSignedJsonCookie(c, DEMO_ADDR_COOKIE, c.env ?? {}, updated);
    return c.json({ address: updated.find((a) => a.id === id) });
  });

  app.delete('/account/addresses/:id', async (c) => {
    const user = await getSessionUser(c);
    if (!user) return c.json({ error: 'Authentication required' }, 401);
    const id = Number.parseInt(c.req.param('id'), 10);
    const list = await readSignedJsonCookie<DemoAddress[]>(
      c,
      DEMO_ADDR_COOKIE,
      c.env ?? {},
      user.id === 'demo-customer-aarav' ? data.defaultAddresses : [],
    );
    await writeSignedJsonCookie(
      c,
      DEMO_ADDR_COOKIE,
      c.env ?? {},
      list.filter((a) => a.id !== id),
    );
    return c.json({ deleted: true });
  });

  // --- ORDERS & CHECKOUT ---
  app.get('/account/orders', async (c) => {
    const user = await getSessionUser(c);
    if (!user) return c.json({ error: 'Authentication required' }, 401);
    const cookieOrders = await readSignedJsonCookie<DemoOrder[]>(c, DEMO_ORDERS_COOKIE, c.env ?? {}, []);
    const all = [...cookieOrders, ...data.seededOrders].filter((o) => o.userId === user.id);
    return c.json({ orders: all });
  });

  app.get('/orders/track', async (c) => {
    const orderNumber = (c.req.query('orderNumber') ?? '').trim().toUpperCase();
    const contact = (c.req.query('contact') ?? '').trim().toLowerCase();
    if (!orderNumber) return c.json({ error: 'Order number is required.' }, 400);

    const cookieOrders = await readSignedJsonCookie<DemoOrder[]>(c, DEMO_ORDERS_COOKIE, c.env ?? {}, []);
    const all = [...cookieOrders, ...extraOrders, ...data.seededOrders];
    const order = all.find((o) => o.orderNumber === orderNumber);
    if (!order) return c.json({ error: `No order found matching ${orderNumber}.` }, 404);

    const user = await getSessionUser(c);
    const isOwnerOrAdmin = user && (user.role === 'admin' || order.userId === user.id);
    if (!isOwnerOrAdmin) {
      const normalizedPhone = order.customerPhone.replace(/\D/g, '');
      const normalizedInputPhone = contact.replace(/\D/g, '');
      const emailMatches = contact && contact === order.customerEmail.toLowerCase();
      const phoneMatches = normalizedInputPhone.length >= 6 && normalizedPhone.endsWith(normalizedInputPhone);
      if (!emailMatches && !phoneMatches) {
        return c.json({ error: 'Please provide the order email or phone number.' }, 403);
      }
    }
    return c.json({ order });
  });

  app.post('/checkout/orders', async (c) => {
    const user = await getSessionUser(c);
    const rawItems = await readSignedJsonCookie<DemoCartCookieItem[]>(c, DEMO_CART_COOKIE, c.env ?? {}, []);
    const cart = hydrateCartItems(rawItems);
    if (cart.items.length === 0) {
      return c.json({ error: 'Your cart is empty.' }, 400);
    }

    const parsed = z
      .object({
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
      })
      .safeParse(await c.req.json().catch(() => null));

    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? 'Invalid checkout form.' }, 400);
    }

    let discountInr = 0;
    let appliedCode: string | null = null;
    if (parsed.data.couponCode) {
      const coupon = data.coupons.find((cp) => cp.code === parsed.data.couponCode!.toUpperCase()) ?? null;
      const evalRes = computeCouponDiscount(cart.subtotalInr, coupon);
      if (!evalRes.valid || !coupon) {
        return c.json({ error: evalRes.reason ?? 'Invalid coupon code.' }, 400);
      }
      discountInr = evalRes.discountInr;
      appliedCode = coupon.code;
    }

    const totals = computeOrderTotals({
      subtotalInr: cart.subtotalInr,
      discountInr,
      shippingMethod: parsed.data.shippingMethod,
      state: parsed.data.shippingAddress.state,
    });

    const orderId = Date.now();
    const orderNumber = `BT-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
    const trackingNumber = `BTE-${Math.floor(10000000 + Math.random() * 90000000)}`;
    const nowIso = new Date().toISOString();

    const createdOrder: DemoOrder = {
      id: orderId,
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
      couponCode: appliedCode,
      trackingNumber,
      carrierName:
        parsed.data.shippingMethod === 'express'
          ? 'BRO TECH Express Air Dispatch'
          : 'BRO TECH Standard Pan-India Logistics',
      notes: parsed.data.notes ?? null,
      statusHistory: [
        {
          status: 'placed',
          label: 'Order Placed (Payment Deferred)',
          timestamp: nowIso,
          note: 'Confirmed for processing at BRO TECH Station Bazar Hub, Jaleswar.',
        },
      ],
      createdAt: nowIso,
      items: cart.items.map((item, idx) => ({
        id: idx + 1,
        orderId,
        productId: item.productId,
        productName: item.productName,
        productSku: item.productSku,
        productImage: item.imageUrl,
        variantLabel: item.variantLabel,
        quantity: item.quantity,
        unitPriceInr: item.unitPriceInr,
        lineTotalInr: item.lineTotalInr,
      })),
    };

    extraOrders.unshift(createdOrder);
    const cookieOrders = await readSignedJsonCookie<DemoOrder[]>(c, DEMO_ORDERS_COOKIE, c.env ?? {}, []);
    await writeSignedJsonCookie(c, DEMO_ORDERS_COOKIE, c.env ?? {}, [createdOrder, ...cookieOrders].slice(0, 5));
    await writeSignedJsonCookie(c, DEMO_CART_COOKIE, c.env ?? {}, []);

    return c.json({ order: createdOrder }, 201);
  });

  // --- ADMIN ROUTES (Protected) ---
  app.use('/admin/*', async (c, next) => {
    const user = await getSessionUser(c);
    if (!user) return c.json({ error: 'Authentication required.' }, 401);
    if (user.role !== 'admin') return c.json({ error: 'Forbidden: Administrator access required.' }, 403);
    await next();
  });

  app.get('/admin/overview', async (c) => {
    const cookieOrders = await readSignedJsonCookie<DemoOrder[]>(c, DEMO_ORDERS_COOKIE, c.env ?? {}, []);
    const allOrders = [...cookieOrders, ...data.seededOrders];
    const nonCancelled = allOrders.filter((o) => o.status !== 'cancelled');
    const totalRevenueInr = nonCancelled.reduce((s, o) => s + o.totalInr, 0);
    const avgOrderValueInr = nonCancelled.length ? Math.round(totalRevenueInr / nonCancelled.length) : 0;

    const statusCounts: Record<string, number> = {};
    for (const o of allOrders) statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1;

    const catRev = new Map<string, number>();
    for (const o of nonCancelled) {
      for (const item of o.items) {
        const prod = data.products.find((p) => p.id === item.productId);
        const cat = prod?.category.name ?? 'Other';
        catRev.set(cat, (catRev.get(cat) ?? 0) + item.lineTotalInr);
      }
    }

    const dailyMap = new Map<string, { date: string; revenueInr: number; orders: number }>();
    for (const o of nonCancelled) {
      const date = o.createdAt.slice(0, 10);
      const cur = dailyMap.get(date) ?? { date, revenueInr: 0, orders: 0 };
      cur.revenueInr += o.totalInr;
      cur.orders += 1;
      dailyMap.set(date, cur);
    }

    const lowStockProducts = data.products
      .filter((p) => p.stockQty <= p.lowStockThreshold)
      .map((p) => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        quantity: p.stockQty,
        lowStockThreshold: p.lowStockThreshold,
      }));

    return c.json({
      stats: {
        totalRevenueInr,
        totalOrders: allOrders.length,
        avgOrderValueInr,
        totalCustomers: 1 + registeredUsers.size,
        totalProducts: data.products.length,
        lowStockCount: lowStockProducts.length,
        newsletterCount,
      },
      statusCounts,
      lowStockProducts,
      categoryRevenue: Array.from(catRev.entries()).map(([category, revenueInr]) => ({
        category,
        revenueInr,
      })),
      revenueSeries: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
      recentOrders: allOrders.slice(0, 6),
    });
  });

  app.get('/admin/products', (c) =>
    c.json({
      products: data.products.map((p) => ({
        ...p,
        categoryName: p.category.name,
        brandName: p.brand.name,
      })),
      categories: data.categories,
      brands: data.brands,
    }),
  );

  app.post('/admin/products', async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!body?.name || !body?.sku) return c.json({ error: 'Name and SKU required' }, 400);
    const cat = data.categories.find((x) => x.id === Number(body.categoryId)) ?? data.categories[0];
    const brand = data.brands.find((x) => x.id === Number(body.brandId)) ?? data.brands[0];
    const created = {
      id: data.products.length + 1,
      sku: String(body.sku),
      name: String(body.name),
      slug: String(body.slug || body.name).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      shortDescription: String(body.shortDescription || body.name),
      description: String(body.description || body.name),
      categoryId: cat.id,
      brandId: brand.id,
      priceInr: Number(body.priceInr) || 9999,
      mrpInr: Number(body.mrpInr) || 12999,
      discountPercent: 20,
      badge: 'New',
      isFeatured: false,
      isBestseller: false,
      isTrending: false,
      isNewArrival: true,
      isActive: true,
      isDemo: true,
      ratingAvg: 4.8,
      ratingCount: 1,
      specs: {},
      variants: [{ id: 'standard', label: 'Standard Edition', priceDeltaInr: 0, skuSuffix: 'STD' }],
      highlights: [],
      category: { id: cat.id, name: cat.name, slug: cat.slug },
      brand: { id: brand.id, name: brand.name, slug: brand.slug },
      images: [{ id: Date.now(), productId: data.products.length + 1, url: String(body.imageUrl || '/images/products/drone-mini-4-pro.jpg'), altText: String(body.name), sortOrder: 0, isPrimary: true }],
      primaryImage: String(body.imageUrl || '/images/products/drone-mini-4-pro.jpg'),
      secondaryImage: String(body.imageUrl || '/images/products/drone-mini-4-pro.jpg'),
      stockQty: Number(body.stockQty) || 10,
      lowStockThreshold: 5,
      createdAt: new Date().toISOString(),
    };
    data.products.unshift(created);
    return c.json({ product: created }, 201);
  });

  app.patch('/admin/inventory/:productId', async (c) => {
    const pid = Number.parseInt(c.req.param('productId'), 10);
    const body = await c.req.json().catch(() => null);
    const prod = data.products.find((p) => p.id === pid);
    if (!prod) return c.json({ error: 'Product not found' }, 404);
    prod.stockQty = Math.max(0, Number(body?.quantity ?? prod.stockQty));
    return c.json({ inventory: { productId: pid, quantity: prod.stockQty } });
  });

  app.get('/admin/categories', (c) => c.json({ categories: data.categories }));
  app.post('/admin/categories', async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!body?.name) return c.json({ error: 'Category name required' }, 400);
    const created = {
      id: data.categories.length + 1,
      name: String(body.name),
      slug: String(body.slug || body.name).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      description: '',
      imageUrl: '/images/brotech-logo-original.jpg',
      icon: 'Package',
      sortOrder: data.categories.length + 1,
      isFeatured: true,
      isActive: true,
    };
    data.categories.push(created);
    return c.json({ category: created }, 201);
  });

  app.get('/admin/orders', async (c) => {
    const cookieOrders = await readSignedJsonCookie<DemoOrder[]>(c, DEMO_ORDERS_COOKIE, c.env ?? {}, []);
    return c.json({ orders: [...cookieOrders, ...data.seededOrders] });
  });

  app.patch('/admin/orders/:id', async (c) => {
    const id = Number.parseInt(c.req.param('id'), 10);
    const body = await c.req.json().catch(() => null);
    const cookieOrders = await readSignedJsonCookie<DemoOrder[]>(c, DEMO_ORDERS_COOKIE, c.env ?? {}, []);
    const target = [...cookieOrders, ...data.seededOrders].find((o) => o.id === id);
    if (!target) return c.json({ error: 'Order not found' }, 404);
    target.status = String(body?.status || target.status);
    target.statusHistory.push({
      status: target.status,
      label: `Updated to ${target.status.replace(/_/g, ' ')}`,
      timestamp: new Date().toISOString(),
    });
    await writeSignedJsonCookie(c, DEMO_ORDERS_COOKIE, c.env ?? {}, cookieOrders);
    return c.json({ order: target });
  });

  app.get('/admin/customers', (c) =>
    c.json({
      customers: [
        {
          id: 'demo-customer-aarav',
          name: 'Aarav Mohanty',
          email: 'aarav@example.com',
          phone: '+91 9861045120',
          role: 'customer',
          isActive: true,
          createdAt: '2026-11-10T00:00:00.000Z',
          orderCount: 2,
          totalSpentInr: 105498,
        },
      ],
    }),
  );

  app.get('/admin/coupons', (c) => c.json({ coupons: data.coupons }));
  app.post('/admin/coupons', async (c) => {
    const body = await c.req.json().catch(() => null);
    const created: CouponCandidate & { id: number; description: string } = {
      id: data.coupons.length + 1,
      code: String(body.code).toUpperCase(),
      description: String(body.description),
      discountType: (body.discountType === 'flat' ? 'flat' : 'percent') as 'percent' | 'flat',
      discountValue: Number(body.discountValue) || 10,
      minOrderInr: Number(body.minOrderInr) || 0,
      maxDiscountInr: null,
      usageLimit: 100,
      usedCount: 0,
      expiresAt: null,
      isActive: true,
    };
    data.coupons.push(created);
    return c.json({ coupon: created }, 201);
  });
  app.delete('/admin/coupons/:id', (c) => {
    const id = Number.parseInt(c.req.param('id'), 10);
    const idx = data.coupons.findIndex((x) => x.id === id);
    if (idx >= 0) data.coupons.splice(idx, 1);
    return c.json({ deleted: true });
  });

  app.get('/admin/banners', (c) => c.json({ banners: data.banners }));
  app.post('/admin/banners', async (c) => {
    const body = await c.req.json().catch(() => null);
    const created = {
      id: data.banners.length + 1,
      title: String(body.title),
      subtitle: String(body.subtitle),
      badgeText: 'PROMO',
      ctaLabel: String(body.ctaLabel || 'Explore'),
      ctaLink: String(body.ctaLink || '/catalogue'),
      imageUrl: String(body.imageUrl || '/images/products/drone-mavic-4-pro.jpg'),
      placement: (body.placement || 'special_offer') as 'hero' | 'featured_collection' | 'special_offer',
      sortOrder: data.banners.length + 1,
      isActive: true,
    };
    data.banners.push(created);
    return c.json({ banner: created }, 201);
  });
  app.delete('/admin/banners/:id', (c) => {
    const id = Number.parseInt(c.req.param('id'), 10);
    const idx = data.banners.findIndex((x) => x.id === id);
    if (idx >= 0) data.banners.splice(idx, 1);
    return c.json({ deleted: true });
  });

  app.get('/admin/reports/orders.csv', async (c) => {
    const cookieOrders = await readSignedJsonCookie<DemoOrder[]>(c, DEMO_ORDERS_COOKIE, c.env ?? {}, []);
    const allOrders = [...cookieOrders, ...data.seededOrders];
    const header = 'Order Number,Date,Customer,Email,City,State,Status,Total INR';
    const lines = allOrders.map((o) =>
      `"${o.orderNumber}","${o.createdAt}","${o.customerName}","${o.customerEmail}","${o.shippingAddress.city}","${o.shippingAddress.state}","${o.status}",${o.totalInr}`,
    );
    return new Response([header, ...lines].join('\n'), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="brotech-orders-report.csv"',
      },
    });
  });

  return app;
}
