import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Lock, User, FileCheck, UserPlus } from 'lucide-react';

export default function LoginPage({ onNavigatePortal }: { onNavigatePortal: (route: string) => void }) {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Pemetaan email resmi terpaten
  const resolveLoginEmail = async (inputId: string) => {
    const fixedMap: Record<string, string> = {
      '2191': 'zky.gbx@gmail.com',
      '2999': 'dikaahmadgbx@gmail.com',
      '160902': 'nadhifaadhilah.gbx@gmail.com',
    };
    if (fixedMap[inputId]) return fixedMap[inputId];
    if (inputId.includes('@')) return inputId;

    const { data } = await supabase
      .from('profiles')
      .select('email')
      .eq('user_id', inputId)
      .single();

    return data?.email || `${inputId}@velvend.local`;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!/^\d{6}$/.test(password)) {
      setErrorMsg('Password wajib berupa angka 6 digit.');
      return;
    }

    setLoading(true);
    try {
      const email = await resolveLoginEmail(userId.trim());
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } catch (err: any) {
      setErrorMsg(err.message || 'User ID atau Password 6 digit salah.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#0F172A] text-[#F8FAFC]">
      {/* Panel Kiri: Branding Velvend + Watermark V */}
      <div className="relative lg:w-1/2 flex flex-col justify-center items-center p-10 overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-800">
        {/* Watermark SVG 'V' */}
        <svg
          viewBox="0 0 200 200"
          className="absolute w-96 h-96 opacity-[0.12] pointer-events-none select-none"
        >
          <defs>
            <linearGradient id="velvendGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F43F5E" />
              <stop offset="50%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
          <path d="M25 30 L100 175 L175 30 L135 30 L100 105 L65 30 Z" fill="url(#velvendGrad)" />
        </svg>

        <div className="relative z-10 text-center max-w-md">
          <h1 className="font-serif text-4xl lg:text-5xl font-bold tracking-wider text-[#38BDF8]">
            Velvend
          </h1>
          <div className="h-px w-32 bg-[#38BDF8]/50 mx-auto my-4" />
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#94A3B8] font-medium">
            Velocity Vendor Engagement and Network Digitalization
          </p>
          <p className="mt-6 text-sm text-slate-300 leading-relaxed">
            The Future of Effortless Purchasing. Smart Procurement, Seamless Growth.
          </p>
        </div>
      </div>

      {/* Panel Kanan: Form Login */}
      <div className="lg:w-1/2 flex flex-col justify-center items-center p-6 sm:p-12 bg-[#1E293B]">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-white">Masuk ke Sistem</h2>
            <p className="text-xs text-[#94A3B8] mt-1">
              Gunakan User ID terdaftar dan Password 6 digit Anda
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/40 text-red-300 text-xs">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">User ID</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="Contoh: 2191"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0F172A] border border-slate-700 text-sm focus:border-[#38BDF8] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Password (6 Digit Angka)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0F172A] border border-slate-700 text-sm tracking-widest focus:border-[#38BDF8] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#38BDF8] hover:bg-sky-400 text-slate-950 font-semibold text-sm transition"
            >
              {loading ? 'Memverifikasi...' : 'Login'}
            </button>
          </form>

          <p className="text-center text-xs text-slate-400">
            Belum punya akun? Hubungi Admin untuk pendaftaran akun baru.
          </p>

          {/* Portal Publik Vendor */}
          <div className="pt-4 border-t border-slate-700 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onNavigatePortal('screening')}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-slate-600 hover:border-[#38BDF8] text-xs font-medium text-slate-200 transition"
            >
              <FileCheck className="w-4 h-4 text-[#38BDF8]" />
              Screening Vendor
            </button>
            <button
              type="button"
              onClick={() => onNavigatePortal('register-supplier')}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-slate-600 hover:border-[#38BDF8] text-xs font-medium text-slate-200 transition"
            >
              <UserPlus className="w-4 h-4 text-[#38BDF8]" />
              Pendaftaran Supplier
            </button>
          </div>

          {/* Footer Legal & Copyright */}
          <footer className="pt-6 text-center text-[11px] text-slate-500 space-y-1">
            <div>User Agreement &bull; Privacy Policy</div>
            <div>Developed by Zky supported by Medo</div>
            <div>&copy; 2026 Putra Rizky Fadhillah. All rights reserved.</div>
          </footer>
        </div>
      </div>
    </div>
  );
}
