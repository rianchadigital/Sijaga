import {
  Employee,
  HolidayItem,
  MonthSchedule,
  ShiftCodeConfig,
  ShiftColorTone,
} from './types';

export const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const INDONESIAN_DAY_SHORT = [
  'Min',
  'Sen',
  'Sel',
  'Rab',
  'Kam',
  'Jum',
  'Sab',
] as const;

export const DEFAULT_JADWAL_GROUPS = [
  'Manajemen',
  'Rajal',
  'TIM A',
  'TIM B',
  'PJLP',
] as const;

export function sortJadwalGroups(groups: Iterable<string>): string[] {
  const unique = Array.from(
    new Set(
      Array.from(groups)
        .map((g) => g.trim())
        .filter(Boolean)
    )
  );
  const order = new Map<string, number>(
    DEFAULT_JADWAL_GROUPS.map((g, idx) => [g.toUpperCase(), idx])
  );
  return unique.sort((a, b) => {
    const ia = order.get(a.toUpperCase());
    const ib = order.get(b.toUpperCase());
    if (ia !== undefined && ib !== undefined) return ia - ib;
    if (ia !== undefined) return -1;
    if (ib !== undefined) return 1;
    return a.localeCompare(b, 'id');
  });
}

export const DEFAULT_SHIFT_CODES: ShiftCodeConfig[] = [
  {
    code: 'P1',
    label: 'Pagi 1 (Shift)',
    startTime: '07:30',
    endTime: '14:30',
    hours: 7,
    category: 'Shift',
    isWorkDay: true,
    tone: 'teal',
    description: 'Dinas shift pagi IGD / Rawat Inap / Pelayanan 24 Jam',
  },
  {
    code: 'PR',
    label: 'Pagi Reguler / Khusus',
    startTime: '07:30',
    endTime: '14:00',
    hours: 6.5,
    category: 'Shift',
    isWorkDay: true,
    tone: 'sky',
    description: 'Dinas shift pagi penyesuaian / reguler / Ramadhan',
  },
  {
    code: 'M1',
    label: 'Malam 1 (Shift)',
    startTime: '20:00',
    endTime: '08:00',
    hours: 12,
    category: 'Shift',
    isWorkDay: true,
    tone: 'indigo',
    description: 'Dinas shift malam penuh pelayanan 24 jam',
  },
  {
    code: 'MR',
    label: 'Malam Reguler / Khusus',
    startTime: '20:00',
    endTime: '07:30',
    hours: 11.5,
    category: 'Shift',
    isWorkDay: true,
    tone: 'violet',
    description: 'Dinas shift malam penyesuaian / reguler / Ramadhan',
  },
  {
    code: 'SR',
    label: 'Sore Reguler (Shift)',
    startTime: '14:00',
    endTime: '20:30',
    hours: 6.5,
    category: 'Shift',
    isWorkDay: true,
    tone: 'amber',
    description: 'Dinas shift sore pelayanan 24 jam',
  },
  {
    code: 'OFF',
    label: 'Libur / Lepas Piket',
    startTime: '-',
    endTime: '-',
    hours: 0,
    category: 'Libur & Cuti',
    isWorkDay: false,
    tone: 'red',
    description: 'Hari libur nasional, akhir pekan, atau lepas piket',
  },
  {
    code: 'CT',
    label: 'Cuti Tahunan',
    startTime: '-',
    endTime: '-',
    hours: 0,
    category: 'Libur & Cuti',
    isWorkDay: false,
    tone: 'rose',
    description: 'Cuti tahunan / cuti resmi pegawai yang disetujui',
  },
  {
    code: 'IZIN',
    label: 'Izin Resmi',
    startTime: '-',
    endTime: '-',
    hours: 0,
    category: 'Libur & Cuti',
    isWorkDay: false,
    tone: 'orange',
    description: 'Izin tidak masuk kerja / sakit / dinas luar khusus',
  },
  {
    code: 'Rajal N',
    label: 'Rawat Jalan Normal (Sel–Kam)',
    startTime: '07:30',
    endTime: '16:00',
    hours: 8.5,
    category: 'Rawat Jalan',
    isWorkDay: true,
    tone: 'emerald',
    description: 'Pelayanan Rawat Jalan hari Selasa s.d. Kamis',
  },
  {
    code: 'Rajal J',
    label: 'Rawat Jalan Jumat',
    startTime: '07:30',
    endTime: '16:30',
    hours: 9,
    category: 'Rawat Jalan',
    isWorkDay: true,
    tone: 'green',
    description: 'Pelayanan Rawat Jalan khusus hari Jumat',
  },
  {
    code: 'Rajal S',
    label: 'Rawat Jalan Senin',
    startTime: '07:30',
    endTime: '16:00',
    hours: 8.5,
    category: 'Rawat Jalan',
    isWorkDay: true,
    tone: 'lime',
    description: 'Pelayanan Rawat Jalan khusus hari Senin',
  },
  {
    code: 'Normal',
    label: 'Jam Kerja Normal',
    startTime: '07:30',
    endTime: '16:00',
    hours: 8.5,
    category: 'Manajemen',
    isWorkDay: true,
    tone: 'blue',
    description: 'Jam kerja manajemen & tata usaha Senin s.d. Kamis',
  },
  {
    code: 'Normal J',
    label: 'Jam Kerja Normal Jumat',
    startTime: '07:30',
    endTime: '16:30',
    hours: 9,
    category: 'Manajemen',
    isWorkDay: true,
    tone: 'slate',
    description: 'Jam kerja manajemen & tata usaha hari Jumat',
  },
  {
    code: 'CS Pagi',
    label: 'CS Pagi (Kebersihan)',
    startTime: '07:00',
    endTime: '17:00',
    hours: 10,
    category: 'PJLP',
    isWorkDay: true,
    tone: 'cyan',
    description: 'Jadwal kerja PJLP Cleaning Service shift pagi (07.00–17.00)',
  },
  {
    code: 'CS Malam',
    label: 'CS Malam (Kebersihan)',
    startTime: '17:00',
    endTime: '07:00',
    hours: 14,
    category: 'PJLP',
    isWorkDay: true,
    tone: 'fuchsia',
    description: 'Jadwal kerja PJLP Cleaning Service shift malam (17.00–07.00)',
  },
  {
    code: 'Scrty Pagi',
    label: 'Security Pagi (Keamanan)',
    startTime: '07:00',
    endTime: '17:00',
    hours: 10,
    category: 'PJLP',
    isWorkDay: true,
    tone: 'yellow',
    description: 'Jadwal kerja PJLP Security / Keamanan shift pagi (07.00–17.00)',
  },
  {
    code: 'Scrty Malam',
    label: 'Security Malam (Keamanan)',
    startTime: '17:00',
    endTime: '07:00',
    hours: 14,
    category: 'PJLP',
    isWorkDay: true,
    tone: 'zinc',
    description: 'Jadwal kerja PJLP Security / Keamanan shift malam (17.00–07.00)',
  },
  {
    code: 'DLAW',
    label: 'Dinas Luar Awal',
    startTime: '07:30',
    endTime: '16:00',
    hours: 7.5,
    category: 'Libur & Cuti',
    isWorkDay: true,
    tone: 'cyan',
    description: 'Dinas Luar Awal — otomatis terisi saat laporan DLAW disetujui Admin/PIC',
  },
  {
    code: 'DLAK',
    label: 'Dinas Luar Akhir',
    startTime: '07:30',
    endTime: '16:00',
    hours: 7.5,
    category: 'Libur & Cuti',
    isWorkDay: true,
    tone: 'sky',
    description: 'Dinas Luar Akhir — otomatis terisi saat laporan DLAK disetujui Admin/PIC',
  },
  {
    code: 'DLP',
    label: 'Dinas Luar Penuh',
    startTime: '07:30',
    endTime: '16:00',
    hours: 7.5,
    category: 'Libur & Cuti',
    isWorkDay: true,
    tone: 'indigo',
    description: 'Dinas Luar Penuh — otomatis terisi saat laporan DLP disetujui Admin/PIC',
  },
  {
    code: 'SAKIT',
    label: 'Sakit',
    startTime: '-',
    endTime: '-',
    hours: 0,
    category: 'Libur & Cuti',
    isWorkDay: false,
    tone: 'amber',
    description: 'Izin Sakit — otomatis terisi saat laporan SAKIT disetujui Admin/PIC',
  },
  {
    code: 'UPACARA',
    label: 'Upacara',
    startTime: '07:00',
    endTime: '16:00',
    hours: 7.5,
    category: 'Libur & Cuti',
    isWorkDay: true,
    tone: 'emerald',
    description: 'Mengikuti Upacara / Apel Resmi — otomatis terisi saat laporan UPACARA disetujui Admin/PIC',
  },
];

