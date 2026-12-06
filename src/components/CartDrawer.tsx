import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { formatInr } from '../lib/format';

const FREE_SHIPPING_THRESHOLD = 999;

export function CartDrawer() {
  const {
    cart,
    cartLoading,
    isCartOpen,
    setCartOpen,
    updateCartItemQty,
    removeCartItem,
  } = useStore();

  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - cart.subtotalInr);
  const progressPct = Math.min(100, Math.round((cart.subtotalInr / FREE_SHIPPING_THRESHOLD) * 100));

  return (
    <AnimatePresence>
      {isCartOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCartOpen(false)}
            className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            aria-label="Shopping Bag Drawer"
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3FF] text-[#0066FF]">
                  <ShoppingBag className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#0F172A]">
                    Your Bag ({cart.itemCount})
                  </h2>
                  <p className="text-xs text-[#64748B]">BRO TECH Express Dispatch</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close bag"
                onClick={() => setCartOpen(false)}
                className="rounded-xl p-2 text-[#64748B] hover:bg-[#F4F8FF] hover:text-[#0F172A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Free Shipping Progress */}
            <div className="border-b border-[#F1F5F9] bg-[#F8FBFF] px-6 py-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#334155]">
                <Truck className="h-4 w-4 shrink-0 text-[#0066FF]" />
                {remainingForFreeShipping === 0 && cart.subtotalInr > 0 ? (
                  <span className="font-semibold text-[#10B981]">
                    Unlocked! Free Pan-India Shipping applied.
                  </span>
                ) : (
                  <span>
                    Add <strong>{formatInr(remainingForFreeShipping)}</strong> more for Free Pan-India Shipping
                  </span>
                )}
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE7F7]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0066FF] to-[#38BDF8] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Items */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {cart.items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center py-12">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F4F8FF] text-[#0066FF]">
                    <ShoppingBag className="h-8 w-8" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-[#0F172A]">
                    Your bag is empty
                  </h3>
                  <p className="mt-1.5 max-w-xs text-sm text-[#64748B]">
                    Explore cinema drones, brushless RC supercars, 4K cameras &amp; M3 Max gear.
                  </p>
                  <Link
                    to="/catalogue"
                    onClick={() => setCartOpen(false)}
                    className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#0066FF] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0052D4] transition-colors"
                  >
                    Browse Products <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-[#F1F5F9]">
                  {cart.items.map((item) => (
                    <li key={item.id} className="flex gap-4 py-4">
                      <Link
                        to={`/product/${item.productSlug}`}
                        onClick={() => setCartOpen(false)}
                        className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F6F9FE]"
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.productName}
                          className="h-full w-full object-cover"
                        />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/product/${item.productSlug}`}
                            onClick={() => setCartOpen(false)}
                            className="line-clamp-2 text-sm font-bold text-[#0F172A] hover:text-[#0066FF]"
                          >
                            {item.productName}
                          </Link>
                          <button
                            type="button"
                            disabled={cartLoading}
                            onClick={() => void removeCartItem(item.id)}
                            aria-label={`Remove ${item.productName}`}
                            className="rounded-lg p-1 text-[#94A3B8] hover:bg-[#FEF2F2] hover:text-[#EF4444]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        {item.variantLabel && (
                          <p className="mt-0.5 text-xs text-[#64748B]">{item.variantLabel}</p>
                        )}
                        <div className="mt-3 flex items-center justify-between">
                          <div className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-[#F8FBFF]">
                            <button
                              type="button"
                              disabled={cartLoading}
                              aria-label="Decrease quantity"
                              onClick={() => void updateCartItemQty(item.id, item.quantity - 1)}
                              className="p-1.5 text-[#334155] hover:text-[#0066FF] disabled:opacity-40"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-7 text-center text-xs font-bold text-[#0F172A]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={cartLoading || item.quantity >= item.stockQty}
                              aria-label="Increase quantity"
                              onClick={() => void updateCartItemQty(item.id, item.quantity + 1)}
                              className="p-1.5 text-[#334155] hover:text-[#0066FF] disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span className="font-display text-sm font-extrabold text-[#0F172A]">
                            {formatInr(item.lineTotalInr)}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Footer */}
            {cart.items.length > 0 && (
              <div className="border-t border-[#E2E8F0] bg-[#F8FBFF] p-6 space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#475569]">Subtotal (GST Inclusive)</span>
                  <span className="font-display text-xl font-extrabold text-[#0F172A]">
                    {formatInr(cart.subtotalInr)}
                  </span>
                </div>
                <p className="text-[11px] text-[#64748B]">
                  Payment gateway integration deferred — checkout creates your verified dispatch order without collecting card credentials.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setCartOpen(false)}
                    className="rounded-full border border-[#CBD5E1] bg-white py-3 text-xs font-bold text-[#0F172A] hover:border-[#0066FF]"
                  >
                    Continue Shopping
                  </button>
                  <Link
                    to="/checkout"
                    onClick={() => setCartOpen(false)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#0066FF] to-[#0099FF] py-3 text-xs font-bold text-white shadow-lg shadow-[#0066FF]/25 hover:opacity-95 transition-opacity"
                  >
                    Checkout <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
