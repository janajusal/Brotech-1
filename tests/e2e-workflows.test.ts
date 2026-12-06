import { beforeAll, describe, expect, it } from 'vitest';
import { getLocalDevDb } from '../src/db/local-pg';
import type { AppDatabase } from '../src/db/types';
import { createApiApp } from '../src/server/app';
import { createEdgeDemoApp } from '../src/server/demo-edge';
import { computeCouponDiscount, computeOrderTotals } from '../src/server/pricing';

function extractCookieHeader(setCookies: string[]): string {
  return setCookies.map((c) => c.split(';')[0]).join('; ');
}

function getSetCookies(res: Response): string[] {
  const hdrs = res.headers as Headers & { getSetCookie?: () => string[] };
  if (typeof hdrs.getSetCookie === 'function') {
    return hdrs.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

describe('BRO TECH Ultra Modern — Full PostgreSQL & Edge API Workflows', () => {
  let db: AppDatabase;
  let app: ReturnType<typeof createApiApp>;

  const env = {
    AUTH_SECRET: 'test-secret-key-for-vitest-at-least-32-chars',
    ADMIN_EMAIL: 'admin@brotech.in',
    ADMIN_PASSWORD: 'BroTechAdmin!2026',
  };

  beforeAll(async () => {
    db = await getLocalDevDb({ env });
    app = createApiApp(() => db, 'vitest-pglite');
  });

  async function req(
    path: string,
    options: { method?: string; body?: unknown; cookies?: string } = {},
  ) {
    const headers: Record<string, string> = {};
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (options.cookies) headers['Cookie'] = options.cookies;

    const request = new Request(`http://localhost:8788${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    return app.fetch(request, env);
  }

  it('verifies health & storefront home data with seeded categories, banners, brands, and products', async () => {
    const healthRes = await req('/api/health');
    expect(healthRes.status).toBe(200);
    const healthJson = await healthRes.json();
    expect(healthJson.ok).toBe(true);

    const homeRes = await req('/api/storefront/home');
    expect(homeRes.status).toBe(200);
    const home = await homeRes.json();
    expect(home.categories.length).toBeGreaterThanOrEqual(7);
    expect(home.brands.length).toBeGreaterThanOrEqual(7);
    expect(home.banners.hero.length).toBe(3);
    expect(home.banners.featuredCollections.length).toBe(4);
    expect(home.bestsellers.length).toBeGreaterThan(0);
    expect(home.trending.length).toBeGreaterThan(0);
    expect(home.newArrivals.length).toBeGreaterThan(0);
  });

  it('supports catalogue search, category/price filtering, live suggestions, and comparison', async () => {
    const suggestRes = await req('/api/products/suggest?q=Mavic');
    expect(suggestRes.status).toBe(200);
    const suggest = await suggestRes.json();
    expect(suggest.products.length).toBeGreaterThan(0);

    const listRes = await req('/api/products?category=drones&minPrice=25000&sort=price_asc&inStock=true');
    expect(listRes.status).toBe(200);
    const list = await listRes.json();
    expect(list.items.length).toBeGreaterThanOrEqual(3);
    for (const p of list.items) {
      expect(p.category.slug).toBe('drones');
      expect(p.priceInr).toBeGreaterThanOrEqual(25000);
      expect(p.stockQty).toBeGreaterThan(0);
    }

    const firstTwoIds = list.items.slice(0, 2).map((p: { id: number }) => p.id).join(',');
    const cmpRes = await req(`/api/products/compare?ids=${firstTwoIds}`);
    expect(cmpRes.status).toBe(200);
    const cmp = await cmpRes.json();
    expect(cmp.products.length).toBe(2);
  });

  it('runs complete customer workflow: register -> wishlist -> cart -> coupon -> checkout -> tracking -> review', async () => {
    // 1. Guest adds item to cart before signing in (tests guest-to-user cart merge!)
    const prodListRes = await req('/api/products?limit=5');
    const prodList = await prodListRes.json();
    const targetProduct = prodList.items[0];
    const initialStock = targetProduct.stockQty;

    const guestCartRes = await req('/api/cart/items', {
      method: 'POST',
      body: { productId: targetProduct.id, variantId: targetProduct.variants[0]?.id ?? 'default', quantity: 1 },
    });
    expect(guestCartRes.status).toBe(200);
    let cookieJar = extractCookieHeader(getSetCookies(guestCartRes));

    // 2. Register new customer account
    const regRes = await req('/api/auth/register', {
      method: 'POST',
      cookies: cookieJar,
      body: {
        name: 'Priya Swain',
        email: 'priya.swain@example.com',
        phone: '+91 9437011223',
        password: 'StrongPassword!99',
      },
    });
    expect(regRes.status).toBe(201);
    const regCookies = extractCookieHeader(getSetCookies(regRes));
    cookieJar = `${cookieJar}; ${regCookies}`;

    // Verify merged cart preserved the guest item
    const cartAfterLoginRes = await req('/api/cart', { cookies: cookieJar });
    const cartAfterLogin = await cartAfterLoginRes.json();
    expect(cartAfterLogin.itemCount).toBe(1);
    expect(cartAfterLogin.items[0].productId).toBe(targetProduct.id);

    // 3. Toggle wishlist
    const wishRes = await req('/api/wishlist/toggle', {
      method: 'POST',
      cookies: cookieJar,
      body: { productId: targetProduct.id },
    });
    expect(wishRes.status).toBe(200);
    expect((await wishRes.json()).wishlisted).toBe(true);

    // 4. Validate coupon BROTECH10
    const couponRes = await req('/api/coupons/validate', {
      method: 'POST',
      cookies: cookieJar,
      body: { code: 'BROTECH10' },
    });
    expect(couponRes.status).toBe(200);
    const couponData = await couponRes.json();
    expect(couponData.valid).toBe(true);
    expect(couponData.discountInr).toBeGreaterThan(0);

    // 5. Place Checkout Order (Payment Deferred) & verify stock decrements
    const checkoutRes = await req('/api/checkout/orders', {
      method: 'POST',
      cookies: cookieJar,
      body: {
        customerName: 'Priya Swain',
        customerEmail: 'priya.swain@example.com',
        customerPhone: '+91 9437011223',
        shippingAddress: {
          fullName: 'Priya Swain',
          phone: '+91 9437011223',
          line1: 'Station Bazar Road, Near Petrol Pump',
          city: 'Jaleswar',
          state: 'Odisha',
          postalCode: '756032',
        },
        shippingMethod: 'standard',
        couponCode: 'BROTECH10',
        saveAddress: true,
      },
    });
    expect(checkoutRes.status).toBe(201);
    const checkoutData = await checkoutRes.json();
    expect(checkoutData.order.orderNumber).toMatch(/^BT-/);
    expect(checkoutData.order.paymentStatus).toBe('deferred_cod_or_invoice');
    expect(checkoutData.order.discountInr).toBe(couponData.discountInr);

    // Cart should now be empty & inventory decremented by 1
    const emptyCart = await (await req('/api/cart', { cookies: cookieJar })).json();
    expect(emptyCart.itemCount).toBe(0);

    const updatedProd = await (await req(`/api/products/${targetProduct.slug}`)).json();
    expect(updatedProd.product.stockQty).toBe(initialStock - 1);

    // 6. Track order & verify verified-purchase review
    const trackRes = await req(
      `/api/orders/track?orderNumber=${encodeURIComponent(checkoutData.order.orderNumber)}`,
      { cookies: cookieJar },
    );
    expect(trackRes.status).toBe(200);
    expect((await trackRes.json()).order.items.length).toBe(1);

    const reviewRes = await req(`/api/products/${targetProduct.id}/reviews`, {
      method: 'POST',
      cookies: cookieJar,
      body: {
        rating: 5,
        title: 'Delivered right on schedule in Jaleswar',
        comment: 'Awesome quality and smooth deferred checkout experience.',
        authorLocation: 'Jaleswar, Odisha',
      },
    });
    expect(reviewRes.status).toBe(201);
    const reviewData = await reviewRes.json();
    expect(reviewData.review.isVerifiedPurchase).toBe(true);

    // 7. Customer must receive 403 Forbidden when trying to access Admin API
    const forbiddenRes = await req('/api/admin/overview', { cookies: cookieJar });
    expect(forbiddenRes.status).toBe(403);
  });

  it('enforces admin authentication and supports full admin CRUD, order processing, and CSV export', async () => {
    // Unauthenticated call returns 401
    const unauthRes = await req('/api/admin/overview');
    expect(unauthRes.status).toBe(401);

    // Sign in as Admin
    const loginRes = await req('/api/auth/signin', {
      method: 'POST',
      body: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD },
    });
    expect(loginRes.status).toBe(200);
    const adminCookies = extractCookieHeader(getSetCookies(loginRes));

    // Overview analytics
    const ovRes = await req('/api/admin/overview', { cookies: adminCookies });
    expect(ovRes.status).toBe(200);
    const ov = await ovRes.json();
    expect(ov.stats.totalRevenueInr).toBeGreaterThan(0);
    expect(ov.stats.totalOrders).toBeGreaterThanOrEqual(3);

    // Create new product via Admin API
    const prodRes = await req('/api/admin/products', {
      method: 'POST',
      cookies: adminCookies,
      body: {
        sku: 'BT-TEST-900',
        name: 'BRO TECH SkyScout Test Drone',
        slug: 'bro-tech-skyscout-test-drone',
        shortDescription: 'Admin created test drone',
        description: 'Created during automated verification.',
        categoryId: 1,
        brandId: 1,
        priceInr: 15999,
        mrpInr: 19999,
        stockQty: 12,
        imageUrl: '/images/products/drone-mini-4-pro.jpg',
      },
    });
    expect(prodRes.status).toBe(201);
    const createdProd = (await prodRes.json()).product;

    // Update inventory quantity
    const invRes = await req(`/api/admin/inventory/${createdProd.id}`, {
      method: 'PATCH',
      cookies: adminCookies,
      body: { quantity: 25 },
    });
    expect(invRes.status).toBe(200);
    expect((await invRes.json()).inventory.quantity).toBe(25);

    // Update order status
    const ordersList = await (await req('/api/admin/orders', { cookies: adminCookies })).json();
    const firstOrderId = ordersList.orders[0].id;
    const patchOrderRes = await req(`/api/admin/orders/${firstOrderId}`, {
      method: 'PATCH',
      cookies: adminCookies,
      body: { status: 'confirmed', note: 'Verified by automated admin test' },
    });
    expect(patchOrderRes.status).toBe(200);
    expect((await patchOrderRes.json()).order.status).toBe('confirmed');

    // CSV Report export
    const csvRes = await req('/api/admin/reports/orders.csv', { cookies: adminCookies });
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get('content-type')).toContain('text/csv');
    const csvText = await csvRes.text();
    expect(csvText).toContain('Order Number');
  });

  it('computes shipping and coupon pricing accurately', () => {
    const discount = computeCouponDiscount(10000, {
      code: 'BROTECH10',
      discountType: 'percent',
      discountValue: 10,
      minOrderInr: 2999,
      maxDiscountInr: 3000,
      usageLimit: 100,
      usedCount: 0,
      expiresAt: null,
      isActive: true,
    });
    expect(discount.valid).toBe(true);
    expect(discount.discountInr).toBe(1000);

    const totalsFree = computeOrderTotals({
      subtotalInr: 2500,
      discountInr: 500,
      shippingMethod: 'standard',
      state: 'Odisha',
    });
    expect(totalsFree.shippingInr).toBe(0);
    expect(totalsFree.totalInr).toBe(2000);

    const totalsPaidOdisha = computeOrderTotals({
      subtotalInr: 800,
      discountInr: 0,
      shippingMethod: 'standard',
      state: 'Odisha',
    });
    expect(totalsPaidOdisha.shippingInr).toBe(79);
    expect(totalsPaidOdisha.totalInr).toBe(879);
  });

  it('serves full storefront, cart, checkout, and admin flows in Edge Demo fallback mode without DATABASE_URL', async () => {
    const demoApp = createEdgeDemoApp();

    const homeRes = await demoApp.fetch(new Request('http://localhost/api/storefront/home'), env);
    expect(homeRes.status).toBe(200);
    const home = await homeRes.json();
    expect(home.banners.hero.length).toBe(3);
    expect(home.bestsellers.length).toBeGreaterThan(0);

    const addCartRes = await demoApp.fetch(
      new Request('http://localhost/api/cart/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: 1, variantId: 'standard', quantity: 1 }),
      }),
      env,
    );
    expect(addCartRes.status).toBe(200);
    const cartCookie = extractCookieHeader(getSetCookies(addCartRes));

    const orderRes = await demoApp.fetch(
      new Request('http://localhost/api/checkout/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cartCookie },
        body: JSON.stringify({
          customerName: 'Edge Demo Buyer',
          customerEmail: 'edge@example.com',
          customerPhone: '+91 9861000001',
          shippingAddress: {
            fullName: 'Edge Demo Buyer',
            phone: '+91 9861000001',
            line1: 'Station Bazar, Jaleswar',
            city: 'Jaleswar',
            state: 'Odisha',
            postalCode: '756032',
          },
          couponCode: 'BROTECH10',
        }),
      }),
      env,
    );
    expect(orderRes.status).toBe(201);
    const orderJson = await orderRes.json();
    expect(orderJson.order.orderNumber).toMatch(/^BT-/);

    const adminUnauth = await demoApp.fetch(new Request('http://localhost/api/admin/overview'), env);
    expect(adminUnauth.status).toBe(401);

    const adminLogin = await demoApp.fetch(
      new Request('http://localhost/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD }),
      }),
      env,
    );
    expect(adminLogin.status).toBe(200);
    const adminCookie = extractCookieHeader(getSetCookies(adminLogin));
    const adminOv = await demoApp.fetch(
      new Request('http://localhost/api/admin/overview', { headers: { Cookie: adminCookie } }),
      env,
    );
    expect(adminOv.status).toBe(200);
  });
});
