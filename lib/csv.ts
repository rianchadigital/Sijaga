import {
  Employee,
  LeaveQuotaMap,
  LeaveSettings,
  MonthSchedule,
  ScheduleStore,
  ShiftCodeConfig,
} from './types';
import { getDaysInMonth, INDONESIAN_MONTHS } from './schedule-defaults';
import {
  computeEmployeeLeaveSummaries,
  computeFacilityLeaveStrength,
} from './leave-utils';
import {
  normalizeJadwalGroup,
  normalizeValidationUnit,
} from './validation-units';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

/**
 * Exports employees + monthly daily codes in the exact structure of the uploaded spreadsheet
 * so it can be pasted or imported directly into Google Sheets / Excel.
 */
export function exportMonthToCsv(
  employees: Employee[],
  monthSchedule: MonthSchedule,
  year: number,
  month: number
): string {
  const daysInMonth = getDaysInMonth(year, month);
  const monthLabel = `${INDONESIAN_MONTHS[month - 1].toUpperCase()} ${year}`;

  const headerRow1 = [
    'NO',
    'NAMA DENGAN GELAR',
    'TEMPAT TUGAS',
    'JABATAN KEP MENPAN RB',
    'JADWAL JAM KERJA',
    'STATUS KEPEGAWAIAN',
    'NIP/ ID PEGAWAI',
    monthLabel,
    ...Array(Math.max(0, daysInMonth - 1)).fill(''),
  ];

  const headerRow2 = [
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    ...Array.from({ length: daysInMonth }, (_, i) => String(i + 1)),
  ];

  const dataRows = employees.map((emp, idx) => {
    const empRow = monthSchedule[emp.id] || {};
    const dayCells = Array.from({ length: daysInMonth }, (_, i) => empRow[i + 1] || '');
    return [
      emp.no || idx + 1,
      emp.nama,
      emp.tempatTugas,
      emp.jabatan,
      emp.jadwalJamKerja,
      emp.statusKepegawaian,
      emp.nip,
      ...dayCells,
    ];
  });

  const lines = [headerRow1, headerRow2, ...dataRows].map((row) =>
    row.map(escapeCsvCell).join(',')
  );
  return '\uFEFF' + lines.join('\r\n');
}

export function exportRecapToCsv(
  employees: Employee[],
  monthSchedule: MonthSchedule,
  shiftCodes: ShiftCodeConfig[],
  year: number,
  month: number
): string {
  const daysInMonth = getDaysInMonth(year, month);
  const shiftMap = new Map(shiftCodes.map((s) => [s.code, s]));
  const codeList = shiftCodes.map((s) => s.code);

  const header = [
    'NO',
    'NAMA DENGAN GELAR',
    'NIP/ ID PEGAWAI',
    'TEMPAT TUGAS',
    'JADWAL JAM KERJA',
    'STATUS KEPEGAWAIAN',
    ...codeList,
    'HARI KERJA EFEKTIF',
    'TOTAL JAM KERJA',
  ];

  const rows = employees.map((emp) => {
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
      emp.no,
      emp.nama,
      emp.nip,
      emp.tempatTugas,
      emp.jabatan ? emp.jadwalJamKerja : emp.jadwalJamKerja,
      emp.statusKepegawaian,
      ...codeList.map((c) => counts[c] || 0),
      workDays,
      Number(totalHours.toFixed(1)),
    ];
  });

  const title = `REKAPITULASI JAM KERJA — ${INDONESIAN_MONTHS[month - 1].toUpperCase()} ${year}`;
  const lines = [
    [title],
    header,
    ...rows,
  ].map((r) => r.map(escapeCsvCell).join(','));

  return '\uFEFF' + lines.join('\r\n');
}

