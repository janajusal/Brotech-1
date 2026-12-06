import { AnimatePresence, motion } from 'motion/react';
import {
  GitCompareArrows,
  Heart,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
  X,
  ArrowRight,
  MapPin,
  Phone,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import { formatInr, STORE_INFO } from '../lib/format';

interface SuggestionResult {
  products: Array<{
    id: number;
    name: string;
    slug: string;
    priceInr: number;
    mrpInr: number;
    primaryImage: string;
    categoryName: string;
  }>;
  categories: Array<{
    id: number;
    name: string;
    slug: string;
  }>;
}

const NAV_CATEGORIES = [
  { label: 'Home', to: '/' },
  { label: 'Drones', to: '/catalogue?category=drones' },
  { label: 'RC Cars', to: '/catalogue?category=rc-cars' },
  { label: 'RC Toys', to: '/catalogue?category=rc-toys' },
  { label: 'Cameras', to: '/catalogue?category=cameras' },
  { label: 'Gadgets', to: '/catalogue?category=gadgets' },
  { label: 'Games', to: '/catalogue?category=games' },
  { label: 'Accessories', to: '/catalogue?category=accessories' },
  { label: 'Offers', to: '/catalogue?offers=true', highlight: true },
];

export function Navbar() {
  const {
    user,
    cart,
    wishlistIds,
    compareProducts,
    setCartOpen,
    setCompareOpen,
  } = useStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState<SuggestionResult | null>(null);
  const [showSuggest, setShowSuggest] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMobileMenuOpen(false);
    setShowSuggest(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSuggest(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (trimmed.length < 2) {
      setSuggestions(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<SuggestionResult>(
          `/api/products/suggest?q=${encodeURIComponent(trimmed)}`,
        );
        setSuggestions(res);
        setShowSuggest(true);
      } catch {
        // Ignore transient search errors
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchTerm.trim();
    setShowSuggest(false);
    navigate(q ? `/catalogue?q=${encodeURIComponent(q)}` : '/catalogue');
  }

  return (
    <header className="sticky top-0 z-40 w-full">
      {/* A. Premium Announcement Bar */}
      <div className="border-b border-[#E2E8F0] bg-[#F4F8FF]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-1.5 text-[11px] font-medium text-[#334155] sm:px-6">
          <div className="min-w-0 flex-1 flex items-center gap-2.5 truncate">
            <span className="inline-flex items-center gap-1 text-[#0066FF] font-semibold truncate">
              <Sparkles className="h-3 w-3 shrink-0" />
              <span className="sm:hidden">Free Ship ₹999+</span>
              <span className="hidden sm:inline">Free Shipping Above ₹999</span>
            </span>
            <span className="hidden text-[#CBD5E1] sm:inline">•</span>
            <span className="hidden sm:inline">24×7 Support</span>
            <span className="hidden text-[#CBD5E1] md:inline">•</span>
            <span className="hidden md:inline">100% Genuine Products • Retail &amp; Wholesale</span>
          </div>
          <div className="flex shrink-0 items-center gap-2 whitespace-nowrap sm:gap-3">
            <Link to="/track-order" className="hover:text-[#0066FF] transition-colors">
              Track Order
            </Link>
            <span className="text-[#CBD5E1]">|</span>
            <Link to="/help" className="hover:text-[#0066FF] transition-colors">
              Help
            </Link>
            {user?.role === 'admin' && (
              <>
                <span className="text-[#CBD5E1]">|</span>
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1 font-semibold text-[#0066FF] hover:underline"
                >
                  <ShieldCheck className="h-3 w-3" /> Admin
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* B. Floating Modern Navigation */}
      <div className="mx-auto max-w-7xl px-2.5 pt-2 sm:px-6 sm:pt-2.5">
        <div className="glass-floating ice-glow-card rounded-2xl border border-[#E2E8F0]/90 px-2.5 py-2 sm:px-5 sm:py-2.5">
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            {/* Left: Mobile Trigger + Original BRO TECH Emblem & Lockup */}
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileMenuOpen(true)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#0066FF]/40 hover:text-[#0066FF] sm:h-10 sm:w-10 lg:hidden"
              >
                <Menu className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>

              <Link to="/" className="group flex min-w-0 items-center gap-2 sm:gap-2.5">
                <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full ring-2 ring-[#0066FF]/25 transition-transform duration-300 group-hover:scale-105 sm:h-11 sm:w-11">
                  <img
                    src="/images/brotech-logo-original.jpg"
                    alt="BRO TECH Jaleswar Official Emblem"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="leading-none truncate">
                  <div className="flex items-center gap-1 font-display text-base font-extrabold tracking-tight sm:text-xl">
                    <span className="text-[#0F172A]">BRO</span>
                    <span className="hero-text-gradient italic">TECH</span>
                  </div>
                  <p className="hidden text-[9px] font-semibold tracking-[0.16em] text-[#64748B] sm:block">
                    {STORE_INFO.tagline}
                  </p>
                </div>
              </Link>
            </div>

            {/* Center: Search Bar with Live Suggestions */}
            <div ref={searchRef} className="relative hidden flex-1 max-w-xl md:block">
              <form onSubmit={handleSearchSubmit} className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onFocus={() => suggestions && setShowSuggest(true)}
                  placeholder="Search DJI drones, brushless RC cars, 4K cameras, M3 Max..."
                  aria-label="Search products"
                  className="w-full rounded-full border border-[#DCE7F7] bg-[#F4F8FF] py-2.5 pl-11 pr-20 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#0066FF] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0066FF]/10 transition-all"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-[#0066FF] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0052D4] transition-colors"
                >
                  Search
                </button>
              </form>

              <AnimatePresence>
                {showSuggest && suggestions && (suggestions.products.length > 0 || suggestions.categories.length > 0) && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.16 }}
                    className="absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl shadow-[#0066FF]/10 z-50"
                  >
                    {suggestions.categories.length > 0 && (
                      <div className="border-b border-[#F1F5F9] bg-[#F8FBFF] px-4 py-2 flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                          Categories
                        </span>
                        {suggestions.categories.map((cat) => (
                          <Link
                            key={cat.id}
                            to={`/catalogue?category=${cat.slug}`}
                            onClick={() => setShowSuggest(false)}
                            className="rounded-full border border-[#DCE7F7] bg-white px-2.5 py-0.5 text-xs font-medium text-[#0066FF] hover:bg-[#EBF3FF]"
                          >
                            {cat.name}
                          </Link>
                        ))}
                      </div>
                    )}
                    <div className="divide-y divide-[#F1F5F9]">
                      {suggestions.products.map((item) => (
                        <Link
                          key={item.id}
                          to={`/product/${item.slug}`}
                          onClick={() => setShowSuggest(false)}
                          className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#F4F8FF] transition-colors"
                        >
                          <img
                            src={item.primaryImage}
                            alt={item.name}
                            className="h-11 w-11 rounded-xl border border-[#E2E8F0] bg-[#F8FBFF] object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[#0F172A]">
                              {item.name}
                            </p>
                            <p className="text-xs text-[#64748B]">{item.categoryName}</p>
                          </div>
                          <span className="text-sm font-bold text-[#0066FF]">
                            {formatInr(item.priceInr)}
                          </span>
                        </Link>
                      ))}
                    </div>
                    <Link
                      to={`/catalogue?q=${encodeURIComponent(searchTerm.trim())}`}
                      onClick={() => setShowSuggest(false)}
                      className="flex items-center justify-center gap-1.5 bg-[#F4F8FF] py-2.5 text-xs font-semibold text-[#0066FF] hover:bg-[#EBF3FF]"
                    >
                      View all results for &ldquo;{searchTerm}&rdquo; <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Right: Compare, Account, Wishlist, Cart */}
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              {compareProducts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCompareOpen(true)}
                  aria-label="Compare selected products"
                  className="relative inline-flex h-9 items-center gap-1 rounded-full border border-[#DCE7F7] bg-[#F4F8FF] px-2.5 text-xs font-semibold text-[#0066FF] hover:bg-[#EBF3FF] transition-colors sm:h-10 sm:px-3"
                >
                  <GitCompareArrows className="h-4 w-4" />
                  <span className="hidden sm:inline">Compare</span>
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0066FF] px-1 text-[10px] font-bold text-white sm:h-5 sm:min-w-5">
                    {compareProducts.length}
                  </span>
                </button>
              )}

              <Link
                to={user ? '/account' : '/login'}
                aria-label={user ? 'Customer account' : 'Sign in'}
                className="inline-flex h-9 w-9 items-center justify-center gap-2 rounded-full border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F172A] hover:border-[#0066FF]/40 hover:text-[#0066FF] transition-colors sm:h-10 sm:w-auto sm:px-3"
              >
                <User className="h-4 w-4 text-[#0066FF]" />
                <span className="hidden sm:inline max-w-[96px] truncate">
                  {user ? user.name.split(' ')[0] : 'Sign In'}
                </span>
              </Link>

              <Link
                to={user ? '/account?tab=wishlist' : '/login'}
                aria-label="Wishlist"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#0066FF]/40 hover:text-[#0066FF] transition-colors sm:h-10 sm:w-10"
              >
                <Heart className="h-4 w-4" />
                {wishlistIds.length > 0 && (
                  <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-bold text-white">
                    {wishlistIds.length}
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={() => setCartOpen(true)}
                aria-label="Open shopping bag"
                data-testid="cart-trigger"
                className="relative inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0F172A] px-2.5 text-xs font-semibold text-white hover:bg-[#0066FF] transition-colors shadow-sm sm:h-10 sm:gap-2 sm:px-3.5"
              >
                <ShoppingBag className="h-4 w-4" />
                <span className="hidden sm:inline">Cart</span>
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0066FF] px-1.5 text-[11px] font-bold text-white ring-2 ring-white/20">
                  {cart.itemCount}
                </span>
              </button>
            </div>
          </div>

          {/* Mobile Search Input */}
          <form onSubmit={handleSearchSubmit} className="relative mt-2.5 md:hidden">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search drones, RC cars, cameras..."
              aria-label="Search products mobile"
              className="w-full rounded-full border border-[#DCE7F7] bg-[#F4F8FF] py-2 pl-10 pr-4 text-sm text-[#0F172A] focus:border-[#0066FF] focus:bg-white focus:outline-none"
            />
          </form>

          {/* C. Navigation Categories Strip */}
          <nav
            aria-label="Primary categories"
            className="mt-2.5 hidden items-center justify-between border-t border-[#F1F5F9] pt-2 lg:flex"
          >
            <div className="flex items-center gap-1">
              {NAV_CATEGORIES.map((item) => {
                const currentFull = `${location.pathname}${location.search}`;
                const active =
                  item.to === '/'
                    ? location.pathname === '/'
                    : currentFull === item.to;

                return (
                  <Link
                    key={item.label}
                    to={item.to}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      item.highlight
                        ? 'bg-gradient-to-r from-[#0066FF] to-[#0099FF] text-white shadow-sm hover:shadow-md hover:shadow-[#0066FF]/25'
                        : active
                          ? 'bg-[#EBF3FF] text-[#0066FF]'
                          : 'text-[#334155] hover:bg-[#F4F8FF] hover:text-[#0066FF]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-[11px] font-medium text-[#64748B]">
              <MapPin className="h-3.5 w-3.5 text-[#0066FF]" />
              <span>Jaleswar, Odisha Showroom</span>
              <span className="text-[#CBD5E1]">•</span>
              <a href="tel:8847806091" className="inline-flex items-center gap-1 hover:text-[#0066FF]">
                <Phone className="h-3 w-3" /> 8847806091
              </a>
            </div>
          </nav>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-50 bg-[#0F172A]/40 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="fixed inset-y-0 left-0 z-50 flex w-80 max-w-[85vw] flex-col bg-white shadow-2xl lg:hidden"
            >
              <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/images/brotech-logo-original.jpg"
                    alt="BRO TECH"
                    className="h-10 w-10 rounded-full object-cover ring-2 ring-[#0066FF]/20"
                  />
                  <div>
                    <p className="font-display text-base font-extrabold text-[#0F172A]">
                      BRO <span className="text-[#0066FF]">TECH</span>
                    </p>
                    <p className="text-[10px] font-medium text-[#64748B]">Jaleswar, Odisha</p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl p-2 text-[#64748B] hover:bg-[#F4F8FF] hover:text-[#0F172A]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1.5">
                <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Shop Categories
                </p>
                {NAV_CATEGORIES.map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F4F8FF] hover:text-[#0066FF]"
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="h-4 w-4 text-[#94A3B8]" />
                  </Link>
                ))}

                <div className="my-4 border-t border-[#F1F5F9]" />
                <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Customer Portal
                </p>
                <Link
                  to={user ? '/account' : '/login'}
                  className="block rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F4F8FF]"
                >
                  {user ? `My Account (${user.name})` : 'Sign In / Register'}
                </Link>
                <Link
                  to="/track-order"
                  className="block rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F4F8FF]"
                >
                  Track Order
                </Link>
                <Link
                  to="/help"
                  className="block rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F4F8FF]"
                >
                  Jaleswar Store & Support
                </Link>
                {user?.role === 'admin' && (
                  <Link
                    to="/admin"
                    className="block rounded-xl bg-[#EBF3FF] px-3.5 py-2.5 text-sm font-bold text-[#0066FF]"
                  >
                    Admin Command Center
                  </Link>
                )}
              </div>

              <div className="border-t border-[#E2E8F0] bg-[#F8FBFF] p-4 text-xs text-[#475569]">
                <p className="font-semibold text-[#0F172A]">Station Bazar, Jaleswar</p>
                <p className="mt-0.5">Near Bharat Petroleum, Balasore, Odisha - 756032</p>
                <p className="mt-1 font-semibold text-[#0066FF]">M. 8847806091 / 6372333303</p>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
