/**
 * Client helpers for Global GAS Configuration & Google Apps Script (GAS) Web App sync.
 * - Zero localStorage persistence: global GAS URL is resolved from server (/api/global-config),
 *   global static config (/sijaga-config.json), or build-time env (NEXT_PUBLIC_GAS_WEB_APP_URL).
 * - Automatically falls back from Next.js proxy (/api/gas-sync) to direct GAS POST
 *   (Content-Type: text/plain) when hosted statically on Hostinger Shared Hosting.
 */

export type GasClientAction =
  | 'ping'
  | 'setup'
  | 'pullAll'
  | 'pullIfChanged'
  | 'pushAll'
  | 'saveMonthSchedule'
  | 'submitLeaveRequest'
  | 'submitFieldReport'
  | 'syncPhotosToDrive'
  | 'testDrive';

export interface GasClientRequest {
  webAppUrl: string;
  token?: string;
  action: GasClientAction;
  payload?: unknown;
}

export interface GlobalGasConfig {
  gasWebAppUrl: string;
  autoRefreshSeconds: number;
  hasServerToken?: boolean;
}

export function isValidGasWebAppUrl(raw: string): boolean {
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

export async function loadGlobalGasConfig(): Promise<GlobalGasConfig> {
  const buildEnvUrl = (process.env.NEXT_PUBLIC_GAS_WEB_APP_URL || '').trim();

  // 1. Try Next.js server global config endpoint (Node.js / AI Studio / Hostinger Node.js)
  try {
    const res = await fetch(`/api/global-config?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const data = (await res.json()) as Partial<GlobalGasConfig>;
        const url =
          typeof data.gasWebAppUrl === 'string' && data.gasWebAppUrl.trim()
            ? data.gasWebAppUrl.trim()
            : buildEnvUrl;
        return {
          gasWebAppUrl: url,
          autoRefreshSeconds:
            typeof data.autoRefreshSeconds === 'number' &&
            data.autoRefreshSeconds >= 2
              ? data.autoRefreshSeconds
              : 2,
          hasServerToken: Boolean(data.hasServerToken),
        };
      }
    }
  } catch {
    // Fall through to static sijaga-config.json
  }

  // 2. Try static /sijaga-config.json (Hostinger Shared Hosting public_html)
  try {
    const res = await fetch(`/sijaga-config.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const data = (await res.json()) as Partial<GlobalGasConfig>;
        const url =
          typeof data.gasWebAppUrl === 'string' && data.gasWebAppUrl.trim()
            ? data.gasWebAppUrl.trim()
            : buildEnvUrl;
        return {
          gasWebAppUrl: url,
          autoRefreshSeconds:
            typeof data.autoRefreshSeconds === 'number' &&
            data.autoRefreshSeconds >= 2
              ? data.autoRefreshSeconds
              : 2,
        };
      }
    }
  } catch {
    // Fall through to build env
  }

  return {
    gasWebAppUrl: buildEnvUrl,
    autoRefreshSeconds: 2,
  };
}

export async function saveGlobalGasConfigToServer(
  gasWebAppUrl: string,
  autoRefreshSeconds = 2
): Promise<{ savedOnServer: boolean; error?: string }> {
  try {
    const res = await fetch('/api/global-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gasWebAppUrl: gasWebAppUrl.trim(),
        autoRefreshSeconds,
      }),
    });

    if (res.status === 404 || res.status === 405) {
      return { savedOnServer: false };
    }

    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return { savedOnServer: false };
    }

    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || data.ok === false) {
      return {
        savedOnServer: false,
        error: data.error || 'Gagal menyimpan konfigurasi global.',
      };
    }

    return { savedOnServer: true };
  } catch {
    return { savedOnServer: false };
  }
}

export async function callGasEndpoint(
  req: GasClientRequest
): Promise<Record<string, unknown>> {
  const cleanUrl = req.webAppUrl.trim();
  const cleanToken = (req.token || '').trim();

  // Attempt 1: Next.js Server API Proxy
  try {
    const proxyRes = await fetch(`/api/gas-sync?t=${Date.now()}`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webAppUrl: cleanUrl,
        token: cleanToken,
        action: req.action,
        payload: req.payload,
      }),
    });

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
    cache: 'no-store',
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

export type LocalServerDbAction =
  | 'pullAll'
  | 'pullIfChanged'
  | 'pushAll'
  | 'saveMonthSchedule'
  | 'submitLeaveRequest'
  | 'submitFieldReport';

/**
 * Calls the built-in Next.js server database (/api/local-db -> data/sijaga-db.json).
 * Returns null gracefully when hosted on static-only hosting (404/405).
 */
export async function callLocalServerDb(
  action: LocalServerDbAction,
  payload?: unknown
): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(`/api/local-db?t=${Date.now()}`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, payload: payload ?? {} }),
    });
    if (res.status === 404 || res.status === 405) {
      return null;
    }
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return null;
    }
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok || data.ok === false) {
      return {
        ok: false,
        error:
          typeof data.error === 'string'
            ? data.error
            : 'Gagal mengakses database server.',
      };
    }
    return data;
  } catch {
    return null;
  }
}
