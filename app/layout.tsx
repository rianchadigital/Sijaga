import type { Metadata, Viewport } from 'next';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#0C1B24',
};

export const metadata: Metadata = {
  title: 'SIJAGA — Sistem Informasi Jam Kerja dan Cuti Pegawai',
  description:
    'SIJAGA (Sistem Informasi Jam Kerja dan Cuti Pegawai) Puskesmas Kepulauan Seribu Selatan — pengelolaan jadwal kerja, cuti pegawai, validasi PIC/Pimpinan, dan pelaporan bulanan & tahunan.',
  applicationName: 'SIJAGA',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'SIJAGA',
  },
  formatDetection: {
    telephone: false,
  },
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
        className="font-sans bg-[#F4F7F8] text-slate-900 antialiased selection:bg-teal-100 selection:text-teal-900 overflow-x-hidden"
      >
        {children}
      </body>
    </html>
  );
}
