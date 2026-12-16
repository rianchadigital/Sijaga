/**
 * Client-side photo downscaling, JPEG compression, GPS + Kelurahan/Kecamatan
 * watermarking, and scannable QR verification badge stamping for SIJAGA Lapor
 * (DLAW, DLAK, DLP, SAKIT, UPACARA).
 */

import QRCode from 'qrcode';

export interface PhotoStampMeta {
  reportType: string;
  employeeName: string;
  activityName: string;
  activityLocation: string;
  latitude?: number | null;
  longitude?: number | null;
  gpsAccuracy?: number | null;
  gpsKelurahan?: string;
  gpsKecamatan?: string;
  gpsAddress?: string;
  verificationCode?: string;
  capturedAtLabel: string;
}

export interface CompressedPhotoResult {
  dataUrl: string;
  originalKb: number;
  compressedKb: number;
  width: number;
  height: number;
  verificationCode: string;
}

const MAX_DIMENSION_PX = 640;
const MAX_DATA_URL_CHARS = 44000; // Fits safely under Google Sheets' 50,000-char cell limit

/**
 * Generates a short deterministic authenticity code from report & GPS telemetry.
 */
export function generateVerificationCode(meta: {
  employeeName: string;
  reportType: string;
  latitude?: number | null;
  longitude?: number | null;
  capturedAtLabel: string;
}): string {
  const seed = [
    meta.employeeName.trim().toUpperCase(),
    meta.reportType.trim().toUpperCase(),
    meta.latitude != null ? meta.latitude.toFixed(5) : 'NOGPS',
    meta.longitude != null ? meta.longitude.toFixed(5) : 'NOGPS',
    meta.capturedAtLabel,
    String(Date.now()).slice(-6),
  ].join('|');

  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(36).toUpperCase().padStart(4, '0').slice(0, 4);
  const part2 = (h2 >>> 0).toString(36).toUpperCase().padStart(4, '0').slice(0, 4);
  return `SJG-${part1}${part2}`;
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal membaca file foto.'));
    };
    img.src = objectUrl;
  });
}

async function createQrBadgeCanvas(
  payload: string,
  sizePx: number
): Promise<HTMLCanvasElement | null> {
  try {
    const qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, payload, {
      width: sizePx,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0C1B24',
        light: '#FFFFFF',
      },
    });
    return qrCanvas;
  } catch {
    return null;
  }
}

