import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Tag,
  Truck,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { apiRequest, type AddressDto, type OrderDto } from '../lib/api';
import { formatInr } from '../lib/format';
import { computeOrderTotals } from '../server/pricing';

export function CheckoutPage() {
  const { user, cart, refreshCart, notify } = useStore();

  const [savedAddresses, setSavedAddresses] = useState<AddressDto[]>([]);
  const [customerName, setCustomerName] = useState(user?.name ?? '');
  const [customerEmail, setCustomerEmail] = useState(user?.email ?? '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone ?? '');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Odisha');
  const [postalCode, setPostalCode] = useState('');
  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express'>('standard');
  const [notes, setNotes] = useState('');
  const [saveAddress, setSaveAddress] = useState(true);

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountInr: number;
    description: string;
  } | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);

  const [placingOrder, setPlacingOrder] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<OrderDto | null>(null);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setCustomerEmail((prev) => prev || user.email);
      setCustomerPhone((prev) => prev || user.phone || '');
      apiRequest<{ addresses: AddressDto[] }>('/api/account/addresses')
        .then((res) => {
          setSavedAddresses(res.addresses);
          const def = res.addresses.find((a) => a.isDefault) ?? res.addresses[0];
          if (def) applyAddress(def);
        })
        .catch(() => {});
    }
  }, [user]);

  function applyAddress(addr: AddressDto) {
    setCustomerName(addr.fullName);
    setCustomerPhone(addr.phone);
    setLine1(addr.line1);
    setLine2(addr.line2 || '');
    setLandmark(addr.landmark || '');
    setCity(addr.city);
    setStateName(addr.state);
    setPostalCode(addr.postalCode);
  }

  async function handleApplyCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setCouponBusy(true);
    try {
      const res = await apiRequest<{
        valid: boolean;
        code: string;
        discountInr: number;
        description: string;
      }>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code: couponInput.trim(), subtotalInr: cart.subtotalInr }),
      });
      setAppliedCoupon({
        code: res.code,
        discountInr: res.discountInr,
        description: res.description,
      });
      notify(`Coupon ${res.code} applied! Saved ${formatInr(res.discountInr)}.`, 'success');
    } catch (err) {
      setAppliedCoupon(null);
      notify(err instanceof Error ? err.message : 'Coupon invalid', 'error');
    } finally {
      setCouponBusy(false);
    }
  }

  const totals = computeOrderTotals({
    subtotalInr: cart.subtotalInr,
    discountInr: appliedCoupon?.discountInr ?? 0,
    shippingMethod,
    state: stateName,
  });

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    if (cart.items.length === 0) return;
    setPlacingOrder(true);
    try {
      const res = await apiRequest<{ order: OrderDto }>('/api/checkout/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress: {
            fullName: customerName,
            phone: customerPhone,
            line1,
            line2: line2 || undefined,
            landmark: landmark || undefined,
            city,
            state: stateName,
            postalCode,
          },
          shippingMethod,
          couponCode: appliedCoupon?.code,
          notes: notes || undefined,
          saveAddress: Boolean(user && saveAddress),
        }),
      });
      setCreatedOrder(res.order);
      await refreshCart();
      notify(`Order ${res.order.orderNumber} placed successfully!`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to place order', 'error');
    } finally {
      setPlacingOrder(false);
    }
  }

  if (createdOrder) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-3xl border border-[#DCE7F7] bg-white p-8 shadow-xl shadow-[#0066FF]/10"
        >
          <div className="flex flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#ECFDF5] text-[#10B981]">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <p className="mt-4 text-xs font-bold uppercase tracking-widest text-[#0066FF]">
              BRO TECH Order Confirmation
            </p>
            <h1 className="mt-1 font-display text-3xl font-extrabold text-[#0F172A]">
              Thank You, {createdOrder.customerName.split(' ')[0]}!
            </h1>
            <p className="mt-2 max-w-lg text-sm text-[#475569]">
              Your demonstration dispatch order has been created and reserved in our Jaleswar fulfillment hub.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 rounded-2xl border border-[#DCE7F7] bg-[#F8FBFF] p-5 sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-bold uppercase text-[#64748B]">Order Number</p>
              <p className="mt-1 font-mono text-base font-extrabold text-[#0066FF]">
                {createdOrder.orderNumber}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase text-[#64748B]">Tracking ID</p>
              <p className="mt-1 font-mono text-base font-bold text-[#0F172A]">
                {createdOrder.trackingNumber}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase text-[#64748B]">Payment Status</p>
              <p className="mt-1 text-xs font-bold text-[#0F172A]">
                Deferred (COD / Dispatch Invoice)
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-2 border-t border-[#F1F5F9] pt-5 text-sm">
            <div className="flex justify-between text-[#475569]">
              <span>Subtotal</span>
              <span className="font-semibold text-[#0F172A]">{formatInr(createdOrder.subtotalInr)}</span>
            </div>
            {createdOrder.discountInr > 0 && (
              <div className="flex justify-between text-[#10B981]">
                <span>Coupon Discount ({createdOrder.couponCode})</span>
                <span className="font-bold">−{formatInr(createdOrder.discountInr)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#475569]">
              <span>Shipping ({createdOrder.carrierName})</span>
              <span className="font-semibold text-[#0F172A]">
                {createdOrder.shippingInr === 0 ? 'FREE' : formatInr(createdOrder.shippingInr)}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#E2E8F0] pt-3 font-display text-lg font-extrabold text-[#0F172A]">
              <span>Total Payable on Delivery / Invoice</span>
              <span className="text-[#0066FF]">{formatInr(createdOrder.totalInr)}</span>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to={`/track-order?orderNumber=${encodeURIComponent(createdOrder.orderNumber)}&contact=${encodeURIComponent(createdOrder.customerEmail)}`}
              className="inline-flex items-center gap-2 rounded-full bg-[#0066FF] px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-[#0052D4]"
            >
              Track This Order <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/catalogue"
              className="inline-flex items-center rounded-full border border-[#CBD5E1] bg-white px-6 py-3 text-sm font-bold text-[#0F172A] hover:border-[#0066FF]"
            >
              Continue Shopping
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF]">
          Secure Express Order Creation
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold text-[#0F172A]">
          Checkout
        </h1>
      </div>

      {cart.items.length === 0 ? (
        <div className="rounded-3xl border border-[#E2E8F0] bg-[#F8FBFF] p-12 text-center">
          <h2 className="font-display text-xl font-bold text-[#0F172A]">
            Your cart is currently empty
          </h2>
          <p className="mt-2 text-sm text-[#64748B]">
            Add drones, RC cars, cameras, or gadgets to proceed with checkout.
          </p>
          <Link
            to="/catalogue"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#0066FF] px-6 py-3 text-sm font-bold text-white"
          >
            Explore Catalogue <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Form */}
          <div className="space-y-6 lg:col-span-7">
            {/* Saved Addresses */}
            {savedAddresses.length > 0 && (
              <div className="rounded-3xl border border-[#DCE7F7] bg-[#F8FBFF] p-6">
                <h2 className="font-display text-base font-extrabold text-[#0F172A] flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#0066FF]" /> Saved Addresses
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => applyAddress(addr)}
                      className="rounded-2xl border border-[#DCE7F7] bg-white p-3.5 text-left text-xs hover:border-[#0066FF] transition-colors"
                    >
                      <span className="font-bold text-[#0066FF]">{addr.label}</span>
                      <p className="mt-1 font-bold text-[#0F172A]">{addr.fullName}</p>
                      <p className="text-[#475569]">{addr.line1}, {addr.city}</p>
                      <p className="text-[#64748B]">{addr.state} — {addr.postalCode}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Customer Details */}
            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 space-y-4">
              <h2 className="font-display text-lg font-extrabold text-[#0F172A]">
                1. Customer Contact Details
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[#475569]">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Subham Mohanty"
                    className="mt-1 w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] px-3.5 py-2.5 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#475569]">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98610 00000"
                    className="mt-1 w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] px-3.5 py-2.5 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#475569]">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1 w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] px-3.5 py-2.5 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Shipping Address */}
            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 space-y-4">
              <h2 className="font-display text-lg font-extrabold text-[#0F172A]">
                2. Delivery Address (Odisha &amp; Pan-India)
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#475569]">
                    Street / House / Shop Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={line1}
                    onChange={(e) => setLine1(e.target.value)}
                    placeholder="Flat, building, street name"
                    className="mt-1 w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] px-3.5 py-2.5 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#475569]">Area / Locality</label>
                  <input
                    type="text"
                    value={line2}
                    onChange={(e) => setLine2(e.target.value)}
                    placeholder="Station Bazar"
                    className="mt-1 w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] px-3.5 py-2.5 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#475569]">Landmark</label>
                  <input
                    type="text"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="Near Bharat Petroleum"
                    className="mt-1 w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] px-3.5 py-2.5 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#475569]">City / Town *</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Jaleswar / Bhubaneswar"
                    className="mt-1 w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] px-3.5 py-2.5 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#475569]">State *</label>
                  <input
                    type="text"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] px-3.5 py-2.5 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#475569]">PIN Code *</label>
                  <input
                    type="text"
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="756032"
                    className="mt-1 w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] px-3.5 py-2.5 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#475569]">Order Notes</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Call before delivery / wholesale GST"
                    className="mt-1 w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] px-3.5 py-2.5 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {user && (
                <label className="flex items-center gap-2 pt-1 text-xs font-semibold text-[#334155]">
                  <input
                    type="checkbox"
                    checked={saveAddress}
                    onChange={(e) => setSaveAddress(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#0066FF]"
                  />
                  Save this shipping address to my account
                </label>
              )}
            </div>

            {/* Shipping Speed */}
            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 space-y-3">
              <h2 className="font-display text-lg font-extrabold text-[#0F172A]">
                3. Shipping Method
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label
                  className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                    shippingMethod === 'standard'
                      ? 'border-[#0066FF] bg-[#F4F8FF]'
                      : 'border-[#E2E8F0]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="shippingMethod"
                        checked={shippingMethod === 'standard'}
                        onChange={() => setShippingMethod('standard')}
                        className="accent-[#0066FF]"
                      />
                      <span className="text-sm font-bold text-[#0F172A]">Standard Logistics</span>
                    </div>
                    <Truck className="h-4 w-4 text-[#0066FF]" />
                  </div>
                  <p className="mt-1.5 text-xs text-[#64748B]">
                    2–5 business days • Free above ₹999
                  </p>
                </label>

                <label
                  className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                    shippingMethod === 'express'
                      ? 'border-[#0066FF] bg-[#F4F8FF]'
                      : 'border-[#E2E8F0]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="shippingMethod"
                        checked={shippingMethod === 'express'}
                        onChange={() => setShippingMethod('express')}
                        className="accent-[#0066FF]"
                      />
                      <span className="text-sm font-bold text-[#0F172A]">Express Air Priority</span>
                    </div>
                    <Truck className="h-4 w-4 text-[#0066FF]" />
                  </div>
                  <p className="mt-1.5 text-xs text-[#64748B]">
                    24–48h priority dispatch • Free above ₹15,000 (else ₹299)
                  </p>
                </label>
              </div>
            </div>
          </div>

          {/* Right Order Summary */}
          <div className="lg:col-span-5">
            <div className="sticky top-32 rounded-3xl border border-[#DCE7F7] bg-white p-6 shadow-xl shadow-[#0066FF]/5 space-y-5">
              <h2 className="font-display text-lg font-extrabold text-[#0F172A]">
                Order Summary ({cart.itemCount} items)
              </h2>

              <ul className="max-h-64 divide-y divide-[#F1F5F9] overflow-y-auto pr-1">
                {cart.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 py-3">
                    <img
                      src={item.imageUrl}
                      alt={item.productName}
                      className="h-14 w-14 rounded-xl border border-[#E2E8F0] bg-[#F6F9FE] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[#0F172A]">
                        {item.productName}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Qty {item.quantity} • {item.variantLabel}
                      </p>
                    </div>
                    <span className="text-xs font-extrabold text-[#0F172A]">
                      {formatInr(item.lineTotalInr)}
                    </span>
                  </li>
                ))}
              </ul>

              {/* Coupon Input */}
              <div className="border-t border-[#F1F5F9] pt-4">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Promo code (try BROTECH10)"
                      className="w-full rounded-full border border-[#DCE7F7] bg-[#F8FBFF] py-2 pl-9 pr-3 text-xs uppercase focus:border-[#0066FF] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={couponBusy}
                    onClick={handleApplyCoupon}
                    className="rounded-full bg-[#0F172A] px-4 py-2 text-xs font-bold text-white hover:bg-[#0066FF] disabled:opacity-50"
                  >
                    {couponBusy ? '...' : 'Apply'}
                  </button>
                </div>
                {appliedCoupon && (
                  <p className="mt-1.5 text-[11px] font-semibold text-[#10B981]">
                    Applied {appliedCoupon.code}: {appliedCoupon.description}
                  </p>
                )}
              </div>

              {/* Breakdown */}
              <div className="space-y-2 border-t border-[#F1F5F9] pt-4 text-sm">
                <div className="flex justify-between text-[#475569]">
                  <span>Subtotal</span>
                  <span className="font-semibold text-[#0F172A]">{formatInr(totals.subtotalInr)}</span>
                </div>
                {totals.discountInr > 0 && (
                  <div className="flex justify-between text-[#10B981]">
                    <span>Promo Savings</span>
                    <span className="font-bold">−{formatInr(totals.discountInr)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#475569]">
                  <span>Shipping</span>
                  <span className="font-semibold text-[#0F172A]">
                    {totals.shippingInr === 0 ? 'FREE' : formatInr(totals.shippingInr)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-[#64748B]">
                  <span>Included GST (18%)</span>
                  <span>{formatInr(totals.taxInr)}</span>
                </div>
                <div className="flex justify-between border-t border-[#E2E8F0] pt-3 font-display text-xl font-extrabold text-[#0F172A]">
                  <span>Order Total</span>
                  <span className="text-[#0066FF]">{formatInr(totals.totalInr)}</span>
                </div>
              </div>

              {/* Deferred Payment Disclosure */}
              <div className="rounded-2xl border border-[#DCE7F7] bg-[#F4F8FF] p-3.5 text-xs text-[#334155]">
                <p className="flex items-center gap-1.5 font-bold text-[#0F172A]">
                  <ShieldCheck className="h-4 w-4 text-[#0066FF]" /> Payment Gateway Deferred (Phase 2)
                </p>
                <p className="mt-1">
                  No online card, UPI, or banking credentials are collected here. Placing this order reserves live inventory and issues an official BRO TECH dispatch invoice.
                </p>
              </div>

              <button
                type="submit"
                disabled={placingOrder}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0066FF] to-[#0099FF] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#0066FF]/25 hover:opacity-95 disabled:opacity-50 transition-all"
              >
                {placingOrder ? 'Creating Order...' : 'Confirm & Place Order'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
