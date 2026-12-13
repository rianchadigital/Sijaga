/**
 * Client helper for calling Google Apps Script (GAS) Web App.
 * 1) Uses Next.js server-side proxy (/api/gas-sync) when running on Node.js.
 * 2) Automatically falls back to direct browser POST (Content-Type: text/plain)
 *    when hosted as a static export (e.g., Hostinger Shared Hosting public_html)
 *    where /api/* routes are unavailable.
 */

export type GasClientAction =
  | 'ping'
  | 'setup'
  | 'pullAll'
  | 'pushAll'
  | 'submitLeaveRequest';

export interface GasClientRequest {
  webAppUrl: string;
  token?: string;
  action: GasClientAction;
  payload?: unknown;
}

function isValidGasWebAppUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === 'script.google.com' &&
      parsed.pathname.startsWith('/macros/')
    );
  } catch {
    return false;
  }
}

export async function callGasEndpoint(
  req: GasClientRequest
): Promise<Record<string, unknown>> {
  const cleanUrl = req.webAppUrl.trim();
  const cleanToken = (req.token || '').trim();

  // Attempt 1: Next.js Server API Proxy
  try {
    const proxyRes = await fetch('/api/gas-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webAppUrl: cleanUrl,
        token: cleanToken,
        action: req.action,
        payload: req.payload,
      }),
    });

    // If running on static hosting (Hostinger Shared Hosting), /api/gas-sync returns 404 or 405
    if (proxyRes.status !== 404 && proxyRes.status !== 405) {
      const contentType = proxyRes.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = (await proxyRes.json()) as Record<string, unknown>;
        if (!proxyRes.ok || data.ok === false) {
          throw new Error(
            typeof data.error === 'string'
              ? data.error
              : 'Gagal terhubung ke Google Apps Script.'
          );
        }
        return data;
      }
    }
  } catch (err) {
    // Re-throw explicit API errors; fall through only on network/static-host missing route
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  // Attempt 2: Direct CORS-compatible POST to Google Apps Script (text/plain avoids preflight)
  if (!isValidGasWebAppUrl(cleanUrl)) {
    throw new Error(
      'URL tidak valid. Gunakan URL HTTPS Google Apps Script (https://script.google.com/macros/s/.../exec).'
    );
  }

  const directRes = await fetch(cleanUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: req.action,
      token: cleanToken,
      payload: req.payload ?? {},
    }),
  });

  const text = (await directRes.text()).trim();
  if (text.startsWith('<!DOCTYPE') || text.startsWith('<html')) {
    throw new Error(
      'Google Apps Script mengembalikan halaman login HTML. Pastikan Web App di-deploy dengan akses "Siapa saja (Anyone)".'
    );
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(
      `Respon dari Google Apps Script bukan JSON valid (HTTP ${directRes.status}).`
    );
  }

  if (!directRes.ok || parsed.ok === false) {
    throw new Error(
      typeof parsed.error === 'string'
        ? parsed.error
        : `Google Apps Script mengembalikan kesalahan (HTTP ${directRes.status}).`
    );
  }

  return parsed;
}