export const PJLP_DEFAULT_SHIFT_CODES: ShiftCodeConfig[] =
  DEFAULT_SHIFT_CODES.filter((item) => item.category === 'PJLP');

export const FIELD_REPORT_SHIFT_CODES: ShiftCodeConfig[] =
  DEFAULT_SHIFT_CODES.filter((item) =>
    ['DLAW', 'DLAK', 'DLP', 'SAKIT', 'UPACARA'].includes(item.code)
  );

// Hari libur nasional tidak di-hardcode sebagai default; seluruh tanggal libur
// dikelola langsung melalui database (sheet DB_LIBUR_NASIONAL) agar saat dihapus
// tidak muncul kembali.
export const DEFAULT_HOLIDAYS: HolidayItem[] = [];

export function getMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Returns the current year, month (1-12), and day (1-31) in WIB (Asia/Jakarta),
 * matching PKM Kepulauan Seribu Selatan local time and avoiding SSR/client
 * hydration mismatches.
 */
export function getCurrentPeriod(): { year: number; month: number; day: number } {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const year = Number(parts.find((p) => p.type === 'year')?.value);
    const month = Number(parts.find((p) => p.type === 'month')?.value);
    const day = Number(parts.find((p) => p.type === 'day')?.value);
    if (year >= 2000 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  } catch {
    // Fallback to runtime local clock below
  }
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

export function getSelectableYears(activeYear?: number): number[] {
  const { year: currentYear } = getCurrentPeriod();
  const minYear = Math.min(2025, currentYear - 1, activeYear ?? currentYear);
  const maxYear = Math.max(2028, currentYear + 2, activeYear ?? currentYear);
  const years: number[] = [];
  for (let y = minYear; y <= maxYear; y++) {
    years.push(y);
  }
  return years;
}

/**
 * Normalizes any monthKey representation (including Google Sheets Date strings
 * like "Thu Jan 01 2026 00:00:00 GMT+0700" or ISO strings like "2026-01-01T...")
 * into canonical "YYYY-MM" format.
 */
export function normalizeMonthKeyString(raw: string): string {
  const clean = String(raw || '').replace(/^'/, '').trim();
  if (!clean) return '';

  const isoPrefix = clean.match(/^(\d{4})-(\d{1,2})(?:$|[^\d])/);
  if (isoPrefix) {
    const year = Number(isoPrefix[1]);
    const month = Number(isoPrefix[2]);
    if (year >= 2000 && year <= 2100 && month >= 1 && month <= 12) {
      return `${year}-${String(month).padStart(2, '0')}`;
    }
  }

  const slashPrefix = clean.match(/^(\d{4})\/(\d{1,2})(?:$|[^\d])/);
  if (slashPrefix) {
    const year = Number(slashPrefix[1]);
    const month = Number(slashPrefix[2]);
    if (year >= 2000 && year <= 2100 && month >= 1 && month <= 12) {
      return `${year}-${String(month).padStart(2, '0')}`;
    }
  }

  const parsed = new Date(clean);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = parsed.getMonth() + 1;
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12) {
      return `${y}-${String(m).padStart(2, '0')}`;
    }
  }

  return '';
}

