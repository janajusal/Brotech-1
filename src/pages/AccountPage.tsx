import {
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { apiRequest, type AddressDto, type OrderDto } from '../lib/api';
import { formatInr, formatShortDate } from '../lib/format';

interface WishlistItemDto {
  wishlistId: number;
  productId: number;
  name: string;
  slug: string;
  priceInr: number;
  mrpInr: number;
  primaryImage: string;
  stockQty: number;
}

export function AccountPage() {
  const { user, authLoading, signOut, addToCart, toggleWishlist, recentlyViewed, notify } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = (searchParams.get('tab') ?? 'overview') as
    | 'overview'
    | 'orders'
    | 'wishlist'
    | 'addresses';

  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItemDto[]>([]);
  const [addresses, setAddresses] = useState<AddressDto[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // New Address Form
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrName, setAddrName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('Odisha');
  const [addrPin, setAddrPin] = useState('');

  async function loadAccountData() {
    setLoadingData(true);
    try {
      const [ordRes, wishRes, addrRes] = await Promise.all([
        apiRequest<{ orders: OrderDto[] }>('/api/account/orders'),
        apiRequest<{ items: WishlistItemDto[] }>('/api/wishlist'),
        apiRequest<{ addresses: AddressDto[] }>('/api/account/addresses'),
      ]);
      setOrders(ordRes.orders);
      setWishlist(wishRes.items);
      setAddresses(addrRes.addresses);
    } catch {
      // Handled gracefully
    } finally {
      setLoadingData(false);
    }
  }

  useEffect(() => {
    if (user) {
      setAddrName(user.name);
      setAddrPhone(user.phone || '');
      void loadAccountData();
    }
  }, [user]);

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-14">
        <div className="h-48 animate-pulse rounded-3xl bg-[#EBF3FF]" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiRequest<{ address: AddressDto }>('/api/account/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: addrLabel,
          fullName: addrName,
          phone: addrPhone,
          line1: addrLine1,
          city: addrCity,
          state: addrState,
          postalCode: addrPin,
          isDefault: addresses.length === 0,
        }),
      });
      setAddresses((prev) => [res.address, ...prev]);
      setShowAddrForm(false);
      setAddrLine1('');
      setAddrCity('');
      setAddrPin('');
      notify('Address saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save address', 'error');
    }
  }

  async function handleDeleteAddress(id: number) {
    try {
      await apiRequest(`/api/account/addresses/${id}`, { method: 'DELETE' });
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      notify('Address deleted.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete', 'error');
    }
  }

  async function handleSetDefaultAddress(id: number) {
    try {
      await apiRequest(`/api/account/addresses/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isDefault: true }),
      });
      setAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a.id === id })));
      notify('Default address updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update', 'error');
    }
  }

  const totalSpent = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.totalInr, 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Header Profile Card */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[#DCE7F7] bg-gradient-to-r from-[#F4F8FF] via-white to-[#EBF3FF] p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0066FF] text-white shadow-lg shadow-[#0066FF]/25">
            <UserIcon className="h-8 w-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold text-[#0F172A]">
                {user.name}
              </h1>
              {user.role === 'admin' && (
                <span className="rounded-full bg-[#0F172A] px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                  Admin
                </span>
              )}
            </div>
            <p className="text-xs text-[#475569]">
              {user.email} {user.phone ? `• ${user.phone}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user.role === 'admin' && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0066FF] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#0052D4]"
            >
              <ShieldCheck className="h-4 w-4" /> Open Admin Dashboard
            </Link>
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-5 py-2.5 text-xs font-bold text-[#334155] hover:border-[#EF4444] hover:text-[#EF4444]"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { id: 'overview', label: 'Overview', icon: UserIcon },
          { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
          { id: 'wishlist', label: `Wishlist (${wishlist.length})`, icon: Heart },
          { id: 'addresses', label: `Addresses (${addresses.length})`, icon: MapPin },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSearchParams({ tab: tab.id })}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold transition-all ${
                active
                  ? 'bg-[#0066FF] text-white shadow-md shadow-[#0066FF]/20'
                  : 'border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0066FF]/40'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {tab.label}
            </button>
          );
        })}
      </div>

      <div className="mt-8">
        {activeTab === 'overview' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
                <p className="text-xs font-bold uppercase text-[#64748B]">Total Orders</p>
                <p className="mt-2 font-display text-3xl font-extrabold text-[#0F172A]">
                  {orders.length}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
                <p className="text-xs font-bold uppercase text-[#64748B]">Total Order Value</p>
                <p className="mt-2 font-display text-3xl font-extrabold text-[#0066FF]">
                  {formatInr(totalSpent)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
                <p className="text-xs font-bold uppercase text-[#64748B]">Saved Wishlist Items</p>
                <p className="mt-2 font-display text-3xl font-extrabold text-[#0F172A]">
                  {wishlist.length}
                </p>
              </div>
            </div>

            {recentlyViewed.length > 0 && (
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#0F172A]">
                  Recently Viewed Gear
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {recentlyViewed.slice(0, 4).map((p) => (
                    <Link
                      key={p.id}
                      to={`/product/${p.slug}`}
                      className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3 hover:border-[#0066FF]"
                    >
                      <img
                        src={p.primaryImage}
                        alt={p.name}
                        className="h-14 w-14 rounded-xl object-cover bg-[#F6F9FE]"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#0F172A]">{p.name}</p>
                        <p className="text-xs font-extrabold text-[#0066FF]">
                          {formatInr(p.priceInr)}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="space-y-4">
            {loadingData ? (
              <div className="h-32 animate-pulse rounded-2xl bg-[#F4F8FF]" />
            ) : orders.length === 0 ? (
              <div className="rounded-3xl border border-[#E2E8F0] bg-[#F8FBFF] p-10 text-center">
                <p className="font-display text-lg font-bold">No orders yet</p>
                <Link
                  to="/catalogue"
                  className="mt-4 inline-block rounded-full bg-[#0066FF] px-6 py-2.5 text-xs font-bold text-white"
                >
                  Start Shopping
                </Link>
              </div>
            ) : (
              orders.map((o) => (
                <div
                  key={o.id}
                  className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-4">
                    <div>
                      <p className="font-mono text-base font-extrabold text-[#0066FF]">
                        {o.orderNumber}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        Placed {formatShortDate(o.createdAt)} • Total{' '}
                        <strong className="text-[#0F172A]">{formatInr(o.totalInr)}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-[#EBF3FF] px-3 py-1 text-xs font-bold uppercase text-[#0066FF]">
                        {o.status.replace(/_/g, ' ')}
                      </span>
                      <Link
                        to={`/track-order?orderNumber=${encodeURIComponent(o.orderNumber)}`}
                        className="rounded-full border border-[#DCE7F7] bg-[#F8FBFF] px-4 py-1.5 text-xs font-bold text-[#0F172A] hover:border-[#0066FF]"
                      >
                        Track Live
                      </Link>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {(o.items ?? []).map((item) => (
                      <div key={item.id} className="flex items-center gap-3 text-xs">
                        {item.productImage && (
                          <img
                            src={item.productImage}
                            alt={item.productName}
                            className="h-12 w-12 rounded-xl border border-[#E2E8F0] object-cover"
                          />
                        )}
                        <div>
                          <p className="font-bold text-[#0F172A]">{item.productName}</p>
                          <p className="text-[#64748B]">
                            Qty {item.quantity} × {formatInr(item.unitPriceInr)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'wishlist' && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {wishlist.length === 0 ? (
              <div className="col-span-full rounded-3xl border border-[#E2E8F0] bg-[#F8FBFF] p-10 text-center">
                <p className="font-display text-lg font-bold">Your wishlist is empty</p>
                <Link
                  to="/catalogue"
                  className="mt-4 inline-block rounded-full bg-[#0066FF] px-6 py-2.5 text-xs font-bold text-white"
                >
                  Discover Tech
                </Link>
              </div>
            ) : (
              wishlist.map((w) => (
                <div
                  key={w.wishlistId}
                  className="flex flex-col rounded-2xl border border-[#E2E8F0] bg-white p-4"
                >
                  <Link to={`/product/${w.slug}`} className="aspect-[4/3] overflow-hidden rounded-xl bg-[#F6F9FE]">
                    <img src={w.primaryImage} alt={w.name} className="h-full w-full object-cover" />
                  </Link>
                  <Link
                    to={`/product/${w.slug}`}
                    className="mt-3 line-clamp-2 text-sm font-bold text-[#0F172A] hover:text-[#0066FF]"
                  >
                    {w.name}
                  </Link>
                  <p className="mt-1 font-display text-base font-extrabold text-[#0066FF]">
                    {formatInr(w.priceInr)}
                  </p>
                  <div className="mt-auto flex gap-2 pt-4">
                    <button
                      type="button"
                      disabled={w.stockQty <= 0}
                      onClick={() => void addToCart(w.productId, 'default', 1)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#0066FF] py-2 text-xs font-bold text-white hover:bg-[#0052D4] disabled:opacity-40"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" /> Add to Bag
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void toggleWishlist(w.productId).then(() => loadAccountData());
                      }}
                      aria-label="Remove from wishlist"
                      className="rounded-full border border-[#E2E8F0] p-2 text-[#EF4444] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'addresses' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold text-[#0F172A]">
                Saved Shipping Addresses
              </h2>
              <button
                type="button"
                onClick={() => setShowAddrForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0066FF] px-4 py-2 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Add Address
              </button>
            </div>

            {showAddrForm && (
              <form
                onSubmit={handleAddAddress}
                className="grid grid-cols-1 gap-3 rounded-2xl border border-[#DCE7F7] bg-[#F8FBFF] p-5 sm:grid-cols-3"
              >
                <input
                  type="text"
                  required
                  placeholder="Label (Home / Office / Studio)"
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Recipient Full Name"
                  value={addrName}
                  onChange={(e) => setAddrName(e.target.value)}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                />
                <input
                  type="tel"
                  required
                  placeholder="Phone Number"
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Address Line 1"
                  value={addrLine1}
                  onChange={(e) => setAddrLine1(e.target.value)}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs sm:col-span-3"
                />
                <input
                  type="text"
                  required
                  placeholder="City"
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="State"
                  value={addrState}
                  onChange={(e) => setAddrState(e.target.value)}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="PIN Code"
                  value={addrPin}
                  onChange={(e) => setAddrPin(e.target.value)}
                  className="rounded-xl border border-[#DCE7F7] bg-white px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-full bg-[#0066FF] py-2 text-xs font-bold text-white sm:col-span-3"
                >
                  Save Address
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {addresses.map((a) => (
                <div
                  key={a.id}
                  className={`rounded-2xl border p-5 ${
                    a.isDefault ? 'border-[#0066FF] bg-[#F8FBFF]' : 'border-[#E2E8F0] bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-[#EBF3FF] px-2.5 py-0.5 text-[11px] font-bold text-[#0066FF]">
                      {a.label} {a.isDefault ? '• Default' : ''}
                    </span>
                    <div className="flex items-center gap-2">
                      {!a.isDefault && (
                        <button
                          type="button"
                          onClick={() => void handleSetDefaultAddress(a.id)}
                          className="text-xs font-bold text-[#0066FF] hover:underline"
                        >
                          Set Default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteAddress(a.id)}
                        aria-label="Delete address"
                        className="text-[#94A3B8] hover:text-[#EF4444]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 font-bold text-[#0F172A]">{a.fullName}</p>
                  <p className="text-xs text-[#475569]">{a.line1}</p>
                  <p className="text-xs text-[#475569]">
                    {a.city}, {a.state} — {a.postalCode}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#64748B]">{a.phone}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
