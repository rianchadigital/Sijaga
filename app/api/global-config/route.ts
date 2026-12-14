import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';

const CONFIG_PATH = path.join(process.cwd(), 'public', 'sijaga-config.json');

interface StoredGlobalConfig {
  gasWebAppUrl: string;
  autoRefreshSeconds: number;
}

function isValidGasUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === 'script.google.com' &&
      parsed.pathname.startsWith('/macros/') &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

async function readGlobalConfig(): Promise<StoredGlobalConfig> {
  const envUrl = (
    process.env.GAS_WEB_APP_URL ||
    process.env.NEXT_PUBLIC_GAS_WEB_APP_URL ||
    ''
  ).trim();

  try {
    const raw = await fs.readFile(CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredGlobalConfig>;
    const fileUrl =
      typeof parsed.gasWebAppUrl === 'string'
        ? parsed.gasWebAppUrl.trim()
        : '';
    const refresh =
      typeof parsed.autoRefreshSeconds === 'number' &&
      Number.isFinite(parsed.autoRefreshSeconds) &&
      parsed.autoRefreshSeconds >= 2
        ? Math.min(60, Math.round(parsed.autoRefreshSeconds))
        : 2;

    return {
      gasWebAppUrl: fileUrl || envUrl,
      autoRefreshSeconds: refresh,
    };
  } catch {
    return {
      gasWebAppUrl: envUrl,
      autoRefreshSeconds: 2,
    };
  }
}

export async function GET() {
  const config = await readGlobalConfig();
  return NextResponse.json(
    {
      gasWebAppUrl: config.gasWebAppUrl,
      autoRefreshSeconds: config.autoRefreshSeconds,
      hasServerToken: Boolean((process.env.GAS_API_TOKEN || '').trim()),
    },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    }
  );
}

export async function POST(req: NextRequest) {
  try {
    // Basic same-origin guard against cross-site POST attempts
    const origin = req.headers.get('origin');
    const host = req.headers.get('host');
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
          return NextResponse.json(
            { ok: false, error: 'Permintaan lintas domain tidak diizinkan.' },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json(
          { ok: false, error: 'Header Origin tidak valid.' },
          { status: 403 }
        );
      }
    }

    const body = (await req.json().catch(() => null)) as {
      gasWebAppUrl?: unknown;
      autoRefreshSeconds?: unknown;
    } | null;

    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { ok: false, error: 'Format payload tidak valid.' },
        { status: 400 }
      );
    }

    const cleanUrl =
      typeof body.gasWebAppUrl === 'string' ? body.gasWebAppUrl.trim() : '';

    if (cleanUrl && !isValidGasUrl(cleanUrl)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'URL tidak valid. Hanya tautan HTTPS Google Apps Script (https://script.google.com/macros/s/.../exec) yang diizinkan.',
        },
        { status: 400 }
      );
    }

    const autoRefreshSeconds =
      typeof body.autoRefreshSeconds === 'number' &&
      Number.isFinite(body.autoRefreshSeconds) &&
      body.autoRefreshSeconds >= 2
        ? Math.min(60, Math.round(body.autoRefreshSeconds))
        : 2;

    // Never store API tokens or secrets in public/sijaga-config.json
    const nextConfig: StoredGlobalConfig = {
      gasWebAppUrl: cleanUrl,
      autoRefreshSeconds,
    };

    await fs.mkdir(path.dirname(CONFIG_PATH), { recursive: true });
    await fs.writeFile(
      CONFIG_PATH,
      `${JSON.stringify(nextConfig, null, 2)}\n`,
      'utf8'
    );

    return NextResponse.json({
      ok: true,
      ...nextConfig,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan konfigurasi global.',
      },
      { status: 500 }
    );
  }
}
