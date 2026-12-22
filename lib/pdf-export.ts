import { jsPDF } from 'jspdf';
import autoTable, { CellHookData } from 'jspdf-autotable';
import {
  Employee,
  FieldReport,
  FilterState,
  HolidayItem,
  LeaveQuotaMap,
  LeaveRequest,
  LeaveSettings,
  MonthSchedule,
  ScheduleStore,
  ShiftCodeConfig,
  ShiftColorTone,
} from './types';
import {
  formatIsoDate,
  getDaysInMonth,
  getShortFacilityName,
  INDONESIAN_MONTHS,
} from './schedule-defaults';
import {
  computeEmployeeLeaveSummaries,
  computeFacilityLeaveStrength,
  DEFAULT_LEAVE_SETTINGS,
} from './leave-utils';
import { computeWorkReport } from './report-utils';

export type PdfReportType =
  | 'schedule'
  | 'recap'
  | 'leave-monthly-takers'
  | 'leave-recap'
  | 'field-report-recap'
  | 'ceremony-report-recap'
  | 'monthly-report'
  | 'annual-report';
export type PdfPaperSize = 'a4' | 'f4';
export type PdfDeliveryMode = 'new-tab' | 'download';

export interface PdfExportOptions {
  reportType: PdfReportType;
  paperSize: PdfPaperSize;
  deliveryMode?: PdfDeliveryMode;
  includeLegend: boolean;
  includeSignature: boolean;
  cityAndDate: string;
  leftSignerRole: string;
  leftSignerName: string;
  leftSignerNip: string;
  rightSignerRole: string;
  rightSignerName: string;
  rightSignerNip: string;
}

const DAY_2CHAR = ['Mg', 'Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb'] as const;

const PDF_TONE_RGB: Record<
  ShiftColorTone,
  { fill: [number, number, number]; text: [number, number, number] }
> = {
  red: { fill: [220, 38, 38], text: [255, 255, 255] },
  teal: { fill: [13, 148, 136], text: [255, 255, 255] },
  cyan: { fill: [8, 145, 178], text: [255, 255, 255] },
  sky: { fill: [2, 132, 199], text: [255, 255, 255] },
  blue: { fill: [37, 99, 235], text: [255, 255, 255] },
  indigo: { fill: [67, 56, 202], text: [255, 255, 255] },
  violet: { fill: [126, 34, 206], text: [255, 255, 255] },
  amber: { fill: [251, 191, 36], text: [15, 23, 42] },
  orange: { fill: [234, 88, 12], text: [255, 255, 255] },
  rose: { fill: [219, 39, 119], text: [255, 255, 255] },
  emerald: { fill: [5, 150, 105], text: [255, 255, 255] },
  green: { fill: [22, 101, 52], text: [255, 255, 255] },
  lime: { fill: [77, 124, 15], text: [255, 255, 255] },
  slate: { fill: [51, 65, 85], text: [255, 255, 255] },
  fuchsia: { fill: [162, 28, 175], text: [255, 255, 255] },
  yellow: { fill: [250, 204, 21], text: [15, 23, 42] },
  zinc: { fill: [39, 39, 42], text: [255, 255, 255] },
};

function createPdfDoc(paperSize: PdfPaperSize): jsPDF {
  if (paperSize === 'f4') {
    // Indonesian Folio / F4 landscape: 330mm x 215mm
    return new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: [330, 215],
    });
  }
  return new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
}

const LOGO_JAYA_RAYA_URL = '/assets/aistudio/logo_jaya_raya_39f2d81c.png';
const LOGO_KESEHATAN_URL = '/assets/aistudio/logo_kesehatan_21921a03.png';

interface CachedPdfLogo {
  dataUrl: string;
  width: number;
  height: number;
}

interface InstitutionalLogoCache {
  jayaRaya: CachedPdfLogo | null;
  kesehatan: CachedPdfLogo | null;
}

let cachedLogos: InstitutionalLogoCache | null = null;
let loadingLogosPromise: Promise<InstitutionalLogoCache> | null = null;

function loadImageAsCanvasPng(src: string): Promise<CachedPdfLogo | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || 200;
        const h = img.naturalHeight || img.height || 200;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          width: w,
          height: h,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function areInstitutionalLogosLoaded(): boolean {
  return Boolean(cachedLogos && (cachedLogos.jayaRaya || cachedLogos.kesehatan));
}

export async function preloadInstitutionalLogos(): Promise<InstitutionalLogoCache> {
  if (cachedLogos && cachedLogos.jayaRaya && cachedLogos.kesehatan) {
    return cachedLogos;
  }
  if (!loadingLogosPromise) {
    loadingLogosPromise = Promise.all([
      loadImageAsCanvasPng(LOGO_JAYA_RAYA_URL),
      loadImageAsCanvasPng(LOGO_KESEHATAN_URL),
    ]).then(([jayaRaya, kesehatan]) => {
      cachedLogos = { jayaRaya, kesehatan };
      loadingLogosPromise = null;
      return cachedLogos;
    });
  }
  return loadingLogosPromise;
}

function drawInstitutionalHeader(
  doc: jsPDF,
  title: string,
  subtitle: string,
  filterSummary: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 10;

  // Institutional Kop Surat Logos (Left: DKI Jakarta Jaya Raya, Right: Kesehatan / Puskesmas)
  const logoMaxH = 14.5;
  if (cachedLogos?.jayaRaya) {
    try {
      const { dataUrl, width, height } = cachedLogos.jayaRaya;
      const ratio = width && height ? width / height : 0.88;
      const drawW = logoMaxH * ratio;
      doc.addImage(dataUrl, 'PNG', marginX + 2, 6.0, drawW, logoMaxH, undefined, 'FAST');
    } catch {
      // Skip if image cannot be embedded
    }
  }
  if (cachedLogos?.kesehatan) {
    try {
      const { dataUrl, width, height } = cachedLogos.kesehatan;
      const ratio = width && height ? width / height : 0.91;
      const drawW = logoMaxH * ratio;
      doc.addImage(
        dataUrl,
        'PNG',
        pageWidth - marginX - 2 - drawW,
        6.0,
        drawW,
        logoMaxH,
        undefined,
        'FAST'
      );
    } catch {
      // Skip if image cannot be embedded
    }
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.text(
    'PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA',
    pageWidth / 2,
    10.6,
    { align: 'center' }
  );

  doc.setFontSize(11.2);
  doc.text(
    'DINAS KESEHATAN — PUSKESMAS KEPULAUAN SERIBU SELATAN',
    pageWidth / 2,
    15.6,
    { align: 'center' }
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'SIJAGA — Sistem Informasi Jam Kerja dan Cuti Pegawai',
    pageWidth / 2,
    19.3,
    { align: 'center' }
  );

  // Double hairline institutional border
  doc.setDrawColor(15, 118, 110);
  doc.setLineWidth(0.6);
  doc.line(marginX, 21.8, pageWidth - marginX, 21.8);
  doc.setLineWidth(0.2);
  doc.line(marginX, 22.7, pageWidth - marginX, 22.7);

  // Report Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(title, pageWidth / 2, 27.6, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(subtitle, pageWidth / 2, 31.8, { align: 'center' });

  doc.setFontSize(7.5);
  doc.text(filterSummary, marginX, 36.2);

  return 38.8;
}

function drawPhotoThumbnailInCell(
  doc: jsPDF,
  data: CellHookData,
  photoDataUrl: string | undefined,
  photoDriveUrl?: string
): void {
  const { x, y, width, height } = data.cell;
  if (!photoDataUrl || !photoDataUrl.startsWith('data:image/')) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    if (photoDriveUrl) {
      doc.setTextColor(3, 105, 161);
      doc.text('Lihat Drive', x + width / 2, y + height / 2 + 1, {
        align: 'center',
      });
      try {
        doc.link(x, y, width, height, { url: photoDriveUrl });
      } catch {
        // Ignore link error
      }
    } else {
      doc.setTextColor(148, 163, 184);
      doc.text('-', x + width / 2, y + height / 2 + 1, { align: 'center' });
    }
    return;
  }

  try {
    const pad = 1.4;
    const maxW = Math.max(4, width - pad * 2);
    const maxH = Math.max(4, height - pad * 2);
    const props = doc.getImageProperties(photoDataUrl);
    const ratio =
      props.width && props.height ? props.width / props.height : 1.33;
    let drawW = maxW;
    let drawH = drawW / ratio;
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * ratio;
    }
    const drawX = x + (width - drawW) / 2;
    const drawY = y + (height - drawH) / 2;
    const fmt = photoDataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
    doc.addImage(photoDataUrl, fmt, drawX, drawY, drawW, drawH, undefined, 'FAST');

    if (photoDriveUrl) {
      try {
        doc.link(drawX, drawY, drawW, drawH, { url: photoDriveUrl });
      } catch {
        // Ignore link error
      }
    }
  } catch {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(100, 116, 139);
    doc.text('Foto ada', x + width / 2, y + height / 2 + 1, {
      align: 'center',
    });
  }
}

