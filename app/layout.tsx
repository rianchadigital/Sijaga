import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SIJAGA — Sistem Informasi Jam Kerja dan Cuti Pegawai',
  description:
    'SIJAGA (Sistem Informasi Jam Kerja dan Cuti Pegawai) Puskesmas Kepulauan Seribu Selatan — pengelolaan jadwal kerja, cuti pegawai, validasi PIC/Pimpinan, dan pelaporan bulanan & tahunan.',
  openGraph: {
    title: 'SIJAGA — Sistem Informasi Jam Kerja dan Cuti Pegawai',
    description:
      'SIJAGA (Sistem Informasi Jam Kerja dan Cuti Pegawai) Puskesmas Kepulauan Seribu Selatan — menjaga kedisiplinan jadwal jam kerja dan cuti pegawai.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SIJAGA — Sistem Informasi Jam Kerja dan Cuti Pegawai',
    description:
      'SIJAGA (Sistem Informasi Jam Kerja dan Cuti Pegawai) Puskesmas Kepulauan Seribu Selatan — menjaga kedisiplinan jadwal jam kerja dan cuti pegawai.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body
        suppressHydrationWarning
        className="font-sans bg-slate-50 text-slate-900 antialiased selection:bg-teal-100 selection:text-teal-900"
      >
        {children}
      </body>
    </html>
  );
}
