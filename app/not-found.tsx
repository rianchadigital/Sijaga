import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md w-full text-center space-y-3">
        <div className="font-mono text-2xl font-bold text-teal-700">404</div>
        <h1 className="font-display text-base font-bold text-slate-900">
          Halaman Tidak Ditemukan
        </h1>
        <p className="text-xs text-slate-500">
          Halaman yang Anda cari tidak tersedia di SIJAGA — Sistem Informasi Jam Kerja dan Cuti Pegawai.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
          >
            Kembali ke SIJAGA
          </Link>
        </div>
      </div>
    </main>
  );
}
