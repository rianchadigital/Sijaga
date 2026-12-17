'use client';

import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Printer,
  X,
} from 'lucide-react';
import {
  Employee,
  FieldReport,
  HolidayItem,
  LeaveRequest,
  LeaveSettings,
  MonthSchedule,
} from '@/lib/types';
import {
  formatIsoDate,
  getCurrentPeriod,
  getDaysInMonth,
  getShortFacilityName,
  INDONESIAN_DAY_SHORT,
  INDONESIAN_MONTHS,
} from '@/lib/schedule-defaults';
import { isLeaveCode } from '@/lib/leave-utils';

interface LeaveCalendarViewProps {
  employees: Employee[];
  monthSchedule: MonthSchedule;
  holidays: HolidayItem[];
  year: number;
  month: number;
  selectedFacility: string;
  leaveSettings: LeaveSettings;
  leaveRequests?: LeaveRequest[];
  fieldReports?: FieldReport[];
  onAssignLeave: (employeeId: string, day: number) => void;
  onCancelLeave: (emp: Employee, day: number) => void;
  onGoToSheet: () => void;
  onGoToLeaveRequest?: () => void;
  onJumpToMonth?: (year: number, month: number) => void;
  onOpenPdfMonthlyLeave?: () => void;
  readOnly?: boolean;
}

const FULL_DAY_NAMES = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

const FIELD_REPORT_CODE_SET = new Set([
  'DLAW',
  'DLAK',
  'DLP',
  'SAKIT',
  'UPACARA',
]);

function isFieldReportCode(code: string): boolean {
  return FIELD_REPORT_CODE_SET.has(code.trim().toUpperCase());
}

function getCalendarCodeBg(code: string): string {
  switch (code) {
    case 'IZIN':
      return 'bg-orange-500';
    case 'DLAW':
      return 'bg-cyan-700';
    case 'DLAK':
      return 'bg-sky-700';
    case 'DLP':
      return 'bg-indigo-600';
    case 'SAKIT':
      return 'bg-amber-600';
    case 'UPACARA':
      return 'bg-emerald-700';
    default:
      return 'bg-pink-600';
  }
}

