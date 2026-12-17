import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_GAS_HOSTS = new Set([
  'script.google.com',
  'script.googleusercontent.com',
]);

const ALLOWED_ACTIONS = new Set([
  'ping',
  'setup',
  'pullAll',
  'pullIfChanged',
  'pushAll',
  'saveMonthSchedule',
  'submitLeaveRequest',
  'submitFieldReport',
  'syncPhotosToDrive',
  'testDrive',
]);

const MAX_BODY_BYTES = 10 * 1024 * 1024; // 10 MB guard
const MAX_REDIRECTS = 3;

function validateGasUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_GAS_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    if (
      parsed.hostname.toLowerCase() === 'script.google.com' &&
      !parsed.pathname.startsWith('/macros/')
    ) {
      return null;
    }
    if (parsed.username || parsed.password) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function fetchGasSafely(
  initialUrl: URL,
  bodyJson: string,
  signal: AbortSignal
): Promise<Response> {
  let currentUrl = initialUrl;
  let method: 'POST' | 'GET' = 'POST';
  let body: string | undefined = bodyJson;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(currentUrl.toString(), {
      method,
      cache: 'no-store',
      headers:
        method === 'POST'
          ? {
              'Content-Type': 'text/plain;charset=utf-8',
              Accept: 'application/json',
            }
          : { Accept: 'application/json' },
      body,
      redirect: 'manual',
      signal,
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        return res;
      }
      const nextUrl = validateGasUrl(new URL(location, currentUrl).toString());
      if (!nextUrl) {
        throw new Error(
          'Redirect dari Google Apps Script mengarah ke domain di luar Google Apps Script (pastikan akses Web App diset ke "Siapa saja / Anyone").'
        );
      }
      currentUrl = nextUrl;
      // Google Apps Script responds to POST with HTTP 302 to script.googleusercontent.com/macros/echo
      // which must be followed with GET.
      method = 'GET';
      body = undefined;
      continue;
    }

    return res;
  }

  throw new Error('Terlalu banyak pengalihan (redirect) saat menghubungi Google Apps Script.');
}

export async function POST(req: NextRequest) {
  try {
    const contentLength = Number(req.headers.get('content-length') || 0);
    if (contentLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        { ok: false, error: 'Ukuran data melebihi batas maksimal 10 MB.' },
        { status: 413 }
      );
    }

    const rawBody = (await req.json().catch(() => null)) as {
      webAppUrl?: unknown;
      token?: unknown;
      action?: unknown;
      payload?: unknown;
    } | null;

    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json(
        { ok: false, error: 'Format permintaan tidak valid.' },
        { status: 400 }
      );
    }

    const action = typeof rawBody.action === 'string' ? rawBody.action : '';
    if (!ALLOWED_ACTIONS.has(action)) {
      return NextResponse.json(
        { ok: false, error: 'Aksi GAS tidak diizinkan.' },
        { status: 400 }
      );
    }

    const rawUrl =
      typeof rawBody.webAppUrl === 'string' && rawBody.webAppUrl.trim()
        ? rawBody.webAppUrl.trim()
        : (process.env.GAS_WEB_APP_URL || '').trim();

    if (!rawUrl) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'URL Web App Google Apps Script belum diisi. Masukkan URL /exec hasil deploy GAS.',
        },
        { status: 400 }
      );
    }

    const validatedUrl = validateGasUrl(rawUrl);
    if (!validatedUrl) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'URL tidak valid. Hanya URL HTTPS dari https://script.google.com/macros/s/.../exec yang diizinkan.',
        },
        { status: 400 }
      );
    }

    const token =
      typeof rawBody.token === 'string' && rawBody.token.trim()
        ? rawBody.token.trim()
        : (process.env.GAS_API_TOKEN || '').trim();

    const outboundJson = JSON.stringify({
      action,
      token,
      payload: rawBody.payload ?? {},
    });

    if (Buffer.byteLength(outboundJson, 'utf8') > MAX_BODY_BYTES) {
      return NextResponse.json(
        { ok: false, error: 'Payload sinkronisasi melebihi batas 10 MB.' },
        { status: 413 }
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    try {
      const gasRes = await fetchGasSafely(
        validatedUrl,
        outboundJson,
        controller.signal
      );

      const responseText = await gasRes.text();
      const trimmed = responseText.trim();

      if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html')) {
        return NextResponse.json(
          {
            ok: false,
            error:
              'Google Apps Script mengembalikan halaman HTML login/error. Pastikan deployment Web App diset "Jalankan sebagai: Saya" dan "Yang memiliki akses: Siapa saja (Anyone)".',
          },
          { status: 502 }
        );
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(trimmed) as Record<string, unknown>;
      } catch {
        return NextResponse.json(
          {
            ok: false,
            error: `Respon dari GAS bukan JSON yang valid (HTTP ${gasRes.status}). Pastikan Code.gs sudah dideploy ulang ke versi terbaru.`,
          },
          { status: 502 }
        );
      }

      if (!gasRes.ok || parsed.ok === false) {
        return NextResponse.json(
          {
            ok: false,
            error:
              typeof parsed.error === 'string'
                ? parsed.error
                : `GAS mengembalikan kesalahan (HTTP ${gasRes.status}).`,
          },
          { status: gasRes.ok ? 400 : 502 }
        );
      }

      return NextResponse.json(parsed, {
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      });
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return NextResponse.json(
      {
        ok: false,
        error: isAbort
          ? 'Koneksi ke Google Apps Script melebihi batas waktu (20 detik). Coba lagi.'
          : err instanceof Error
            ? err.message
            : 'Terjadi kesalahan saat menghubungi Google Apps Script.',
      },
      { status: 502 }
    );
  }
}
