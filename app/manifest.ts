import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SIJAGA — Sistem Informasi Jam Kerja & Cuti Pegawai',
    short_name: 'SIJAGA',
    description:
      'Sistem Informasi Jam Kerja dan Cuti Pegawai Puskesmas Kepulauan Seribu Selatan.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#F4F7F8',
    theme_color: '#0C1B24',
    lang: 'id',
  };
}
