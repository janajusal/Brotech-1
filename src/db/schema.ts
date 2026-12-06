import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface ProductVariant {
  id: string;
  label: string;
  colorHex?: string;
  priceDeltaInr: number;
  skuSuffix: string;
}

export interface ShippingAddressSnapshot {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  state: string;
  postalCode: string;
}

export interface OrderStatusEvent {
  status: string;
  label: string;
  timestamp: string;
  note?: string;
}

// 1. Users (Auth.js-compatible core columns + BRO TECH store role & phone)
export const users = pgTable(
  'users',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: timestamp('email_verified', { withTimezone: true }),
    passwordHash: text('password_hash'),
    phone: text('phone'),
    image: text('image'),
    role: text('role', { enum: ['customer', 'admin'] })
      .notNull()
      .default('customer'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('users_email_idx').on(table.email),
    index('users_role_idx').on(table.role),
  ],
);

// 2. Sessions (Auth.js-compatible DB session store)
export const sessions = pgTable(
  'sessions',
  {
    sessionToken: text('session_token').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expires: timestamp('expires', { withTimezone: true }).notNull(),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('sessions_user_id_idx').on(table.userId),
    index('sessions_expires_idx').on(table.expires),
  ],
);

// 3. Categories
export const categories = pgTable(
  'categories',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description'),
    imageUrl: text('image_url'),
    icon: text('icon'),
    sortOrder: integer('sort_order').notNull().default(0),
    isFeatured: boolean('is_featured').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('categories_slug_idx').on(table.slug),
    index('categories_sort_idx').on(table.sortOrder),
  ],
);

// 4. Brands
export const brands = pgTable(
  'brands',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    logoUrl: text('logo_url'),
    description: text('description'),
    isFeatured: boolean('is_featured').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('brands_slug_idx').on(table.slug)],
);

