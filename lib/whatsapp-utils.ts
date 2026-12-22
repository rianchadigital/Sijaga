import { AdminAccount, Employee, LeaveRequest, PicWaContact, PicWaContactsMap } from './types';
import { INDONESIAN_MONTHS } from './schedule-defaults';
import {
  normalizeValidationUnit,
  resolvePicForValidationUnit,
  ValidationUnit,
} from './validation-units';

/**
 * Normalizes an Indonesian phone number for wa.me links.
 * Converts leading "0" to "62" and strips non-digit characters.
 */
export function normalizeWhatsAppNumber(raw: string): string {
  const digits = (raw || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

/**
 * Formats a stored WhatsApp number cleanly for display.
 */
export function formatWhatsAppDisplay(raw: string): string {
  const clean = normalizeWhatsAppNumber(raw);
  if (!clean) return '';
  if (clean.startsWith('62')) {
    return `+${clean.slice(0, 2)} ${clean.slice(2)}`;
  }
  return `+${clean}`;
}

/**
 * Resolves the Validation Unit and PIC contact (name + WA number) for a leave request.
 */
export function resolveLeaveRequestPic(
  req: Pick<
    LeaveRequest,
    'validasiUnitKerja' | 'tempatTugas' | 'jadwalJamKerja' | 'statusKepegawaian'
  >,
  employee: Employee | undefined,
  picWaContacts: PicWaContactsMap,
  adminAccounts?: AdminAccount[]
): { unit: ValidationUnit; picName: string; waNumber: string } {
  const unit = normalizeValidationUnit(
    req.validasiUnitKerja || employee?.validasiUnitKerja,
    {
      tempatTugas: employee?.tempatTugas || req.tempatTugas,
      jabatan: employee?.jabatan || '',
      jadwalJamKerja: employee?.jadwalJamKerja || req.jadwalJamKerja,
      statusKepegawaian: employee?.statusKepegawaian || req.statusKepegawaian,
    }
  );
  return resolvePicForValidationUnit(unit, picWaContacts, adminAccounts);
}

/**
 * Legacy helper kept for direct unit/facility lookup.
 */
export function getUnitPicContact(
  picWaContacts: PicWaContactsMap,
  key: string
): PicWaContact | null {
  if (!key || !picWaContacts) return null;
  const direct = picWaContacts[key];
  if (direct && (direct.picName.trim() || direct.waNumber.trim())) {
    return direct;
  }
  const targetLower = key.trim().toLowerCase();
  for (const [k, val] of Object.entries(picWaContacts)) {
    if (
      k.trim().toLowerCase() === targetLower &&
      (val.picName.trim() || val.waNumber.trim())
    ) {
      return val;
    }
  }
  return null;
}

function formatIsoDateId(iso: string): string {
  if (!iso) return '-';
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return iso;
  const [y, m, d] = parts;
  const monthName = INDONESIAN_MONTHS[m - 1] || String(m);
  return `${d} ${monthName} ${y}`;
}

/**
 * Builds the direct SIJAGA web application link (with admin/PIC portal prompt)
 * for WhatsApp notifications.
 */
export function getSijagaPortalUrl(): string {
  if (typeof window === 'undefined') return '';
  const cleanPath = window.location.pathname.replace(/\/+$/, '');
  return `${window.location.origin}${cleanPath}/?portal=admin`;
}

/**
 * Builds a structured Indonesian WhatsApp notification message for a leave request
 * addressed to the authoritative Validation Unit PIC (UKM, UKP, ADMEN, Pustu Pari,
 * Pustu Lancang, or Pustu Untung Jawa), including a clickable link to SIJAGA.
 */
export function buildLeaveRequestWhatsAppText(
  req: LeaveRequest,
  picInfo: { unit: string; picName: string },
  appUrl?: string
): string {
  const picGreeting = `${picInfo.picName} (PIC ${picInfo.unit})`;

  const leaveLabel =
    req.leaveCode === 'IZIN' ? 'IZIN — Izin Resmi' : 'CT — Cuti Tahunan';

  const dateRange =
    req.startDate === req.endDate
      ? formatIsoDateId(req.startDate)
      : `${formatIsoDateId(req.startDate)} s.d. ${formatIsoDateId(req.endDate)}`;

  const dateList =
    req.dates && req.dates.length > 0
      ? req.dates
          .map((d) => `${d.day} ${INDONESIAN_MONTHS[d.month - 1]} ${d.year}`)
          .join(', ')
      : dateRange;

  const lines = [
    '*PERMOHONAN CUTI PEGAWAI — SIJAGA*',
    'PKM Kepulauan Seribu Selatan',
    '',
    `Yth. Bapak/Ibu ${picGreeting},`,
    'Dengan hormat, saya mengajukan permohonan cuti/izin melalui aplikasi SIJAGA dengan rincian sebagai berikut:',
    '',
    `• *Nama Pegawai* : ${req.employeeName}`,
    `• *NIP / ID* : ${req.employeeNip || '-'}`,
    `• *Unit Validasi* : ${picInfo.unit}`,
    `• *Tempat Tugas* : ${req.tempatTugas}`,
    `• *Kelompok / Status* : ${req.jadwalJamKerja} (${req.statusKepegawaian})`,
    `• *Jenis Permohonan* : ${leaveLabel}`,
    `• *Periode Cuti* : ${dateRange} (${req.totalDays} hari kerja)`,
    `• *Rincian Tanggal* : ${dateList}`,
    `• *Keterangan / Alasan* : ${req.reason}`,
  ];

  if (req.replacementEmployeeName?.trim()) {
    const repLabel = req.replacementJabatan?.trim()
      ? `${req.replacementEmployeeName.trim()} (${req.replacementJabatan.trim()})`
      : req.replacementEmployeeName.trim();
    lines.push(`• *Pengganti Selama Cuti* : ${repLabel}`);
  }

  if (req.contactPhone?.trim()) {
    lines.push(`• *No. HP Pegawai* : ${req.contactPhone.trim()}`);
  }

  const resolvedLink = (appUrl || '').trim();
  if (resolvedLink) {
    lines.push(
      '',
      '*Link Validasi Aplikasi SIJAGA* :',
      resolvedLink
    );
  }

  lines.push(
    '',
    'Mohon berkenan untuk meninjau dan memvalidasi permohonan ini melalui link aplikasi SIJAGA di atas. Terima kasih.'
  );

  return lines.join('\n');
}

/**
 * Builds a formal Indonesian WhatsApp notification message sent directly to the
 * employee once their leave request has been approved by a PIC / Pimpinan,
 * instructing them to continue submitting the leave in WEHOPE / Kepegawaian.
 */
export function buildLeaveApprovalWhatsAppText(
  req: LeaveRequest,
  validator: { unit?: string; validatorName: string; validatorRole?: string },
  appUrl?: string
): string {
  const leaveLabel =
    req.leaveCode === 'IZIN' ? 'IZIN — Izin Resmi' : 'CT — Cuti Tahunan';

  const dateRange =
    req.startDate === req.endDate
      ? formatIsoDateId(req.startDate)
      : `${formatIsoDateId(req.startDate)} s.d. ${formatIsoDateId(req.endDate)}`;

  const dateList =
    req.dates && req.dates.length > 0
      ? req.dates
          .map((d) => `${d.day} ${INDONESIAN_MONTHS[d.month - 1]} ${d.year}`)
          .join(', ')
      : dateRange;

  const unitLabel = validator.unit || req.validasiUnitKerja || '';
  const unitAndFacility = unitLabel
    ? `${unitLabel} — ${req.tempatTugas}`
    : req.tempatTugas;
  const validatorRole =
    validator.validatorRole?.trim() ||
    (unitLabel ? `PIC Validasi ${unitLabel}` : 'PIC / Pimpinan');

  const lines = [
    '*PEMBERITAHUAN PERSETUJUAN CUTI — SIJAGA*',
    'PKM Kepulauan Seribu Selatan',
    '',
    `Yth. Bapak/Ibu *${req.employeeName}*,`,
    `NIP / ID : ${req.employeeNip || '-'}`,
    '',
    'Dengan hormat,',
    `Terima kasih telah menggunakan Aplikasi Permohonan Cuti SIJAGA. Bersama ini kami sampaikan bahwa permohonan cuti/izin Anda telah *DISETUJUI* oleh *${validator.validatorName}* (${validatorRole}) dengan rincian sebagai berikut:`,
    '',
    `• *Unit Kerja / Tugas* : ${unitAndFacility}`,
    `• *Jenis Permohonan* : ${leaveLabel}`,
    `• *Periode Cuti* : ${dateRange} (${req.totalDays} hari kerja)`,
    `• *Rincian Tanggal* : ${dateList}`,
  ];

  if (req.replacementEmployeeName?.trim()) {
    const repLabel = req.replacementJabatan?.trim()
      ? `${req.replacementEmployeeName.trim()} (${req.replacementJabatan.trim()})`
      : req.replacementEmployeeName.trim();
    lines.push(`• *Pengganti Selama Cuti* : ${repLabel}`);
  }

  if (req.validatorNote?.trim()) {
    lines.push(`• *Catatan Validator* : ${req.validatorNote.trim()}`);
  }

  lines.push(
    '',
    'Sehubungan dengan persetujuan tersebut, kami mohon kepada Bapak/Ibu untuk segera *melanjutkan penginputan permohonan cuti ke dalam sistem WEHOPE / Kepegawaian* sesuai ketentuan administrasi yang berlaku.',
    '',
    'Jadwal kerja dan Kalender Cuti pada aplikasi SIJAGA telah diperbarui secara otomatis.'
  );

  const resolvedLink = (appUrl || '').trim();
  if (resolvedLink) {
    lines.push('', '*Link Aplikasi SIJAGA* :', resolvedLink);
  }

  lines.push(
    '',
    'Atas perhatian dan kerja samanya, kami ucapkan terima kasih.',
    '',
    'Hormat kami,',
    `*${validator.validatorName}*`,
    validatorRole,
    'PKM Kepulauan Seribu Selatan'
  );

  return lines.join('\n');
}

/**
 * Builds a wa.me URL targeting the unit PIC's WhatsApp number (or opens WhatsApp
 * contact picker with the pre-filled text if no PIC number is configured yet).
 */
export function buildLeaveRequestWhatsAppUrl(
  waNumber: string | undefined,
  messageText: string
): string {
  const normalized = normalizeWhatsAppNumber(waNumber || '');
  const encoded = encodeURIComponent(messageText);
  if (normalized) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export const ADMIN_LAPOR_WA_NUMBER = '085781266277';

export function getSijagaLaporPortalUrl(): string {
  if (typeof window === 'undefined') return '';
  const cleanPath = window.location.pathname.replace(/\/+$/, '');
  return `${window.location.origin}${cleanPath}/?portal=admin&tab=field-report`;
}

function getFieldReportTypeName(type: string): string {
  switch (type) {
    case 'DLAW':
      return 'DLAW — Dinas Luar Awal';
    case 'DLAK':
      return 'DLAK — Dinas Luar Akhir';
    case 'DLP':
      return 'DLP — Dinas Luar Penuh';
    case 'SAKIT':
      return 'SAKIT — Izin Sakit';
    case 'UPACARA':
      return 'UPACARA — Upacara / Apel Resmi';
    default:
      return type;
  }
}

export function buildFieldReportWhatsAppText(
  report: {
    employeeName: string;
    employeeNip?: string;
    tempatTugas?: string;
    reportType: string;
    activityDate: string;
    activityName: string;
    activityLocation: string;
    latitude?: number | null;
    longitude?: number | null;
    gpsKelurahan?: string;
    gpsKecamatan?: string;
    gpsAddress?: string;
    verificationCode?: string;
    photoDriveUrl?: string;
  },
  appUrl?: string
): string {
  const areaParts: string[] = [];
  if (report.gpsKelurahan) areaParts.push(`Kel. ${report.gpsKelurahan}`);
  if (report.gpsKecamatan) areaParts.push(`Kec. ${report.gpsKecamatan}`);
  const wilayah =
    areaParts.length > 0 ? areaParts.join(', ') : report.gpsAddress || '-';

  const hasGps = report.latitude != null && report.longitude != null;
  const gpsStr = hasGps
    ? `${report.latitude!.toFixed(6)}, ${report.longitude!.toFixed(6)}`
    : 'Tidak tersedia';

  const lines = [
    '\\sijaga',
    '',
    '*LAPORAN PEGAWAI — SIJAGA*',
    'PKM Kepulauan Seribu Selatan',
    '',
    'Yth. Admin SIJAGA,',
    'Berikut ringkasan laporan kegiatan pegawai yang telah dikirimkan melalui menu Lapor:',
    '',
    `• *Nama Pegawai* : ${report.employeeName}`,
    `• *NIP / ID* : ${report.employeeNip || '-'}`,
    `• *Tempat Tugas* : ${report.tempatTugas || '-'}`,
    `• *Jenis Laporan* : ${getFieldReportTypeName(report.reportType)}`,
    `• *Tanggal* : ${formatIsoDateId(report.activityDate)}`,
    `• *Nama Kegiatan* : ${report.activityName}`,
    `• *Tempat Kegiatan* : ${report.activityLocation}`,
    `• *Wilayah GPS* : ${wilayah}`,
    `• *Titik Koordinat* : ${gpsStr}`,
  ];

  if (hasGps) {
    lines.push(
      `• *Peta Lokasi* : https://maps.google.com/?q=${report.latitude!.toFixed(6)},${report.longitude!.toFixed(6)}`
    );
  }

  if (report.verificationCode) {
    lines.push(`• *Kode Validasi QR Foto* : ${report.verificationCode}`);
  }

  if (report.photoDriveUrl) {
    lines.push(`• *Foto Google Drive* : ${report.photoDriveUrl}`);
  }

  const resolvedLink = (appUrl || '').trim();
  if (resolvedLink) {
    lines.push(
      '',
      '*Link Cek & Validasi Laporan SIJAGA* :',
      resolvedLink
    );
  }

  lines.push(
    '',
    'Mohon berkenan untuk mengecek foto bukti dan memvalidasi laporan melalui link aplikasi SIJAGA di atas. Terima kasih.'
  );

  return lines.join('\n');
}

export function buildFieldReportWhatsAppUrl(
  messageText: string,
  waNumber: string = ADMIN_LAPOR_WA_NUMBER
): string {
  return buildLeaveRequestWhatsAppUrl(waNumber, messageText);
}