/**
 * Normalizes a ScheduleStore received from GAS, server DB, or JSON backup
 * so month keys are always "YYYY-MM" and day keys are valid integers 1..31.
 */
export function normalizeScheduleStore(
  raw: unknown
): Record<string, MonthSchedule> {
  const result: Record<string, MonthSchedule> = {};
  if (!raw || typeof raw !== 'object') return result;

  for (const [rawKey, rawMonth] of Object.entries(
    raw as Record<string, unknown>
  )) {
    const mKey = normalizeMonthKeyString(rawKey);
    if (!mKey || !rawMonth || typeof rawMonth !== 'object') continue;
    const monthMap: MonthSchedule = result[mKey] ? { ...result[mKey] } : {};

    for (const [empId, rawDays] of Object.entries(
      rawMonth as Record<string, unknown>
    )) {
      const cleanEmpId = String(empId || '').trim();
      if (!cleanEmpId || !rawDays || typeof rawDays !== 'object') continue;
      const dayRow: Record<number, string> = { ...(monthMap[cleanEmpId] || {}) };
      for (const [dKey, codeVal] of Object.entries(
        rawDays as Record<string, unknown>
      )) {
        const dNum = Number(String(dKey).replace(/^d/i, ''));
        if (!Number.isInteger(dNum) || dNum < 1 || dNum > 31) continue;
        const cleanCode = String(codeVal || '').trim();
        if (cleanCode) {
          dayRow[dNum] = cleanCode;
        }
      }
      monthMap[cleanEmpId] = dayRow;
    }

    if (Object.keys(monthMap).length > 0) {
      result[mKey] = monthMap;
    }
  }

  return result;
}