// 5. Products
export const products = pgTable(
  'products',
  {
    id: serial('id').primaryKey(),
    sku: text('sku').notNull().unique(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    shortDescription: text('short_description').notNull(),
    description: text('description').notNull(),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    brandId: integer('brand_id')
      .notNull()
      .references(() => brands.id, { onDelete: 'restrict' }),
    priceInr: integer('price_inr').notNull(),
    mrpInr: integer('mrp_inr').notNull(),
    badge: text('badge'),
    isFeatured: boolean('is_featured').notNull().default(false),
    isBestseller: boolean('is_bestseller').notNull().default(false),
    isTrending: boolean('is_trending').notNull().default(false),
    isNewArrival: boolean('is_new_arrival').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    isDemo: boolean('is_demo').notNull().default(true),
    ratingAvg: numeric('rating_avg', { precision: 3, scale: 2 })
      .notNull()
      .default('4.80'),
    ratingCount: integer('rating_count').notNull().default(0),
    specs: jsonb('specs').$type<Record<string, string>>().notNull().default({}),
    variants: jsonb('variants').$type<ProductVariant[]>().notNull().default([]),
    highlights: jsonb('highlights').$type<string[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('products_category_idx').on(table.categoryId),
    index('products_brand_idx').on(table.brandId),
    index('products_slug_idx').on(table.slug),
    index('products_price_idx').on(table.priceInr),
    index('products_bestseller_idx').on(table.isBestseller),
    index('products_trending_idx').on(table.isTrending),
    index('products_new_arrival_idx').on(table.isNewArrival),
    check('products_price_non_negative', sql`${table.priceInr} >= 0`),
    check('products_mrp_gte_price', sql`${table.mrpInr} >= ${table.priceInr}`),
  ],
);

// 6. Product Images
export const productImages = pgTable(
  'product_images',
  {
    id: serial('id').primaryKey(),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    altText: text('alt_text').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    isPrimary: boolean('is_primary').notNull().default(false),
  },
  (table) => [index('product_images_product_idx').on(table.productId)],
);

// 7. Inventory
export const inventory = pgTable(
  'inventory',
  {
    id: serial('id').primaryKey(),
    productId: integer('product_id')
      .notNull()
      .unique()
      .references(() => products.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull().default(0),
    reservedQuantity: integer('reserved_quantity').notNull().default(0),
    lowStockThreshold: integer('low_stock_threshold').notNull().default(5),
    warehouseLocation: text('warehouse_location')
      .notNull()
      .default('BRO TECH Hub — Station Bazar, Jaleswar'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check('inventory_quantity_non_negative', sql`${table.quantity} >= 0`),
    check('inventory_reserved_non_negative', sql`${table.reservedQuantity} >= 0`),
  ],
);

// 8. Carts
export const carts = pgTable(
  'carts',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }),
    guestToken: text('guest_token').unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('carts_user_idx').on(table.userId)],
);

// 9. Cart Items
export const cartItems = pgTable(
  'cart_items',
  {
    id: serial('id').primaryKey(),
    cartId: text('cart_id')
      .notNull()
      .references(() => carts.id, { onDelete: 'cascade' }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    variantId: text('variant_id').notNull().default('default'),
    variantLabel: text('variant_label'),
    quantity: integer('quantity').notNull().default(1),
    unitPriceInr: integer('unit_price_inr').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('cart_items_cart_product_variant_uidx').on(
      table.cartId,
      table.productId,
      table.variantId,
    ),
    index('cart_items_cart_idx').on(table.cartId),
    check('cart_items_qty_positive', sql`${table.quantity} > 0`),
  ],
);

// 10. Wishlists
export const wishlists = pgTable(
  'wishlists',
  {
    id: serial('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('wishlists_user_product_uidx').on(table.userId, table.productId),
    index('wishlists_user_idx').on(table.userId),
  ],
);

// 11. Addresses
export const addresses = pgTable(
  'addresses',
  {
    id: serial('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    fullName: text('full_name').notNull(),
    phone: text('phone').notNull(),
    line1: text('line1').notNull(),
    line2: text('line2'),
    landmark: text('landmark'),
    city: text('city').notNull(),
    state: text('state').notNull(),
    postalCode: text('postal_code').notNull(),
    label: text('label').notNull().default('Home'),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('addresses_user_idx').on(table.userId)],
);

// 12. Coupons
export const coupons = pgTable(
  'coupons',
  {
    id: serial('id').primaryKey(),
    code: text('code').notNull().unique(),
    description: text('description').notNull(),
    discountType: text('discount_type', { enum: ['percent', 'flat'] }).notNull(),
    discountValue: integer('discount_value').notNull(),
    minOrderInr: integer('min_order_inr').notNull().default(0),
    maxDiscountInr: integer('max_discount_inr'),
    usageLimit: integer('usage_limit'),
    usedCount: integer('used_count').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('coupons_code_idx').on(table.code),
    check('coupons_discount_positive', sql`${table.discountValue} > 0`),
  ],
);

// 13. Orders
export const orders = pgTable(
  'orders',
  {
    id: serial('id').primaryKey(),
    orderNumber: text('order_number').notNull().unique(),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    customerName: text('customer_name').notNull(),
    customerEmail: text('customer_email').notNull(),
    customerPhone: text('customer_phone').notNull(),
    shippingAddress: jsonb('shipping_address')
      .$type<ShippingAddressSnapshot>()
      .notNull(),
    status: text('status', {
      enum: [
        'placed',
        'confirmed',
        'packed',
        'shipped',
        'out_for_delivery',
        'delivered',
        'cancelled',
      ],
    })
      .notNull()
      .default('placed'),
    paymentStatus: text('payment_status', {
      enum: ['deferred_cod_or_invoice', 'pending_future_gateway'],
    })
      .notNull()
      .default('deferred_cod_or_invoice'),
    subtotalInr: integer('subtotal_inr').notNull(),
    discountInr: integer('discount_inr').notNull().default(0),
    shippingInr: integer('shipping_inr').notNull().default(0),
    taxInr: integer('tax_inr').notNull().default(0),
    totalInr: integer('total_inr').notNull(),
    couponCode: text('coupon_code'),
    trackingNumber: text('tracking_number'),
    carrierName: text('carrier_name').default('BRO TECH Express Dispatch'),
    notes: text('notes'),
    statusHistory: jsonb('status_history')
      .$type<OrderStatusEvent[]>()
      .notNull()
      .default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('orders_user_idx').on(table.userId),
    index('orders_number_idx').on(table.orderNumber),
    index('orders_status_idx').on(table.status),
    index('orders_created_idx').on(table.createdAt),
  ],
);

// 14. Order Items
export const orderItems = pgTable(
  'order_items',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: integer('product_id').references(() => products.id, {
      onDelete: 'set null',
    }),
    productName: text('product_name').notNull(),
    productSku: text('product_sku').notNull(),
    productImage: text('product_image'),
    variantLabel: text('variant_label'),
    quantity: integer('quantity').notNull(),
    unitPriceInr: integer('unit_price_inr').notNull(),
    lineTotalInr: integer('line_total_inr').notNull(),
  },
  (table) => [
    index('order_items_order_idx').on(table.orderId),
    index('order_items_product_idx').on(table.productId),
  ],
);

// 15. Reviews
export const reviews = pgTable(
  'reviews',
  {
    id: serial('id').primaryKey(),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    authorName: text('author_name').notNull(),
    authorLocation: text('author_location').default('Odisha, India'),
    rating: integer('rating').notNull(),
    title: text('title').notNull(),
    comment: text('comment').notNull(),
    isVerifiedPurchase: boolean('is_verified_purchase').notNull().default(false),
    isApproved: boolean('is_approved').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('reviews_product_idx').on(table.productId),
    index('reviews_user_idx').on(table.userId),
    check('reviews_rating_range', sql`${table.rating} >= 1 AND ${table.rating} <= 5`),
  ],
);

// 16. Promotional Banners (Admin-managed Hero, Featured Collections & Special Offers)
export const promoBanners = pgTable(
  'promo_banners',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    subtitle: text('subtitle').notNull(),
    badgeText: text('badge_text'),
    ctaLabel: text('cta_label').notNull().default('Shop Now'),
    ctaLink: text('cta_link').notNull().default('/catalogue'),
    imageUrl: text('image_url').notNull(),
    placement: text('placement', {
      enum: ['hero', 'featured_collection', 'special_offer'],
    }).notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('promo_banners_placement_idx').on(table.placement)],
);

// 17. Newsletter Subscribers
export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
