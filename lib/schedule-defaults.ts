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
];

export const PJLP_DEFAULT_SHIFT_CODES: ShiftCodeConfig[] =
  DEFAULT_SHIFT_CODES.filter((item) => item.category === 'PJLP');

export const DEFAULT_HOLIDAYS: HolidayItem[] = [
  // 2026
  { date: '2026-01-01', name: 'Tahun Baru 2026 Masehi' },
  { date: '2026-01-16', name: 'Isra Mikraj Nabi Muhammad SAW' },
  { date: '2026-02-17', name: 'Tahun Baru Imlek 2577' },
  { date: '2026-03-19', name: 'Hari Suci Nyepi' },
  { date: '2026-03-20', name: 'Hari Raya Idul Fitri 1447 H' },
  { date: '2026-03-21', name: 'Hari Raya Idul Fitri 1447 H' },
  { date: '2026-04-03', name: 'Wafat Yesus Kristus' },
  { date: '2026-05-01', name: 'Hari Buruh Internasional' },
  { date: '2026-05-14', name: 'Kenaikan Yesus Kristus' },
  { date: '2026-05-27', name: 'Hari Raya Idul Adha 1447 H' },
  { date: '2026-05-31', name: 'Hari Raya Waisak 2570' },
  { date: '2026-06-01', name: 'Hari Lahir Pancasila' },
  { date: '2026-06-16', name: 'Tahun Baru Islam 1448 H' },
  { date: '2026-08-17', name: 'Hari Kemerdekaan RI' },
  { date: '2026-08-25', name: 'Maulid Nabi Muhammad SAW' },
  { date: '2026-12-25', name: 'Hari Raya Natal' },
  // 2027
  { date: '2027-01-01', name: 'Tahun Baru 2027 Masehi' },
  { date: '2027-01-05', name: 'Isra Mikraj Nabi Muhammad SAW' },
  { date: '2027-02-06', name: 'Tahun Baru Imlek 2578' },
  { date: '2027-03-09', name: 'Hari Suci Nyepi' },
  { date: '2027-03-10', name: 'Hari Raya Idul Fitri 1448 H' },
  { date: '2027-03-11', name: 'Hari Raya Idul Fitri 1448 H' },
  { date: '2027-03-26', name: 'Wafat Yesus Kristus' },
  { date: '2027-05-01', name: 'Hari Buruh Internasional' },
  { date: '2027-05-06', name: 'Kenaikan Yesus Kristus' },
  { date: '2027-05-17', name: 'Hari Raya Idul Adha 1448 H' },
  { date: '2027-05-20', name: 'Hari Raya Waisak 2571' },
  { date: '2027-06-01', name: 'Hari Lahir Pancasila' },
  { date: '2027-06-06', name: 'Tahun Baru Islam 1449 H' },
  { date: '2027-08-17', name: 'Hari Kemerdekaan RI' },
  { date: '2027-08-15', name: 'Maulid Nabi Muhammad SAW' },
  { date: '2027-12-25', name: 'Hari Raya Natal' },
];

export function getMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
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