async function drawStampOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  meta: PhotoStampMeta,
  verificationCode: string
) {
  const padX = Math.max(10, Math.round(width * 0.022));
  const fontSizeMain = Math.max(11, Math.min(13, Math.round(width * 0.021)));
  const fontSizeSub = Math.max(9.5, Math.min(11.5, Math.round(width * 0.0175)));
  const lineGap = Math.round(fontSizeSub * 1.38);

  // Small QR verification stamp on the bottom-right edge
  const qrSize = Math.max(54, Math.min(68, Math.round(width * 0.115)));
  const qrFramePad = 4;
  const qrLabelH = 12;
  const qrBoxW = qrSize + qrFramePad * 2;
  const qrBoxH = qrSize + qrFramePad * 2 + qrLabelH;

  const lines: string[] = [];
  lines.push(`${meta.reportType} · ${meta.capturedAtLabel} · VALID ${verificationCode}`);

  if (meta.latitude != null && meta.longitude != null) {
    const accStr =
      meta.gpsAccuracy != null ? ` (±${Math.round(meta.gpsAccuracy)}m)` : '';
    lines.push(
      `GPS: ${meta.latitude.toFixed(6)}, ${meta.longitude.toFixed(6)}${accStr}`
    );
  } else {
    lines.push('GPS: Koordinat tidak tersedia');
  }

  const areaParts: string[] = [];
  if (meta.gpsKelurahan) areaParts.push(`Kel. ${meta.gpsKelurahan}`);
  if (meta.gpsKecamatan) areaParts.push(`Kec. ${meta.gpsKecamatan}`);
  const wilayahLine =
    areaParts.length > 0
      ? areaParts.join(', ')
      : (meta.gpsAddress || '').trim();
  if (wilayahLine) {
    lines.push(`Wilayah: ${wilayahLine.slice(0, 56)}`);
  }

  const placeText = [meta.activityName.trim(), meta.activityLocation.trim()]
    .filter(Boolean)
    .join(' — ');
  if (placeText) {
    lines.push(placeText.slice(0, 58));
  }

  if (meta.employeeName.trim()) {
    lines.push(`Pelapor: ${meta.employeeName.trim().slice(0, 48)}`);
  }

  const textBlockH = padX + lines.length * lineGap + 8;
  const boxHeight = Math.max(textBlockH, qrBoxH + 14);
  const boxTop = height - boxHeight;

  ctx.save();
  ctx.fillStyle = 'rgba(12, 27, 36, 0.82)';
  ctx.fillRect(0, boxTop, width, boxHeight);

  // Teal authenticity accent hairline
  ctx.fillStyle = 'rgba(45, 212, 191, 0.9)';
  ctx.fillRect(0, boxTop, width, 2);

  // Reserve space on the right for the small QR stamp
  const maxTextWidth = Math.max(120, width - padX * 2 - qrBoxW - 10);

  let y = boxTop + padX + fontSizeMain * 0.72;
  lines.forEach((line, idx) => {
    ctx.font =
      idx === 0
        ? `600 ${fontSizeMain}px ui-sans-serif, system-ui, sans-serif`
        : `500 ${fontSizeSub}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillStyle =
      idx === 0 ? '#5EEAD4' : idx === 2 && wilayahLine ? '#FDE68A' : '#F8FAFC';
    ctx.fillText(line, padX, y, maxTextWidth);
    y += lineGap;
  });

  // Render scannable QR verification stamp at bottom-right edge
  const qrPayload = [
    `SIJAGA-VALID`,
    `CODE:${verificationCode}`,
    `TYPE:${meta.reportType}`,
    `NAMA:${meta.employeeName.slice(0, 28)}`,
    `GPS:${
      meta.latitude != null && meta.longitude != null
        ? `${meta.latitude.toFixed(5)},${meta.longitude.toFixed(5)}`
        : '-'
    }`,
    `WIL:${(wilayahLine || '-').slice(0, 32)}`,
    `WIB:${meta.capturedAtLabel}`,
  ].join('|');

  const qrCanvas = await createQrBadgeCanvas(qrPayload, qrSize);
  const qrX = width - qrBoxW - padX;
  const qrY = boxTop + Math.round((boxHeight - qrBoxH) / 2);

  // Crisp white card background for QR code scan reliability
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(qrX, qrY, qrBoxW, qrBoxH);

  // Subtle teal border around QR stamp
  ctx.strokeStyle = '#0D9488';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(qrX + 0.5, qrY + 0.5, qrBoxW - 1, qrBoxH - 1);

  if (qrCanvas) {
    ctx.drawImage(qrCanvas, qrX + qrFramePad, qrY + qrFramePad, qrSize, qrSize);
  }

  // Tiny "SIJAGA VALID" verification strip under QR
  ctx.fillStyle = '#0C1B24';
  ctx.font = `700 8px ui-monospace, SFMono-Regular, monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('VALID SIJAGA', qrX + qrBoxW / 2, qrY + qrBoxH - 3.5, qrBoxW - 4);
  ctx.textAlign = 'left';

  ctx.restore();
}

function encodeCanvasToBudget(canvas: HTMLCanvasElement): string {
  const qualities = [0.68, 0.58, 0.48, 0.4, 0.32];
  let best = canvas.toDataURL('image/jpeg', qualities[0]);
  if (best.length <= MAX_DATA_URL_CHARS) return best;

  for (let i = 1; i < qualities.length; i++) {
    best = canvas.toDataURL('image/jpeg', qualities[i]);
    if (best.length <= MAX_DATA_URL_CHARS) return best;
  }

  // Final safeguard: scale down by 75% if still over budget
  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = Math.max(240, Math.round(canvas.width * 0.75));
  smallCanvas.height = Math.max(180, Math.round(canvas.height * 0.75));
  const sCtx = smallCanvas.getContext('2d');
  if (sCtx) {
    sCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
    return smallCanvas.toDataURL('image/jpeg', 0.48);
  }
  return best;
}

export async function compressPhotoFromBlob(
  blob: Blob,
  meta: PhotoStampMeta
): Promise<CompressedPhotoResult> {
  const img = await loadImageFromBlob(blob);
  const srcW = img.naturalWidth || img.width || 640;
  const srcH = img.naturalHeight || img.height || 480;
  const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(srcW, srcH));
  const width = Math.max(240, Math.round(srcW * scale));
  const height = Math.max(180, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Perangkat tidak mendukung pemrosesan gambar Canvas.');
  }

  const verificationCode =
    meta.verificationCode || generateVerificationCode(meta);

  ctx.drawImage(img, 0, 0, width, height);
  await drawStampOverlay(ctx, width, height, meta, verificationCode);

  const dataUrl = encodeCanvasToBudget(canvas);
  const compressedBytes = Math.round((dataUrl.length * 3) / 4);

  return {
    dataUrl,
    originalKb: Math.max(1, Math.round(blob.size / 1024)),
    compressedKb: Math.max(1, Math.round(compressedBytes / 1024)),
    width,
    height,
    verificationCode,
  };
}

export async function compressPhotoFromVideo(
  video: HTMLVideoElement,
  meta: PhotoStampMeta
): Promise<CompressedPhotoResult> {
  const srcW = video.videoWidth || 640;
  const srcH = video.videoHeight || 480;
  const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(srcW, srcH));
  const width = Math.max(240, Math.round(srcW * scale));
  const height = Math.max(180, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Perangkat tidak mendukung pemrosesan gambar Canvas.');
  }

  const verificationCode =
    meta.verificationCode || generateVerificationCode(meta);

  ctx.drawImage(video, 0, 0, width, height);
  await drawStampOverlay(ctx, width, height, meta, verificationCode);

  const rawEstimateKb = Math.max(1, Math.round((srcW * srcH * 0.35) / 1024));
  const dataUrl = encodeCanvasToBudget(canvas);
  const compressedBytes = Math.round((dataUrl.length * 3) / 4);

  return {
    dataUrl,
    originalKb: rawEstimateKb,
    compressedKb: Math.max(1, Math.round(compressedBytes / 1024)),
    width,
    height,
    verificationCode,
  };
}

export function formatWibTimestamp(date = new Date()): string {
  try {
    return (
      new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(date) + ' WIB'
    );
  } catch {
    return date.toLocaleString('id-ID');
  }
}