export function formatMonthKeyLabel(monthKey: string): string {
  const parts = monthKey.split('-').map(Number);
  if (parts.length !== 2 || !parts[0] || !parts[1] || parts[1] < 1 || parts[1] > 12) {
    return monthKey;
  }
  return `${INDONESIAN_MONTHS[parts[1] - 1]} ${parts[0]}`;
}

export function getShortFacilityName(tempatTugas: string): string {
  if (tempatTugas === 'Puskesmas Kepulauan Seribu Selatan') {
    return 'PKM Kep. Seribu Selatan';
  }
  if (tempatTugas.startsWith('Puskesmas Pembantu ')) {
    return 'Pustu ' + tempatTugas.replace('Puskesmas Pembantu ', '');
  }
  return tempatTugas;
}

export const TONE_STYLES: Record<
  ShiftColorTone,
  { cell: string; cellHover: string; swatch: string; text: string }
> = {
  red: {
    cell: 'bg-red-600 text-white border-red-700 font-semibold',
    cellHover: 'hover:bg-red-700',
    swatch: 'bg-red-600',
    text: 'text-red-700',
  },
  teal: {
    cell: 'bg-teal-600 text-white border-teal-700 font-semibold',
    cellHover: 'hover:bg-teal-700',
    swatch: 'bg-teal-600',
    text: 'text-teal-700',
  },
  cyan: {
    cell: 'bg-cyan-600 text-white border-cyan-700 font-semibold',
    cellHover: 'hover:bg-cyan-700',
    swatch: 'bg-cyan-600',
    text: 'text-cyan-700',
  },
  sky: {
    cell: 'bg-sky-600 text-white border-sky-700 font-semibold',
    cellHover: 'hover:bg-sky-700',
    swatch: 'bg-sky-600',
    text: 'text-sky-700',
  },
  blue: {
    cell: 'bg-blue-600 text-white border-blue-700 font-semibold',
    cellHover: 'hover:bg-blue-700',
    swatch: 'bg-blue-600',
    text: 'text-blue-700',
  },
  indigo: {
    cell: 'bg-indigo-700 text-white border-indigo-800 font-semibold',
    cellHover: 'hover:bg-indigo-800',
    swatch: 'bg-indigo-700',
    text: 'text-indigo-700',
  },
  violet: {
    cell: 'bg-purple-700 text-white border-purple-800 font-semibold',
    cellHover: 'hover:bg-purple-800',
    swatch: 'bg-purple-700',
    text: 'text-purple-700',
  },
  amber: {
    cell: 'bg-amber-400 text-slate-950 border-amber-500 font-semibold',
    cellHover: 'hover:bg-amber-500',
    swatch: 'bg-amber-400',
    text: 'text-amber-700',
  },
  orange: {
    cell: 'bg-orange-600 text-white border-orange-700 font-semibold',
    cellHover: 'hover:bg-orange-700',
    swatch: 'bg-orange-600',
    text: 'text-orange-700',
  },
  rose: {
    cell: 'bg-pink-600 text-white border-pink-700 font-semibold',
    cellHover: 'hover:bg-pink-700',
    swatch: 'bg-pink-600',
    text: 'text-pink-700',
  },
  emerald: {
    cell: 'bg-emerald-600 text-white border-emerald-700 font-semibold',
    cellHover: 'hover:bg-emerald-700',
    swatch: 'bg-emerald-600',
    text: 'text-emerald-700',
  },
  green: {
    cell: 'bg-green-800 text-white border-green-900 font-semibold',
    cellHover: 'hover:bg-green-900',
    swatch: 'bg-green-800',
    text: 'text-green-800',
  },
  lime: {
    cell: 'bg-lime-700 text-white border-lime-800 font-semibold',
    cellHover: 'hover:bg-lime-800',
    swatch: 'bg-lime-700',
    text: 'text-lime-700',
  },
  slate: {
    cell: 'bg-slate-700 text-white border-slate-800 font-semibold',
    cellHover: 'hover:bg-slate-800',
    swatch: 'bg-slate-700',
    text: 'text-slate-700',
  },
  fuchsia: {
    cell: 'bg-fuchsia-700 text-white border-fuchsia-800 font-semibold',
    cellHover: 'hover:bg-fuchsia-800',
    swatch: 'bg-fuchsia-700',
    text: 'text-fuchsia-700',
  },
  yellow: {
    cell: 'bg-yellow-400 text-slate-950 border-yellow-500 font-semibold',
    cellHover: 'hover:bg-yellow-500',
    swatch: 'bg-yellow-400',
    text: 'text-yellow-700',
  },
  zinc: {
    cell: 'bg-zinc-800 text-white border-zinc-900 font-semibold',
    cellHover: 'hover:bg-zinc-900',
    swatch: 'bg-zinc-800',
    text: 'text-zinc-800',
  },
};

