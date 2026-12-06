import { CheckCircle2, Clock, PackageCheck, Search, Truck } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiRequest, type OrderDto } from '../lib/api';
import { formatInr, formatShortDate } from '../lib/format';

const STEPS = ['placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered'];

export function TrackOrderPage() {
  const [params] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(params.get('orderNumber') ?? '');
  const [contact, setContact] = useState(params.get('contact') ?? '');
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function lookupOrder(num: string, c: string) {
    if (!num.trim()) return;
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ orderNumber: num.trim() });
      if (c.trim()) qs.set('contact', c.trim());
      const res = await apiRequest<{ order: OrderDto }>(`/api/orders/track?${qs.toString()}`);
      setOrder(res.order);
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error ? err.message : 'Unable to find order');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const initialNum = params.get('orderNumber');
    if (initialNum) {
      void lookupOrder(initialNum, params.get('contact') ?? '');
    }
  }, [params]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void lookupOrder(orderNumber, contact);
  }

  const currentStepIdx = order ? STEPS.indexOf(order.status) : -1;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="rounded-3xl border border-[#DCE7F7] bg-gradient-to-br from-[#F4F8FF] via-white to-[#EBF3FF] p-8">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF]">
            BRO TECH Express Telemetry
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-[#0F172A]">
            Live Order Tracking
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Enter your BRO TECH order number (try demo order{' '}
            <button
              type="button"
              onClick={() => {
                setOrderNumber('BT-2026-1088');
                setContact('aarav@example.com');
                void lookupOrder('BT-2026-1088', 'aarav@example.com');
              }}
              className="font-mono font-bold text-[#0066FF] underline"
            >
              BT-2026-1088
            </button>
            )
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-12">
          <input
            type="text"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="Order Number (e.g. BT-2026-1088)"
            className="rounded-full border border-[#DCE7F7] bg-white px-5 py-3 text-sm sm:col-span-5 focus:border-[#0066FF] focus:outline-none"
          />
          <input
            type="text"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="Order Email or Mobile"
            className="rounded-full border border-[#DCE7F7] bg-white px-5 py-3 text-sm sm:col-span-4 focus:border-[#0066FF] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0066FF] px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-[#0052D4] sm:col-span-3"
          >
            <Search className="h-4 w-4" />
            {loading ? 'Searching...' : 'Track'}
          </button>
        </form>

        {error && (
          <div className="mt-5 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-center text-xs font-semibold text-[#DC2626]">
            {error}
          </div>
        )}
      </div>

      {order && (
        <div className="mt-8 rounded-3xl border border-[#E2E8F0] bg-white p-6 sm:p-8 shadow-sm space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F1F5F9] pb-5">
            <div>
              <p className="font-mono text-lg font-extrabold text-[#0066FF]">
                {order.orderNumber}
              </p>
              <p className="text-xs text-[#64748B]">
                Placed {formatShortDate(order.createdAt)} • Carrier: {order.carrierName}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3FF] px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0066FF]">
                <Truck className="h-4 w-4" />
                {order.status.replace(/_/g, ' ')}
              </span>
              {order.trackingNumber && (
                <p className="mt-1 font-mono text-xs text-[#475569]">
                  AWB: {order.trackingNumber}
                </p>
              )}
            </div>
          </div>

          {/* Step Bar */}
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {STEPS.map((st, idx) => {
              const reached = currentStepIdx >= idx;
              return (
                <div
                  key={st}
                  className={`rounded-2xl border p-3 text-center text-[11px] font-bold transition-colors ${
                    reached
                      ? 'border-[#0066FF]/40 bg-[#F4F8FF] text-[#0066FF]'
                      : 'border-[#F1F5F9] bg-[#F8FAFC] text-[#94A3B8]'
                  }`}
                >
                  <div className="mx-auto mb-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-xs">
                    {reached ? (
                      <CheckCircle2 className="h-4 w-4 text-[#0066FF]" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" />
                    )}
                  </div>
                  {st.replace(/_/g, ' ').toUpperCase()}
                </div>
              );
            })}
          </div>

          {/* Timeline Events */}
          <div>
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#0F172A]">
              Dispatch Timeline
            </h2>
            <div className="mt-4 space-y-4 border-l-2 border-[#DCE7F7] pl-5">
              {(order.statusHistory ?? []).slice().reverse().map((ev, i) => (
                <div key={i} className="relative">
                  <span className="absolute -left-[25px] top-1 h-3 w-3 rounded-full bg-[#0066FF] ring-4 ring-[#EBF3FF]" />
                  <p className="text-sm font-bold text-[#0F172A]">{ev.label}</p>
                  {ev.note && <p className="text-xs text-[#475569]">{ev.note}</p>}
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                    {new Date(ev.timestamp).toLocaleString('en-IN')}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Items */}
          <div className="border-t border-[#F1F5F9] pt-5">
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#0F172A] flex items-center gap-2">
              <PackageCheck className="h-4 w-4 text-[#0066FF]" /> Items in Shipment
            </h2>
            <ul className="mt-3 divide-y divide-[#F1F5F9]">
              {(order.items ?? []).map((item) => (
                <li key={item.id} className="flex items-center justify-between py-3 text-sm">
                  <div className="flex items-center gap-3">
                    {item.productImage && (
                      <img
                        src={item.productImage}
                        alt={item.productName}
                        className="h-12 w-12 rounded-xl border border-[#E2E8F0] object-cover"
                      />
                    )}
                    <div>
                      <p className="font-bold text-[#0F172A]">{item.productName}</p>
                      <p className="text-xs text-[#64748B]">
                        Qty {item.quantity} • {item.variantLabel}
                      </p>
                    </div>
                  </div>
                  <span className="font-bold text-[#0F172A]">{formatInr(item.lineTotalInr)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex justify-between border-t border-[#E2E8F0] pt-3 font-display text-base font-extrabold text-[#0F172A]">
              <span>Order Total</span>
              <span className="text-[#0066FF]">{formatInr(order.totalInr)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
