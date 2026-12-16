'use client';

import React from 'react';
import { Eye, EyeOff, Lock, X } from 'lucide-react';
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

  if (!open) return null;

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-sm shadow-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-teal-700" />
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Akses Super Admin / PIC — SIJAGA
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog login"
            className="p-1 text-slate-400 hover:text-slate-700 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <p className="text-slate-500 leading-relaxed">
            Masuk sebagai Super Admin (akses penuh semua transaksi), Admin Utama, PIC Unit, PIC Koordinator Group TIM A / TIM B, atau Pimpinan.
          </p>

          <div>
            <label
              htmlFor="admin-username"
              className="block font-medium text-slate-700 mb-1"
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
              placeholder="Masukkan username"
              className="w-full h-9 px-3 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block font-medium text-slate-700 mb-1"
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
                className="w-full h-9 pl-3 pr-9 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={
                  showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'
                }
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-red-700 font-medium"
            >
              {error}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Memeriksa...' : 'Masuk'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
