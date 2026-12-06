import { Clock, Mail, MapPin, Phone, ShieldCheck, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { STORE_INFO } from '../lib/format';

export function HelpPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-10">
      <div className="grid grid-cols-1 items-center gap-8 rounded-3xl border border-[#DCE7F7] bg-gradient-to-br from-[#F4F8FF] via-white to-[#EBF3FF] p-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <span className="inline-block rounded-full bg-[#EBF3FF] px-3.5 py-1 text-xs font-bold text-[#0066FF]">
            Jaleswar, Odisha Flagship Showroom
          </span>
          <h1 className="font-display text-3xl font-extrabold text-[#0F172A] sm:text-4xl">
            BRO TECH Retail, Wholesale &amp; Support Center
          </h1>
          <p className="text-sm leading-relaxed text-[#475569]">
            Visit our physical showroom in Station Bazar, Jaleswar for live drone flight demos, RC track tests, gimbal calibration, and pan-India wholesale bulk orders.
          </p>
          <div className="space-y-2.5 pt-2 text-sm text-[#334155]">
            <p className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0066FF]" />
              <span>{STORE_INFO.address}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 shrink-0 text-[#0066FF]" />
              <span className="font-bold text-[#0F172A]">+91 8847806091, +91 6372333303</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 shrink-0 text-[#0066FF]" />
              <span>{STORE_INFO.email}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Clock className="h-4 w-4 shrink-0 text-[#0066FF]" />
              <span>Open Daily: 9:30 AM – 9:00 PM IST • 24×7 Online Order Desk</span>
            </p>
          </div>
        </div>
        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-3xl border border-white bg-white p-2 shadow-xl shadow-[#0066FF]/15">
            <img
              src="/images/brotech-logo-original.jpg"
              alt="BRO TECH Jaleswar Storefront"
              className="aspect-square w-full rounded-2xl object-cover"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-2">
          <Truck className="h-6 w-6 text-[#0066FF]" />
          <h2 className="font-display text-base font-extrabold text-[#0F172A]">
            Odisha &amp; Pan-India Delivery
          </h2>
          <p className="text-xs leading-relaxed text-[#475569]">
            Free shipping on orders above ₹999. Express 24–48h coverage across Balasore, Bhubaneswar, Cuttack, Puri, Kolkata, and pan-India pin codes.
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-2">
          <ShieldCheck className="h-6 w-6 text-[#0066FF]" />
          <h2 className="font-display text-base font-extrabold text-[#0F172A]">
            Deferred Payment Architecture
          </h2>
          <p className="text-xs leading-relaxed text-[#475569]">
            Online payment gateways (Razorpay/Stripe) are intentionally deferred to Phase 2. Orders placed today reserve stock and generate a verified dispatch invoice.
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-2">
          <Phone className="h-6 w-6 text-[#0066FF]" />
          <h2 className="font-display text-base font-extrabold text-[#0F172A]">
            Need Order Help?
          </h2>
          <p className="text-xs leading-relaxed text-[#475569]">
            Track any shipment instantly using your Order ID on our live tracking portal, or call our showroom desk directly.
          </p>
          <Link to="/track-order" className="inline-block pt-1 text-xs font-bold text-[#0066FF] hover:underline">
            Go to Order Tracking →
          </Link>
        </div>
      </div>
    </div>
  );
}
