import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_HOSTS = new Set(['docs.google.com', 'sheets.googleapis.com']);

function normalizeGoogleSheetsCsvUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== 'https:') {
    throw new Error('URL spreadsheet harus menggunakan protokol HTTPS.');
  }
  if (!ALLOWED_HOSTS.has(parsed.hostname)) {
    throw new Error(
      'Hanya tautan resmi Google Sheets (docs.google.com) yang didukung untuk sinkronisasi langsung.'
    );
  }

  // Already a published CSV or export CSV link
  if (
    parsed.pathname.includes('/export') &&
    parsed.searchParams.get('format') === 'csv'
  ) {
    return parsed;
  }
  if (
    parsed.pathname.includes('/pub') &&
    parsed.searchParams.get('output') === 'csv'
  ) {
    return parsed;
  }

  // Convert standard Google Sheets share URL:
  // https://docs.google.com/spreadsheets/d/{SHEET_ID}/edit#gid={GID}
  const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) {
    throw new Error(
      'Format tautan Google Sheets tidak dikenali. Pastikan menyalin URL lengkap spreadsheet.'
    );
  }
  const sheetId = match[1];
  let gid = parsed.searchParams.get('gid') || '';
  if (!gid && parsed.hash) {
    const hashMatch = parsed.hash.match(/gid=(\d+)/);
    if (hashMatch) gid = hashMatch[1];
  }

  const exportUrl = new URL(
    `https://docs.google.com/spreadsheets/d/${sheetId}/export`
  );
  exportUrl.searchParams.set('format', 'csv');
  if (gid) {
    exportUrl.searchParams.set('gid', gid);
  }
  return exportUrl;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { url?: string };
    if (!body?.url || typeof body.url !== 'string') {
      return NextResponse.json(
        { error: 'URL Google Sheets wajib diisi.' },
        { status: 400 }
      );
    }

    let csvUrl: URL;
    try {
      csvUrl = normalizeGoogleSheetsCsvUrl(body.url);
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : 'URL Google Sheets tidak valid.',
        },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(csvUrl.toString(), {
        method: 'GET',
        headers: {
          Accept: 'text/csv,text/plain;q=0.9,*/*;q=0.8',
        },
        redirect: 'follow',
        signal: controller.signal,
      });

      if (!response.ok) {
        return NextResponse.json(
          {
            error: `Gagal mengambil data dari Google Sheets (HTTP ${response.status}). Pastikan akses spreadsheet diset "Siapa saja yang memiliki link dapat melihat" atau "Publikasikan ke web (CSV)".`,
          },
          { status: 502 }
        );
      }

      const contentType = response.headers.get('content-type') || '';
      const csvText = await response.text();

      if (
        contentType.includes('text/html') ||
        csvText.trim().startsWith('<!DOCTYPE html') ||
        csvText.trim().startsWith('<html')
      ) {
        return NextResponse.json(
          {
            error:
              'Google Sheets mengembalikan halaman login HTML, bukan data CSV. Ubah izin berbagi spreadsheet menjadi "Siapa saja yang memiliki link dapat melihat" atau publikasikan sheet sebagai CSV.',
          },
          { status: 422 }
        );
      }

      if (csvText.length > 5_000_000) {
        return NextResponse.json(
          { error: 'Ukuran file CSV melebihi batas 5 MB.' },
          { status: 413 }
        );
      }

      return NextResponse.json({
        csvText,
        resolvedUrl: csvUrl.toString(),
      });
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return NextResponse.json(
      {
        error: isAbort
          ? 'Waktu koneksi ke Google Sheets habis. Silakan coba kembali.'
          : 'Terjadi kesalahan saat menghubungi Google Sheets.',
      },
      { status: 500 }
    );
  }
}
