import {
  AlertTriangle,
  BarChart3,
  Download,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  Package,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import {
  apiRequest,
  type CategoryDto,
  type OrderDto,
  type PromoBannerDto,
} from '../lib/api';
import { formatInr, formatShortDate } from '../lib/format';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'coupons'
  | 'banners'
  | 'reports';

interface OverviewResponse {
  stats: {
    totalRevenueInr: number;
    totalOrders: number;
    avgOrderValueInr: number;
    totalCustomers: number;
    totalProducts: number;
    lowStockCount: number;
    newsletterCount: number;
  };
  statusCounts: Record<string, number>;
  lowStockProducts: Array<{
    id: number;
    name: string;
    sku: string;
    quantity: number;
    lowStockThreshold: number;
  }>;
  categoryRevenue: Array<{ category: string; revenueInr: number }>;
  revenueSeries: Array<{ date: string; revenueInr: number; orders: number }>;
  recentOrders: OrderDto[];
}

interface AdminProductRow {
  id: number;
  sku: string;
  name: string;
  slug: string;
  priceInr: number;
  mrpInr: number;
  categoryName: string;
  brandName: string;
  stockQty: number;
  lowStockThreshold: number;
  isActive: boolean;
  isBestseller: boolean;
  isTrending: boolean;
  images: Array<{ url: string }>;
}

interface AdminCustomerRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  isActive: boolean;
  createdAt: string;
  orderCount: number;
  totalSpentInr: number;
}

interface AdminCouponRow {
  id: number;
  code: string;
  description: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderInr: number;
  usedCount: number;
  isActive: boolean;
}

