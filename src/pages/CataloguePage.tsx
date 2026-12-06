import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { ProductCardSkeleton } from '../components/Skeletons';
import { useStore } from '../context/StoreContext';
import {
  apiRequest,
  type BrandDto,
  type CategoryDto,
  type ProductDto,
} from '../lib/api';
import { formatInr } from '../lib/format';

interface CatalogueResponse {
  items: ProductDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  facets: {
    categories: CategoryDto[];
    brands: BrandDto[];
    minPrice: number;
    maxPrice: number;
  };
}

export function CataloguePage() {
  const { notify } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<CatalogueResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const q = searchParams.get('q') ?? '';
  const selectedCategory = searchParams.get('category') ?? '';
  const selectedBrand = searchParams.get('brand') ?? '';
  const minPrice = searchParams.get('minPrice') ?? '';
  const maxPrice = searchParams.get('maxPrice') ?? '';
  const inStock = searchParams.get('inStock') === 'true';
  const offers = searchParams.get('offers') === 'true';
  const tag = searchParams.get('tag') ?? '';
  const sort = searchParams.get('sort') ?? 'featured';
  const page = Number.parseInt(searchParams.get('page') ?? '1', 10) || 1;

  const [localQuery, setLocalQuery] = useState(q);
  useEffect(() => {
    setLocalQuery(q);
  }, [q]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    if (selectedCategory) qs.set('category', selectedCategory);
    if (selectedBrand) qs.set('brand', selectedBrand);
    if (minPrice) qs.set('minPrice', minPrice);
    if (maxPrice) qs.set('maxPrice', maxPrice);
    if (inStock) qs.set('inStock', 'true');
    if (offers) qs.set('offers', 'true');
    if (tag) qs.set('tag', tag);
    if (sort) qs.set('sort', sort);
    qs.set('page', String(page));
    qs.set('limit', '9');

    apiRequest<CatalogueResponse>(`/api/products?${qs.toString()}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        notify(err instanceof Error ? err.message : 'Unable to load products', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, selectedCategory, selectedBrand, minPrice, maxPrice, inStock, offers, tag, sort, page, notify]);

  function updateFilter(patch: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === '') {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    if (!('page' in patch)) {
      next.set('page', '1');
    }
    setSearchParams(next);
  }

  function clearAllFilters() {
    setSearchParams(new URLSearchParams());
  }

  const filterSidebarContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#0F172A] flex items-center gap-2">
          <Filter className="h-4 w-4 text-[#0066FF]" /> Filters
        </h2>
        <button
          type="button"
          onClick={clearAllFilters}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0066FF] hover:underline"
        >
          <RotateCcw className="h-3 w-3" /> Reset
        </button>
      </div>

      {/* Category Filter */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Category</h3>
        <div className="mt-2.5 space-y-1.5">
          <button
            type="button"
            onClick={() => updateFilter({ category: null })}
            className={`w-full rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
              !selectedCategory
                ? 'bg-[#EBF3FF] text-[#0066FF]'
                : 'text-[#334155] hover:bg-[#F8FBFF]'
            }`}
          >
            All Departments
          </button>
          {(data?.facets.categories ?? []).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() =>
                updateFilter({ category: selectedCategory === cat.slug ? null : cat.slug })
              }
              className={`w-full rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                selectedCategory === cat.slug
                  ? 'bg-[#EBF3FF] text-[#0066FF]'
                  : 'text-[#334155] hover:bg-[#F8FBFF]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Brand Filter */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Brand</h3>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {(data?.facets.brands ?? []).map((brand) => {
            const active = selectedBrand === brand.slug;
            return (
              <button
                key={brand.id}
                type="button"
                onClick={() => updateFilter({ brand: active ? null : brand.slug })}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
                  active
                    ? 'border-[#0066FF] bg-[#0066FF] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#0066FF]/50'
                }`}
              >
                {brand.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Price Range */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Price Range (INR)
        </h3>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min ₹"
            value={minPrice}
            onChange={(e) => updateFilter({ minPrice: e.target.value || null })}
            className="w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] px-3 py-2 text-xs text-[#0F172A] focus:border-[#0066FF] focus:bg-white focus:outline-none"
          />
          <input
            type="number"
            min={0}
            placeholder="Max ₹"
            value={maxPrice}
            onChange={(e) => updateFilter({ maxPrice: e.target.value || null })}
            className="w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] px-3 py-2 text-xs text-[#0F172A] focus:border-[#0066FF] focus:bg-white focus:outline-none"
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[
            { label: 'Under ₹5k', min: '', max: '5000' },
            { label: '₹5k – ₹35k', min: '5000', max: '35000' },
            { label: '₹35k+', min: '35000', max: '' },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() =>
                updateFilter({
                  minPrice: preset.min || null,
                  maxPrice: preset.max || null,
                })
              }
              className="rounded-lg border border-[#E2E8F0] bg-[#F8FBFF] px-2.5 py-1 text-[11px] font-semibold text-[#475569] hover:border-[#0066FF] hover:text-[#0066FF]"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Availability & Deals */}
      <div className="space-y-2.5 border-t border-[#F1F5F9] pt-4">
        <label className="flex cursor-pointer items-center justify-between text-xs font-semibold text-[#334155]">
          <span>In Stock Only</span>
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => updateFilter({ inStock: e.target.checked ? 'true' : null })}
            className="h-4 w-4 rounded accent-[#0066FF]"
          />
        </label>
        <label className="flex cursor-pointer items-center justify-between text-xs font-semibold text-[#334155]">
          <span>Special Discount Offers</span>
          <input
            type="checkbox"
            checked={offers}
            onChange={(e) => updateFilter({ offers: e.target.checked ? 'true' : null })}
            className="h-4 w-4 rounded accent-[#0066FF]"
          />
        </label>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Header Banner */}
      <div className="rounded-3xl border border-[#DCE7F7] bg-gradient-to-r from-[#F4F8FF] via-white to-[#EBF3FF] p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF]">
              BRO TECH Marketplace • Demonstration Inventory
            </p>
            <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#0F172A]">
              {selectedCategory
                ? `${selectedCategory.replace('-', ' ').toUpperCase()} Collection`
                : offers
                  ? 'Special Tech Offers'
                  : 'All Ultra-Modern Gear'}
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
              Showing {data?.pagination.total ?? 0} verified demonstration items shipped from Jaleswar, Odisha.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateFilter({ q: localQuery.trim() || null });
            }}
            className="relative w-full md:w-80"
          >
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              placeholder="Filter by keyword or SKU..."
              aria-label="Filter catalogue"
              className="w-full rounded-full border border-[#DCE7F7] bg-white py-2.5 pl-10 pr-20 text-sm text-[#0F172A] focus:border-[#0066FF] focus:outline-none"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-[#0066FF] px-3.5 py-1 text-xs font-bold text-white"
            >
              Go
            </button>
          </form>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-32 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
            {filterSidebarContent}
          </div>
        </aside>

        {/* Main Catalogue Grid */}
        <div className="lg:col-span-9">
          {/* Toolbar */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE7F7] bg-[#F4F8FF] px-3.5 py-1.5 text-xs font-bold text-[#0066FF] lg:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
              </button>

              {q && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF3FF] px-3 py-1 text-xs font-semibold text-[#0066FF]">
                  &ldquo;{q}&rdquo;
                  <button type="button" onClick={() => updateFilter({ q: null })} aria-label="Remove search filter">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
              {selectedCategory && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF3FF] px-3 py-1 text-xs font-semibold text-[#0066FF]">
                  Category: {selectedCategory}
                  <button type="button" onClick={() => updateFilter({ category: null })} aria-label="Remove category filter">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
              {selectedBrand && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF3FF] px-3 py-1 text-xs font-semibold text-[#0066FF]">
                  Brand: {selectedBrand}
                  <button type="button" onClick={() => updateFilter({ brand: null })} aria-label="Remove brand filter">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
              {(minPrice || maxPrice) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF3FF] px-3 py-1 text-xs font-semibold text-[#0066FF]">
                  {minPrice ? formatInr(Number(minPrice)) : '₹0'} –{' '}
                  {maxPrice ? formatInr(Number(maxPrice)) : 'Any'}
                  <button
                    type="button"
                    onClick={() => updateFilter({ minPrice: null, maxPrice: null })}
                    aria-label="Remove price filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="sort-select" className="text-xs font-semibold text-[#64748B]">
                Sort:
              </label>
              <select
                id="sort-select"
                value={sort}
                onChange={(e) => updateFilter({ sort: e.target.value })}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FBFF] px-3 py-1.5 text-xs font-bold text-[#0F172A] focus:border-[#0066FF] focus:outline-none"
              >
                <option value="featured">Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating">Customer Rating</option>
                <option value="newest">Newest Arrivals</option>
                <option value="discount">Highest Discount</option>
              </select>
            </div>
          </div>

          {/* Product Grid */}
          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <ProductCardSkeleton key={idx} />
              ))}
            </div>
          ) : data && data.items.length > 0 ? (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data.items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {/* Pagination */}
              {data.pagination.totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={data.pagination.page <= 1}
                    onClick={() => updateFilter({ page: String(data.pagination.page - 1) })}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] disabled:opacity-40 hover:border-[#0066FF]"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  {Array.from({ length: data.pagination.totalPages }).map((_, idx) => {
                    const pNum = idx + 1;
                    return (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => updateFilter({ page: String(pNum) })}
                        className={`h-10 min-w-10 rounded-full px-3 text-xs font-bold transition-colors ${
                          data.pagination.page === pNum
                            ? 'bg-[#0066FF] text-white shadow-sm'
                            : 'border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#0066FF]'
                        }`}
                      >
                        {pNum}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={data.pagination.page >= data.pagination.totalPages}
                    onClick={() => updateFilter({ page: String(data.pagination.page + 1) })}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] disabled:opacity-40 hover:border-[#0066FF]"
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-3xl border border-[#E2E8F0] bg-[#F8FBFF] p-12 text-center">
              <p className="font-display text-lg font-bold text-[#0F172A]">
                No matching products found
              </p>
              <p className="mt-1 text-sm text-[#64748B]">
                Try clearing some filters or searching a broader term like &ldquo;Drone&rdquo; or &ldquo;RC&rdquo;.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-5 rounded-full bg-[#0066FF] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#0052D4]"
              >
                Reset All Filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      <AnimatePresence>
        {mobileFiltersOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileFiltersOpen(false)}
              className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              className="fixed inset-y-0 left-0 z-50 w-80 max-w-[85vw] overflow-y-auto bg-white p-6 shadow-2xl lg:hidden"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="font-display text-base font-extrabold">Filter Gear</span>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                  className="rounded-lg p-1.5 text-[#64748B]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {filterSidebarContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
