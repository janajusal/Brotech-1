import { Mail, MapPin, Phone, ShieldCheck, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { STORE_INFO } from '../lib/format';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-[#E2E8F0] bg-gradient-to-b from-[#F8FBFF] to-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Heritage & Storefront Identity */}
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center gap-3">
              <img
                src="/images/brotech-logo-original.jpg"
                alt="BRO TECH Jaleswar Storefront Emblem"
                className="h-14 w-14 rounded-full object-cover ring-2 ring-[#0066FF]/25 shadow-sm"
              />
              <div>
                <p className="font-display text-xl font-extrabold tracking-tight text-[#0F172A]">
                  BRO <span className="hero-text-gradient italic">TECH</span>
                </p>
                <p className="text-[10px] font-semibold tracking-[0.14em] text-[#64748B]">
                  {STORE_INFO.tagline}
                </p>
              </div>
            </Link>
            <p className="text-sm leading-relaxed text-[#475569]">
              Ultra-modern retail &amp; wholesale destination in Jaleswar, Odisha for genuine DJI Drones, brushless RC Cars, 4K Cameras, Gimbals, M3 Max Consoles, Massagers &amp; Smart Tech.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#DCE7F7] bg-[#EBF3FF] px-3 py-1 text-xs font-semibold text-[#0066FF]">
              <Truck className="h-3.5 w-3.5" /> Pan-India &amp; All Odisha Delivery
            </div>
          </div>

          {/* Categories */}
          <div>
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#0F172A]">
              Categories
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#475569]">
              <li><Link to="/catalogue?category=drones" className="hover:text-[#0066FF] transition-colors">Cinema &amp; FPV Drones</Link></li>
              <li><Link to="/catalogue?category=rc-cars" className="hover:text-[#0066FF] transition-colors">Brushless RC Cars</Link></li>
              <li><Link to="/catalogue?category=rc-toys" className="hover:text-[#0066FF] transition-colors">RC Toys &amp; Stunt Racers</Link></li>
              <li><Link to="/catalogue?category=cameras" className="hover:text-[#0066FF] transition-colors">4K Action Cameras &amp; Gimbals</Link></li>
              <li><Link to="/catalogue?category=gadgets" className="hover:text-[#0066FF] transition-colors">Smart Gadgets &amp; Massagers</Link></li>
              <li><Link to="/catalogue?category=games" className="hover:text-[#0066FF] transition-colors">M3 Max Handhelds &amp; Games</Link></li>
              <li><Link to="/catalogue?category=accessories" className="hover:text-[#0066FF] transition-colors">Batteries, Cases &amp; Accessories</Link></li>
            </ul>
          </div>

          {/* Customer Experience */}
          <div>
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#0F172A]">
              Customer Care
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#475569]">
              <li><Link to="/catalogue?offers=true" className="hover:text-[#0066FF] transition-colors">Special Offers &amp; Combos</Link></li>
              <li><Link to="/track-order" className="hover:text-[#0066FF] transition-colors">Live Order Tracking</Link></li>
              <li><Link to="/account" className="hover:text-[#0066FF] transition-colors">Customer Dashboard &amp; Wishlist</Link></li>
              <li><Link to="/checkout" className="hover:text-[#0066FF] transition-colors">Express Checkout</Link></li>
              <li><Link to="/help" className="hover:text-[#0066FF] transition-colors">Warranty, Returns &amp; Support</Link></li>
              <li><Link to="/admin" className="hover:text-[#0066FF] transition-colors">Store Admin Portal</Link></li>
            </ul>
          </div>

          {/* Showroom Location */}
          <div className="space-y-3 text-sm text-[#475569]">
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#0F172A]">
              Jaleswar Flagship Store
            </h3>
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0066FF]" />
              <span>{STORE_INFO.address}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 shrink-0 text-[#0066FF]" />
              <div className="flex flex-wrap gap-x-2">
                <a href="tel:8847806091" className="font-semibold text-[#0F172A] hover:text-[#0066FF]">
                  8847806091
                </a>
                <span>/</span>
                <a href="tel:6372333303" className="font-semibold text-[#0F172A] hover:text-[#0066FF]">
                  6372333303
                </a>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 shrink-0 text-[#0066FF]" />
              <a href={`mailto:${STORE_INFO.email}`} className="hover:text-[#0066FF]">
                {STORE_INFO.email}
              </a>
            </div>
            <div className="rounded-xl border border-[#DCE7F7] bg-[#F4F8FF] p-3 text-xs text-[#334155]">
              <p className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#0066FF]" /> Deferred Payment Mode
              </p>
              <p className="mt-1">
                Demonstration inventory catalogue. Online payment gateway integration will roll out in Phase 2.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[#E2E8F0] pt-6 text-xs text-[#64748B] sm:flex-row">
          <p>
            © {new Date().getFullYear()} BRO TECH — Jaleswar, Odisha, India. Tech for Better Tomorrow.
          </p>
          <p>
            Powered by Cloudflare Pages &amp; Neon Serverless PostgreSQL
          </p>
        </div>
      </div>
    </footer>
  );
}