/**
 * Generates a realistic, deterministic schedule row for an employee for a given month
 * based on their JADWAL JAM KERJA group (Manajemen, Rajal, TIM A, TIM B, PJLP).
 */
export function generateEmployeeMonthSchedule(
  emp: Employee,
  year: number,
  month: number,
  holidayDates: Set<string>
): Record<number, string> {
  const days = getDaysInMonth(year, month);
  const row: Record<number, string> = {};
  const group = emp.jadwalJamKerja.trim().toUpperCase();

  // Rotation pattern for 24-hour shift teams (TIM A and TIM B offset by half cycle)
  const shiftCycleA = ['P1', 'P1', 'SR', 'SR', 'M1', 'OFF', 'OFF', 'PR'];
  const shiftCycleB = ['M1', 'OFF', 'OFF', 'P1', 'P1', 'SR', 'SR', 'MR'];

  // Deterministic offset per employee so colleagues in same team stagger smoothly
  const stagger = emp.no % 4;

  for (let day = 1; day <= days; day++) {
    const dateObj = new Date(year, month - 1, day);
    const dow = dateObj.getDay(); // 0=Sun, 1=Mon, ..., 5=Fri, 6=Sat
    const iso = formatIsoDate(year, month, day);
    const isHoliday = holidayDates.has(iso);

    const isWeekend = dow === 0 || dow === 6;

    if (isHoliday || isWeekend) {
      if (group === 'MANAJEMEN' || group === 'RAJAL' || group === 'PJLP') {
        row[day] = 'OFF';
        continue;
      }
      // Hari libur nasional & akhir pekan default OFF untuk semua kelompok
      row[day] = 'OFF';
      continue;
    }

    if (group === 'PJLP') {
      // Default kode jam kerja PJLP: CS Pagi (07.00–17.00)
      row[day] = 'CS Pagi';
    } else if (group === 'MANAJEMEN') {
      // Senin–Kamis: Normal, Jumat: Normal J
      if (dow === 5) {
        row[day] = 'Normal J';
      } else {
        row[day] = 'Normal';
      }
    } else if (group === 'RAJAL') {
      // Senin: Rajal S, Selasa–Kamis: Rajal N, Jumat: Rajal J
      if (dow === 1) {
        row[day] = 'Rajal S';
      } else if (dow === 5) {
        row[day] = 'Rajal J';
      } else {
        row[day] = 'Rajal N';
      }
    } else if (group === 'TIM A') {
      const idx = (day - 1 + stagger * 2) % shiftCycleA.length;
      row[day] = shiftCycleA[idx];
    } else if (group === 'TIM B') {
      const idx = (day - 1 + stagger * 2) % shiftCycleB.length;
      row[day] = shiftCycleB[idx];
    } else {
      if (dow === 5) {
        row[day] = 'Normal J';
      } else {
        row[day] = 'Normal';
      }
    }
  }

  return row;
}

export function generateMonthScheduleForEmployees(
  employees: Employee[],
  year: number,
  month: number,
  holidays: HolidayItem[]
): MonthSchedule {
  const holidayDates = new Set(holidays.map((h) => h.date));
  const result: MonthSchedule = {};
  for (const emp of employees) {
    result[emp.id] = generateEmployeeMonthSchedule(emp, year, month, holidayDates);
  }
  return result;
}
