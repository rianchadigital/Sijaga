import {
  Employee,
  FilterState,
  HolidayItem,
  LeaveQuotaMap,
  LeaveSettings,
  MonthSchedule,
  ReportPeriodMode,
  ScheduleStore,
  ShiftCodeConfig,
} from './types';
import {
  generateMonthScheduleForEmployees,
  getDaysInMonth,
  getMonthKey,
  getShortFacilityName,
  INDONESIAN_MONTHS,
} from './schedule-defaults';
import { getEmployeeQuota, isLeaveCode } from './leave-utils';

export interface EmployeeReportRow {
  employee: Employee;
  workDays: number;
  totalHours: number;
  shiftDays: number;
  rajalDays: number;
  normalDays: number;
  offDays: number;
  leaveDays: number; // CT
  izinDays: number; // IZIN
  quota: number;
  remainingLeave: number;
  monthlyHours: number[]; // index 0..11
  monthlyLeave: number[]; // index 0..11
}

export interface GroupReportSummary {
  key: string;
  label: string;
  employeeCount: number;
  workDays: number;
  totalHours: number;
  offDays: number;
  leaveDays: number;
  izinDays: number;
  avgHoursPerEmployee: number;
}

export interface MonthlyTrendRow {
  month: number; // 1..12
  monthName: string;
  shortName: string;
  workDays: number;
  totalHours: number;
  offDays: number;
  leaveDays: number;
  izinDays: number;
}

export interface WorkReportData {
  mode: ReportPeriodMode;
  year: number;
  month: number;
  periodLabel: string;
  employeeRows: EmployeeReportRow[];
  facilitySummaries: GroupReportSummary[];
  statusSummaries: GroupReportSummary[];
  monthlyTrend: MonthlyTrendRow[];
  totals: {
    employeeCount: number;
    workDays: number;
    totalHours: number;
    shiftDays: number;
    rajalDays: number;
    normalDays: number;
    offDays: number;
    leaveDays: number;
    izinDays: number;
    avgHoursPerEmployee: number;
    effectiveAttendancePct: number;
  };
}

export interface ComputeWorkReportInput {
  mode: ReportPeriodMode;
  year: number;
  month: number;
  employees: Employee[];
  schedules: ScheduleStore;
  holidays: HolidayItem[];
  shiftCodes: ShiftCodeConfig[];
  leaveQuotas: LeaveQuotaMap;
  leaveSettings: LeaveSettings;
}

