import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flame,
  Headphones,
  Mail,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Truck,
  Zap,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { HeroSkeleton, ProductCardSkeleton } from '../components/Skeletons';
import { useStore } from '../context/StoreContext';
import {
  apiRequest,
  type BrandDto,
  type CategoryDto,
  type ProductDto,
  type PromoBannerDto,
  type ReviewDto,
} from '../lib/api';

interface HomeDataResponse {
  banners: {
    hero: PromoBannerDto[];
    featuredCollections: PromoBannerDto[];
    specialOffers: PromoBannerDto[];
  };
  categories: CategoryDto[];
  brands: BrandDto[];
  bestsellers: ProductDto[];
  trending: ProductDto[];
  newArrivals: ProductDto[];
  allFeatured: ProductDto[];
  reviews: ReviewDto[];
}

const BENEFITS = [
  {
    icon: Truck,
    title: 'Free Shipping',
    subtitle: 'Above ₹999 across India',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Shopping',
    subtitle: '100% Verified Orders',
  },
  {
    icon: Award,
    title: 'Genuine Products',
    subtitle: 'Official Brand Warranty',
  },
  {
    icon: Headphones,
    title: 'Instant Support',
    subtitle: '24×7 Jaleswar Helpdesk',
  },
  {
    icon: RotateCcw,
    title: 'Easy Returns',
    subtitle: '7-Day Hassle-Free',
  },
];

