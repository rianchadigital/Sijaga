import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface NominatimAddress {
  village?: string;
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  hamlet?: string;
  residential?: string;
  city_district?: string;
  district?: string;
  municipality?: string;
  county?: string;
  city?: string;
  town?: string;
  state_district?: string;
  state?: string;
  road?: string;
}

interface NominatimResponse {
  display_name?: string;
  address?: NominatimAddress;
}

function cleanAdminName(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/^(Kelurahan|Desa|Kecamatan|Kec\.|Kel\.)\s+/i, '')
    .trim();
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get('lat'));
  const lng = Number(searchParams.get('lng'));

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return NextResponse.json(
      { ok: false, error: 'Koordinat latitude/longitude tidak valid.' },
      { status: 400 }
    );
  }

  try {
    const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat.toFixed(6)
    )}&lon=${encodeURIComponent(
      lng.toFixed(6)
    )}&zoom=18&addressdetails=1&accept-language=id`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);

    const res = await fetch(nominatimUrl, {
      headers: {
        'User-Agent': 'SIJAGA-PKM-KepulauanSeribuSelatan/1.0 (Attendance Field Report)',
        Accept: 'application/json',
      },
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Layanan pembacaan alamat wilayah sedang sibuk.',
        },
        { status: 502 }
      );
    }

    const data = (await res.json()) as NominatimResponse;
    const addr = data.address || {};

    const rawKelurahan =
      addr.village ||
      addr.suburb ||
      addr.quarter ||
      addr.hamlet ||
      addr.neighbourhood ||
      addr.residential ||
      '';
    const rawKecamatan =
      addr.city_district ||
      addr.district ||
      addr.municipality ||
      addr.county ||
      '';
    const rawKota =
      addr.city || addr.town || addr.state_district || addr.state || '';

    const kelurahan = cleanAdminName(rawKelurahan);
    const kecamatan = cleanAdminName(rawKecamatan);
    const kota = rawKota.trim();

    const parts: string[] = [];
    if (kelurahan) parts.push(`Kel. ${kelurahan}`);
    if (kecamatan && kecamatan.toLowerCase() !== kelurahan.toLowerCase()) {
      parts.push(`Kec. ${kecamatan}`);
    }
    if (kota && kota.toLowerCase() !== kecamatan.toLowerCase()) {
      parts.push(kota);
    }

    const fullAddress =
      parts.length > 0
        ? parts.join(', ')
        : (data.display_name || '').split(',').slice(0, 3).join(', ').trim();

    return NextResponse.json({
      ok: true,
      kelurahan,
      kecamatan,
      kota,
      fullAddress,
      road: addr.road || '',
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: 'Gagal membaca alamat Kelurahan/Kecamatan dari titik GPS.',
      },
      { status: 504 }
    );
  }
}
