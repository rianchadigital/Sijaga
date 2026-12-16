'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, EyeOff, Lock, ShieldCheck, X } from 'lucide-react';
import { AdminAccount } from '@/lib/types';
import { hashPassword } from '@/lib/auth-utils';

interface AdminLoginModalProps {
  open: boolean;
  accounts: AdminAccount[];
  onClose: () => void;
  onSuccess: (account: AdminAccount) => void;
}

export default function AdminLoginModal({
  open,
  accounts,
  onClose,
  onSuccess,
}: AdminLoginModalProps) {
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedUser = username.trim().toLowerCase();
    if (!trimmedUser || !password) {
      setError('Masukkan username dan kata sandi.');
      return;
    }

    setSubmitting(true);
    try {
      const candidateHash = await hashPassword(password);
      const matched = accounts.find(
        (acc) =>
          acc.username.toLowerCase() === trimmedUser &&
          acc.passwordHash === candidateHash
      );

      if (!matched) {
        setError('Username atau kata sandi tidak sesuai.');
        return;
      }

      setUsername('');
      setPassword('');
      onSuccess(matched);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Login Admin dan PIC SIJAGA"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full sm:max-w-md shadow-2xl overflow-hidden pb-safe sm:pb-0"
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden pt-3 pb-1 flex justify-center bg-[#0C1B24]">
              <div className="w-10 h-1.5 rounded-full bg-white/25" />
            </div>

            {/* Executive Maritime Header */}
            <div className="px-6 py-4 bg-[#0C1B24] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-teal-600/30 border border-teal-400/30 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-[18px] h-[18px] text-teal-300" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-bold text-white leading-tight truncate">
                    Login Admin &amp; PIC
                  </h3>
                  <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                    SIJAGA · PKM Kepulauan Seribu Selatan
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup dialog login"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
              <p className="text-slate-600 leading-relaxed">
                Masuk menggunakan akun <strong className="text-slate-900">Super Admin</strong>, <strong className="text-slate-900">Admin Utama</strong>, <strong className="text-slate-900">PIC Unit Kerja</strong>, <strong className="text-slate-900">PIC Koordinator TIM A / TIM B</strong>, atau <strong className="text-slate-900">Pimpinan</strong>.
              </p>

              <div>
                <label
                  htmlFor="admin-username"
                  className="block font-semibold text-slate-700 mb-1.5"
                >
                  Username
                </label>
                <input
                  id="admin-username"
                  type="text"
                  autoComplete="username"
                  autoFocus
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Contoh: superadmin, admin, pic_ukm, pic_tima"
                  className="w-full h-11 px-3.5 text-sm sm:text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-teal-700 transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block font-semibold text-slate-700 mb-1.5"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full h-11 pl-3.5 pr-11 text-sm sm:text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-teal-700 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'
                    }
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-medium"
                >
                  {error}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-teal-700 rounded-xl hover:bg-teal-800 disabled:opacity-50 shadow-[0_4px_14px_rgba(15,118,110,0.3)] transition-all active:scale-[0.98]"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Memeriksa...' : 'Masuk Sekarang'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
