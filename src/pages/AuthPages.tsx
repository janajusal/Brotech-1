import { Lock, Mail, Phone, ShieldCheck, User } from 'lucide-react';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

export function LoginPage() {
  const { signIn, notify } = useStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const user = await signIn(email, password);
      navigate(user.role === 'admin' ? '/admin' : '/account');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign in failed';
      setErrorMsg(msg);
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-14 sm:px-6">
      <div className="rounded-3xl border border-[#DCE7F7] bg-white p-8 shadow-xl shadow-[#0066FF]/10">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF3FF] text-[#0066FF]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-[#0F172A]">
            Sign In to BRO TECH
          </h1>
          <p className="mt-1 text-xs text-[#64748B]">
            Access your orders, saved addresses, wishlist, or admin console
          </p>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs font-semibold text-[#DC2626]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#475569]">Email Address</label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] py-2.5 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#475569]">Password</label>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] py-2.5 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-gradient-to-r from-[#0066FF] to-[#0099FF] py-3 text-sm font-bold text-white shadow-lg shadow-[#0066FF]/25 hover:opacity-95 disabled:opacity-50"
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#64748B]">
          New to BRO TECH?{' '}
          <Link to="/register" className="font-bold text-[#0066FF] hover:underline">
            Create an Account
          </Link>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { register, notify } = useStore();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      await register({ name, email, phone, password });
      navigate('/account');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed';
      setErrorMsg(msg);
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-14 sm:px-6">
      <div className="rounded-3xl border border-[#DCE7F7] bg-white p-8 shadow-xl shadow-[#0066FF]/10">
        <div className="text-center">
          <h1 className="font-display text-2xl font-extrabold text-[#0F172A]">
            Create BRO TECH Account
          </h1>
          <p className="mt-1 text-xs text-[#64748B]">
            Save wishlists, track Odisha &amp; pan-India orders, and faster checkout
          </p>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs font-semibold text-[#DC2626]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#475569]">Full Name *</label>
            <div className="relative mt-1">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] py-2.5 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#475569]">Email Address *</label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] py-2.5 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#475569]">Mobile Number</label>
            <div className="relative mt-1">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98610 00000"
                className="w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] py-2.5 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#475569]">Password (8+ chars) *</label>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="w-full rounded-xl border border-[#DCE7F7] bg-[#F8FBFF] py-2.5 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-gradient-to-r from-[#0066FF] to-[#0099FF] py-3 text-sm font-bold text-white shadow-lg shadow-[#0066FF]/25 hover:opacity-95 disabled:opacity-50"
          >
            {loading ? 'Creating Account...' : 'Register Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#64748B]">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-[#0066FF] hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
