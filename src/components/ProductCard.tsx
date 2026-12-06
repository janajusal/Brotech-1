import { motion } from 'motion/react';
import { Eye, GitCompareArrows, Heart, ShoppingCart, Star } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import type { ProductDto } from '../lib/api';
import { formatInr } from '../lib/format';

export function ProductCard({ product }: { product: ProductDto }) {
  const {
    wishlistIds,
    compareProducts,
    toggleWishlist,
    toggleCompare,
    setQuickViewProduct,
    addToCart,
  } = useStore();
  const [hovered, setHovered] = useState(false);
  const [adding, setAdding] = useState(false);

  const isWishlisted = wishlistIds.includes(product.id);
  const isCompared = compareProducts.some((p) => p.id === product.id);
  const outOfStock = product.stockQty <= 0;

  async function handleQuickAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (outOfStock || adding) return;
    setAdding(true);
    const defaultVariant = product.variants?.[0]?.id ?? 'default';
    await addToCart(product.id, defaultVariant, 1);
    setAdding(false);
  }

  const badgeTone =
    product.badge?.startsWith('-') || product.badge === 'Hot'
      ? 'bg-[#EF4444] text-white'
      : product.badge === 'New'
        ? 'bg-[#10B981] text-white'
        : 'bg-[#0066FF] text-white';

  return (
    <motion.article
      initial={{ opacity: 0.95, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration: 0.25 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white transition-all duration-300 ice-glow-card hover:border-[#0066FF]/40"
    >
      {/* Top Image Stage */}
      <Link
        to={`/product/${product.slug}`}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#F6F9FE]"
      >
        <img
          src={product.primaryImage}
          alt={product.name}
          loading="lazy"
          className={`h-full w-full object-cover transition-all duration-500 ${
            hovered && product.secondaryImage !== product.primaryImage
              ? 'opacity-0 scale-105'
              : 'opacity-100 group-hover:scale-105'
          }`}
        />
        {product.secondaryImage && product.secondaryImage !== product.primaryImage && (
          <img
            src={product.secondaryImage}
            alt={`${product.name} alternate view`}
            loading="lazy"
            className={`absolute inset-0 h-full w-full object-cover transition-all duration-500 ${
              hovered ? 'opacity-100 scale-105' : 'opacity-0 scale-100'
            }`}
          />
        )}

        {/* Subtle blue radial illumination on hover */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0066FF]/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

        {/* Badges Top Left */}
        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {product.badge && (
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-sm ${badgeTone}`}
            >
              {product.badge}
            </span>
          )}
          {product.isDemo && (
            <span className="inline-flex items-center rounded-full border border-[#DCE7F7] bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-[#475569] backdrop-blur-sm">
              Demo Item
            </span>
          )}
        </div>

        {/* Wishlist & Quick Action Buttons Top Right */}
        <div className="absolute right-3 top-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void toggleWishlist(product.id);
            }}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border bg-white/95 shadow-sm backdrop-blur-sm transition-all ${
              isWishlisted
                ? 'border-[#EF4444]/30 text-[#EF4444]'
                : 'border-[#E2E8F0] text-[#475569] hover:border-[#0066FF]/40 hover:text-[#0066FF]'
            }`}
          >
            <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setQuickViewProduct(product);
            }}
            aria-label={`Quick view ${product.name}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white/95 text-[#475569] opacity-0 shadow-sm backdrop-blur-sm transition-all group-hover:opacity-100 hover:border-[#0066FF]/40 hover:text-[#0066FF]"
          >
            <Eye className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleCompare(product);
            }}
            aria-label={`Compare ${product.name}`}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border bg-white/95 shadow-sm backdrop-blur-sm transition-all ${
              isCompared
                ? 'border-[#0066FF] bg-[#EBF3FF] text-[#0066FF] opacity-100'
                : 'border-[#E2E8F0] text-[#475569] opacity-0 group-hover:opacity-100 hover:border-[#0066FF]/40 hover:text-[#0066FF]'
            }`}
          >
            <GitCompareArrows className="h-4 w-4" />
          </button>
        </div>

        {/* Out of stock overlay */}
        {outOfStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-[2px]">
            <span className="rounded-full bg-[#0F172A] px-3 py-1 text-xs font-bold text-white">
              Out of Stock
            </span>
          </div>
        )}
      </Link>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
          <span>{product.brand?.name ?? 'BRO TECH'}</span>
          <span className={outOfStock ? 'text-[#EF4444]' : 'text-[#10B981]'}>
            {outOfStock ? 'Out of stock' : `${product.stockQty} in stock`}
          </span>
        </div>

        <Link
          to={`/product/${product.slug}`}
          className="mt-1.5 line-clamp-2 font-display text-[15px] font-bold leading-snug text-[#0F172A] group-hover:text-[#0066FF] transition-colors"
        >
          {product.name}
        </Link>

        {/* Rating Row */}
        <div className="mt-2 flex items-center gap-1.5 text-xs">
          <div className="flex items-center gap-0.5 text-[#F59E0B]">
            <Star className="h-3.5 w-3.5 fill-current" />
            <span className="font-bold text-[#0F172A]">{product.ratingAvg.toFixed(1)}</span>
          </div>
          <span className="text-[#64748B]">({product.ratingCount} reviews)</span>
        </div>

        {/* Price + Quick Add */}
        <div className="mt-auto flex items-end justify-between gap-2 pt-4">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-lg font-extrabold text-[#0F172A]">
                {formatInr(product.priceInr)}
              </span>
              {product.mrpInr > product.priceInr && (
                <span className="text-xs font-medium text-[#94A3B8] line-through">
                  {formatInr(product.mrpInr)}
                </span>
              )}
            </div>
            {product.discountPercent > 0 && (
              <p className="text-[11px] font-semibold text-[#10B981]">
                Save {formatInr(product.mrpInr - product.priceInr)} ({product.discountPercent}% off)
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock || adding}
            onClick={handleQuickAdd}
            aria-label={`Add ${product.name} to cart`}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE7F7] bg-[#F4F8FF] text-[#0066FF] hover:border-[#0066FF] hover:bg-[#0066FF] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 transition-all shadow-xs"
          >
            <ShoppingCart className="h-4 w-4" />
          </button>
        </div>
      </div>
    </motion.article>
  );
}