export function exportLeaveRecapToCsv(
  employees: Employee[],
  schedules: ScheduleStore,
  monthSchedule: MonthSchedule,
  year: number,
  month: number,
  quotas: LeaveQuotaMap,
  settings: LeaveSettings
): string {
  const summaries = computeEmployeeLeaveSummaries(
    employees,
    schedules,
    monthSchedule,
    year,
    month,
    quotas,
    settings
  );
  const facilityStrengths = computeFacilityLeaveStrength(
    employees,
    summaries,
    monthSchedule,
    year,
    month,
    settings
  );

  const monthName = INDONESIAN_MONTHS[month - 1].toUpperCase();
  const shortMonth = INDONESIAN_MONTHS[month - 1].slice(0, 3);

  const facTitle = [`KEKUATAN CUTI BERDASARKAN TEMPAT TUGAS — ${monthName} ${year}`];
  const facHeader = [
    'TEMPAT TUGAS',
    'TOTAL PEGAWAI',
    `BATAS CUTI SERENTAK (${settings.maxConcurrentPct}%)`,
    'PUNCAK CUTI SERENTAK',
    'TANGGAL PUNCAK',
    'KEKUATAN SIAGA MIN (%)',
    'CUTI BULAN INI (HARI)',
    `TOTAL CUTI TAHUN ${year} (HARI)`,
    `TOTAL HAK CUTI ${year}`,
    'TOTAL SISA CUTI',
  ];
  const facRows = facilityStrengths.map((f) => [
    f.tempatTugas,
    f.totalEmployees,
    f.maxConcurrentAllowed,
    f.peakConcurrentCount,
    f.peakConcurrentDay ? `${f.peakConcurrentDay} ${shortMonth} ${year}` : '-',
    `${f.minReadinessPct.toFixed(1)}%`,
    f.monthLeaveDaysTotal,
    f.annualLeaveDaysTotal,
    f.totalAnnualQuota,
    f.totalRemainingQuota,
  ]);

  const empTitle = [`REKAPITULASI CUTI SETIAP PEGAWAI — ${monthName} ${year}`];
  const empHeader = [
    'NO',
    'NAMA DENGAN GELAR',
    'NIP/ ID PEGAWAI',
    'TEMPAT TUGAS',
    'JADWAL JAM KERJA',
    'STATUS KEPEGAWAIAN',
    `TANGGAL CUTI (${shortMonth})`,
    'CUTI BULAN INI (HARI)',
    `TOTAL CUTI TAHUN ${year} (HARI)`,
    'HAK CUTI TAHUNAN',
    'SISA CUTI',
    'STATUS KEKUATAN CUTI',
    'IZIN BULAN INI',
  ];
  const empRows = summaries.map((s) => [
    s.emp.no,
    s.emp.nama,
    s.emp.nip,
    s.emp.tempatTugas,
    s.emp.jadwalJamKerja,
    s.emp.statusKepegawaian,
    s.monthLeaveDays.length > 0
      ? s.monthLeaveDays.map((d) => `${d} ${shortMonth}`).join('; ')
      : '-',
    s.monthLeaveCount,
    s.annualLeaveCount,
    s.annualQuota,
    s.remainingQuota,
    s.quotaStatus,
    s.monthIzinCount,
  ]);

  const lines = [
    facTitle,
    facHeader,
    ...facRows,
    [''],
    empTitle,
    empHeader,
    ...empRows,
  ].map((r) => r.map(escapeCsvCell).join(','));

  return '\uFEFF' + lines.join('\r\n');
}

export interface ImportedCsvResult {
  employees: Employee[];
  schedule: MonthSchedule;
  detectedMonthLabel?: string;
  filledCellsCount: number;
}

/**
 * Parses a spreadsheet CSV in the format of KALENDER_PEGAWAI_2027.
 */
export function parseImportedCsv(csvText: string): ImportedCsvResult {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const rawLines = cleanText.split(/\r?\n/);

  let headerIdx = -1;
  for (let i = 0; i < Math.min(rawLines.length, 10); i++) {
    const cols = parseCsvLine(rawLines[i]).map((c) => c.trim().toUpperCase());
    if (cols.includes('NO') && cols.some((c) => c.includes('NAMA'))) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx === -1) {
    throw new Error(
      'Format CSV tidak dikenali. Pastikan terdapat baris header dengan kolom NO dan NAMA DENGAN GELAR.'
    );
  }

  const headerCols = parseCsvLine(rawLines[headerIdx]);
  const detectedMonthLabel = (headerCols[7] || '').trim() || undefined;

  // Check if next row has day numbers 1..31
  let dataStartIdx = headerIdx + 1;
  const possibleDayRow = parseCsvLine(rawLines[dataStartIdx] || '');
  if ((possibleDayRow[7] || '').trim() === '1') {
    dataStartIdx = headerIdx + 2;
  }

  const employees: Employee[] = [];
  const schedule: MonthSchedule = {};
  let filledCellsCount = 0;

  for (let i = dataStartIdx; i < rawLines.length; i++) {
    const line = rawLines[i];
    if (!line || !line.trim()) continue;
    const cols = parseCsvLine(line);
    const nama = (cols[1] || '').trim();
    if (!nama) continue;

    const parsedNo = parseInt((cols[0] || '').trim(), 10);
    const no = Number.isFinite(parsedNo) ? parsedNo : employees.length + 1;
    const id = `emp-${no}`;

    const tempatTugas =
      (cols[2] || '').trim() || 'Puskesmas Kepulauan Seribu Selatan';
    const jabatan = (cols[3] || '').trim() || '-';
    const statusKepegawaian = (cols[5] || '').trim() || 'NON PNS';
    const rawJadwal = (cols[4] || '').trim();
    const normalizedJadwal = normalizeJadwalGroup(rawJadwal, {
      jabatan,
      statusKepegawaian,
    });
    const validasiUnitKerja = normalizeValidationUnit(undefined, {
      tempatTugas,
      jabatan,
      jadwalJamKerja: normalizedJadwal,
      statusKepegawaian,
    });

    employees.push({
      id,
      no,
      nama,
      tempatTugas,
      jabatan,
      jadwalJamKerja: normalizedJadwal,
      statusKepegawaian,
      nip: (cols[6] || '').trim() || '-',
      validasiUnitKerja,
    });

    const empDays: Record<number, string> = {};
    for (let day = 1; day <= 31; day++) {
      const val = (cols[6 + day] || '').trim();
      if (val) {
        empDays[day] = val;
        filledCellsCount++;
      }
    }
    if (Object.keys(empDays).length > 0) {
      schedule[id] = empDays;
    }
  }

  if (employees.length === 0) {
    throw new Error('Tidak ditemukan data pegawai pada file CSV yang diunggah.');
  }

  return {
    employees,
    schedule,
    detectedMonthLabel,
    filledCellsCount,
  };
}

export function triggerCsvDownload(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