export function AdminPage() {
  const { user, authLoading, notify } = useStore();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [productsList, setProductsList] = useState<AdminProductRow[]>([]);
  const [categoriesList, setCategoriesList] = useState<CategoryDto[]>([]);
  const [brandsList, setBrandsList] = useState<Array<{ id: number; name: string }>>([]);
  const [ordersList, setOrdersList] = useState<OrderDto[]>([]);
  const [customersList, setCustomersList] = useState<AdminCustomerRow[]>([]);
  const [couponsList, setCouponsList] = useState<AdminCouponRow[]>([]);
  const [bannersList, setBannersList] = useState<PromoBannerDto[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Product Form
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [npName, setNpName] = useState('');
  const [npSku, setNpSku] = useState('');
  const [npPrice, setNpPrice] = useState('9999');
  const [npMrp, setNpMrp] = useState('12999');
  const [npStock, setNpStock] = useState('15');
  const [npCatId, setNpCatId] = useState('');
  const [npBrandId, setNpBrandId] = useState('');
  const [npImage, setNpImage] = useState('/images/products/drone-mini-4-pro.jpg');
  const [npDesc, setNpDesc] = useState('');

  // Create Category Form
  const [newCatName, setNewCatName] = useState('');
  const [newCatSlug, setNewCatSlug] = useState('');

  // Create Coupon Form
  const [ncCode, setNcCode] = useState('');
  const [ncDesc, setNcDesc] = useState('');
  const [ncType, setNcType] = useState<'percent' | 'flat'>('percent');
  const [ncVal, setNcVal] = useState('15');
  const [ncMin, setNcMin] = useState('2000');

  // Create Banner Form
  const [nbTitle, setNbTitle] = useState('');
  const [nbSubtitle, setNbSubtitle] = useState('');
  const [nbPlacement, setNbPlacement] = useState<'hero' | 'featured_collection' | 'special_offer'>('special_offer');
  const [nbImage, setNbImage] = useState('/images/products/drone-mavic-4-pro.jpg');

  async function refreshAllAdminData() {
    setLoading(true);
    try {
      const [ov, pr, ords, cust, cpn, ban] = await Promise.all([
        apiRequest<OverviewResponse>('/api/admin/overview'),
        apiRequest<{
          products: AdminProductRow[];
          categories: CategoryDto[];
          brands: Array<{ id: number; name: string }>;
        }>('/api/admin/products'),
        apiRequest<{ orders: OrderDto[] }>('/api/admin/orders'),
        apiRequest<{ customers: AdminCustomerRow[] }>('/api/admin/customers'),
        apiRequest<{ coupons: AdminCouponRow[] }>('/api/admin/coupons'),
        apiRequest<{ banners: PromoBannerDto[] }>('/api/admin/banners'),
      ]);
      setOverview(ov);
      setProductsList(pr.products);
      setCategoriesList(pr.categories);
      setBrandsList(pr.brands);
      if (!npCatId && pr.categories[0]) setNpCatId(String(pr.categories[0].id));
      if (!npBrandId && pr.brands[0]) setNpBrandId(String(pr.brands[0].id));
      setOrdersList(ords.orders);
      setCustomersList(cust.customers);
      setCouponsList(cpn.coupons);
      setBannersList(ban.banners);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Admin load failed', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user?.role === 'admin') {
      void refreshAllAdminData();
    }
  }, [user]);

  if (authLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="h-48 animate-pulse rounded-3xl bg-[#EBF3FF]" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-extrabold text-[#EF4444]">
          403 — Administrator Access Required
        </h1>
        <p className="mt-2 text-sm text-[#475569]">
          Your signed-in account ({user.email}) is a customer account and cannot access admin routes.
        </p>
      </div>
    );
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    try {
      const slug = npName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      await apiRequest('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          sku: npSku,
          name: npName,
          slug: `${slug}-${Date.now().toString().slice(-4)}`,
          shortDescription: npDesc || `${npName} — BRO TECH demonstration inventory`,
          description: npDesc || `${npName} — BRO TECH demonstration inventory`,
          categoryId: Number(npCatId),
          brandId: Number(npBrandId),
          priceInr: Number(npPrice),
          mrpInr: Number(npMrp),
          stockQty: Number(npStock),
          imageUrl: npImage,
          badge: 'New',
          isNewArrival: true,
          isDemo: true,
        }),
      });
      setShowNewProduct(false);
      setNpName('');
      setNpSku('');
      setNpDesc('');
      notify('Product added to catalog!', 'success');
      await refreshAllAdminData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create product', 'error');
    }
  }

  async function handleStockDelta(productId: number, nextQty: number) {
    try {
      await apiRequest(`/api/admin/inventory/${productId}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity: Math.max(0, nextQty) }),
      });
      setProductsList((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, stockQty: Math.max(0, nextQty) } : p)),
      );
      notify('Inventory updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Inventory update failed', 'error');
    }
  }

  async function handleOrderStatusChange(orderId: number, status: string) {
    try {
      await apiRequest(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setOrdersList((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status } : o)),
      );
      notify(`Order updated to ${status.replace(/_/g, ' ')}.`, 'success');
      void refreshAllAdminData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Order update failed', 'error');
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: newCatName,
          slug:
            newCatSlug ||
            newCatName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        }),
      });
      setNewCatName('');
      setNewCatSlug('');
      notify('Category created.', 'success');
      await refreshAllAdminData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed', 'error');
    }
  }

  async function handleCreateCoupon(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: ncCode.toUpperCase(),
          description: ncDesc,
          discountType: ncType,
          discountValue: Number(ncVal),
          minOrderInr: Number(ncMin),
        }),
      });
      setNcCode('');
      setNcDesc('');
      notify('Coupon created.', 'success');
      await refreshAllAdminData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create coupon', 'error');
    }
  }

  async function handleCreateBanner(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/banners', {
        method: 'POST',
        body: JSON.stringify({
          title: nbTitle,
          subtitle: nbSubtitle,
          placement: nbPlacement,
          imageUrl: nbImage,
          ctaLabel: 'Explore',
          ctaLink: '/catalogue',
        }),
      });
      setNbTitle('');
      setNbSubtitle('');
      notify('Promotional banner added.', 'success');
      await refreshAllAdminData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add banner', 'error');
    }
  }

  const maxCatRev = Math.max(
    1,
    ...(overview?.categoryRevenue ?? []).map((c) => c.revenueInr),
  );
  const maxSeriesRev = Math.max(
    1,
    ...(overview?.revenueSeries ?? []).map((s) => s.revenueInr),
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex flex-col justify-between gap-4 rounded-3xl border border-[#DCE7F7] bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#0052D4] p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#38BDF8]">
            Protected Command Center
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
            BRO TECH Admin Suite
          </h1>
          <p className="mt-1 text-xs text-slate-300">
            Jaleswar Retail &amp; Wholesale Operations • Neon PostgreSQL Live State
          </p>
        </div>
        <a
          href="/api/admin/reports/orders.csv"
          className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-bold text-[#0F172A] shadow-md hover:bg-[#EBF3FF]"
        >
          <Download className="h-4 w-4 text-[#0066FF]" /> Export Orders CSV
        </a>
      </div>

      {/* Navigation */}
      <div className="flex flex-wrap gap-2 pb-6">
        {[
          { id: 'overview', label: 'Analytics Overview', icon: LayoutDashboard },
          { id: 'products', label: 'Products & Inventory', icon: Package },
          { id: 'categories', label: 'Categories', icon: FolderTree },
          { id: 'orders', label: 'Orders', icon: ShoppingBag },
          { id: 'customers', label: 'Customers', icon: Users },
          { id: 'coupons', label: 'Coupons', icon: Tag },
          { id: 'banners', label: 'Promo Banners', icon: ImageIcon },
          { id: 'reports', label: 'Reports', icon: BarChart3 },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as AdminTab)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all ${
                active
                  ? 'bg-[#0066FF] text-white shadow-md shadow-[#0066FF]/20'
                  : 'border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#0066FF]/40'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {item.label}
            </button>
          );
        })}
      </div>

      {loading && !overview ? (
        <div className="h-64 animate-pulse rounded-3xl bg-[#F4F8FF]" />
      ) : (
        <>
          {/* OVERVIEW & CHARTS */}
          {tab === 'overview' && overview && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="rounded-2xl border border-[#DCE7F7] bg-white p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase text-[#64748B]">Gross Revenue</p>
                  <p className="mt-2 font-display text-2xl font-extrabold text-[#0066FF] sm:text-3xl">
                    {formatInr(overview.stats.totalRevenueInr)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DCE7F7] bg-white p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase text-[#64748B]">Total Orders</p>
                  <p className="mt-2 font-display text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
                    {overview.stats.totalOrders}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DCE7F7] bg-white p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase text-[#64748B]">Avg Order Value</p>
                  <p className="mt-2 font-display text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
                    {formatInr(overview.stats.avgOrderValueInr)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DCE7F7] bg-white p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase text-[#64748B]">Customers / Alerts</p>
                  <p className="mt-2 font-display text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
                    {overview.stats.totalCustomers}{' '}
                    <span className="text-sm font-bold text-[#F59E0B]">
                      ({overview.stats.lowStockCount} low stock)
                    </span>
                  </p>
                </div>
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Revenue Timeline Bar Chart */}
                <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
                  <h2 className="font-display text-base font-extrabold text-[#0F172A]">
                    Revenue Analytics Timeline
                  </h2>
                  <div className="mt-6 flex h-52 items-end gap-3 border-b border-[#F1F5F9] pb-2">
                    {overview.revenueSeries.length === 0 ? (
                      <p className="m-auto text-xs text-[#64748B]">No non-cancelled order data yet.</p>
                    ) : (
                      overview.revenueSeries.map((pt) => {
                        const heightPct = Math.max(12, Math.round((pt.revenueInr / maxSeriesRev) * 100));
                        return (
                          <div
                            key={pt.date}
                            className="group flex flex-1 flex-col items-center justify-end gap-2 h-full"
                          >
                            <span className="text-[10px] font-bold text-[#0066FF] opacity-80 group-hover:opacity-100">
                              {formatInr(pt.revenueInr)}
                            </span>
                            <div
                              className="w-full max-w-[52px] rounded-t-xl bg-gradient-to-t from-[#0066FF] to-[#38BDF8] transition-all group-hover:opacity-90"
                              style={{ height: `${heightPct}%` }}
                            />
                            <span className="text-[10px] font-medium text-[#64748B]">
                              {pt.date.slice(5)}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Category Revenue Breakdown */}
                <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5 space-y-4">
                  <h2 className="font-display text-base font-extrabold text-[#0F172A]">
                    Revenue by Department
                  </h2>
                  <div className="space-y-3">
                    {overview.categoryRevenue.map((cr) => {
                      const pct = Math.max(8, Math.round((cr.revenueInr / maxCatRev) * 100));
                      return (
                        <div key={cr.category}>
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="text-[#334155]">{cr.category}</span>
                            <span className="font-bold text-[#0F172A]">
                              {formatInr(cr.revenueInr)}
                            </span>
                          </div>
                          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                            <div
                              className="h-full rounded-full bg-[#0066FF]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Low Stock Alerts */}
              {overview.lowStockProducts.length > 0 && (
                <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-5">
                  <h3 className="flex items-center gap-2 font-display text-sm font-extrabold text-[#B45309]">
                    <AlertTriangle className="h-4 w-4" /> Low Stock Threshold Warnings
                  </h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {overview.lowStockProducts.map((item) => (
                      <span
                        key={item.id}
                        className="rounded-full border border-[#FCD34D] bg-white px-3 py-1 text-xs font-semibold text-[#92400E]"
                      >
                        {item.name} ({item.quantity} left)
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PRODUCTS & INVENTORY */}
          {tab === 'products' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-extrabold text-[#0F172A]">
                  Products &amp; Live Stock ({productsList.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setShowNewProduct((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0066FF] px-5 py-2.5 text-xs font-bold text-white"
                >
                  <Plus className="h-4 w-4" /> Add Product
                </button>
              </div>

              {showNewProduct && (
                <form
                  onSubmit={handleCreateProduct}
                  className="grid grid-cols-1 gap-3 rounded-3xl border border-[#DCE7F7] bg-[#F8FBFF] p-6 sm:grid-cols-3"
                >
                  <input
                    required
                    placeholder="Product Name"
                    value={npName}
                    onChange={(e) => setNpName(e.target.value)}
                    className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs sm:col-span-2"
                  />
                  <input
                    required
                    placeholder="SKU (e.g. BT-DRN-99)"
                    value={npSku}
                    onChange={(e) => setNpSku(e.target.value)}
                    className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                  />
                  <select
                    value={npCatId}
                    onChange={(e) => setNpCatId(e.target.value)}
                    className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                  >
                    {categoriesList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={npBrandId}
                    onChange={(e) => setNpBrandId(e.target.value)}
                    className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                  >
                    {brandsList.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    type="number"
                    placeholder="Stock Qty"
                    value={npStock}
                    onChange={(e) => setNpStock(e.target.value)}
                    className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Selling Price ₹"
                    value={npPrice}
                    onChange={(e) => setNpPrice(e.target.value)}
                    className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    required
                    type="number"
                    placeholder="MRP ₹"
                    value={npMrp}
                    onChange={(e) => setNpMrp(e.target.value)}
                    className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    required
                    placeholder="Image URL (/images/products/...)"
                    value={npImage}
                    onChange={(e) => setNpImage(e.target.value)}
                    className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                  />
                  <textarea
                    placeholder="Product description"
                    value={npDesc}
                    onChange={(e) => setNpDesc(e.target.value)}
                    className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs sm:col-span-3"
                  />
                  <button
                    type="submit"
                    className="rounded-full bg-[#0066FF] py-2.5 text-xs font-bold text-white sm:col-span-3"
                  >
                    Create Demonstration Product
                  </button>
                </form>
              )}

              <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FBFF] text-[#64748B]">
                    <tr>
                      <th className="px-4 py-3 font-bold">Product</th>
                      <th className="px-4 py-3 font-bold">Category</th>
                      <th className="px-4 py-3 font-bold">Price</th>
                      <th className="px-4 py-3 font-bold">Inventory Stock</th>
                      <th className="px-4 py-3 font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {productsList.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F8FBFF]">
                        <td className="px-4 py-3">
                          <p className="font-bold text-[#0F172A]">{p.name}</p>
                          <p className="font-mono text-[10px] text-[#64748B]">{p.sku}</p>
                        </td>
                        <td className="px-4 py-3 text-[#475569]">{p.categoryName}</td>
                        <td className="px-4 py-3 font-bold text-[#0F172A]">
                          {formatInr(p.priceInr)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleStockDelta(p.id, p.stockQty - 1)}
                              className="h-6 w-6 rounded-md border border-[#E2E8F0] font-bold hover:border-[#0066FF]"
                            >
                              -
                            </button>
                            <span className="min-w-7 text-center font-bold">{p.stockQty}</span>
                            <button
                              type="button"
                              onClick={() => void handleStockDelta(p.id, p.stockQty + 1)}
                              className="h-6 w-6 rounded-md border border-[#E2E8F0] font-bold hover:border-[#0066FF]"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              p.isActive
                                ? 'bg-[#ECFDF5] text-[#10B981]'
                                : 'bg-[#F1F5F9] text-[#64748B]'
                            }`}
                          >
                            {p.isActive ? 'Active' : 'Archived'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CATEGORIES */}
          {tab === 'categories' && (
            <div className="space-y-5">
              <form
                onSubmit={handleCreateCategory}
                className="flex flex-wrap gap-3 rounded-2xl border border-[#DCE7F7] bg-[#F8FBFF] p-5"
              >
                <input
                  required
                  placeholder="New Category Name"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-4 py-2 text-xs flex-1"
                />
                <input
                  placeholder="slug (optional)"
                  value={newCatSlug}
                  onChange={(e) => setNewCatSlug(e.target.value)}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-4 py-2 text-xs flex-1"
                />
                <button
                  type="submit"
                  className="rounded-full bg-[#0066FF] px-6 py-2 text-xs font-bold text-white"
                >
                  Add Category
                </button>
              </form>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {categoriesList.map((cat) => (
                  <div
                    key={cat.id}
                    className="rounded-2xl border border-[#E2E8F0] bg-white p-4 flex items-center justify-between"
                  >
                    <div>
                      <p className="font-bold text-[#0F172A]">{cat.name}</p>
                      <p className="font-mono text-[11px] text-[#64748B]">/{cat.slug}</p>
                    </div>
                    <span className="rounded-full bg-[#EBF3FF] px-2.5 py-0.5 text-[11px] font-bold text-[#0066FF]">
                      Active
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ORDERS PROCESSING */}
          {tab === 'orders' && (
            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FBFF] text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3 font-bold">Order</th>
                    <th className="px-4 py-3 font-bold">Customer</th>
                    <th className="px-4 py-3 font-bold">City / State</th>
                    <th className="px-4 py-3 font-bold">Total</th>
                    <th className="px-4 py-3 font-bold">Process Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {ordersList.map((o) => (
                    <tr key={o.id} className="hover:bg-[#F8FBFF]">
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-[#0066FF]">{o.orderNumber}</p>
                        <p className="text-[11px] text-[#64748B]">{formatShortDate(o.createdAt)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#0F172A]">{o.customerName}</p>
                        <p className="text-[11px] text-[#64748B]">{o.customerEmail}</p>
                      </td>
                      <td className="px-4 py-3 text-[#475569]">
                        {o.shippingAddress.city}, {o.shippingAddress.state}
                      </td>
                      <td className="px-4 py-3 font-bold text-[#0F172A]">
                        {formatInr(o.totalInr)}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={o.status}
                          onChange={(e) => void handleOrderStatusChange(o.id, e.target.value)}
                          className="rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] px-3 py-1.5 text-xs font-bold text-[#0F172A]"
                        >
                          <option value="placed">Placed</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="packed">Packed</option>
                          <option value="shipped">Shipped</option>
                          <option value="out_for_delivery">Out for Delivery</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* CUSTOMERS */}
          {tab === 'customers' && (
            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FBFF] text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3 font-bold">User</th>
                    <th className="px-4 py-3 font-bold">Role</th>
                    <th className="px-4 py-3 font-bold">Orders</th>
                    <th className="px-4 py-3 font-bold">Total Spend</th>
                    <th className="px-4 py-3 font-bold">Account Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {customersList.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#0F172A]">{u.name}</p>
                        <p className="text-[11px] text-[#64748B]">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 uppercase font-bold">{u.role}</td>
                      <td className="px-4 py-3 font-semibold">{u.orderCount}</td>
                      <td className="px-4 py-3 font-bold text-[#0066FF]">
                        {formatInr(u.totalSpentInr)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            u.isActive
                              ? 'bg-[#ECFDF5] text-[#10B981]'
                              : 'bg-[#FEF2F2] text-[#EF4444]'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* COUPONS */}
          {tab === 'coupons' && (
            <div className="space-y-5">
              <form
                onSubmit={handleCreateCoupon}
                className="grid grid-cols-1 gap-3 rounded-2xl border border-[#DCE7F7] bg-[#F8FBFF] p-5 sm:grid-cols-5"
              >
                <input
                  required
                  placeholder="CODE (e.g. ULTRA15)"
                  value={ncCode}
                  onChange={(e) => setNcCode(e.target.value)}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs uppercase"
                />
                <input
                  required
                  placeholder="Description"
                  value={ncDesc}
                  onChange={(e) => setNcDesc(e.target.value)}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs sm:col-span-2"
                />
                <select
                  value={ncType}
                  onChange={(e) => setNcType(e.target.value as 'percent' | 'flat')}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                >
                  <option value="percent">Percent (%)</option>
                  <option value="flat">Flat (₹)</option>
                </select>
                <div className="flex gap-2">
                  <input
                    required
                    type="number"
                    placeholder="Value"
                    value={ncVal}
                    onChange={(e) => setNcVal(e.target.value)}
                    className="w-20 rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Min ₹"
                    value={ncMin}
                    onChange={(e) => setNcMin(e.target.value)}
                    className="w-24 rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-full bg-[#0066FF] py-2 text-xs font-bold text-white sm:col-span-5"
                >
                  Create Coupon
                </button>
              </form>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {couponsList.map((c) => (
                  <div key={c.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-base font-extrabold text-[#0066FF]">
                        {c.code}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          apiRequest(`/api/admin/coupons/${c.id}`, { method: 'DELETE' }).then(() =>
                            refreshAllAdminData(),
                          )
                        }
                        aria-label="Delete coupon"
                        className="text-[#94A3B8] hover:text-[#EF4444]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-[#475569]">{c.description}</p>
                    <p className="mt-3 text-[11px] font-semibold text-[#64748B]">
                      Used {c.usedCount} times • Min Order {formatInr(c.minOrderInr)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PROMO BANNERS */}
          {tab === 'banners' && (
            <div className="space-y-5">
              <form
                onSubmit={handleCreateBanner}
                className="grid grid-cols-1 gap-3 rounded-2xl border border-[#DCE7F7] bg-[#F8FBFF] p-5 sm:grid-cols-4"
              >
                <input
                  required
                  placeholder="Banner Headline"
                  value={nbTitle}
                  onChange={(e) => setNbTitle(e.target.value)}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                />
                <input
                  required
                  placeholder="Subtitle"
                  value={nbSubtitle}
                  onChange={(e) => setNbSubtitle(e.target.value)}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                />
                <select
                  value={nbPlacement}
                  onChange={(e) => setNbPlacement(e.target.value as typeof nbPlacement)}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                >
                  <option value="hero">Hero Carousel</option>
                  <option value="featured_collection">Featured Collection</option>
                  <option value="special_offer">Special Offer Banner</option>
                </select>
                <input
                  required
                  placeholder="Image URL"
                  value={nbImage}
                  onChange={(e) => setNbImage(e.target.value)}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-full bg-[#0066FF] py-2 text-xs font-bold text-white sm:col-span-4"
                >
                  Add Promotional Banner
                </button>
              </form>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {bannersList.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4"
                  >
                    <img
                      src={b.imageUrl}
                      alt={b.title}
                      className="h-16 w-24 rounded-xl object-cover bg-[#F6F9FE]"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="rounded-full bg-[#EBF3FF] px-2 py-0.5 text-[10px] font-bold uppercase text-[#0066FF]">
                        {b.placement.replace('_', ' ')}
                      </span>
                      <p className="mt-1 truncate text-sm font-bold text-[#0F172A]">{b.title}</p>
                      <p className="truncate text-xs text-[#64748B]">{b.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        apiRequest(`/api/admin/banners/${b.id}`, { method: 'DELETE' }).then(() =>
                          refreshAllAdminData(),
                        )
                      }
                      aria-label="Delete banner"
                      className="text-[#94A3B8] hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* REPORTS */}
          {tab === 'reports' && overview && (
            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-8 space-y-6">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#0F172A]">
                  Financial &amp; Operational Reports
                </h2>
                <p className="mt-1 text-sm text-[#64748B]">
                  Live GST-inclusive sales summary exported directly from Neon PostgreSQL.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl bg-[#F8FBFF] p-5 border border-[#DCE7F7]">
                  <p className="text-xs font-bold uppercase text-[#64748B]">Newsletter Subscribers</p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-[#0F172A]">
                    {overview.stats.newsletterCount}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F8FBFF] p-5 border border-[#DCE7F7]">
                  <p className="text-xs font-bold uppercase text-[#64748B]">Catalog Products</p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-[#0F172A]">
                    {overview.stats.totalProducts}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F8FBFF] p-5 border border-[#DCE7F7]">
                  <p className="text-xs font-bold uppercase text-[#64748B]">Downloadable Report</p>
                  <a
                    href="/api/admin/reports/orders.csv"
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#0066FF] px-4 py-2 text-xs font-bold text-white"
                  >
                    <Download className="h-3.5 w-3.5" /> Orders &amp; GST CSV
                  </a>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
