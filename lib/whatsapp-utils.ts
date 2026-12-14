import { LeaveRequest, PicWaContact, PicWaContactsMap } from './types';
import { getShortFacilityName, INDONESIAN_MONTHS } from './schedule-defaults';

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
 * Looks up the unit PIC WhatsApp contact for a given Tempat Tugas.
 */
export function getUnitPicContact(
  picWaContacts: PicWaContactsMap,
  tempatTugas: string
): PicWaContact | null {
  if (!tempatTugas || !picWaContacts) return null;
  const direct = picWaContacts[tempatTugas];
  if (direct && (direct.picName.trim() || direct.waNumber.trim())) {
    return direct;
  }
  const targetLower = tempatTugas.trim().toLowerCase();
  for (const [key, val] of Object.entries(picWaContacts)) {
    if (
      key.trim().toLowerCase() === targetLower &&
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
 * Builds a structured Indonesian WhatsApp notification message for a leave request
 * addressed to the PIC of the employee's assigned workplace (Tempat Tugas).
 */
export function buildLeaveRequestWhatsAppText(
  req: LeaveRequest,
  picContact?: PicWaContact | null
): string {
  const unitShort = getShortFacilityName(req.tempatTugas);
  const picGreeting = picContact?.picName?.trim()
    ? `${picContact.picName.trim()} (PIC ${unitShort})`
    : `PIC Kepegawaian ${unitShort}`;

  const leaveLabel =
    req.leaveCode === 'IZIN' ? 'IZIN — Izin Resmi' : 'CT — Cuti Tahunan';

  const dateRange =
    req.startDate === req.endDate
      ? formatIsoDateId(req.startDate)
      : `${formatIsoDateId(req.startDate)} s.d. ${formatIsoDateId(req.endDate)}`;

  const dateList =
    req.dates && req.dates.length > 0
      ? req.dates.map((d) => `${d.day} ${INDONESIAN_MONTHS[d.month - 1]} ${d.year}`).join(', ')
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
    `• *Tempat Tugas* : ${req.tempatTugas}`,
    `• *Kelompok / Status* : ${req.jadwalJamKerja} (${req.statusKepegawaian})`,
    `• *Jenis Permohonan* : ${leaveLabel}`,
    `• *Periode Cuti* : ${dateRange} (${req.totalDays} hari kerja)`,
    `• *Rincian Tanggal* : ${dateList}`,
    `• *Keterangan / Alasan* : ${req.reason}`,
  ];

  if (req.contactPhone?.trim()) {
    lines.push(`• *No. HP Pegawai* : ${req.contactPhone.trim()}`);
  }

  lines.push(
    '',
    'Mohon berkenan untuk meninjau dan memvalidasi permohonan ini pada sistem SIJAGA. Terima kasih.'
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
