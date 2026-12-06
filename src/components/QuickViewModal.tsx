import { AnimatePresence, motion } from 'motion/react';
import { Check, ShoppingBag, Star, X, ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { formatInr } from '../lib/format';

export function QuickViewModal() {
  const { quickViewProduct, setQuickViewProduct, addToCart, trackRecentlyViewed } = useStore();
  const [selectedVariantId, setSelectedVariantId] = useState<string>('default');
  const [activeImage, setActiveImage] = useState<string>('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (quickViewProduct) {
      setSelectedVariantId(quickViewProduct.variants?.[0]?.id ?? 'default');
      setActiveImage(quickViewProduct.primaryImage);
      trackRecentlyViewed(quickViewProduct);
    }
  }, [quickViewProduct, trackRecentlyViewed]);

  if (!quickViewProduct) return null;

  const variant =
    quickViewProduct.variants?.find((v) => v.id === selectedVariantId) ?? null;
  const effectivePrice = quickViewProduct.priceInr + (variant?.priceDeltaInr ?? 0);
  const outOfStock = quickViewProduct.stockQty <= 0;

  async function handleAdd() {
    if (!quickViewProduct || outOfStock) return;
    setAdding(true);
    const ok = await addToCart(quickViewProduct.id, selectedVariantId, 1);
    setAdding(false);
    if (ok) setQuickViewProduct(null);
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setQuickViewProduct(null)}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-sm"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          onClick={(e) => e.stopPropagation()}
          className="relative grid w-full max-w-3xl grid-cols-1 overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl md:grid-cols-2"
        >
          <button
            type="button"
            aria-label="Close quick view"
            onClick={() => setQuickViewProduct(null)}
            className="absolute right-4 top-4 z-10 rounded-full border border-[#E2E8F0] bg-white/95 p-2 text-[#475569] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>

          {/* Left Image Gallery */}
          <div className="flex flex-col justify-between bg-[#F6F9FE] p-6">
            <div className="aspect-square overflow-hidden rounded-2xl bg-white border border-[#E2E8F0]">
              <img
                src={activeImage || quickViewProduct.primaryImage}
                alt={quickViewProduct.name}
                className="h-full w-full object-cover"
              />
            </div>
            {quickViewProduct.images.length > 1 && (
              <div className="mt-3 flex gap-2">
                {quickViewProduct.images.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveImage(img.url)}
                    className={`h-14 w-14 overflow-hidden rounded-xl border-2 transition-all ${
                      (activeImage || quickViewProduct.primaryImage) === img.url
                        ? 'border-[#0066FF]'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={img.url} alt={img.altText} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Info */}
          <div className="flex flex-col p-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0066FF]">
              <span>{quickViewProduct.brand?.name}</span>
              <span className="text-[#CBD5E1]">•</span>
              <span>{quickViewProduct.category?.name}</span>
            </div>

            <h3 className="mt-2 font-display text-xl font-extrabold text-[#0F172A]">
              {quickViewProduct.name}
            </h3>

            <div className="mt-2 flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-[#0F172A]">
                <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                {quickViewProduct.ratingAvg.toFixed(1)}
              </span>
              <span className="text-[#64748B]">({quickViewProduct.ratingCount} reviews)</span>
              <span className="text-[#CBD5E1]">•</span>
              <span className={outOfStock ? 'text-[#EF4444] font-semibold' : 'text-[#10B981] font-semibold'}>
                {outOfStock ? 'Out of stock' : `${quickViewProduct.stockQty} available`}
              </span>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#475569]">
              {quickViewProduct.shortDescription}
            </p>

            <div className="mt-4 flex items-baseline gap-3">
              <span className="font-display text-2xl font-extrabold text-[#0F172A]">
                {formatInr(effectivePrice)}
              </span>
              {quickViewProduct.mrpInr > quickViewProduct.priceInr && (
                <span className="text-sm text-[#94A3B8] line-through">
                  {formatInr(quickViewProduct.mrpInr + (variant?.priceDeltaInr ?? 0))}
                </span>
              )}
            </div>

            {quickViewProduct.variants && quickViewProduct.variants.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Edition / Configuration
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {quickViewProduct.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                        selectedVariantId === v.id
                          ? 'border-[#0066FF] bg-[#EBF3FF] text-[#0066FF]'
                          : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]'
                      }`}
                    >
                      {selectedVariantId === v.id && <Check className="h-3 w-3" />}
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-auto flex flex-col gap-2.5 pt-6">
              <button
                type="button"
                disabled={outOfStock || adding}
                onClick={handleAdd}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0066FF] py-3 text-sm font-bold text-white shadow-lg shadow-[#0066FF]/25 hover:bg-[#0052D4] disabled:opacity-50 transition-colors"
              >
                <ShoppingBag className="h-4 w-4" />
                {adding ? 'Adding...' : outOfStock ? 'Out of Stock' : 'Add to Bag'}
              </button>
              <Link
                to={`/product/${quickViewProduct.slug}`}
                onClick={() => setQuickViewProduct(null)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#E2E8F0] py-2.5 text-xs font-bold text-[#334155] hover:border-[#0066FF] hover:text-[#0066FF]"
              >
                Full Specifications &amp; Reviews <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