export function HomePage() {
  const { notify, recentlyViewed } = useStore();
  const [data, setData] = useState<HomeDataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [heroIndex, setHeroIndex] = useState(0);
  const [bestsellerTab, setBestsellerTab] = useState<string>('all');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'submitting' | 'done'>('idle');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<HomeDataResponse>('/api/storefront/home')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        notify(err instanceof Error ? err.message : 'Unable to load storefront.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [notify]);

  const heroSlides = data?.banners.hero ?? [];

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIndex((i) => (i + 1) % heroSlides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  const activeSlide = heroSlides[heroIndex];

  const bestsellerList = (data?.bestsellers ?? []).filter((p) =>
    bestsellerTab === 'all' ? true : p.category?.slug === bestsellerTab,
  );

  async function handleNewsletterSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterStatus('submitting');
    try {
      await apiRequest('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail.trim() }),
      });
      setNewsletterStatus('done');
      setNewsletterEmail('');
      notify('Subscribed! Watch your inbox for BRO TECH drops & offers.', 'success');
    } catch (err) {
      setNewsletterStatus('idle');
      notify(err instanceof Error ? err.message : 'Subscription failed', 'error');
    }
  }

  function handleCopyCode(code: string) {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    notify(`Coupon code ${code} copied! Apply at checkout.`, 'success');
    setTimeout(() => setCopiedCode(null), 2500);
  }

  return (
    <div className="pb-10">
      {/* D. HERO SECTION */}
      <section className="mx-auto max-w-7xl px-3 pt-4 sm:px-6">
        {loading ? (
          <HeroSkeleton />
        ) : !activeSlide ? (
          <div className="rounded-3xl border border-[#DCE7F7] bg-[#F4F8FF] p-12 text-center">
            <h1 className="font-display text-3xl font-extrabold text-[#0F172A]">
              FLY BEYOND <span className="hero-text-gradient italic">LIMITS</span>
            </h1>
            <p className="mt-2 text-sm text-[#475569]">
              Innovation in Your Hands — Explore BRO TECH Jaleswar hardware below.
            </p>
            <Link
              to="/catalogue"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#0066FF] px-6 py-3 text-sm font-bold text-white"
            >
              Open Catalogue <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="relative overflow-hidden rounded-3xl border border-[#DCE7F7] bg-gradient-to-br from-[#F4F8FF] via-white to-[#DCEBFF] shadow-xl shadow-[#0066FF]/10">
            {/* Subtle futuristic ice-blue ambient orbs & arc */}
            <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#38BDF8]/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 right-1/4 h-80 w-80 rounded-full bg-[#0066FF]/15 blur-3xl" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white/70 to-transparent" />

            <AnimatePresence initial={false}>
              <motion.div
                key={activeSlide.id}
                initial={{ opacity: 0.7, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="relative grid min-h-[430px] grid-cols-1 items-center gap-8 px-6 pt-8 pb-16 sm:px-14 lg:min-h-[490px] lg:grid-cols-12 lg:px-16 lg:pt-12 lg:pb-16"
              >
                {/* Left Editorial Typography */}
                <div className="z-10 space-y-5 lg:col-span-6">
                  {activeSlide.badgeText && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="inline-flex items-center gap-2 rounded-full border border-[#0066FF]/20 bg-white/85 px-3.5 py-1.5 text-[11px] font-bold tracking-wider text-[#0066FF] shadow-xs backdrop-blur-md"
                    >
                      <Zap className="h-3.5 w-3.5 fill-current" />
                      {activeSlide.badgeText}
                    </motion.div>
                  )}

                  <div>
                    <h1 className="font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-[#0F172A] sm:text-5xl lg:text-6xl">
                      {activeSlide.title === 'FLY BEYOND LIMITS' ? (
                        <>
                          FLY BEYOND <br />
                          <span className="hero-text-gradient italic">LIMITS</span>
                        </>
                      ) : (
                        <>
                          {activeSlide.title.split(' ').slice(0, -1).join(' ')}{' '}
                          <span className="hero-text-gradient italic">
                            {activeSlide.title.split(' ').slice(-1)[0]}
                          </span>
                        </>
                      )}
                    </h1>
                    <p className="mt-3 max-w-lg text-base font-semibold text-[#334155] sm:text-lg">
                      {activeSlide.subtitle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      to={activeSlide.ctaLink}
                      className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0066FF] to-[#0099FF] px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#0066FF]/30 hover:scale-[1.02] hover:shadow-xl hover:shadow-[#0066FF]/40 transition-all"
                    >
                      {activeSlide.ctaLabel} <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to="/catalogue"
                      className="inline-flex items-center gap-2 rounded-full border border-[#CBD5E1] bg-white/90 px-6 py-3.5 text-sm font-bold text-[#0F172A] backdrop-blur-sm hover:border-[#0066FF] hover:text-[#0066FF] transition-all"
                    >
                      Explore Full Catalogue
                    </Link>
                  </div>

                  {/* Animated Promotional Elements */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#334155] backdrop-blur-sm">
                      <span className="h-2 w-2 rounded-full bg-[#10B981] animate-pulse" />
                      Demo Showroom Units Ready
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#334155] backdrop-blur-sm">
                      Jaleswar Retail &amp; Wholesale
                    </span>
                  </div>
                </div>

                {/* Right Cinematic Product Image */}
                <div className="relative z-10 flex items-center justify-center lg:col-span-6">
                  <motion.div
                    animate={{ y: [0, -8, 0] }}
                    transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                    className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-white/80 bg-white/40 p-2 shadow-2xl shadow-[#0066FF]/15 backdrop-blur-md"
                  >
                    <img
                      src={activeSlide.imageUrl}
                      alt={activeSlide.title}
                      className="h-64 w-full rounded-2xl object-cover sm:h-80 lg:h-[360px]"
                    />
                    <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between rounded-2xl border border-white/50 bg-white/85 px-4 py-2.5 text-xs shadow-lg backdrop-blur-md">
                      <div>
                        <p className="font-bold text-[#0F172A]">BRO TECH Flagship Series</p>
                        <p className="text-[11px] text-[#64748B]">All-India Insured Express Dispatch</p>
                      </div>
                      <span className="rounded-full bg-[#0066FF] px-3 py-1 text-[11px] font-bold text-white">
                        Code: BROTECH10
                      </span>
                    </div>
                  </motion.div>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Carousel Controls */}
            {heroSlides.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous hero slide"
                  onClick={() =>
                    setHeroIndex((i) => (i - 1 + heroSlides.length) % heroSlides.length)
                  }
                  className="hidden sm:inline-flex absolute left-3 top-1/2 z-20 -translate-y-1/2 rounded-full border border-[#E2E8F0] bg-white/90 p-2.5 text-[#0F172A] shadow-md backdrop-blur-sm hover:border-[#0066FF] hover:text-[#0066FF] transition-all"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next hero slide"
                  onClick={() => setHeroIndex((i) => (i + 1) % heroSlides.length)}
                  className="hidden sm:inline-flex absolute right-3 top-1/2 z-20 -translate-y-1/2 rounded-full border border-[#E2E8F0] bg-white/90 p-2.5 text-[#0F172A] shadow-md backdrop-blur-sm hover:border-[#0066FF] hover:text-[#0066FF] transition-all"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#E2E8F0] bg-white/90 px-3 py-1.5 backdrop-blur-md shadow-xs">
                  <button
                    type="button"
                    aria-label="Previous slide"
                    onClick={() =>
                      setHeroIndex((i) => (i - 1 + heroSlides.length) % heroSlides.length)
                    }
                    className="sm:hidden text-[#475569] hover:text-[#0066FF]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  {heroSlides.map((slide, idx) => (
                    <button
                      key={slide.id}
                      type="button"
                      aria-label={`Go to slide ${idx + 1}`}
                      onClick={() => setHeroIndex(idx)}
                      className={`h-2 rounded-full transition-all ${
                        heroIndex === idx
                          ? 'w-7 bg-[#0066FF]'
                          : 'w-2 bg-[#CBD5E1] hover:bg-[#94A3B8]'
                      }`}
                    />
                  ))}
                  <button
                    type="button"
                    aria-label="Next slide"
                    onClick={() => setHeroIndex((i) => (i + 1) % heroSlides.length)}
                    className="sm:hidden text-[#475569] hover:text-[#0066FF]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* E. PREMIUM BENEFITS STRIP */}
      <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {BENEFITS.map((b, idx) => {
            const Icon = b.icon;
            return (
              <motion.div
                key={b.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.05 }}
                className="flex items-center gap-3 rounded-2xl border border-[#DCE7F7] bg-gradient-to-b from-white to-[#F4F8FF] p-3.5 shadow-sm hover:border-[#0066FF]/40 hover:shadow-md hover:shadow-[#0066FF]/10 transition-all"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF3FF] text-[#0066FF]">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-xs font-extrabold text-[#0F172A] sm:text-sm">
                    {b.title}
                  </p>
                  <p className="truncate text-[11px] text-[#64748B]">{b.subtitle}</p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* F. LARGE VISUAL CATEGORY CARDS */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF]">
              Explore Departments
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
              Shop by Category
            </h2>
          </div>
          <Link
            to="/catalogue"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0066FF] hover:underline sm:text-sm"
          >
            All Categories <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 flex gap-4 overflow-x-auto pb-3 no-scrollbar lg:grid lg:grid-cols-7 lg:overflow-visible">
          {(data?.categories ?? []).map((cat, idx) => (
            <motion.div
              key={cat.id}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.04 }}
              className="w-40 shrink-0 lg:w-auto"
            >
              <Link
                to={`/catalogue?category=${cat.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-3 text-center transition-all ice-glow-card hover:border-[#0066FF]/40"
              >
                <div className="aspect-square overflow-hidden rounded-xl bg-[#F6F9FE]">
                  <img
                    src={cat.imageUrl || '/images/brotech-logo-original.jpg'}
                    alt={cat.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                </div>
                <p className="mt-3 font-display text-sm font-bold text-[#0F172A] group-hover:text-[#0066FF]">
                  {cat.name}
                </p>
                <p className="text-[11px] font-medium text-[#64748B]">
                  {cat.productCount ?? 0} Products
                </p>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* G. FEATURED COLLECTIONS (DJI Premium Drones, RC Cars, Cameras, Smart Gadgets) */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF]">
              Curated Showcases
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
              Featured Collections
            </h2>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          {(data?.banners.featuredCollections ?? []).map((col, idx) => {
            const isDarkAccent = idx === 1;
            return (
              <motion.div
                key={col.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.08 }}
              >
                <Link
                  to={col.ctaLink}
                  className={`group relative flex min-h-[210px] items-center justify-between overflow-hidden rounded-3xl border p-6 sm:p-8 transition-all hover:shadow-xl ${
                    isDarkAccent
                      ? 'border-[#1E293B] bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#0B3B8C] text-white shadow-lg'
                      : 'border-[#DCE7F7] bg-gradient-to-r from-[#F4F8FF] via-white to-[#DCEBFF] text-[#0F172A] ice-glow-card'
                  }`}
                >
                  <div className="relative z-10 max-w-[56%] space-y-2.5">
                    {col.badgeText && (
                      <span
                        className={`inline-block rounded-full px-3 py-1 text-[11px] font-bold ${
                          col.badgeText.includes('OFF')
                            ? 'bg-[#EF4444] text-white'
                            : isDarkAccent
                              ? 'bg-[#0066FF] text-white'
                              : 'bg-[#EBF3FF] text-[#0066FF]'
                        }`}
                      >
                        {col.badgeText}
                      </span>
                    )}
                    <h3 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                      {col.title}
                    </h3>
                    <p
                      className={`text-xs sm:text-sm ${
                        isDarkAccent ? 'text-slate-300' : 'text-[#475569]'
                      }`}
                    >
                      {col.subtitle}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1.5 pt-1 text-xs font-bold ${
                        isDarkAccent ? 'text-[#38BDF8]' : 'text-[#0066FF]'
                      }`}
                    >
                      {col.ctaLabel} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                  <div className="relative z-10 h-36 w-36 shrink-0 overflow-hidden rounded-2xl border border-white/30 bg-white/90 shadow-md sm:h-44 sm:w-48">
                    <img
                      src={col.imageUrl}
                      alt={col.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* H. BESTSELLING PRODUCTS */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EBF3FF] text-[#0066FF]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0F172A]">
                Bestsellers
              </h2>
              <p className="text-xs text-[#64748B]">
                Most ordered demonstration showcase gear across Odisha &amp; India
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'All' },
              { id: 'drones', label: 'Drones' },
              { id: 'rc-cars', label: 'RC Cars' },
              { id: 'gadgets', label: 'Gadgets' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBestsellerTab(tab.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                  bestsellerTab === tab.id
                    ? 'bg-[#0066FF] text-white shadow-sm'
                    : 'border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0066FF]/40'
                }`}
              >
                {tab.label}
              </button>
            ))}
            <Link
              to="/catalogue?tag=bestseller"
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold text-[#0066FF] hover:bg-[#F4F8FF]"
            >
              More <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)
            : bestsellerList.slice(0, 8).map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>

      {/* I. TRENDING PRODUCTS */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#EF4444]">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0F172A]">
                Trending Now
              </h2>
              <p className="text-xs text-[#64748B]">High-velocity gear flying off our shelves</p>
            </div>
          </div>
          <Link
            to="/catalogue?tag=trending"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#0066FF] hover:underline sm:text-sm"
          >
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)
            : (data?.trending ?? []).slice(0, 4).map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>

      {/* J. SPECIAL OFFERS WITH PROMOTIONAL BANNERS */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {(data?.banners.specialOffers ?? []).map((offer, idx) => {
            const coupon = idx === 0 ? 'BROTECH10' : 'FLYBEYOND';
            return (
              <div
                key={offer.id}
                className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[#DCE7F7] bg-gradient-to-br from-[#0066FF] via-[#0077FF] to-[#00A3FF] p-7 text-white shadow-xl shadow-[#0066FF]/20 sm:flex-row sm:items-center"
              >
                <div className="z-10 max-w-md space-y-3">
                  {offer.badgeText && (
                    <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold tracking-wider backdrop-blur-sm">
                      {offer.badgeText}
                    </span>
                  )}
                  <h3 className="font-display text-2xl font-extrabold leading-tight">
                    {offer.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-blue-50 sm:text-sm">
                    {offer.subtitle}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Link
                      to={offer.ctaLink}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-xs font-extrabold text-[#0066FF] shadow-md hover:bg-[#F4F8FF] transition-colors"
                    >
                      {offer.ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(coupon)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm hover:bg-white/20"
                    >
                      {copiedCode === coupon ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> Copied {coupon}
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Code: {coupon}
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <div className="mt-5 h-36 w-full shrink-0 overflow-hidden rounded-2xl border border-white/30 bg-white sm:mt-0 sm:h-40 sm:w-40">
                  <img
                    src={offer.imageUrl}
                    alt={offer.title}
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* K. NEW ARRIVALS */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#10B981]">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0F172A]">
                New Arrivals
              </h2>
              <p className="text-xs text-[#64748B]">Latest launches in Aerial, RC &amp; Smart Tech</p>
            </div>
          </div>
          <Link
            to="/catalogue?tag=new"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#0066FF] hover:underline sm:text-sm"
          >
            See All New <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)
            : (data?.newArrivals ?? []).slice(0, 4).map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>

      {/* Recently Viewed Strip (if customer browsed products) */}
      {recentlyViewed.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-extrabold text-[#0F172A]">
              Recently Viewed
            </h2>
            <Link to="/catalogue" className="text-xs font-bold text-[#0066FF] hover:underline">
              Continue Exploring
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recentlyViewed.slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* L. FEATURED BRANDS */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="rounded-3xl border border-[#E2E8F0] bg-[#F8FBFF] p-6 sm:p-8">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF]">
              Official Showcase Partners
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-[#0F172A]">
              Featured Brands
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {(data?.brands ?? []).map((brand) => (
              <Link
                key={brand.id}
                to={`/catalogue?brand=${brand.slug}`}
                className="flex flex-col items-center justify-center rounded-2xl border border-[#DCE7F7] bg-white px-4 py-5 text-center transition-all hover:-translate-y-0.5 hover:border-[#0066FF] hover:shadow-md hover:shadow-[#0066FF]/10"
              >
                <span className="font-display text-base font-extrabold tracking-tight text-[#0F172A]">
                  {brand.name}
                </span>
                <span className="mt-1 text-[10px] font-medium text-[#64748B]">
                  View Gear →
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* M. CUSTOMER REVIEWS */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF]">
            Trusted Across Odisha &amp; India
          </p>
          <h2 className="mt-1 font-display text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
            Verified Customer Reviews
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {(data?.reviews ?? []).slice(0, 6).map((rev) => (
            <motion.div
              key={rev.id}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs hover:border-[#0066FF]/35 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-0.5 text-[#F59E0B]">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  {rev.isVerifiedPurchase && (
                    <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-bold text-[#10B981]">
                      Verified Buyer
                    </span>
                  )}
                </div>
                <h3 className="mt-3 font-display text-sm font-bold text-[#0F172A]">
                  {rev.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                  &ldquo;{rev.comment}&rdquo;
                </p>
              </div>
              <div className="mt-4 border-t border-[#F1F5F9] pt-3 text-xs">
                <p className="font-bold text-[#0F172A]">{rev.authorName}</p>
                <p className="text-[#64748B]">{rev.authorLocation || 'India'}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* N. NEWSLETTER SUBSCRIPTION */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-[#DCE7F7] bg-gradient-to-r from-[#EBF3FF] via-white to-[#DCEBFF] p-8 sm:p-12">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0066FF] text-white shadow-lg shadow-[#0066FF]/25">
              <Mail className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
              Join the BRO TECH Insider List
            </h2>
            <p className="mt-2 text-sm text-[#475569]">
              Receive early access to DJI drone drops, wholesale price sheets, RC meetups in Odisha, and subscriber-only promo codes.
            </p>
            <form
              onSubmit={handleNewsletterSubmit}
              className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-center"
            >
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Enter your email address..."
                aria-label="Newsletter email address"
                className="w-full rounded-full border border-[#CBD5E1] bg-white px-5 py-3.5 text-sm text-[#0F172A] focus:border-[#0066FF] focus:outline-none focus:ring-4 focus:ring-[#0066FF]/10 sm:max-w-sm"
              />
              <button
                type="submit"
                disabled={newsletterStatus === 'submitting'}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0066FF] px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#0066FF]/25 hover:bg-[#0052D4] disabled:opacity-60 transition-colors"
              >
                {newsletterStatus === 'done'
                  ? 'Subscribed!'
                  : newsletterStatus === 'submitting'
                    ? 'Subscribing...'
                    : 'Subscribe Now'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