function drawLegendAndSignature(
  doc: jsPDF,
  startY: number,
  shiftCodes: ShiftCodeConfig[],
  monthHolidays: HolidayItem[],
  options: PdfExportOptions
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 10;
  let y = startY + 4;

  // Legend & Month Holidays block
  if (options.includeLegend) {
    if (y > pageHeight - 28) {
      doc.addPage();
      y = 14;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(15, 23, 42);
    doc.text('Keterangan Kode Jam Kerja:', marginX, y);
    y += 3.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(71, 85, 105);

    const legendParts = shiftCodes.map(
      (sc) =>
        `${sc.code}: ${sc.label}${sc.hours > 0 ? ` (${sc.startTime}–${sc.endTime}, ${sc.hours}j)` : ''}`
    );
    const wrappedLegend = doc.splitTextToSize(
      legendParts.join('   |   '),
      pageWidth - marginX * 2
    );
    doc.text(wrappedLegend, marginX, y);
    y += wrappedLegend.length * 3.2 + 1.5;

    if (monthHolidays.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(159, 18, 57);
      const holText =
        'Hari Libur Nasional Bulan Ini: ' +
        monthHolidays.map((h) => `${h.date.slice(8, 10)} (${h.name})`).join('  ·  ');
      const wrappedHol = doc.splitTextToSize(holText, pageWidth - marginX * 2);
      doc.text(wrappedHol, marginX, y);
      y += wrappedHol.length * 3.2 + 2;
    }
  }

  // Official Signature Block
  if (options.includeSignature) {
    const neededHeight = 32;
    if (y + neededHeight > pageHeight - 10) {
      doc.addPage();
      y = 18;
    } else {
      y += 4;
    }

    const leftCenterX = marginX + 52;
    const rightCenterX = pageWidth - marginX - 52;

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);

    // Date line on right
    doc.text(options.cityAndDate, rightCenterX, y, { align: 'center' });
    y += 4.2;

    doc.text('Mengetahui,', leftCenterX, y, { align: 'center' });
    doc.text('Dibuat Oleh,', rightCenterX, y, { align: 'center' });
    y += 4;

    doc.setFont('helvetica', 'bold');
    doc.text(options.leftSignerRole, leftCenterX, y, { align: 'center' });
    doc.text(options.rightSignerRole, rightCenterX, y, { align: 'center' });

    // Space for wet signature
    y += 16;

    doc.setFont('helvetica', 'bold');
    doc.text(options.leftSignerName || '........................................', leftCenterX, y, {
      align: 'center',
    });
    doc.text(options.rightSignerName || '........................................', rightCenterX, y, {
      align: 'center',
    });

    y += 3.8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    if (options.leftSignerNip) {
      doc.text(`NIP. ${options.leftSignerNip}`, leftCenterX, y, { align: 'center' });
    }
    if (options.rightSignerNip) {
      doc.text(`NIP. ${options.rightSignerNip}`, rightCenterX, y, { align: 'center' });
    }
  }
}

function addPageFooters(doc: jsPDF): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Dicetak dari SIJAGA (Sistem Informasi Jam Kerja dan Cuti Pegawai) — PKM Kepulauan Seribu Selatan',
      10,
      pageHeight - 5.5
    );
    doc.text(
      `Halaman ${i} dari ${totalPages}`,
      pageWidth - 10,
      pageHeight - 5.5,
      { align: 'right' }
    );
  }
}

function buildFilterSummary(filters: FilterState, employeeCount: number): string {
  const parts: string[] = [
    `Tempat Tugas: ${filters.tempatTugas || 'Semua Lokasi'}`,
    `Kelompok Jadwal: ${filters.jadwalJamKerja || 'Semua'}`,
    `Status: ${filters.statusKepegawaian || 'Semua'}`,
  ];
  if (filters.jabatan) parts.push(`Jabatan: ${filters.jabatan}`);
  if (filters.shiftCodeFilter) {
    parts.push(
      `Filter Kode: ${filters.shiftCodeFilter === '__EMPTY__' ? 'Belum Terisi' : filters.shiftCodeFilter}`
    );
  }
  parts.push(`Total: ${employeeCount} Pegawai`);
  return parts.join('   |   ');
}

function compactPdfCode(code: string): string {
  // Keep readable in tight 31-column landscape layout
  if (code === 'Normal J') return 'Nrm J';
  if (code === 'Normal') return 'Nrm';
  if (code === 'Rajal N') return 'Rj N';
  if (code === 'Rajal J') return 'Rj J';
  if (code === 'Rajal S') return 'Rj S';
  return code;
}

