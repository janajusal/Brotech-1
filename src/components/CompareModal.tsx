import { AnimatePresence, motion } from 'motion/react';
import { GitCompareArrows, ShoppingBag, Star, Trash2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { formatInr } from '../lib/format';

export function CompareModal() {
  const {
    compareProducts,
    isCompareOpen,
    setCompareOpen,
    toggleCompare,
    clearCompare,
    addToCart,
  } = useStore();

  if (!isCompareOpen) return null;

  const allSpecKeys = Array.from(
    new Set(compareProducts.flatMap((p) => Object.keys(p.specs || {}))),
  );

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setCompareOpen(false)}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-sm"
      >
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 18 }}
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3FF] text-[#0066FF]">
                <GitCompareArrows className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#0F172A]">
                  Product Spec Comparison ({compareProducts.length}/4)
                </h2>
                <p className="text-xs text-[#64748B]">Side-by-side hardware telemetry</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {compareProducts.length > 0 && (
                <button
                  type="button"
                  onClick={clearCompare}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#64748B] hover:text-[#EF4444]"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear All
                </button>
              )}
              <button
                type="button"
                aria-label="Close comparison"
                onClick={() => setCompareOpen(false)}
                className="rounded-xl p-2 text-[#64748B] hover:bg-[#F4F8FF]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-6">
            {compareProducts.length === 0 ? (
              <p className="py-12 text-center text-sm text-[#64748B]">
                Select the compare icon on any product card to compare specifications side-by-side.
              </p>
            ) : (
              <div className="min-w-[640px]">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E8F0]">
                      <th className="w-44 py-3 pr-4 align-bottom text-xs font-bold uppercase tracking-wider text-[#64748B]">
                        Specification
                      </th>
                      {compareProducts.map((p) => (
                        <th key={p.id} className="w-56 px-3 pb-4 align-top">
                          <div className="relative rounded-2xl border border-[#E2E8F0] bg-[#F8FBFF] p-3">
                            <button
                              type="button"
                              aria-label={`Remove ${p.name} from compare`}
                              onClick={() => toggleCompare(p)}
                              className="absolute right-2 top-2 rounded-full bg-white p-1 text-[#94A3B8] shadow-xs hover:text-[#EF4444]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                            <img
                              src={p.primaryImage}
                              alt={p.name}
                              className="h-28 w-full rounded-xl bg-white object-cover"
                            />
                            <Link
                              to={`/product/${p.slug}`}
                              onClick={() => setCompareOpen(false)}
                              className="mt-2.5 block line-clamp-2 text-xs font-bold text-[#0F172A] hover:text-[#0066FF]"
                            >
                              {p.name}
                            </Link>
                            <div className="mt-1.5 flex items-center justify-between">
                              <span className="font-display text-sm font-extrabold text-[#0066FF]">
                                {formatInr(p.priceInr)}
                              </span>
                              <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#0F172A]">
                                <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                                {p.ratingAvg.toFixed(1)}
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={p.stockQty <= 0}
                              onClick={() =>
                                void addToCart(p.id, p.variants?.[0]?.id ?? 'default', 1)
                              }
                              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#0F172A] py-1.5 text-[11px] font-bold text-white hover:bg-[#0066FF] disabled:opacity-40"
                            >
                              <ShoppingBag className="h-3 w-3" /> Add to Bag
                            </button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#475569]">Brand</td>
                      {compareProducts.map((p) => (
                        <td key={p.id} className="px-3 py-3 font-medium text-[#0F172A]">
                          {p.brand?.name ?? '-'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#475569]">Availability</td>
                      {compareProducts.map((p) => (
                        <td key={p.id} className="px-3 py-3 font-medium">
                          <span className={p.stockQty > 0 ? 'text-[#10B981]' : 'text-[#EF4444]'}>
                            {p.stockQty > 0 ? `${p.stockQty} in stock` : 'Out of stock'}
                          </span>
                        </td>
                      ))}
                    </tr>
                    {allSpecKeys.map((key) => (
                      <tr key={key} className="hover:bg-[#F8FBFF]">
                        <td className="py-3 pr-4 font-semibold text-[#475569]">{key}</td>
                        {compareProducts.map((p) => (
                          <td key={p.id} className="px-3 py-3 text-[#0F172A]">
                            {p.specs?.[key] ?? '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