export function computeWorkReport({
  mode,
  year,
  month,
  employees,
  schedules,
  holidays,
  shiftCodes,
  leaveQuotas,
  leaveSettings,
}: ComputeWorkReportInput): WorkReportData {
  const shiftMap = new Map<string, ShiftCodeConfig>();
  for (const sc of shiftCodes) {
    shiftMap.set(sc.code, sc);
  }

  const targetMonths =
    mode === 'annual'
      ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
      : [month];

  // Resolve schedules for all target months (materializing defaults when not yet stored)
  const resolvedMonthSchedules = new Map<number, MonthSchedule>();
  for (const m of targetMonths) {
    const mKey = getMonthKey(year, m);
    if (schedules[mKey]) {
      resolvedMonthSchedules.set(m, schedules[mKey]);
    } else {
      resolvedMonthSchedules.set(
        m,
        generateMonthScheduleForEmployees(employees, year, m, holidays)
      );
    }
  }

  const monthlyTrendMap = new Map<number, MonthlyTrendRow>();
  for (const m of targetMonths) {
    const mName = INDONESIAN_MONTHS[m - 1];
    monthlyTrendMap.set(m, {
      month: m,
      monthName: mName,
      shortName: mName.slice(0, 3),
      workDays: 0,
      totalHours: 0,
      offDays: 0,
      leaveDays: 0,
      izinDays: 0,
    });
  }

  const employeeRows: EmployeeReportRow[] = [];
  const facilityMap = new Map<string, GroupReportSummary>();
  const statusMap = new Map<string, GroupReportSummary>();

  let totalWorkDays = 0;
  let totalHours = 0;
  let totalShiftDays = 0;
  let totalRajalDays = 0;
  let totalNormalDays = 0;
  let totalOffDays = 0;
  let totalLeaveDays = 0;
  let totalIzinDays = 0;

  for (const emp of employees) {
    let empWorkDays = 0;
    let empHours = 0;
    let empShiftDays = 0;
    let empRajalDays = 0;
    let empNormalDays = 0;
    let empOffDays = 0;
    let empLeaveDays = 0;
    let empIzinDays = 0;
    const monthlyHours = new Array<number>(12).fill(0);
    const monthlyLeave = new Array<number>(12).fill(0);

    for (const m of targetMonths) {
      const mSched = resolvedMonthSchedules.get(m);
      const empRow = mSched?.[emp.id] || {};
      const days = getDaysInMonth(year, m);
      const trend = monthlyTrendMap.get(m)!;

      for (let d = 1; d <= days; d++) {
        const code = (empRow[d] || '').trim();
        if (!code) continue;

        if (isLeaveCode(code)) {
          empLeaveDays++;
          monthlyLeave[m - 1]++;
          trend.leaveDays++;
          continue;
        }
        if (code.toUpperCase() === 'IZIN') {
          empIzinDays++;
          trend.izinDays++;
          continue;
        }
        if (code.toUpperCase() === 'OFF') {
          empOffDays++;
          trend.offDays++;
          continue;
        }

        const cfg = shiftMap.get(code);
        if (cfg) {
          if (cfg.isWorkDay) {
            empWorkDays++;
            empHours += cfg.hours;
            monthlyHours[m - 1] += cfg.hours;
            trend.workDays++;
            trend.totalHours += cfg.hours;

            if (cfg.category === 'Shift' || cfg.category === 'PJLP') empShiftDays++;
            else if (cfg.category === 'Rawat Jalan') empRajalDays++;
            else if (cfg.category === 'Manajemen') empNormalDays++;
          } else {
            empOffDays++;
            trend.offDays++;
          }
        } else {
          // Unknown custom code treated as active work day (7h default)
          empWorkDays++;
          empHours += 7;
          monthlyHours[m - 1] += 7;
          trend.workDays++;
          trend.totalHours += 7;
        }
      }
    }

    const quota = getEmployeeQuota(
      emp.id,
      leaveQuotas,
      leaveSettings.defaultAnnualQuota
    );
    const remainingLeave = Math.max(0, quota - empLeaveDays);

    employeeRows.push({
      employee: emp,
      workDays: empWorkDays,
      totalHours: Number(empHours.toFixed(1)),
      shiftDays: empShiftDays,
      rajalDays: empRajalDays,
      normalDays: empNormalDays,
      offDays: empOffDays,
      leaveDays: empLeaveDays,
      izinDays: empIzinDays,
      quota,
      remainingLeave,
      monthlyHours,
      monthlyLeave,
    });

    totalWorkDays += empWorkDays;
    totalHours += empHours;
    totalShiftDays += empShiftDays;
    totalRajalDays += empRajalDays;
    totalNormalDays += empNormalDays;
    totalOffDays += empOffDays;
    totalLeaveDays += empLeaveDays;
    totalIzinDays += empIzinDays;

    // Aggregate by Tempat Tugas
    const facKey = emp.tempatTugas || 'Tidak Diketahui';
    const existingFac = facilityMap.get(facKey) || {
      key: facKey,
      label: getShortFacilityName(facKey),
      employeeCount: 0,
      workDays: 0,
      totalHours: 0,
      offDays: 0,
      leaveDays: 0,
      izinDays: 0,
      avgHoursPerEmployee: 0,
    };
    existingFac.employeeCount++;
    existingFac.workDays += empWorkDays;
    existingFac.totalHours += empHours;
    existingFac.offDays += empOffDays;
    existingFac.leaveDays += empLeaveDays;
    existingFac.izinDays += empIzinDays;
    facilityMap.set(facKey, existingFac);

    // Aggregate by Status Kepegawaian
    const stKey = emp.statusKepegawaian || 'Lainnya';
    const existingSt = statusMap.get(stKey) || {
      key: stKey,
      label: stKey,
      employeeCount: 0,
      workDays: 0,
      totalHours: 0,
      offDays: 0,
      leaveDays: 0,
      izinDays: 0,
      avgHoursPerEmployee: 0,
    };
    existingSt.employeeCount++;
    existingSt.workDays += empWorkDays;
    existingSt.totalHours += empHours;
    existingSt.offDays += empOffDays;
    existingSt.leaveDays += empLeaveDays;
    existingSt.izinDays += empIzinDays;
    statusMap.set(stKey, existingSt);
  }

  const facilitySummaries = Array.from(facilityMap.values())
    .map((g) => ({
      ...g,
      totalHours: Number(g.totalHours.toFixed(1)),
      avgHoursPerEmployee:
        g.employeeCount > 0
          ? Number((g.totalHours / g.employeeCount).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.employeeCount - a.employeeCount);

  const statusSummaries = Array.from(statusMap.values())
    .map((g) => ({
      ...g,
      totalHours: Number(g.totalHours.toFixed(1)),
      avgHoursPerEmployee:
        g.employeeCount > 0
          ? Number((g.totalHours / g.employeeCount).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.employeeCount - a.employeeCount);

  const monthlyTrend = Array.from(monthlyTrendMap.values()).map((r) => ({
    ...r,
    totalHours: Number(r.totalHours.toFixed(1)),
  }));

  const scheduledWorkOpportunities =
    totalWorkDays + totalLeaveDays + totalIzinDays;
  const effectiveAttendancePct =
    scheduledWorkOpportunities > 0
      ? Number(((totalWorkDays / scheduledWorkOpportunities) * 100).toFixed(1))
      : 100;

  return {
    mode,
    year,
    month,
    periodLabel:
      mode === 'annual'
        ? `Tahun ${year} (Januari – Desember)`
        : `${INDONESIAN_MONTHS[month - 1]} ${year}`,
    employeeRows,
    facilitySummaries,
    statusSummaries,
    monthlyTrend,
    totals: {
      employeeCount: employees.length,
      workDays: totalWorkDays,
      totalHours: Number(totalHours.toFixed(1)),
      shiftDays: totalShiftDays,
      rajalDays: totalRajalDays,
      normalDays: totalNormalDays,
      offDays: totalOffDays,
      leaveDays: totalLeaveDays,
      izinDays: totalIzinDays,
      avgHoursPerEmployee:
        employees.length > 0
          ? Number((totalHours / employees.length).toFixed(1))
          : 0,
      effectiveAttendancePct,
    },
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportWorkReportToCsv(
  report: WorkReportData,
  filters: FilterState
): string {
  const lines: string[] = [];
  const jenis =
    report.mode === 'annual' ? 'LAPORAN TAHUNAN' : 'LAPORAN BULANAN';

  lines.push(
    [
      escapeCsvCell(`${jenis} JAM KERJA & CUTI PEGAWAI — PKM KEPULAUAN SERIBU SELATAN`),
    ].join(',')
  );
  lines.push(
    [
      escapeCsvCell(`Periode: ${report.periodLabel}`),
      escapeCsvCell(`Tempat Tugas: ${filters.tempatTugas || 'Semua Tempat Tugas'}`),
      escapeCsvCell(`Status Kepegawaian: ${filters.statusKepegawaian || 'Semua Status'}`),
      escapeCsvCell(`Status Jam Kerja: ${filters.jadwalJamKerja || 'Semua Kelompok'}`),
    ].join(',')
  );
  lines.push('');

  const headers = [
    'NO',
    'NAMA PEGAWAI',
    'NIP / NRK',
    'TEMPAT TUGAS',
    'STATUS KEPEGAWAIAN',
    'KELOMPOK JADWAL',
    'HARI KERJA',
    'TOTAL JAM KERJA',
    'HARI SHIFT',
    'HARI RAJAL',
    'HARI MANAJEMEN',
    'LIBUR (OFF)',
    'CUTI (CT)',
    'IZIN',
  ];
  if (report.mode === 'annual') {
    headers.push('JATAH CUTI', 'SISA CUTI');
  }
  lines.push(headers.map(escapeCsvCell).join(','));

  report.employeeRows.forEach((row, idx) => {
    const cells: (string | number)[] = [
      idx + 1,
      row.employee.nama,
      row.employee.nip,
      row.employee.tempatTugas,
      row.employee.statusKepegawaian,
      row.employee.jadwalJamKerja,
      row.workDays,
      row.totalHours,
      row.shiftDays,
      row.rajalDays,
      row.normalDays,
      row.offDays,
      row.leaveDays,
      row.izinDays,
    ];
    if (report.mode === 'annual') {
      cells.push(row.quota, row.remainingLeave);
    }
    lines.push(cells.map(escapeCsvCell).join(','));
  });

  lines.push('');
  const totalCells: (string | number)[] = [
    '',
    'TOTAL KESELURUHAN',
    '',
    `${report.totals.employeeCount} Pegawai`,
    '',
    '',
    report.totals.workDays,
    report.totals.totalHours,
    report.totals.shiftDays,
    report.totals.rajalDays,
    report.totals.normalDays,
    report.totals.offDays,
    report.totals.leaveDays,
    report.totals.izinDays,
  ];
  lines.push(totalCells.map(escapeCsvCell).join(','));

  return '\uFEFF' + lines.join('\r\n');
}