function shortenName(nama: string): string {
  const withoutTitle = nama.split(',')[0].trim();
  if (withoutTitle.length <= 18) return withoutTitle;
  const parts = withoutTitle.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0]} ${parts[1]}`;
  }
  return withoutTitle.slice(0, 17) + '…';
}

export default function LeaveCalendarView({
  employees,
  monthSchedule,
  holidays,
  year,
  month,
  selectedFacility,
  leaveSettings,
  leaveRequests = [],
  fieldReports = [],
  onAssignLeave,
  onCancelLeave,
  onGoToSheet,
  onGoToLeaveRequest,
  onJumpToMonth,
  onOpenPdfMonthlyLeave,
  readOnly = false,
}: LeaveCalendarViewProps) {
  const daysInMonth = getDaysInMonth(year, month);
  const firstDow = new Date(year, month - 1, 1).getDay(); // 0=Sun..6=Sat
  const monthName = INDONESIAN_MONTHS[month - 1];
  const today = React.useMemo(() => getCurrentPeriod(), []);
  const isCurrentMonth = year === today.year && month === today.month;

  const [selectedDay, setSelectedDay] = React.useState<number>(() =>
    year === today.year && month === today.month ? today.day : 1
  );
  const [quickEmployeeId, setQuickEmployeeId] = React.useState<string>('');

  const safeSelectedDay = Math.min(selectedDay, daysInMonth);

  const holidayMap = React.useMemo(() => {
    const map = new Map<number, string>();
    for (const h of holidays) {
      for (let d = 1; d <= daysInMonth; d++) {
        if (h.date === formatIsoDate(year, month, d)) {
          map.set(d, h.name);
        }
      }
    }
    return map;
  }, [holidays, year, month, daysInMonth]);

  // Build day -> list of employees on leave (CT/IZIN) OR approved Lapor (DLAW/DLAK/DLP/SAKIT/UPACARA)
  const {
    leavesByDay,
    reportsByDay,
    totalLeaveDays,
    totalReportDays,
    uniqueLeaveEmployees,
    peakDay,
    peakCount,
  } = React.useMemo(() => {
    const byDayLeave = new Map<number, { emp: Employee; code: string }[]>();
    const byDayReport = new Map<
      number,
      { emp: Employee; code: string; report?: FieldReport }[]
    >();
    const uniqueIds = new Set<string>();
    let totalLeave = 0;
    let totalRep = 0;
    let bestDay: number | null = null;
    let bestCount = 0;

    // Index approved field reports for this month by `${empId}:${day}` for rich activity metadata
    const approvedReportMap = new Map<string, FieldReport>();
    const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`;
    for (const rep of fieldReports) {
      if (rep.status !== 'approved') continue;
      if (!rep.activityDate || !rep.activityDate.startsWith(monthPrefix)) continue;
      const dayNum = Number(rep.activityDate.slice(8, 10));
      if (!dayNum) continue;
      approvedReportMap.set(`${rep.employeeId}:${dayNum}`, rep);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const leaveList: { emp: Employee; code: string }[] = [];
      const reportList: { emp: Employee; code: string; report?: FieldReport }[] = [];

      for (const emp of employees) {
        const rawCode = monthSchedule[emp.id]?.[d];
        const upper = rawCode ? rawCode.trim().toUpperCase() : '';
        const matchedReport = approvedReportMap.get(`${emp.id}:${d}`);

        if (isLeaveCode(rawCode) || upper === 'IZIN') {
          leaveList.push({ emp, code: upper === 'IZIN' ? 'IZIN' : 'CT' });
          uniqueIds.add(emp.id);
          totalLeave++;
        } else if (isFieldReportCode(upper)) {
          reportList.push({ emp, code: upper, report: matchedReport });
          totalRep++;
        } else if (matchedReport) {
          reportList.push({
            emp,
            code: matchedReport.reportType,
            report: matchedReport,
          });
          totalRep++;
        }
      }

      byDayLeave.set(d, leaveList);
      byDayReport.set(d, reportList);

      if (leaveList.length > bestCount) {
        bestCount = leaveList.length;
        bestDay = d;
      }
    }

    return {
      leavesByDay: byDayLeave,
      reportsByDay: byDayReport,
      totalLeaveDays: totalLeave,
      totalReportDays: totalRep,
      uniqueLeaveEmployees: uniqueIds.size,
      peakDay: bestDay,
      peakCount: bestCount,
    };
  }, [employees, monthSchedule, fieldReports, year, month, daysInMonth]);

  // Approved leave & field report months summary so user can jump directly to any month with validated data
  const approvedMonths = React.useMemo(() => {
    const counts = new Map<string, { year: number; month: number; count: number }>();
    for (const req of leaveRequests) {
      if (req.status !== 'approved') continue;
      const seenForReq = new Set<string>();
      if (Array.isArray(req.dates) && req.dates.length > 0) {
        for (const d of req.dates) {
          const key = `${d.year}-${String(d.month).padStart(2, '0')}`;
          if (seenForReq.has(key)) continue;
          seenForReq.add(key);
          const cur = counts.get(key) || { year: d.year, month: d.month, count: 0 };
          cur.count++;
          counts.set(key, cur);
        }
      } else if (req.startDate) {
        const [y, m] = req.startDate.split('-').map(Number);
        if (y && m) {
          const key = `${y}-${String(m).padStart(2, '0')}`;
          const cur = counts.get(key) || { year: y, month: m, count: 0 };
          cur.count++;
          counts.set(key, cur);
        }
      }
    }
    for (const rep of fieldReports) {
      if (rep.status !== 'approved' || !rep.activityDate) continue;
      const [y, m] = rep.activityDate.split('-').map(Number);
      if (y && m) {
        const key = `${y}-${String(m).padStart(2, '0')}`;
        const cur = counts.get(key) || { year: y, month: m, count: 0 };
        cur.count++;
        counts.set(key, cur);
      }
    }
    return Array.from(counts.values()).sort(
      (a, b) => a.year - b.year || a.month - b.month
    );
  }, [leaveRequests, fieldReports]);

  const maxConcurrentAllowed = Math.max(
    1,
    Math.floor((employees.length * leaveSettings.maxConcurrentPct) / 100)
  );

  // Calendar cells including leading/trailing blanks for 7-column grid
  const calendarCells = React.useMemo(() => {
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [firstDow, daysInMonth]);

  const selectedDayLeaves = React.useMemo(
    () => leavesByDay.get(safeSelectedDay) || [],
    [leavesByDay, safeSelectedDay]
  );

  const selectedDayReports = React.useMemo(
    () => reportsByDay.get(safeSelectedDay) || [],
    [reportsByDay, safeSelectedDay]
  );

  // Lookup replacement employee name for each employee on leave on the selected day
  const selectedDayReplacementByEmpId = React.useMemo(() => {
    const map = new Map<string, string>();
    const targetIso = formatIsoDate(year, month, safeSelectedDay);
    for (const req of leaveRequests) {
      if (req.status !== 'approved' || !req.replacementEmployeeName) continue;
      const matchesDate =
        Array.isArray(req.dates) && req.dates.length > 0
          ? req.dates.some((d) => d.iso === targetIso)
          : req.startDate <= targetIso && targetIso <= req.endDate;
      if (matchesDate) {
        map.set(req.employeeId, req.replacementEmployeeName);
      }
    }
    return map;
  }, [leaveRequests, year, month, safeSelectedDay]);

  const selectedDayLeaveIds = React.useMemo(
    () => new Set(selectedDayLeaves.map((item) => item.emp.id)),
    [selectedDayLeaves]
  );
  const availableForQuickLeave = React.useMemo(
    () => employees.filter((e) => !selectedDayLeaveIds.has(e.id)),
    [employees, selectedDayLeaveIds]
  );

  const selectedDateObj = new Date(year, month - 1, safeSelectedDay);
  const selectedDayName = FULL_DAY_NAMES[selectedDateObj.getDay()];
  const selectedHoliday = holidayMap.get(safeSelectedDay);
  const activeStandbyCount = Math.max(
    0,
    employees.length - selectedDayLeaves.length
  );
  const readinessPct =
    employees.length > 0 ? (activeStandbyCount / employees.length) * 100 : 100;
  const isSelectedOverLimit = selectedDayLeaves.length > maxConcurrentAllowed;

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickEmployeeId) return;
    onAssignLeave(quickEmployeeId, safeSelectedDay);
    setQuickEmployeeId('');
  };

  return (
    <div className="space-y-5">
      {/* Top 4-Column Metric Strip */}
      <section
        aria-label="Ringkasan kalender cuti bulanan"
        className="bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80"
      >
        <div className="p-4 lg:p-5">
          <div className="text-xs font-medium text-slate-500">
            Total Hari Cuti (CT / IZIN)
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-pink-700">
            {totalLeaveDays}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {uniqueLeaveEmployees} pegawai cuti · tersinkron dari Sheet
          </div>
        </div>

        <div className="p-4 lg:p-5">
          <div className="text-xs font-medium text-slate-500">
            Laporan Disetujui (Lapor)
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-indigo-700">
            {totalReportDays}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            DLAW · DLAK · DLP · SAKIT · UPACARA
          </div>
        </div>

        <div className="p-4 lg:p-5">
          <div className="text-xs font-medium text-slate-500">
            Puncak Cuti Serentak
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {peakCount} org
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {peakDay
              ? `Tertinggi pada ${peakDay} ${monthName} ${year}`
              : 'Belum ada pegawai cuti bulan ini'}
          </div>
        </div>

        <div className="p-4 lg:p-5">
          <div className="text-xs font-medium text-slate-500">
            Batas Cuti Serentak / Hari
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-teal-800">
            {maxConcurrentAllowed} org
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Maks. {leaveSettings.maxConcurrentPct}% kekuatan (
            {selectedFacility ? getShortFacilityName(selectedFacility) : 'Semua Lokasi'})
          </div>
        </div>
      </section>

      {/* Main Split: Calendar Matrix (Left 8) + Day Detail & Quick Assign (Right 4) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Monthly Leave Calendar Grid */}
        <section
          aria-label="Kalender bulanan pegawai cuti"
          className="xl:col-span-8 bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-2xl overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Kalender Cuti &amp; Lapor Pegawai — {monthName} {year}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Cuti (<strong className="text-pink-700 font-mono">CT/IZIN</strong>) dan laporan disetujui (<strong className="text-indigo-700 font-mono">DLAW, DLAK, DLP, SAKIT, UPACARA</strong>) otomatis tampil di kalender.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onJumpToMonth && !isCurrentMonth && (
                <button
                  type="button"
                  onClick={() => {
                    onJumpToMonth(today.year, today.month);
                    setSelectedDay(today.day);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Bulan Ini</span>
                </button>
              )}
              {onOpenPdfMonthlyLeave && (
                <button
                  type="button"
                  onClick={onOpenPdfMonthlyLeave}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak PDF Cuti</span>
                </button>
              )}
              <button
                type="button"
                onClick={onGoToSheet}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Buka Sheet Jam Kerja</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Quick-jump bar when approved leaves or field reports exist */}
          {onJumpToMonth && approvedMonths.length > 0 && (
            <div className="px-5 py-2.5 bg-teal-50/70 border-b border-teal-100 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-teal-900">
                Cuti &amp; Lapor Tervalidasi:
              </span>
              {approvedMonths.map((item) => {
                const isCurrent = item.year === year && item.month === month;
                return (
                  <button
                    key={`${item.year}-${item.month}`}
                    type="button"
                    onClick={() => onJumpToMonth(item.year, item.month)}
                    className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                      isCurrent
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white text-teal-800 border-teal-200 hover:bg-teal-100'
                    }`}
                  >
                    {INDONESIAN_MONTHS[item.month - 1]} {item.year} ({item.count})
                  </button>
                );
              })}
            </div>
          )}

          {/* Compact Status Color Legend */}
          <div className="px-5 py-2 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-slate-600">
            {(
              [
                { code: 'CT', label: 'Cuti', bg: 'bg-pink-600' },
                { code: 'IZIN', label: 'Izin', bg: 'bg-orange-500' },
                { code: 'DLAW', label: 'Dinas Luar Awal', bg: 'bg-cyan-700' },
                { code: 'DLAK', label: 'Dinas Luar Akhir', bg: 'bg-sky-700' },
                { code: 'DLP', label: 'Dinas Luar Penuh', bg: 'bg-indigo-600' },
                { code: 'SAKIT', label: 'Sakit', bg: 'bg-amber-600' },
                { code: 'UPACARA', label: 'Upacara', bg: 'bg-emerald-700' },
              ] as const
            ).map((item) => (
              <span key={item.code} className="inline-flex items-center gap-1">
                <span className={`w-2 h-2 rounded-xs ${item.bg} shrink-0`} />
                <span className="font-mono font-semibold text-slate-700">
                  {item.code}
                </span>
              </span>
            ))}
          </div>

          {/* 7-Column Weekday Header */}
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-[11px] font-semibold">
            {INDONESIAN_DAY_SHORT.map((dayName, idx) => (
              <div
                key={dayName}
                className={`py-2 border-r last:border-r-0 border-slate-200 ${
                  idx === 0 || idx === 6
                    ? 'bg-red-600 text-white'
                    : 'text-slate-600'
                }`}
              >
                {dayName}
              </div>
            ))}
          </div>

          {/* Calendar Day Cells */}
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 border-b border-slate-100">
            {calendarCells.map((day, idx) => {
              if (day === null) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="min-h-[104px] bg-slate-50/60"
                  />
                );
              }

              const dow = new Date(year, month - 1, day).getDay();
              const isWeekend = dow === 0 || dow === 6;
              const holName = holidayMap.get(day);
              const leaveList = leavesByDay.get(day) || [];
              const reportList = reportsByDay.get(day) || [];
              const combinedList: {
                emp: Employee;
                code: string;
                report?: FieldReport;
              }[] = [...leaveList, ...reportList];
              const isSelected = day === safeSelectedDay;
              const isToday = isCurrentMonth && day === today.day;
              const overCap = leaveList.length > maxConcurrentAllowed;

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`min-h-[82px] sm:min-h-[104px] p-1.5 sm:p-2 text-left flex flex-col justify-start transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-teal-700 ${
                    isSelected
                      ? 'bg-teal-50/70 ring-2 ring-inset ring-teal-700'
                      : holName || isWeekend
                        ? 'bg-red-50/40 hover:bg-red-50/70'
                        : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  {/* Top Row: Day Number + Counters */}
                  <div className="w-full flex items-center justify-between gap-1 mb-1">
                    <span className="inline-flex items-center gap-1">
                      <span
                        className={`font-mono tabular-nums text-xs font-semibold ${
                          isToday
                            ? 'inline-flex items-center justify-center w-5 h-5 rounded-md bg-teal-700 text-white'
                            : holName || isWeekend
                              ? 'text-red-700'
                              : 'text-slate-800'
                        }`}
                      >
                        {day}
                      </span>
                      {isToday && (
                        <span className="text-[10px] font-semibold text-teal-800">
                          Hari ini
                        </span>
                      )}
                    </span>

                    <div className="flex items-center gap-1 shrink-0">
                      {leaveList.length > 0 && (
                        <span
                          className={`font-mono tabular-nums text-[10px] font-semibold ${
                            overCap ? 'text-red-700' : 'text-pink-700'
                          }`}
                        >
                          {leaveList.length} cuti
                        </span>
                      )}
                      {reportList.length > 0 && (
                        <span className="font-mono tabular-nums text-[10px] font-semibold text-indigo-700">
                          {reportList.length} lapor
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Holiday Label */}
                  {holName && (
                    <div
                      title={holName}
                      className="w-full text-[10px] leading-tight text-red-700 font-medium truncate mb-1"
                    >
                      {holName}
                    </div>
                  )}

                  {/* Employee Leave + Approved Field Report Entries */}
                  {combinedList.length > 0 && (
                    <div className="w-full space-y-1 mt-0.5">
                      {combinedList.slice(0, 3).map(({ emp, code, report }) => (
                        <div
                          key={`${emp.id}-${code}`}
                          title={
                            report
                              ? `${emp.nama} (${code}: ${report.activityName} @ ${report.activityLocation})`
                              : `${emp.nama} (${code}) — ${emp.tempatTugas}`
                          }
                          className={`w-full px-1.5 py-0.5 rounded text-white text-[10px] font-medium truncate leading-tight ${getCalendarCodeBg(code)}`}
                        >
                          {code === 'CT'
                            ? shortenName(emp.nama)
                            : `[${code}] ${shortenName(emp.nama)}`}
                        </div>
                      ))}
                      {combinedList.length > 3 && (
                        <div className="text-[10px] font-mono font-medium text-slate-700 pl-0.5">
                          +{combinedList.length - 3} lainnya
                        </div>
                      )}
                    </div>
                  )}

                  {/* Over-capacity warning text */}
                  {overCap && (
                    <div className="mt-auto pt-1 text-[10px] font-semibold text-red-700 truncate">
                      Melebihi batas
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Right Side Panel: Selected Day Leave Detail & Quick Assign */}
        <aside
          aria-label="Detail cuti harian"
          className="xl:col-span-4 bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-2xl overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-slate-200">
            <div className="text-xs text-slate-500">Detail Tanggal Terpilih</div>
            <h3 className="font-display text-sm font-semibold text-slate-900 mt-0.5">
              {selectedDayName}, {safeSelectedDay} {monthName} {year}
            </h3>
            {selectedHoliday && (
              <div className="text-xs font-medium text-red-700 mt-1">
                Libur Nasional: {selectedHoliday}
              </div>
            )}
          </div>

          {/* Daily Personnel Readiness Bar */}
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">
                Kekuatan Personel Siaga
              </span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {activeStandbyCount} / {employees.length} ({readinessPct.toFixed(1)}%)
              </span>
            </div>

            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  isSelectedOverLimit ? 'bg-red-600' : 'bg-teal-600'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, readinessPct))}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500 font-mono tabular-nums">
                Cuti: {selectedDayLeaves.length} org · Batas: {maxConcurrentAllowed} org
              </span>
              {isSelectedOverLimit ? (
                <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Melebihi Batas</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-medium text-teal-800">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Kekuatan Aman</span>
                </span>
              )}
            </div>
          </div>

          {/* Employees on Leave + Approved Field Reports List */}
          <div className="p-5 space-y-4">
            <div>
              <div className="text-xs font-semibold text-slate-700 mb-2.5">
                Pegawai Cuti / Izin ({selectedDayLeaves.length})
              </div>

              {selectedDayLeaves.length === 0 ? (
                <div className="py-5 px-4 text-center bg-slate-50 border border-dashed border-slate-200 rounded-lg text-xs text-slate-500 leading-relaxed">
                  Belum ada pegawai berstatus <strong className="font-mono text-pink-700">CT</strong> pada{' '}
                  {safeSelectedDay} {monthName}.
                  {readOnly
                    ? ' Pegawai dapat mengajukan cuti melalui menu Permohonan Cuti.'
                    : ' Ubah kode di Sheet Jam Kerja menjadi CT atau tambahkan langsung di bawah.'}
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden max-h-[240px] overflow-y-auto">
                  {selectedDayLeaves.map(({ emp, code }) => {
                    const replacementName = selectedDayReplacementByEmpId.get(
                      emp.id
                    );
                    return (
                      <li
                        key={emp.id}
                        className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold text-white shrink-0 ${getCalendarCodeBg(code)}`}
                            >
                              {code}
                            </span>
                            <span className="text-xs font-medium text-slate-900 truncate">
                              {emp.nama}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {getShortFacilityName(emp.tempatTugas)} · {emp.jadwalJamKerja} ·{' '}
                            {emp.statusKepegawaian}
                          </div>
                          {replacementName && (
                            <div className="text-[11px] text-teal-800 truncate mt-0.5">
                              Pengganti: <strong className="font-medium">{replacementName}</strong>
                            </div>
                          )}
                        </div>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => onCancelLeave(emp, safeSelectedDay)}
                            title={`Batalkan ${code} ${emp.nama} tanggal ${safeSelectedDay}`}
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded shrink-0 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Approved Field Reports (DLAW / DLAK / DLP / SAKIT / UPACARA) */}
            <div className="pt-3 border-t border-slate-200">
              <div className="text-xs font-semibold text-slate-700 mb-2.5">
                Lapor Disetujui — Dinas Luar, Sakit &amp; Upacara ({selectedDayReports.length})
              </div>
              {selectedDayReports.length === 0 ? (
                <div className="py-4 px-4 text-center bg-slate-50 border border-dashed border-slate-200 rounded-lg text-xs text-slate-500">
                  Belum ada laporan disetujui (DLAW / DLAK / DLP / SAKIT / UPACARA) pada{' '}
                  {safeSelectedDay} {monthName}.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden max-h-[240px] overflow-y-auto">
                  {selectedDayReports.map(({ emp, code, report }) => (
                    <li
                      key={`${emp.id}-${code}`}
                      className="px-3 py-2.5 hover:bg-slate-50 space-y-0.5"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold text-white shrink-0 ${getCalendarCodeBg(code)}`}
                        >
                          {code}
                        </span>
                        <span className="text-xs font-medium text-slate-900 truncate">
                          {emp.nama}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {getShortFacilityName(emp.tempatTugas)} · {emp.jadwalJamKerja}
                      </div>
                      {report && (
                        <div className="text-[11px] text-slate-700 leading-snug pt-0.5">
                          <span className="font-medium">{report.activityName}</span>
                          {report.activityLocation && (
                            <span className="text-slate-500">
                              {' '}
                              · {report.activityLocation}
                            </span>
                          )}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Quick Assign Leave Form (Admin) or Request CTA (Employee) */}
            {!readOnly ? (
              <form
                onSubmit={handleQuickAddSubmit}
                className="pt-4 border-t border-slate-200 space-y-2.5"
              >
                <label
                  htmlFor="quick-leave-employee"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Tetapkan Cuti (CT) Tanggal {safeSelectedDay} {monthName}
                </label>
                <select
                  id="quick-leave-employee"
                  value={quickEmployeeId}
                  onChange={(e) => setQuickEmployeeId(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                >
                  <option value="">Pilih pegawai...</option>
                  {availableForQuickLeave.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.no}. {emp.nama} ({getShortFacilityName(emp.tempatTugas)})
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={!quickEmployeeId}
                  className="w-full inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-medium text-white bg-pink-600 rounded-lg hover:bg-pink-700 disabled:opacity-40 transition-colors"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Simpan Status Cuti (CT)</span>
                </button>
              </form>
            ) : (
              onGoToLeaveRequest && (
                <div className="pt-4 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={onGoToLeaveRequest}
                    className="w-full inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>Ajukan Permohonan Cuti</span>
                  </button>
                </div>
              )
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
