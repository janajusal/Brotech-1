import { motion } from 'motion/react';
import {
  Check,
  ChevronRight,
  GitCompareArrows,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { apiRequest, type ProductDto, type ReviewDto } from '../lib/api';
import { formatInr, formatShortDate } from '../lib/format';

interface ProductDetailResponse {
  product: ProductDto;
  reviews: ReviewDto[];
  related: ProductDto[];
}

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const {
    user,
    wishlistIds,
    compareProducts,
    toggleWishlist,
    toggleCompare,
    addToCart,
    trackRecentlyViewed,
    notify,
  } = useStore();

  const [detail, setDetail] = useState<ProductDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImg, setActiveImg] = useState('');
  const [variantId, setVariantId] = useState('default');
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'specs' | 'highlights' | 'reviews'>('specs');

  // Review Form
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewLocation, setReviewLocation] = useState('Odisha, India');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    apiRequest<ProductDetailResponse>(`/api/products/${slug}`)
      .then((res) => {
        if (!active) return;
        setDetail(res);
        setActiveImg(res.product.primaryImage);
        setVariantId(res.product.variants?.[0]?.id ?? 'default');
        setQuantity(1);
        trackRecentlyViewed(res.product);
      })
      .catch((err) => {
        notify(err instanceof Error ? err.message : 'Unable to load product', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, notify, trackRecentlyViewed]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
          <div className="aspect-square animate-pulse rounded-3xl bg-[#EBF3FF]" />
          <div className="space-y-4">
            <div className="h-6 w-40 animate-pulse rounded bg-[#E2E8F0]" />
            <div className="h-10 w-4/5 animate-pulse rounded bg-[#E2E8F0]" />
            <div className="h-24 w-full animate-pulse rounded bg-[#F1F5F9]" />
          </div>
        </div>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-extrabold text-[#0F172A]">
          Product not found
        </h1>
        <Link
          to="/catalogue"
          className="mt-4 inline-block rounded-full bg-[#0066FF] px-6 py-2.5 text-sm font-bold text-white"
        >
          Back to Catalogue
        </Link>
      </div>
    );
  }

  const { product, reviews, related } = detail;
  const chosenVariant = product.variants?.find((v) => v.id === variantId) ?? null;
  const unitPrice = product.priceInr + (chosenVariant?.priceDeltaInr ?? 0);
  const mrpPrice = product.mrpInr + (chosenVariant?.priceDeltaInr ?? 0);
  const outOfStock = product.stockQty <= 0;
  const isWishlisted = wishlistIds.includes(product.id);
  const isCompared = compareProducts.some((p) => p.id === product.id);

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const res = await apiRequest<{ review: ReviewDto }>(
        `/api/products/${product.id}/reviews`,
        {
          method: 'POST',
          body: JSON.stringify({
            rating: reviewRating,
            title: reviewTitle,
            comment: reviewComment,
            authorLocation: reviewLocation,
          }),
        },
      );
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              reviews: [res.review, ...prev.reviews],
              product: {
                ...prev.product,
                ratingCount: prev.product.ratingCount + 1,
              },
            }
          : prev,
      );
      setReviewTitle('');
      setReviewComment('');
      notify('Thank you! Your review has been published.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to post review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs text-[#64748B]">
        <Link to="/" className="hover:text-[#0066FF]">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link to="/catalogue" className="hover:text-[#0066FF]">Catalogue</Link>
        {product.category && (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link to={`/catalogue?category=${product.category.slug}`} className="hover:text-[#0066FF]">
              {product.category.name}
            </Link>
          </>
        )}
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="truncate font-semibold text-[#0F172A]">{product.name}</span>
      </nav>

      {/* Main Split Section */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left Image Gallery with Zoom */}
        <div className="lg:col-span-6 space-y-4">
          <motion.div
            initial={{ opacity: 0.9 }}
            animate={{ opacity: 1 }}
            className="group relative aspect-square overflow-hidden rounded-3xl border border-[#DCE7F7] bg-[#F6F9FE]"
          >
            <img
              src={activeImg || product.primaryImage}
              alt={product.name}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
            />
            {product.badge && (
              <span className="absolute left-5 top-5 rounded-full bg-[#0066FF] px-3.5 py-1 text-xs font-bold text-white shadow-md">
                {product.badge}
              </span>
            )}
          </motion.div>

          {product.images.length > 1 && (
            <div className="flex gap-3">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImg(img.url)}
                  className={`h-20 w-20 overflow-hidden rounded-2xl border-2 bg-[#F6F9FE] transition-all ${
                    (activeImg || product.primaryImage) === img.url
                      ? 'border-[#0066FF] shadow-md'
                      : 'border-[#E2E8F0] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={img.url} alt={img.altText} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Purchase Panel */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider">
              <span className="text-[#0066FF]">{product.brand?.name}</span>
              <span className="text-[#CBD5E1]">•</span>
              <span className="text-[#64748B]">
                SKU: {product.sku}
                {chosenVariant ? `-${chosenVariant.skuSuffix}` : ''}
              </span>
              {product.isDemo && (
                <span className="rounded-full border border-[#DCE7F7] bg-[#F4F8FF] px-2.5 py-0.5 text-[10px] text-[#0066FF]">
                  Demonstration Showcase Item
                </span>
              )}
            </div>

            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl">
              {product.name}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
              <span className="inline-flex items-center gap-1 font-bold text-[#0F172A]">
                <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
                {product.ratingAvg.toFixed(1)}
                <span className="font-normal text-[#64748B]">({product.ratingCount} ratings)</span>
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-bold ${
                  outOfStock
                    ? 'bg-[#FEF2F2] text-[#EF4444]'
                    : product.stockQty <= product.lowStockThreshold
                      ? 'bg-[#FFFBEB] text-[#D97706]'
                      : 'bg-[#ECFDF5] text-[#10B981]'
                }`}
              >
                {outOfStock
                  ? 'Currently Out of Stock'
                  : `In Stock (${product.stockQty} units at Jaleswar Hub)`}
              </span>
            </div>

            <p className="mt-4 text-base leading-relaxed text-[#475569]">
              {product.description}
            </p>
          </div>

          {/* Pricing Block */}
          <div className="rounded-2xl border border-[#DCE7F7] bg-[#F8FBFF] p-5">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="font-display text-3xl font-extrabold text-[#0F172A]">
                {formatInr(unitPrice)}
              </span>
              {mrpPrice > unitPrice && (
                <span className="text-base text-[#94A3B8] line-through">
                  {formatInr(mrpPrice)}
                </span>
              )}
              {product.discountPercent > 0 && (
                <span className="rounded-full bg-[#10B981]/15 px-3 py-0.5 text-xs font-bold text-[#059669]">
                  Save {formatInr(mrpPrice - unitPrice)} ({product.discountPercent}% OFF)
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              Inclusive of 18% GST • Free standard delivery across Odisha &amp; India above ₹999
            </p>
          </div>

          {/* Variants */}
          {product.variants && product.variants.length > 0 && (
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Select Configuration
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2.5">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVariantId(v.id)}
                    className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-bold transition-all ${
                      variantId === v.id
                        ? 'border-[#0066FF] bg-[#EBF3FF] text-[#0066FF] shadow-xs'
                        : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]'
                    }`}
                  >
                    {v.colorHex && (
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: v.colorHex }}
                      />
                    )}
                    <span>{v.label}</span>
                    {v.priceDeltaInr > 0 && (
                      <span className="text-[11px] opacity-80">
                        (+{formatInr(v.priceDeltaInr)})
                      </span>
                    )}
                    {variantId === v.id && <Check className="h-3.5 w-3.5" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity + Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-full border border-[#DCE7F7] bg-[#F8FBFF] px-2 py-1">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="p-2 text-[#334155] hover:text-[#0066FF]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-8 text-center text-sm font-extrabold text-[#0F172A]">
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stockQty), q + 1))}
                className="p-2 text-[#334155] hover:text-[#0066FF]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => void addToCart(product.id, variantId, quantity)}
              className="inline-flex flex-1 min-w-[200px] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0066FF] to-[#0099FF] px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#0066FF]/25 hover:opacity-95 disabled:opacity-45 transition-all"
            >
              <ShoppingBag className="h-4 w-4" />
              {outOfStock ? 'Out of Stock' : 'Add to Bag'}
            </button>

            <button
              type="button"
              onClick={() => void toggleWishlist(product.id)}
              aria-label="Toggle wishlist"
              className={`inline-flex h-12 w-12 items-center justify-center rounded-full border transition-colors ${
                isWishlisted
                  ? 'border-[#EF4444]/40 bg-[#FEF2F2] text-[#EF4444]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0066FF]'
              }`}
            >
              <Heart className={`h-5 w-5 ${isWishlisted ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => toggleCompare(product)}
              aria-label="Toggle compare"
              className={`inline-flex h-12 w-12 items-center justify-center rounded-full border transition-colors ${
                isCompared
                  ? 'border-[#0066FF] bg-[#EBF3FF] text-[#0066FF]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0066FF]'
              }`}
            >
              <GitCompareArrows className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] p-3.5 text-xs">
              <Truck className="h-5 w-5 text-[#0066FF]" />
              <div>
                <p className="font-bold text-[#0F172A]">All-India Delivery</p>
                <p className="text-[#64748B]">Dispatched from Station Bazar, Jaleswar</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] p-3.5 text-xs">
              <ShieldCheck className="h-5 w-5 text-[#0066FF]" />
              <div>
                <p className="font-bold text-[#0F172A]">Pre-Dispatch QC Check</p>
                <p className="text-[#64748B]">Payment gateway deferred to Phase 2</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs: Specs, Highlights, Reviews */}
      <div className="mt-14 rounded-3xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap gap-2 border-b border-[#F1F5F9] pb-4">
          {[
            { id: 'specs', label: 'Technical Specifications' },
            { id: 'highlights', label: 'Key Highlights' },
            { id: 'reviews', label: `Customer Reviews (${reviews.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={`rounded-full px-5 py-2 text-xs font-bold transition-all ${
                activeTab === t.id
                  ? 'bg-[#0066FF] text-white'
                  : 'bg-[#F4F8FF] text-[#334155] hover:text-[#0066FF]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === 'specs' && (
          <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
            {Object.entries(product.specs || {}).map(([k, v]) => (
              <div
                key={k}
                className="flex items-center justify-between rounded-2xl border border-[#F1F5F9] bg-[#F8FBFF] px-4 py-3 text-sm"
              >
                <span className="font-semibold text-[#475569]">{k}</span>
                <span className="font-bold text-[#0F172A]">{v}</span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'highlights' && (
          <ul className="mt-6 space-y-3">
            {(product.highlights ?? []).map((h, i) => (
              <li key={i} className="flex items-start gap-3 text-sm text-[#334155]">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EBF3FF] text-[#0066FF]">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span>{h}</span>
              </li>
            ))}
          </ul>
        )}

        {activeTab === 'reviews' && (
          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              {reviews.length === 0 ? (
                <p className="rounded-2xl bg-[#F8FBFF] p-6 text-sm text-[#64748B]">
                  No reviews yet for this demonstration item. Be the first customer to leave feedback!
                </p>
              ) : (
                reviews.map((rev) => (
                  <div key={rev.id} className="rounded-2xl border border-[#E2E8F0] p-5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1 text-[#F59E0B]">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </div>
                      <span className="text-xs text-[#64748B]">
                        {formatShortDate(rev.createdAt)}
                      </span>
                    </div>
                    <h4 className="mt-2 font-display text-sm font-bold text-[#0F172A]">
                      {rev.title}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#475569]">{rev.comment}</p>
                    <p className="mt-2 text-[11px] font-semibold text-[#64748B]">
                      {rev.authorName} • {rev.authorLocation || 'India'}{' '}
                      {rev.isVerifiedPurchase && '• Verified Purchase'}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[#DCE7F7] bg-[#F8FBFF] p-5">
                <h3 className="font-display text-base font-extrabold text-[#0F172A]">
                  Write a Review
                </h3>
                {!user ? (
                  <div className="mt-3 text-xs text-[#475569] space-y-3">
                    <p>Sign in with your BRO TECH customer account to post a verified review.</p>
                    <Link
                      to="/login"
                      className="inline-block rounded-full bg-[#0066FF] px-5 py-2 font-bold text-white"
                    >
                      Sign In to Review
                    </Link>
                  </div>
                ) : (
                  <form onSubmit={handleReviewSubmit} className="mt-4 space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-[#475569]">Rating</label>
                      <select
                        value={reviewRating}
                        onChange={(e) => setReviewRating(Number(e.target.value))}
                        className="mt-1 w-full rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs font-bold"
                      >
                        <option value={5}>5 Stars — Exceptional</option>
                        <option value={4}>4 Stars — Very Good</option>
                        <option value={3}>3 Stars — Good</option>
                        <option value={2}>2 Stars — Fair</option>
                        <option value={1}>1 Star — Needs Improvement</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="Review headline"
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Your city / state (e.g., Balasore, Odisha)"
                      value={reviewLocation}
                      onChange={(e) => setReviewLocation(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                    />
                    <textarea
                      required
                      rows={3}
                      placeholder="Share your experience..."
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="w-full rounded-full bg-[#0066FF] py-2.5 text-xs font-bold text-white hover:bg-[#0052D4] disabled:opacity-50"
                    >
                      {submittingReview ? 'Submitting...' : 'Submit Review'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-2xl font-extrabold text-[#0F172A]">
            Related Hardware
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