function deliverPdfDocument(
  doc: jsPDF,
  filename: string,
  deliveryMode: PdfDeliveryMode = 'new-tab'
): string {
  doc.setProperties({
    title: filename.replace(/\.pdf$/i, ''),
    subject: 'Laporan Resmi SIJAGA — PKM Kepulauan Seribu Selatan',
  });

  if (deliveryMode === 'download') {
    doc.save(filename);
    return filename;
  }

  // Default: open PDF in a popup new browser tab via Blob URL & anchor element
  try {
    const pdfBlob = doc.output('blob');
    const blobUrl = URL.createObjectURL(pdfBlob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Keep Blob URL active long enough for viewing, printing, or saving inside the new tab
    setTimeout(() => {
      try {
        URL.revokeObjectURL(blobUrl);
      } catch {
        // Ignore cleanup errors
      }
    }, 10 * 60 * 1000);
  } catch {
    doc.save(filename);
  }

  return filename;
}

function formatIsoDateShortId(iso: string): string {
  const parts = (iso || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso || '-';
  const [y, m, d] = parts;
  const mName = INDONESIAN_MONTHS[m - 1]?.slice(0, 3) || String(m);
  return `${d} ${mName} ${y}`;
}

function getFieldReportTypeLabelPdf(type: string): string {
  switch (type) {
    case 'DLAW':
      return 'Dinas Luar Awal';
    case 'DLAK':
      return 'Dinas Luar Akhir';
    case 'DLP':
      return 'Dinas Luar Penuh';
    case 'SAKIT':
      return 'Sakit';
    case 'UPACARA':
      return 'Upacara';
    default:
      return type;
  }
}

export interface LeavePdfExtraData {
  schedules: ScheduleStore;
  leaveQuotas: LeaveQuotaMap;
  leaveSettings: LeaveSettings;
  leaveRequests?: LeaveRequest[];
  fieldReports?: FieldReport[];
}

export function generateSchedulePdf(
  employees: Employee[],
  monthSchedule: MonthSchedule,
  shiftCodes: ShiftCodeConfig[],
  holidays: HolidayItem[],
  filters: FilterState,
  options: PdfExportOptions,
  leaveExtra?: LeavePdfExtraData
): string {
  const deliveryMode: PdfDeliveryMode = options.deliveryMode || 'new-tab';
  const doc = createPdfDoc(options.paperSize);
  const { year, month } = filters;
  const monthName = INDONESIAN_MONTHS[month - 1];
  const daysInMonth = getDaysInMonth(year, month);
  const shiftMap = new Map(shiftCodes.map((s) => [s.code, s]));

  const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`;
  const monthHolidays = holidays.filter((h) => h.date.startsWith(monthPrefix));
  const holidayDates = new Set(holidays.map((h) => h.date));

  if (
    options.reportType === 'monthly-report' ||
    options.reportType === 'annual-report'
  ) {
    const isAnnual = options.reportType === 'annual-report';
    const report = computeWorkReport({
      mode: isAnnual ? 'annual' : 'monthly',
      year,
      month,
      employees,
      schedules: leaveExtra?.schedules || { [`${year}-${String(month).padStart(2, '0')}`]: monthSchedule },
      holidays,
      shiftCodes,
      leaveQuotas: leaveExtra?.leaveQuotas || {},
      leaveSettings: leaveExtra?.leaveSettings || DEFAULT_LEAVE_SETTINGS,
    });

    const startY = drawInstitutionalHeader(
      doc,
      isAnnual
        ? `LAPORAN TAHUNAN JAM KERJA & CUTI PEGAWAI TAHUN ${year}`
        : `LAPORAN BULANAN JAM KERJA & CUTI PEGAWAI`,
      isAnnual
        ? `Periode: Januari – Desember ${year}`
        : `Periode: ${monthName} ${year}`,
      buildFilterSummary(filters, employees.length)
    );

    // Table 1: Summary by Tempat Kerja & Status Kepegawaian
    const facHead = [
      'No',
      'Tempat Kerja',
      'Pegawai',
      'Hari Kerja',
      'Total Jam',
      'OFF',
      'Cuti (CT)',
      'Izin',
      'Rata-rata Jam',
    ];
    const facBody = report.facilitySummaries.map((g, idx) => [
      String(idx + 1),
      g.key,
      String(g.employeeCount),
      g.workDays.toLocaleString('id-ID'),
      g.totalHours.toLocaleString('id-ID'),
      g.offDays.toLocaleString('id-ID'),
      String(g.leaveDays),
      String(g.izinDays),
      String(g.avgHoursPerEmployee),
    ]);

    autoTable(doc, {
      startY,
      head: [facHead],
      body: facBody,
      margin: { left: 10, right: 10, bottom: 12 },
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7.2,
        cellPadding: 1.8,
        textColor: [30, 41, 59],
        lineColor: [203, 213, 225],
        lineWidth: 0.15,
      },
      headStyles: {
        fillColor: [15, 118, 110],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { halign: 'left' },
        2: { halign: 'right', cellWidth: 18 },
        3: { halign: 'right', cellWidth: 22 },
        4: { halign: 'right', cellWidth: 24 },
        5: { halign: 'right', cellWidth: 18 },
        6: { halign: 'right', cellWidth: 20 },
        7: { halign: 'right', cellWidth: 16 },
        8: { halign: 'right', cellWidth: 26 },
      },
    });

    const afterFacY =
      ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY || startY + 20) + 5;

    // Table 2: Summary by Status Kepegawaian
    const stHead = [
      'Status Kepegawaian',
      'Pegawai',
      'Hari Kerja',
      'Total Jam',
      'OFF',
      'Cuti (CT)',
      'Izin',
      'Rata-rata Jam',
    ];
    const stBody = report.statusSummaries.map((g) => [
      g.label,
      String(g.employeeCount),
      g.workDays.toLocaleString('id-ID'),
      g.totalHours.toLocaleString('id-ID'),
      g.offDays.toLocaleString('id-ID'),
      String(g.leaveDays),
      String(g.izinDays),
      String(g.avgHoursPerEmployee),
    ]);

    autoTable(doc, {
      startY: afterFacY,
      head: [stHead],
      body: stBody,
      margin: { left: 10, right: 10, bottom: 12 },
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7.2,
        cellPadding: 1.8,
        textColor: [30, 41, 59],
        lineColor: [203, 213, 225],
        lineWidth: 0.15,
      },
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      columnStyles: {
        0: { halign: 'left', fontStyle: 'bold' },
        1: { halign: 'right', cellWidth: 20 },
        2: { halign: 'right', cellWidth: 24 },
        3: { halign: 'right', cellWidth: 26 },
        4: { halign: 'right', cellWidth: 20 },
        5: { halign: 'right', cellWidth: 22 },
        6: { halign: 'right', cellWidth: 18 },
        7: { halign: 'right', cellWidth: 26 },
      },
    });

    const afterStatusY =
      ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY || afterFacY + 20) + 6;

    // Table 3: Detailed Employee Table
    const empHead = isAnnual
      ? [
          'No',
          'Nama Pegawai',
          'NIP',
          'Tempat Kerja',
          'Status',
          'Kelompok',
          'Hari Kerja',
          'Total Jam',
          'Shift',
          'Rajal',
          'Normal',
          'OFF',
          'CT',
          'Izin',
          'Sisa Cuti',
        ]
      : [
          'No',
          'Nama Pegawai',
          'NIP',
          'Tempat Kerja',
          'Status',
          'Kelompok',
          'Hari Kerja',
          'Total Jam',
          'Shift',
          'Rajal',
          'Normal',
          'OFF',
          'CT',
          'Izin',
        ];

    const empBody = report.employeeRows.map((row, idx) => {
      const base = [
        String(idx + 1),
        row.employee.nama,
        row.employee.nip || '-',
        getShortFacilityName(row.employee.tempatTugas),
        row.employee.statusKepegawaian,
        row.employee.jadwalJamKerja,
        String(row.workDays),
        row.totalHours.toLocaleString('id-ID'),
        String(row.shiftDays),
        String(row.rajalDays),
        String(row.normalDays),
        String(row.offDays),
        String(row.leaveDays),
        String(row.izinDays),
      ];
      if (isAnnual) {
        base.push(`${row.remainingLeave}/${row.quota}`);
      }
      return base;
    });

    const empFoot = isAnnual
      ? [
          '',
          'TOTAL KESELURUHAN',
          '',
          `${report.totals.employeeCount} Pegawai`,
          '',
          '',
          report.totals.workDays.toLocaleString('id-ID'),
          report.totals.totalHours.toLocaleString('id-ID'),
          String(report.totals.shiftDays),
          String(report.totals.rajalDays),
          String(report.totals.normalDays),
          String(report.totals.offDays),
          String(report.totals.leaveDays),
          String(report.totals.izinDays),
          '',
        ]
      : [
          '',
          'TOTAL KESELURUHAN',
          '',
          `${report.totals.employeeCount} Pegawai`,
          '',
          '',
          report.totals.workDays.toLocaleString('id-ID'),
          report.totals.totalHours.toLocaleString('id-ID'),
          String(report.totals.shiftDays),
          String(report.totals.rajalDays),
          String(report.totals.normalDays),
          String(report.totals.offDays),
          String(report.totals.leaveDays),
          String(report.totals.izinDays),
        ];

    autoTable(doc, {
      startY: afterStatusY,
      head: [empHead],
      body: empBody,
      foot: [empFoot],
      margin: { left: 10, right: 10, bottom: 12 },
      theme: 'grid',
      showHead: 'everyPage',
      showFoot: 'lastPage',
      styles: {
        font: 'helvetica',
        fontSize: 6.5,
        cellPadding: 1.4,
        textColor: [30, 41, 59],
        lineColor: [203, 213, 225],
        lineWidth: 0.14,
      },
      headStyles: {
        fillColor: [15, 118, 110],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        halign: 'right',
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { halign: 'left' },
        2: { halign: 'left', cellWidth: 30 },
        3: { halign: 'left', cellWidth: 34 },
        4: { halign: 'center', cellWidth: 17 },
        5: { halign: 'center', cellWidth: 18 },
        6: { halign: 'right', cellWidth: 14 },
        7: { halign: 'right', cellWidth: 16, fontStyle: 'bold' },
        8: { halign: 'right', cellWidth: 11 },
        9: { halign: 'right', cellWidth: 11 },
        10: { halign: 'right', cellWidth: 12 },
        11: { halign: 'right', cellWidth: 11 },
        12: { halign: 'right', cellWidth: 11 },
        13: { halign: 'right', cellWidth: 11 },
      },
    });

    const finalReportY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY || afterStatusY + 20;

    drawLegendAndSignature(
      doc,
      finalReportY,
      shiftCodes,
      isAnnual ? holidays.filter((h) => h.date.startsWith(`${year}-`)) : monthHolidays,
      { ...options, includeLegend: false }
    );
    addPageFooters(doc);

    const filename = isAnnual
      ? `LAPORAN_TAHUNAN_JAM_KERJA_CUTI_${year}.pdf`
      : `LAPORAN_BULANAN_JAM_KERJA_CUTI_${monthName.toUpperCase()}_${year}.pdf`;
    return deliverPdfDocument(doc, filename, deliveryMode);
  }

  // Dedicated Monthly Ceremony Recap PDF (Laporan Rekap Upacara dengan Foto)
  if (options.reportType === 'ceremony-report-recap') {
    const allReports = leaveExtra?.fieldReports || [];
    const monthPrefixNoDash = `${year}-${String(month).padStart(2, '0')}`;
    const ceremonyReports = allReports
      .filter(
        (r) =>
          r.reportType === 'UPACARA' &&
          (r.activityDate || '').startsWith(monthPrefixNoDash)
      )
      .sort((a, b) =>
        (a.activityDate || '').localeCompare(b.activityDate || '')
      );

    let approvedCount = 0;
    let pendingCount = 0;
    let rejectedCount = 0;
    let withPhotoCount = 0;
    for (const r of ceremonyReports) {
      if (r.status === 'approved') approvedCount++;
      else if (r.status === 'rejected') rejectedCount++;
      else pendingCount++;
      if (r.photoDataUrl || r.photoDriveUrl) withPhotoCount++;
    }

    const summaryLine = [
      `Periode: ${monthName} ${year}`,
      `Total Upacara: ${ceremonyReports.length} Laporan`,
      `Disetujui: ${approvedCount}`,
      `Menunggu: ${pendingCount}`,
      `Ditolak: ${rejectedCount}`,
      `Foto Terlampir: ${withPhotoCount}`,
    ].join('   |   ');

    const startY = drawInstitutionalHeader(
      doc,
      `LAPORAN REKAPITULASI UPACARA — ${monthName.toUpperCase()} ${year}`,
      'Daftar Pegawai Peserta Upacara / Apel Resmi Disertai Foto Bukti & Validasi GPS',
      summaryLine
    );

    const headRow = [
      'No',
      'Tanggal',
      'Nama Pegawai & NIP',
      'Tempat Tugas',
      'Nama Kegiatan & Tempat',
      'Wilayah GPS & Koordinat',
      'Kode QR',
      'Foto',
      'Status & Validator',
    ];

    const bodyRows =
      ceremonyReports.length > 0
        ? ceremonyReports.map((rep, idx) => {
            const wilayahParts = [
              rep.gpsKelurahan ? `Kel. ${rep.gpsKelurahan}` : '',
              rep.gpsKecamatan ? `Kec. ${rep.gpsKecamatan}` : '',
            ].filter(Boolean);
            const wilayahText =
              wilayahParts.length > 0
                ? wilayahParts.join(', ')
                : rep.gpsAddress || '';
            const coordText =
              rep.latitude != null && rep.longitude != null
                ? `${rep.latitude.toFixed(5)}, ${rep.longitude.toFixed(5)}`
                : 'GPS tidak tercatat';
            const gpsCell = wilayahText
              ? `${wilayahText}\n${coordText}`
              : coordText;

            const statusLabel =
              rep.status === 'approved'
                ? 'Disetujui'
                : rep.status === 'rejected'
                  ? 'Ditolak'
                  : 'Menunggu';
            const statusCell = rep.validatedBy
              ? `${statusLabel}\n(${rep.validatedBy})`
              : statusLabel;

            return [
              String(idx + 1),
              formatIsoDateShortId(rep.activityDate),
              `${rep.employeeName}\nNIP. ${rep.employeeNip || '-'}`,
              getShortFacilityName(rep.tempatTugas),
              `${rep.activityName}\nLokasi: ${rep.activityLocation}`,
              gpsCell,
              rep.verificationCode || '-',
              '',
              statusCell,
            ];
          })
        : [
            [
              '-',
              '-',
              `Tidak ada laporan upacara pada bulan ${monthName} ${year}.`,
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
            ],
          ];

    autoTable(doc, {
      startY,
      head: [headRow],
      body: bodyRows,
      margin: { left: 10, right: 10, bottom: 12 },
      theme: 'grid',
      showHead: 'everyPage',
      styles: {
        font: 'helvetica',
        fontSize: 6.8,
        cellPadding: 1.6,
        textColor: [30, 41, 59],
        lineColor: [203, 213, 225],
        lineWidth: 0.15,
        valign: 'middle',
      },
      headStyles: {
        fillColor: [15, 118, 110],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 20, halign: 'center' },
        2: { cellWidth: 44 },
        3: { cellWidth: 28 },
        4: { halign: 'left' },
        5: { cellWidth: 40 },
        6: { cellWidth: 22, halign: 'center' },
        7: { cellWidth: 28, halign: 'center' },
        8: { cellWidth: 26, halign: 'center' },
      },
      didParseCell: (data: CellHookData) => {
        if (data.section === 'body' && ceremonyReports.length > 0) {
          const rep = ceremonyReports[data.row.index];
          if (rep && (rep.photoDataUrl || rep.photoDriveUrl)) {
            data.cell.styles.minCellHeight = 22;
          }
          if (data.column.index === 8) {
            const val = String(data.cell.raw || '');
            if (val.startsWith('Disetujui')) {
              data.cell.styles.fillColor = [240, 253, 250];
              data.cell.styles.textColor = [15, 118, 110];
              data.cell.styles.fontStyle = 'bold';
            } else if (val.startsWith('Ditolak')) {
              data.cell.styles.fillColor = [254, 226, 226];
              data.cell.styles.textColor = [185, 28, 28];
              data.cell.styles.fontStyle = 'bold';
            } else if (val.startsWith('Menunggu')) {
              data.cell.styles.fillColor = [254, 243, 199];
              data.cell.styles.textColor = [146, 64, 14];
              data.cell.styles.fontStyle = 'bold';
            }
          }
        }
      },
      didDrawCell: (data: CellHookData) => {
        if (
          data.section === 'body' &&
          data.column.index === 7 &&
          ceremonyReports.length > 0
        ) {
          const rep = ceremonyReports[data.row.index];
          if (rep) {
            drawPhotoThumbnailInCell(
              doc,
              data,
              rep.photoDataUrl,
              rep.photoDriveUrl
            );
          }
        }
      },
    });

    const finalY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY || startY + 25;

    drawLegendAndSignature(doc, finalY, [], monthHolidays, {
      ...options,
      includeLegend: false,
    });
    addPageFooters(doc);

    const filename = `LAPORAN_REKAP_UPACARA_${monthName.toUpperCase()}_${year}.pdf`;
    return deliverPdfDocument(doc, filename, deliveryMode);
  }

  // Dedicated Monthly Field Report Recap PDF (Rekapitulasi & Validasi Lapor per Bulan)
  if (options.reportType === 'field-report-recap') {
    const allReports = leaveExtra?.fieldReports || [];
    const monthPrefixNoDash = `${year}-${String(month).padStart(2, '0')}`;
    const monthReports = allReports
      .filter((r) => (r.activityDate || '').startsWith(monthPrefixNoDash))
      .sort((a, b) =>
        (a.activityDate || '').localeCompare(b.activityDate || '')
      );

    let approvedCount = 0;
    let pendingCount = 0;
    let rejectedCount = 0;
    const typeCounts: Record<string, number> = {
      DLAW: 0,
      DLAK: 0,
      DLP: 0,
      SAKIT: 0,
      UPACARA: 0,
    };
    for (const r of monthReports) {
      if (r.status === 'approved') approvedCount++;
      else if (r.status === 'rejected') rejectedCount++;
      else pendingCount++;
      typeCounts[r.reportType] = (typeCounts[r.reportType] || 0) + 1;
    }

    const summaryLine = [
      `Periode: ${monthName} ${year}`,
      `Total: ${monthReports.length} Laporan`,
      `Disetujui: ${approvedCount}`,
      `Menunggu: ${pendingCount}`,
      `Ditolak: ${rejectedCount}`,
      `Rincian — DLAW:${typeCounts.DLAW} · DLAK:${typeCounts.DLAK} · DLP:${typeCounts.DLP} · SAKIT:${typeCounts.SAKIT} · UPACARA:${typeCounts.UPACARA}`,
    ].join('   |   ');

    const startY = drawInstitutionalHeader(
      doc,
      `REKAPITULASI & VALIDASI LAPOR PEGAWAI — ${monthName.toUpperCase()} ${year}`,
      'Laporan Dinas Luar (DLAW, DLAK, DLP), Sakit, dan Upacara Disertai Validasi GPS, Foto & QR',
      summaryLine
    );

    const headRow = [
      'No',
      'Tanggal',
      'Nama Pegawai & NIP',
      'Tempat Tugas',
      'Jenis',
      'Nama Kegiatan & Tempat',
      'Wilayah GPS & Koordinat',
      'Kode QR',
      'Foto',
      'Status & Validator',
    ];

    const bodyRows =
      monthReports.length > 0
        ? monthReports.map((rep, idx) => {
            const wilayahParts = [
              rep.gpsKelurahan ? `Kel. ${rep.gpsKelurahan}` : '',
              rep.gpsKecamatan ? `Kec. ${rep.gpsKecamatan}` : '',
            ].filter(Boolean);
            const wilayahText =
              wilayahParts.length > 0
                ? wilayahParts.join(', ')
                : rep.gpsAddress || '';
            const coordText =
              rep.latitude != null && rep.longitude != null
                ? `${rep.latitude.toFixed(5)}, ${rep.longitude.toFixed(5)}`
                : 'GPS tidak tercatat';
            const gpsCell = wilayahText
              ? `${wilayahText}\n${coordText}`
              : coordText;

            const statusLabel =
              rep.status === 'approved'
                ? 'Disetujui'
                : rep.status === 'rejected'
                  ? 'Ditolak'
                  : 'Menunggu';
            const statusCell = rep.validatedBy
              ? `${statusLabel}\n(${rep.validatedBy})`
              : statusLabel;

            return [
              String(idx + 1),
              formatIsoDateShortId(rep.activityDate),
              `${rep.employeeName}\nNIP. ${rep.employeeNip || '-'}`,
              getShortFacilityName(rep.tempatTugas),
              `${rep.reportType}\n${getFieldReportTypeLabelPdf(rep.reportType)}`,
              `${rep.activityName}\nLokasi: ${rep.activityLocation}`,
              gpsCell,
              rep.verificationCode || '-',
              '',
              statusCell,
            ];
          })
        : [
            [
              '-',
              '-',
              `Tidak ada laporan pegawai pada bulan ${monthName} ${year}.`,
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
            ],
          ];

    autoTable(doc, {
      startY,
      head: [headRow],
      body: bodyRows,
      margin: { left: 10, right: 10, bottom: 12 },
      theme: 'grid',
      showHead: 'everyPage',
      styles: {
        font: 'helvetica',
        fontSize: 6.5,
        cellPadding: 1.5,
        textColor: [30, 41, 59],
        lineColor: [203, 213, 225],
        lineWidth: 0.15,
        valign: 'middle',
      },
      headStyles: {
        fillColor: [15, 118, 110],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      columnStyles: {
        0: { cellWidth: 7, halign: 'center' },
        1: { cellWidth: 18, halign: 'center' },
        2: { cellWidth: 37 },
        3: { cellWidth: 23 },
        4: { cellWidth: 21, halign: 'center', fontStyle: 'bold' },
        5: { halign: 'left' },
        6: { cellWidth: 36 },
        7: { cellWidth: 19, halign: 'center' },
        8: { cellWidth: 22, halign: 'center' },
        9: { cellWidth: 24, halign: 'center' },
      },
      didParseCell: (data: CellHookData) => {
        if (data.section === 'body' && monthReports.length > 0) {
          const rep = monthReports[data.row.index];
          if (rep && (rep.photoDataUrl || rep.photoDriveUrl)) {
            data.cell.styles.minCellHeight = 17;
          }
          if (data.column.index === 9) {
            const val = String(data.cell.raw || '');
            if (val.startsWith('Disetujui')) {
              data.cell.styles.fillColor = [240, 253, 250];
              data.cell.styles.textColor = [15, 118, 110];
              data.cell.styles.fontStyle = 'bold';
            } else if (val.startsWith('Ditolak')) {
              data.cell.styles.fillColor = [254, 226, 226];
              data.cell.styles.textColor = [185, 28, 28];
              data.cell.styles.fontStyle = 'bold';
            } else if (val.startsWith('Menunggu')) {
              data.cell.styles.fillColor = [254, 243, 199];
              data.cell.styles.textColor = [146, 64, 14];
              data.cell.styles.fontStyle = 'bold';
            }
          }
        }
      },
      didDrawCell: (data: CellHookData) => {
        if (
          data.section === 'body' &&
          data.column.index === 8 &&
          monthReports.length > 0
        ) {
          const rep = monthReports[data.row.index];
          if (rep) {
            drawPhotoThumbnailInCell(
              doc,
              data,
              rep.photoDataUrl,
              rep.photoDriveUrl
            );
          }
        }
      },
    });

    const finalY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY || startY + 25;

    drawLegendAndSignature(doc, finalY, [], monthHolidays, {
      ...options,
      includeLegend: false,
    });
    addPageFooters(doc);

    const filename = `LAPORAN_REKAP_LAPOR_PEGAWAI_${monthName.toUpperCase()}_${year}.pdf`;
    return deliverPdfDocument(doc, filename, deliveryMode);
  }

  // Dedicated Monthly Leave Takers PDF (ONLY employees taking leave/izin in that month)
  if (options.reportType === 'leave-monthly-takers') {
    const schedules = leaveExtra?.schedules || {};
    const leaveQuotas = leaveExtra?.leaveQuotas || {};
    const leaveSettings = leaveExtra?.leaveSettings || DEFAULT_LEAVE_SETTINGS;
    const leaveRequests = leaveExtra?.leaveRequests || [];
    const shortMonth = monthName.slice(0, 3);
    const monthPrefixNoDash = `${year}-${String(month).padStart(2, '0')}`;

    const allSummaries = computeEmployeeLeaveSummaries(
      employees,
      schedules,
      monthSchedule,
      year,
      month,
      leaveQuotas,
      leaveSettings
    );
    const monthlyTakers = allSummaries.filter(
      (s) => s.monthLeaveCount > 0 || s.monthIzinCount > 0
    );

    // Map approved leave replacements for that month
    const replacementMap = new Map<string, string[]>();
    for (const req of leaveRequests) {
      if (req.status !== 'approved' || !req.replacementEmployeeName) continue;
      const matchesMonth =
        (Array.isArray(req.dates) &&
          req.dates.some((d) => d.year === year && d.month === month)) ||
        (req.startDate && req.startDate.startsWith(monthPrefixNoDash)) ||
        (req.endDate && req.endDate.startsWith(monthPrefixNoDash));
      if (!matchesMonth) continue;
      const list = replacementMap.get(req.employeeId) || [];
      if (!list.includes(req.replacementEmployeeName)) {
        list.push(req.replacementEmployeeName);
      }
      replacementMap.set(req.employeeId, list);
    }

    const totalCtDays = monthlyTakers.reduce(
      (sum, s) => sum + s.monthLeaveCount,
      0
    );
    const totalIzinDays = monthlyTakers.reduce(
      (sum, s) => sum + s.monthIzinCount,
      0
    );

    const takersSummaryLine = [
      `Periode: ${monthName} ${year}`,
      `Tempat Tugas: ${filters.tempatTugas || 'Semua Lokasi'}`,
      `Pegawai Mengambil Cuti/Izin: ${monthlyTakers.length} Pegawai`,
      `Total Cuti (CT): ${totalCtDays} Hari`,
      `Total Izin: ${totalIzinDays} Hari`,
    ].join('   |   ');

    const startY = drawInstitutionalHeader(
      doc,
      `LAPORAN DAFTAR PEGAWAI CUTI & IZIN — BULAN ${monthName.toUpperCase()} ${year}`,
      `Khusus Pegawai yang Mengambil Cuti Tahunan (CT) / Izin pada Bulan ${monthName} ${year}`,
      takersSummaryLine
    );

    const headRow = [
      'No',
      'Nama Pegawai & NIP',
      'Tempat Tugas & Jabatan',
      'Status',
      `Tanggal Cuti/Izin (${shortMonth} ${year})`,
      'Cuti (CT)',
      'Izin',
      'Pengganti Selama Cuti',
      `Cuti ${year}`,
      'Sisa Hak',
    ];

    const bodyRows =
      monthlyTakers.length > 0
        ? monthlyTakers.map((s, idx) => {
            const reps = replacementMap.get(s.emp.id) || [];
            const dateParts: string[] = [];
            if (s.monthLeaveDays.length > 0) {
              dateParts.push(
                `CT: ${s.monthLeaveDays.map((d) => `${d} ${shortMonth}`).join(', ')}`
              );
            }
            if (s.monthIzinCount > 0) {
              dateParts.push(`IZIN: ${s.monthIzinCount} hari`);
            }
            return [
              String(idx + 1),
              `${s.emp.nama}\nNIP. ${s.emp.nip || '-'}`,
              `${getShortFacilityName(s.emp.tempatTugas)}\n${s.emp.jabatan}`,
              s.emp.statusKepegawaian,
              dateParts.join('\n') || '-',
              s.monthLeaveCount > 0 ? `${s.monthLeaveCount} hr` : '-',
              s.monthIzinCount > 0 ? `${s.monthIzinCount} hr` : '-',
              reps.length > 0 ? reps.join(', ') : '-',
              `${s.annualLeaveCount} / ${s.annualQuota} hr`,
              `${s.remainingQuota} hr`,
            ];
          })
        : [
            [
              '-',
              `Tidak ada pegawai yang mengambil cuti atau izin pada bulan ${monthName} ${year}.`,
              '-',
              '-',
              '-',
              '0',
              '0',
              '-',
              '-',
              '-',
            ],
          ];

    const footRow =
      monthlyTakers.length > 0
        ? [
            '',
            `TOTAL PEGAWAI CUTI / IZIN (${monthlyTakers.length} Pegawai)`,
            '',
            '',
            '',
            `${totalCtDays} hr`,
            `${totalIzinDays} hr`,
            '',
            '',
            '',
          ]
        : undefined;

    autoTable(doc, {
      startY,
      head: [headRow],
      body: bodyRows,
      ...(footRow ? { foot: [footRow] } : {}),
      margin: { left: 10, right: 10, bottom: 12 },
      theme: 'grid',
      showHead: 'everyPage',
      showFoot: 'lastPage',
      styles: {
        font: 'helvetica',
        fontSize: 7,
        cellPadding: 1.7,
        textColor: [30, 41, 59],
        lineColor: [203, 213, 225],
        lineWidth: 0.15,
        valign: 'middle',
      },
      headStyles: {
        fillColor: [190, 24, 93],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        halign: 'right',
      },
      columnStyles: {
        0: { cellWidth: 9, halign: 'center' },
        1: { cellWidth: 48 },
        2: { cellWidth: 42 },
        3: { cellWidth: 18, halign: 'center' },
        4: { halign: 'left' },
        5: { cellWidth: 16, halign: 'right', fontStyle: 'bold' },
        6: { cellWidth: 14, halign: 'right' },
        7: { cellWidth: 38 },
        8: { cellWidth: 20, halign: 'right' },
        9: { cellWidth: 16, halign: 'right', fontStyle: 'bold' },
      },
      didParseCell: (data: CellHookData) => {
        if (data.section === 'foot' && data.column.index === 1) {
          data.cell.styles.halign = 'left';
        }
        if (data.section === 'body' && data.column.index === 5) {
          data.cell.styles.textColor = [190, 24, 93];
        }
      },
    });

    const finalY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY || startY + 25;

    drawLegendAndSignature(doc, finalY, [], monthHolidays, {
      ...options,
      includeLegend: false,
    });
    addPageFooters(doc);

    const filename = `LAPORAN_PEGAWAI_CUTI_${monthName.toUpperCase()}_${year}.pdf`;
    return deliverPdfDocument(doc, filename, deliveryMode);
  }

  const filterSummary = buildFilterSummary(filters, employees.length);

  if (options.reportType === 'leave-recap') {
    const schedules = leaveExtra?.schedules || {};
    const leaveQuotas = leaveExtra?.leaveQuotas || {};
    const leaveSettings = leaveExtra?.leaveSettings || DEFAULT_LEAVE_SETTINGS;
    const shortMonth = monthName.slice(0, 3);

    const summaries = computeEmployeeLeaveSummaries(
      employees,
      schedules,
      monthSchedule,
      year,
      month,
      leaveQuotas,
      leaveSettings
    );
    const facilityStrengths = computeFacilityLeaveStrength(
      employees,
      summaries,
      monthSchedule,
      year,
      month,
      leaveSettings
    );

    const startY = drawInstitutionalHeader(
      doc,
      `LAPORAN REKAPITULASI & KEKUATAN CUTI PEGAWAI — ${monthName.toUpperCase()} ${year}`,
      `Ringkasan Kekuatan Cuti per Tempat Tugas (Batas Maks. Serentak ${leaveSettings.maxConcurrentPct}%) & Sisa Hak Cuti Tahunan`,
      filterSummary
    );

    // Table 1: Kekuatan Cuti per Tempat Tugas
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text('A. Kekuatan Cuti Berdasarkan Tempat Tugas', 10, startY + 2);

    autoTable(doc, {
      startY: startY + 4,
      head: [
        [
          'Tempat Tugas',
          'Pegawai',
          `Batas/Hr (${leaveSettings.maxConcurrentPct}%)`,
          'Puncak Cuti',
          'Siaga Min',
          'Cuti Bln Ini',
          `Cuti Thn ${year}`,
          'Total Hak',
          'Sisa Hak',
        ],
      ],
      body: facilityStrengths.map((f) => [
        f.tempatTugas,
        String(f.totalEmployees),
        `${f.maxConcurrentAllowed} org`,
        f.peakConcurrentDay
          ? `${f.peakConcurrentCount} org (Tgl ${f.peakConcurrentDay})`
          : '0 org',
        `${f.minReadinessPct.toFixed(1)}%`,
        `${f.monthLeaveDaysTotal} hr`,
        `${f.annualLeaveDaysTotal} hr`,
        `${f.totalAnnualQuota} hr`,
        `${f.totalRemainingQuota} hr`,
      ]),
      margin: { left: 10, right: 10, bottom: 12 },
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7,
        cellPadding: 1.4,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.15,
      },
      headStyles: {
        fillColor: [15, 118, 110],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      columnStyles: {
        0: { halign: 'left' },
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'center' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'right' },
        8: { halign: 'right', fontStyle: 'bold' },
      },
    });

    const afterFacY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY || startY + 25;

    // Table 2: Rekap Cuti Setiap Pegawai
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text('B. Rekapitulasi Cuti & Sisa Hak Cuti Setiap Pegawai', 10, afterFacY + 6);

    autoTable(doc, {
      startY: afterFacY + 8,
      head: [
        [
          'No',
          'Nama Dengan Gelar',
          'Tempat Tugas',
          'Jadwal',
          `Tanggal Cuti (${shortMonth})`,
          'Cuti Bln',
          `Cuti ${year}`,
          'Hak',
          'Sisa',
          'Status',
        ],
      ],
      body: summaries.map((s) => [
        String(s.emp.no),
        s.emp.nama,
        getShortFacilityName(s.emp.tempatTugas),
        s.emp.jadwalJamKerja,
        s.monthLeaveDays.length > 0
          ? s.monthLeaveDays.map((d) => `${d} ${shortMonth}`).join(', ')
          : '-',
        String(s.monthLeaveCount),
        String(s.annualLeaveCount),
        String(s.annualQuota),
        String(s.remainingQuota),
        s.quotaStatus,
      ]),
      margin: { left: 10, right: 10, bottom: 12 },
      theme: 'grid',
      showHead: 'everyPage',
      styles: {
        font: 'helvetica',
        fontSize: 6.6,
        cellPadding: 1.2,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.15,
        valign: 'middle',
      },
      headStyles: {
        fillColor: [219, 39, 119],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { cellWidth: 46 },
        2: { cellWidth: 34 },
        3: { halign: 'center', cellWidth: 16 },
        4: { cellWidth: 42 },
        5: { halign: 'right', cellWidth: 14 },
        6: { halign: 'right', cellWidth: 15 },
        7: { halign: 'right', cellWidth: 12 },
        8: { halign: 'right', cellWidth: 13, fontStyle: 'bold' },
        9: { halign: 'center', cellWidth: 18 },
      },
      didParseCell: (data: CellHookData) => {
        if (data.section === 'body' && data.column.index === 9) {
          const val = String(data.cell.raw || '');
          if (val === 'Habis' || val === 'Melebihi') {
            data.cell.styles.fillColor = [254, 226, 226];
            data.cell.styles.textColor = [185, 28, 28];
            data.cell.styles.fontStyle = 'bold';
          } else if (val === 'Menipis') {
            data.cell.styles.fillColor = [254, 243, 199];
            data.cell.styles.textColor = [146, 64, 14];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      },
    });

    const finalY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY || afterFacY + 25;

    drawLegendAndSignature(doc, finalY, [], monthHolidays, {
      ...options,
      includeLegend: false,
    });
    addPageFooters(doc);

    const filename = `LAPORAN_REKAP_KEKUATAN_CUTI_${monthName.toUpperCase()}_${year}.pdf`;
    return deliverPdfDocument(doc, filename, deliveryMode);
  }

  if (options.reportType === 'recap') {
    const startY = drawInstitutionalHeader(
      doc,
      `LAPORAN REKAPITULASI JAM KERJA PEGAWAI — ${monthName.toUpperCase()} ${year}`,
      'Akumulasi Kehadiran per Kode Jam Kerja, Hari Kerja Efektif, dan Total Jam Kerja',
      filterSummary
    );

    const headRow = [
      'No',
      'Nama Dengan Gelar',
      'Tempat Tugas',
      'Jadwal',
      ...shiftCodes.map((s) => s.code),
      'Efektif',
      'Jam',
    ];

    const bodyRows = employees.map((emp) => {
      const row = monthSchedule[emp.id] || {};
      const counts: Record<string, number> = {};
      let workDays = 0;
      let totalHours = 0;

      for (let d = 1; d <= daysInMonth; d++) {
        const code = row[d];
        if (!code) continue;
        counts[code] = (counts[code] || 0) + 1;
        const cfg = shiftMap.get(code);
        if (cfg) {
          if (cfg.isWorkDay) workDays++;
          totalHours += cfg.hours;
        }
      }

      return [
        String(emp.no),
        emp.nama,
        getShortFacilityName(emp.tempatTugas),
        emp.jadwalJamKerja,
        ...shiftCodes.map((s) => (counts[s.code] ? String(counts[s.code]) : '-')),
        `${workDays} hr`,
        `${totalHours % 1 === 0 ? totalHours : totalHours.toFixed(1)}`,
      ];
    });

    autoTable(doc, {
      startY,
      head: [headRow],
      body: bodyRows,
      margin: { left: 10, right: 10, bottom: 12 },
      theme: 'grid',
      showHead: 'everyPage',
      styles: {
        font: 'helvetica',
        fontSize: 6.5,
        cellPadding: 1.2,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.15,
        valign: 'middle',
      },
      headStyles: {
        fillColor: [15, 118, 110],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
        fontSize: 6.5,
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { cellWidth: 44 },
        2: { cellWidth: 34 },
        3: { halign: 'center', cellWidth: 16 },
      },
      didParseCell: (data: CellHookData) => {
        if (data.section === 'body' && data.column.index >= 4) {
          data.cell.styles.halign = 'right';
          if (data.column.index === headRow.length - 1) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.textColor = [15, 118, 110];
          }
        }
      },
    });

    const finalY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY || startY + 20;

    drawLegendAndSignature(doc, finalY, shiftCodes, monthHolidays, options);
    addPageFooters(doc);

    const filename = `LAPORAN_REKAP_JAM_KERJA_${monthName.toUpperCase()}_${year}.pdf`;
    return deliverPdfDocument(doc, filename, deliveryMode);
  }

  // Monthly Matrix Schedule Report (Days 1..daysInMonth)
  const startY = drawInstitutionalHeader(
    doc,
    `JADWAL JAM KERJA PEGAWAI — BULAN ${monthName.toUpperCase()} ${year}`,
    'Daftar Jadwal Harian (Tanggal 1 s.d. Akhir Bulan), Hari Libur Nasional & Akhir Pekan Otomatis Libur',
    filterSummary
  );

  const weekendColIndices = new Set<number>();
  const holidayColIndices = new Set<number>();
  const dayHeaders: string[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dow = new Date(year, month - 1, d).getDay();
    const iso = formatIsoDate(year, month, d);
    const colIdx = 4 + (d - 1);
    if (dow === 0 || dow === 6) weekendColIndices.add(colIdx);
    if (holidayDates.has(iso)) holidayColIndices.add(colIdx);
    dayHeaders.push(`${d}\n${DAY_2CHAR[dow]}`);
  }

  const headRow = ['No', 'Nama Pegawai', 'Tempat Tugas', 'Jadwal', ...dayHeaders, 'Hr', 'Jam'];

  const dailyActiveTotals = new Array<number>(daysInMonth).fill(0);
  // Keep raw full code per (row, col) for accurate tone coloring
  const rawCodeGrid: string[][] = [];

  const bodyRows = employees.map((emp) => {
    const row = monthSchedule[emp.id] || {};
    const rawRow: string[] = ['', '', '', ''];
    const dayCells: string[] = [];
    let workDays = 0;
    let totalHours = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const code = row[d] || '';
      rawRow.push(code);
      dayCells.push(code ? compactPdfCode(code) : '');
      if (code) {
        const cfg = shiftMap.get(code);
        if (cfg) {
          if (cfg.isWorkDay) {
            workDays++;
            dailyActiveTotals[d - 1] += 1;
          }
          totalHours += cfg.hours;
        }
      }
    }
    rawRow.push('', '');
    rawCodeGrid.push(rawRow);

    return [
      String(emp.no),
      emp.nama,
      getShortFacilityName(emp.tempatTugas),
      emp.jadwalJamKerja,
      ...dayCells,
      String(workDays),
      totalHours % 1 === 0 ? String(totalHours) : totalHours.toFixed(1),
    ];
  });

  const footRow = [
    '',
    'Total Pegawai Bertugas / Hari',
    '',
    '',
    ...dailyActiveTotals.map((n) => String(n)),
    '',
    '',
  ];

  const isF4 = options.paperSize === 'f4';
  const dayColWidth = isF4 ? 6.5 : 5.75;

  const columnStyles: Record<number, { cellWidth?: number; halign?: 'left' | 'center' | 'right' }> = {
    0: { cellWidth: 6.5, halign: 'center' },
    1: { cellWidth: isF4 ? 42 : 36, halign: 'left' },
    2: { cellWidth: isF4 ? 29 : 25, halign: 'left' },
    3: { cellWidth: isF4 ? 15 : 13.5, halign: 'center' },
  };
  for (let d = 0; d < daysInMonth; d++) {
    columnStyles[4 + d] = { cellWidth: dayColWidth, halign: 'center' };
  }
  columnStyles[4 + daysInMonth] = { cellWidth: 7.5, halign: 'right' };
  columnStyles[5 + daysInMonth] = { cellWidth: 9.5, halign: 'right' };

  autoTable(doc, {
    startY,
    head: [headRow],
    body: bodyRows,
    foot: [footRow],
    margin: { left: 10, right: 10, bottom: 12 },
    theme: 'grid',
    showHead: 'everyPage',
    showFoot: 'lastPage',
    styles: {
      font: 'helvetica',
      fontSize: isF4 ? 5.8 : 5.3,
      cellPadding: { top: 1, right: 0.5, bottom: 1, left: 0.5 },
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.12,
      valign: 'middle',
      overflow: 'ellipsize',
    },
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
      fontSize: isF4 ? 5.8 : 5.3,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      halign: 'center',
      fontSize: isF4 ? 5.8 : 5.3,
    },
    columnStyles,
    didParseCell: (data: CellHookData) => {
      const col = data.column.index;
      if (data.section === 'head') {
        if (holidayColIndices.has(col) || weekendColIndices.has(col)) {
          data.cell.styles.fillColor = [185, 28, 28];
          data.cell.styles.textColor = [255, 255, 255];
        }
      } else if (data.section === 'body') {
        if (col >= 4 && col < 4 + daysInMonth) {
          const rawCode = rawCodeGrid[data.row.index]?.[col] || '';
          const cfg = rawCode ? shiftMap.get(rawCode) : undefined;
          if (rawCode === 'OFF' || (holidayColIndices.has(col) && !rawCode)) {
            data.cell.styles.fillColor = [220, 38, 38];
            data.cell.styles.textColor = [255, 255, 255];
            data.cell.styles.fontStyle = 'bold';
          } else if (cfg) {
            const rgb = PDF_TONE_RGB[cfg.tone];
            data.cell.styles.fillColor = rgb.fill;
            data.cell.styles.textColor = rgb.text;
            data.cell.styles.fontStyle = 'bold';
          } else if (weekendColIndices.has(col)) {
            data.cell.styles.fillColor = [254, 226, 226];
          }
        } else if (col === 5 + daysInMonth) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = [15, 118, 110];
        }
      } else if (data.section === 'foot' && col === 1) {
        data.cell.styles.halign = 'left';
      }
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY || startY + 20;

  // Include compact abbreviation note in legend for schedule PDF
  const pdfLegendCodes: ShiftCodeConfig[] = shiftCodes.map((sc) => {
    const abbr = compactPdfCode(sc.code);
    return abbr !== sc.code ? { ...sc, code: `${abbr} (${sc.code})` } : sc;
  });

  drawLegendAndSignature(doc, finalY, pdfLegendCodes, monthHolidays, options);
  addPageFooters(doc);

  const filename = `LAPORAN_JADWAL_JAM_KERJA_${monthName.toUpperCase()}_${year}.pdf`;
  return deliverPdfDocument(doc, filename, deliveryMode);
}
