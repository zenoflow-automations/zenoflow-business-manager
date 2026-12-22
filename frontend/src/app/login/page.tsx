'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Mail, Loader2, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { api, setAuthToken } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('admin@zenoflow.com');
  const [password, setPassword] = useState('Password123!');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await api.login({ email, password });
      if (res.accessToken) {
        setAuthToken(res.accessToken);
        router.push('/');
      } else {
        throw new Error('Access token not received');
      }
    } catch (err: any) {
      setError(err.message || 'Invalid email or password');
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickLogin = (quickEmail: string) => {
    setEmail(quickEmail);
    setPassword('Password123!');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] flex items-center justify-center p-4 sm:p-6">
      <div className="zf-fade-up w-full max-w-md bg-white rounded-3xl p-6 sm:p-9 border border-slate-200/90 shadow-[0_12px_40px_-12px_rgba(10,15,30,0.08)] relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 zf-gradient" />

        {/* Brand header with official ZenoFlow logo */}
        <div className="text-center mb-8 pt-2">
          <img
            src="/zenoflow-logo.jpg"
            alt="ZenoFlow"
            className="h-11 w-auto mx-auto object-contain mb-4"
          />
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0a0f1e]">
            Welcome back
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Sign in to your ZenoFlow financial workspace
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@zenoflow.com"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0066ff] focus:ring-2 focus:ring-sky-100 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0066ff] focus:ring-2 focus:ring-sky-100 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white zf-gradient shadow-md shadow-blue-500/20 hover:opacity-95 transition-all active:scale-[0.99] disabled:opacity-60"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <span>Sign In to Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Quick Demo Access */}
        <div className="mt-7 pt-5 border-t border-slate-100">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 text-center mb-3">
            Quick Access
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleQuickLogin('admin@zenoflow.com')}
              className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-sky-50 hover:text-[#0052ff] hover:border-sky-200 border border-slate-200 rounded-xl transition-all truncate"
            >
              Founder (Admin)
            </button>
            <button
              type="button"
              onClick={() => handleQuickLogin('finance@zenoflow.com')}
              className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-sky-50 hover:text-[#0052ff] hover:border-sky-200 border border-slate-200 rounded-xl transition-all truncate"
            >
              Finance Manager
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
