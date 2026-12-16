/**
 * Client-side photo downscaling, JPEG compression, and GPS/timestamp watermarking
 * for SIJAGA Lapor (DLAW, DLAK, DLP, SAKIT).
 *
 * Ensures captured photos from high-resolution Android cameras (3-10 MB) are
 * automatically shrunk to lightweight ~20-35 KB JPEGs that upload instantly on
 * mobile networks and fit safely inside both server JSON DB and Google Sheets cells.
 */

export interface PhotoStampMeta {
  reportType: string;
  employeeName: string;
  activityName: string;
  activityLocation: string;
  latitude?: number | null;
  longitude?: number | null;
  gpsAccuracy?: number | null;
  capturedAtLabel: string;
}

export interface CompressedPhotoResult {
  dataUrl: string;
  originalKb: number;
  compressedKb: number;
  width: number;
  height: number;
}

const MAX_DIMENSION_PX = 640;
const MAX_DATA_URL_CHARS = 44000; // Fits safely under Google Sheets' 50,000-char cell limit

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

function drawStampOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  meta: PhotoStampMeta
) {
  const padX = Math.max(10, Math.round(width * 0.025));
  const fontSizeMain = Math.max(11, Math.min(14, Math.round(width * 0.023)));
  const fontSizeSub = Math.max(10, Math.min(12, Math.round(width * 0.019)));
  const lineGap = Math.round(fontSizeSub * 1.38);

  const lines: string[] = [];
  const headerLine = `${meta.reportType} · ${meta.capturedAtLabel}`;
  lines.push(headerLine);

  if (meta.latitude != null && meta.longitude != null) {
    const accStr =
      meta.gpsAccuracy != null ? ` (±${Math.round(meta.gpsAccuracy)}m)` : '';
    lines.push(
      `GPS: ${meta.latitude.toFixed(6)}, ${meta.longitude.toFixed(6)}${accStr}`
    );
  } else {
    lines.push('GPS: Koordinat tidak tersedia');
  }

  const placeText = [meta.activityName.trim(), meta.activityLocation.trim()]
    .filter(Boolean)
    .join(' — ');
  if (placeText) {
    lines.push(placeText.slice(0, 68));
  }

  if (meta.employeeName.trim()) {
    lines.push(`Pelapor: ${meta.employeeName.trim().slice(0, 56)}`);
  }

  const boxHeight = padX + lines.length * lineGap + 10;
  const boxTop = height - boxHeight;

  ctx.save();
  ctx.fillStyle = 'rgba(12, 27, 36, 0.78)';
  ctx.fillRect(0, boxTop, width, boxHeight);

  // Subtle top accent hairline
  ctx.fillStyle = 'rgba(45, 212, 191, 0.85)';
  ctx.fillRect(0, boxTop, width, 2);

  let y = boxTop + padX + fontSizeMain * 0.65;
  lines.forEach((line, idx) => {
    ctx.font =
      idx === 0
        ? `600 ${fontSizeMain}px ui-sans-serif, system-ui, sans-serif`
        : `500 ${fontSizeSub}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillStyle = idx === 0 ? '#5EEAD4' : '#F8FAFC';
    ctx.fillText(line, padX, y, width - padX * 2);
    y += lineGap;
  });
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

  ctx.drawImage(img, 0, 0, width, height);
  drawStampOverlay(ctx, width, height, meta);

  const dataUrl = encodeCanvasToBudget(canvas);
  const compressedBytes = Math.round((dataUrl.length * 3) / 4);

  return {
    dataUrl,
    originalKb: Math.max(1, Math.round(blob.size / 1024)),
    compressedKb: Math.max(1, Math.round(compressedBytes / 1024)),
    width,
    height,
  };
}

export function compressPhotoFromVideo(
  video: HTMLVideoElement,
  meta: PhotoStampMeta
): CompressedPhotoResult {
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

  ctx.drawImage(video, 0, 0, width, height);
  drawStampOverlay(ctx, width, height, meta);

  const rawEstimateKb = Math.max(1, Math.round((srcW * srcH * 0.35) / 1024));
  const dataUrl = encodeCanvasToBudget(canvas);
  const compressedBytes = Math.round((dataUrl.length * 3) / 4);

  return {
    dataUrl,
    originalKb: rawEstimateKb,
    compressedKb: Math.max(1, Math.round(compressedBytes / 1024)),
    width,
    height,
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
