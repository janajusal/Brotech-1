export interface CategoryDto {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  icon: string | null;
  sortOrder: number;
  isFeatured: boolean;
  isActive: boolean;
  productCount?: number;
}

export interface BrandDto {
  id: number;
  name: string;
  slug: string;
  logoUrl: string | null;
  description: string | null;
  isFeatured: boolean;
}

export interface ProductVariantDto {
  id: string;
  label: string;
  colorHex?: string;
  priceDeltaInr: number;
  skuSuffix: string;
}

export interface ProductImageDto {
  id: number;
  productId: number;
  url: string;
  altText: string;
  sortOrder: number;
  isPrimary: boolean;
}

export interface ProductDto {
  id: number;
  sku: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  categoryId: number;
  brandId: number;
  priceInr: number;
  mrpInr: number;
  discountPercent: number;
  badge: string | null;
  isFeatured: boolean;
  isBestseller: boolean;
  isTrending: boolean;
  isNewArrival: boolean;
  isActive: boolean;
  isDemo: boolean;
  ratingAvg: number;
  ratingCount: number;
  specs: Record<string, string>;
  variants: ProductVariantDto[];
  highlights: string[];
  category: { id: number; name: string; slug: string } | null;
  brand: { id: number; name: string; slug: string } | null;
  images: ProductImageDto[];
  primaryImage: string;
  secondaryImage: string;
  stockQty: number;
  lowStockThreshold: number;
}

export interface ReviewDto {
  id: number;
  productId: number;
  userId: string | null;
  authorName: string;
  authorLocation: string | null;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
}

export interface PromoBannerDto {
  id: number;
  title: string;
  subtitle: string;
  badgeText: string | null;
  ctaLabel: string;
  ctaLink: string;
  imageUrl: string;
  placement: 'hero' | 'featured_collection' | 'special_offer';
  sortOrder: number;
  isActive: boolean;
}

export interface UserDto {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: 'customer' | 'admin';
  image: string | null;
  createdAt: string;
}

export interface CartItemDto {
  id: number;
  productId: number;
  variantId: string;
  variantLabel: string | null;
  quantity: number;
  unitPriceInr: number;
  lineTotalInr: number;
  productName: string;
  productSlug: string;
  productSku: string;
  mrpInr: number;
  isDemo: boolean;
  stockQty: number;
  imageUrl: string;
}

export interface CartDto {
  cartId: string | null;
  items: CartItemDto[];
  itemCount: number;
  subtotalInr: number;
}

export interface AddressDto {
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

export interface OrderItemDto {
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
}

export interface OrderDto {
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
  statusHistory: Array<{
    status: string;
    label: string;
    timestamp: string;
    note?: string;
  }>;
  createdAt: string;
  items?: OrderItemDto[];
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : `Request failed (${res.status})`,
    );
  }
  return data as T;
}
