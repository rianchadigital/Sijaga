'use client';

import React from 'react';
import {
  ArrowUpDown,
  Building2,
  CalendarDays,
  CalendarRange,
  Download,
  Printer,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import {
  Employee,
  FilterState,
  HolidayItem,
  LeaveQuotaMap,
  LeaveSettings,
  ReportPeriodMode,
  ScheduleStore,
  ShiftCodeConfig,
} from '@/lib/types';
import {
  getSelectableYears,
  getShortFacilityName,
  INDONESIAN_MONTHS,
} from '@/lib/schedule-defaults';
import {
  computeWorkReport,
  exportWorkReportToCsv,
} from '@/lib/report-utils';
import { triggerCsvDownload } from '@/lib/csv';

interface ReportsViewProps {
  mode: ReportPeriodMode;
  onChangeMode: (mode: ReportPeriodMode) => void;
  employees: Employee[]; // already filtered by FilterState
  allEmployeesCount: number;
  filters: FilterState;
  onPatchFilters: (patch: Partial<FilterState>) => void;
  onResetFilters: () => void;
  facilities: string[];
  statuses: string[];
  jadwalGroups: string[];
  schedules: ScheduleStore;
  holidays: HolidayItem[];
  shiftCodes: ShiftCodeConfig[];
  leaveQuotas: LeaveQuotaMap;
  leaveSettings: LeaveSettings;
  onOpenPdfReport: (mode: ReportPeriodMode) => void;
  onToast: (msg: string) => void;
}

type SortKey = 'no' | 'name' | 'hours_desc' | 'leave_desc';

export default function ReportsView({
  mode,
  onChangeMode,
  employees,
  allEmployeesCount,
  filters,
  onPatchFilters,
  onResetFilters,
  facilities,
  statuses,
  jadwalGroups,
  schedules,
  holidays,
  shiftCodes,
  leaveQuotas,
  leaveSettings,
  onOpenPdfReport,
  onToast,
}: ReportsViewProps) {
  const [sortBy, setSortBy] = React.useState<SortKey>('no');

  const report = React.useMemo(
    () =>
      computeWorkReport({
        mode,
        year: filters.year,
        month: filters.month,
        employees,
        schedules,
        holidays,
        shiftCodes,
        leaveQuotas,
        leaveSettings,
      }),
    [
      mode,
      filters.year,
      filters.month,
      employees,
      schedules,
      holidays,
      shiftCodes,
      leaveQuotas,
      leaveSettings,
    ]
  );

  const sortedEmployeeRows = React.useMemo(() => {
    const copy = [...report.employeeRows];
    switch (sortBy) {
      case 'name':
        copy.sort((a, b) => a.employee.nama.localeCompare(b.employee.nama));
        break;
      case 'hours_desc':
        copy.sort((a, b) => b.totalHours - a.totalHours);
        break;
      case 'leave_desc':
        copy.sort((a, b) => b.leaveDays - a.leaveDays);
        break;
      case 'no':
      default:
        copy.sort((a, b) => a.employee.no - b.employee.no);
        break;
    }
    return copy;
  }, [report.employeeRows, sortBy]);

  const maxMonthlyHours = React.useMemo(
    () =>
      report.monthlyTrend.reduce(
        (acc, row) => Math.max(acc, row.totalHours),
        1
      ),
    [report.monthlyTrend]
  );

  const activeFilterCount = [
    filters.tempatTugas,
    filters.statusKepegawaian,
    filters.jadwalJamKerja,
    filters.search.trim(),
  ].filter(Boolean).length;

  const handleDownloadCsv = () => {
    const csv = exportWorkReportToCsv(report, filters);
    const periodPart =
      mode === 'annual'
        ? `TAHUN_${filters.year}`
        : `${INDONESIAN_MONTHS[filters.month - 1].toUpperCase()}_${filters.year}`;
    const filename = `LAPORAN_${mode === 'annual' ? 'TAHUNAN' : 'BULANAN'}_${periodPart}.csv`;
    triggerCsvDownload(csv, filename);
    onToast(`File CSV ${mode === 'annual' ? 'Laporan Tahunan' : 'Laporan Bulanan'} berhasil diunduh.`);
  };

  return (
    <div className="space-y-4">
      {/* Header & Filter Control Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            {/* Period Mode Segmented Switch */}
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeMode('monthly')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'monthly'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5 text-teal-700" />
                <span>Laporan Bulanan</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('annual')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'annual'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CalendarRange className="w-3.5 h-3.5 text-teal-700" />
                <span>Laporan Tahunan (12 Bulan)</span>
              </button>
            </div>

            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                {mode === 'annual'
                  ? `Laporan Tahunan Jam Kerja & Cuti — ${filters.year}`
                  : `Laporan Bulanan Jam Kerja & Cuti — ${INDONESIAN_MONTHS[filters.month - 1]} ${filters.year}`}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Filter berdasarkan Tempat Kerja, Status Kepegawaian, dan Status Jam Kerja untuk pelaporan resmi Puskesmas.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Ekspor CSV</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPdfReport(mode)}
              className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>
                Cetak PDF {mode === 'annual' ? 'Tahunan' : 'Bulanan'}
              </span>
            </button>
          </div>
        </div>

        {/* Dedicated Report Filter Row (Periode, Tempat Kerja, Status Kepegawaian, Status Jam Kerja, Cari) */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-3 items-end text-xs">
          {/* Periode */}
          <div className="xl:col-span-3">
            <label className="block font-medium text-slate-600 mb-1">
              {mode === 'annual' ? 'Tahun Laporan' : 'Bulan & Tahun'}
            </label>
            <div className="flex items-center gap-1.5">
              {mode === 'monthly' && (
                <select
                  aria-label="Pilih bulan laporan"
                  value={filters.month}
                  onChange={(e) =>
                    onPatchFilters({ month: Number(e.target.value) })
                  }
                  className="h-9 flex-1 min-w-0 px-2.5 font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                >
                  {INDONESIAN_MONTHS.map((m, idx) => (
                    <option key={m} value={idx + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              )}
              <select
                aria-label="Pilih tahun laporan"
                value={filters.year}
                onChange={(e) =>
                  onPatchFilters({ year: Number(e.target.value) })
                }
                className={`h-9 px-2.5 font-mono tabular-nums font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 ${
                  mode === 'annual' ? 'w-full' : 'w-[86px] shrink-0'
                }`}
              >
                {getSelectableYears(filters.year).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Filter Tempat Kerja */}
          <div className="xl:col-span-3">
            <label
              htmlFor="report-filter-facility"
              className="block font-medium text-slate-600 mb-1"
            >
              Tempat Kerja
            </label>
            <select
              id="report-filter-facility"
              value={filters.tempatTugas}
              onChange={(e) => onPatchFilters({ tempatTugas: e.target.value })}
              className="h-9 w-full px-2.5 font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            >
              <option value="">Semua Tempat Kerja ({facilities.length})</option>
              {facilities.map((fac) => (
                <option key={fac} value={fac}>
                  {getShortFacilityName(fac)}
                </option>
              ))}
            </select>
          </div>

          {/* Filter Status Kepegawaian */}
          <div className="xl:col-span-2">
            <label
              htmlFor="report-filter-status"
              className="block font-medium text-slate-600 mb-1"
            >
              Status Kepegawaian
            </label>
            <select
              id="report-filter-status"
              value={filters.statusKepegawaian}
              onChange={(e) =>
                onPatchFilters({ statusKepegawaian: e.target.value })
              }
              className="h-9 w-full px-2.5 font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            >
              <option value="">Semua Status</option>
              {statuses.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* Filter Status Jam Kerja */}
          <div className="xl:col-span-2">
            <label
              htmlFor="report-filter-group"
              className="block font-medium text-slate-600 mb-1"
            >
              Status Jam Kerja
            </label>
            <select
              id="report-filter-group"
              value={filters.jadwalJamKerja}
              onChange={(e) =>
                onPatchFilters({ jadwalJamKerja: e.target.value })
              }
              className="h-9 w-full px-2.5 font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            >
              <option value="">Semua Kelompok</option>
              {jadwalGroups.map((grp) => (
                <option key={grp} value={grp}>
                  {grp}
                </option>
              ))}
            </select>
          </div>

          {/* Search */}
          <div className="xl:col-span-2">
            <label
              htmlFor="report-filter-search"
              className="block font-medium text-slate-600 mb-1"
            >
              Cari Pegawai
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="report-filter-search"
                type="text"
                value={filters.search}
                onChange={(e) => onPatchFilters({ search: e.target.value })}
                placeholder="Nama / NIP..."
                className="h-9 w-full pl-8 pr-2.5 text-slate-900 placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>
        </div>

        {/* Filter Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="font-mono tabular-nums">
            Menampilkan{' '}
            <strong className="text-slate-900">{employees.length}</strong> dari{' '}
            {allEmployeesCount} pegawai · Periode{' '}
            <strong className="text-slate-800">{report.periodLabel}</strong>
          </div>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filter ({activeFilterCount})</span>
            </button>
          )}
        </div>
      </section>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Total Pegawai Terfilter
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900">
            {report.totals.employeeCount.toLocaleString('id-ID')}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 truncate">
            {filters.tempatTugas
              ? getShortFacilityName(filters.tempatTugas)
              : `${report.facilitySummaries.length} lokasi tugas`}{' '}
            · {filters.statusKepegawaian || 'Semua status'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Total Jam &amp; Hari Kerja
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-teal-700">
            {report.totals.totalHours.toLocaleString('id-ID')}{' '}
            <span className="text-sm font-medium text-slate-500">jam</span>
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500">
            {report.totals.workDays.toLocaleString('id-ID')} hari kerja aktif ·{' '}
            {report.totals.offDays.toLocaleString('id-ID')} hari OFF
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Total Cuti (CT) &amp; Izin
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-pink-700">
            {report.totals.leaveDays.toLocaleString('id-ID')}{' '}
            <span className="text-sm font-medium text-slate-500">hari CT</span>
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500">
            Izin / Sakit / Dinas:{' '}
            <strong className="text-slate-700">
              {report.totals.izinDays.toLocaleString('id-ID')}
            </strong>{' '}
            hari
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Rata-rata Jam / Pegawai
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900">
            {report.totals.avgHoursPerEmployee.toLocaleString('id-ID')}{' '}
            <span className="text-sm font-medium text-slate-500">jam</span>
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500">
            Kehadiran efektif:{' '}
            <strong className="text-emerald-700">
              {report.totals.effectiveAttendancePct}%
            </strong>
          </div>
        </div>
      </div>

      {/* Side-by-Side Breakdown: Tempat Kerja & Status Kepegawaian */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Breakdown by Tempat Kerja */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-teal-700" />
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Rekap Berdasarkan Tempat Kerja
              </h3>
            </div>
            <span className="text-[11px] text-slate-400">
              Klik baris untuk filter
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="text-left font-semibold px-4 py-2.5">
                    Tempat Kerja
                  </th>
                  <th className="text-right font-semibold px-3 py-2.5">Peg.</th>
                  <th className="text-right font-semibold px-3 py-2.5">
                    Hari Kerja
                  </th>
                  <th className="text-right font-semibold px-3 py-2.5">
                    Total Jam
                  </th>
                  <th className="text-right font-semibold px-3 py-2.5">CT</th>
                  <th className="text-right font-semibold px-3 py-2.5">Izin</th>
                  <th className="text-right font-semibold px-4 py-2.5">
                    Rata2 Jam
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.facilitySummaries.map((row) => {
                  const selected = filters.tempatTugas === row.key;
                  return (
                    <tr
                      key={row.key}
                      onClick={() =>
                        onPatchFilters({
                          tempatTugas: selected ? '' : row.key,
                        })
                      }
                      className={`cursor-pointer transition-colors ${
                        selected
                          ? 'bg-teal-50/80 text-teal-950'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td
                        className="px-4 py-2.5 font-medium text-slate-900 max-w-[200px] truncate"
                        title={row.key}
                      >
                        {row.label}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {row.employeeCount}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {row.workDays.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-teal-700">
                        {row.totalHours.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-pink-700 font-medium">
                        {row.leaveDays}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                        {row.izinDays}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {row.avgHoursPerEmployee}
                      </td>
                    </tr>
                  );
                })}
                {report.facilitySummaries.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-6 text-center text-slate-400"
                    >
                      Tidak ada data yang cocok dengan filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Breakdown by Status Kepegawaian */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-teal-700" />
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Rekap Berdasarkan Status Kepegawaian
              </h3>
            </div>
            <span className="text-[11px] text-slate-400">
              Klik baris untuk filter
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="text-left font-semibold px-4 py-2.5">
                    Status Kepegawaian
                  </th>
                  <th className="text-right font-semibold px-3 py-2.5">Peg.</th>
                  <th className="text-right font-semibold px-3 py-2.5">
                    Hari Kerja
                  </th>
                  <th className="text-right font-semibold px-3 py-2.5">
                    Total Jam
                  </th>
                  <th className="text-right font-semibold px-3 py-2.5">CT</th>
                  <th className="text-right font-semibold px-3 py-2.5">Izin</th>
                  <th className="text-right font-semibold px-4 py-2.5">
                    Rata2 Jam
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.statusSummaries.map((row) => {
                  const selected = filters.statusKepegawaian === row.key;
                  return (
                    <tr
                      key={row.key}
                      onClick={() =>
                        onPatchFilters({
                          statusKepegawaian: selected ? '' : row.key,
                        })
                      }
                      className={`cursor-pointer transition-colors ${
                        selected
                          ? 'bg-teal-50/80 text-teal-950'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                        {row.label}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {row.employeeCount}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {row.workDays.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-teal-700">
                        {row.totalHours.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-pink-700 font-medium">
                        {row.leaveDays}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                        {row.izinDays}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {row.avgHoursPerEmployee}
                      </td>
                    </tr>
                  );
                })}
                {report.statusSummaries.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-6 text-center text-slate-400"
                    >
                      Tidak ada data yang cocok dengan filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Annual 12-Month Breakdown Matrix (Shown in Annual Mode) */}
      {mode === 'annual' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Rekapitulasi Bulanan Tahun {filters.year} (Januari – Desember)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Klik nama bulan untuk membuka detail Laporan Bulanan bulan tersebut.
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              12 Bulan · {report.totals.totalHours.toLocaleString('id-ID')} jam
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="text-left font-semibold px-4 py-2.5 w-36">
                    Bulan
                  </th>
                  <th className="text-right font-semibold px-3 py-2.5">
                    Hari Kerja
                  </th>
                  <th className="text-right font-semibold px-3 py-2.5">
                    Total Jam Kerja
                  </th>
                  <th className="text-left font-semibold px-4 py-2.5 min-w-[180px]">
                    Proporsi Beban Jam
                  </th>
                  <th className="text-right font-semibold px-3 py-2.5">
                    Libur (OFF)
                  </th>
                  <th className="text-right font-semibold px-3 py-2.5">
                    Cuti (CT)
                  </th>
                  <th className="text-right font-semibold px-4 py-2.5">Izin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.monthlyTrend.map((mRow) => {
                  const widthPct = Math.max(
                    4,
                    Math.round((mRow.totalHours / maxMonthlyHours) * 100)
                  );
                  return (
                    <tr
                      key={mRow.month}
                      onClick={() => {
                        onPatchFilters({ month: mRow.month });
                        onChangeMode('monthly');
                      }}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-2.5 font-medium text-teal-800 hover:underline">
                        {mRow.monthName} {filters.year}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {mRow.workDays.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {mRow.totalHours.toLocaleString('id-ID')}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="h-2 w-full bg-slate-100 rounded overflow-hidden">
                          <div
                            className="h-full bg-teal-600 rounded"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-red-700">
                        {mRow.offDays.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-medium text-pink-700">
                        {mRow.leaveDays}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600">
                        {mRow.izinDays}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900">
                  <td className="px-4 py-2.5">TOTAL {filters.year}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {report.totals.workDays.toLocaleString('id-ID')}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-teal-700">
                    {report.totals.totalHours.toLocaleString('id-ID')}
                  </td>
                  <td className="px-4 py-2.5 text-[11px] text-slate-500 font-normal">
                    Rata-rata{' '}
                    <span className="font-mono tabular-nums font-semibold text-slate-700">
                      {Math.round(report.totals.totalHours / 12).toLocaleString(
                        'id-ID'
                      )}
                    </span>{' '}
                    jam/bulan
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-red-700">
                    {report.totals.offDays.toLocaleString('id-ID')}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-pink-700">
                    {report.totals.leaveDays}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                    {report.totals.izinDays}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {/* Detailed Employee Report Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Rincian Laporan per Pegawai ({sortedEmployeeRows.length} Pegawai)
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Akumulasi hari kerja, jam kerja efektif, libur, cuti, dan izin pada periode {report.periodLabel}.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              aria-label="Urutkan tabel pegawai"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-teal-700"
            >
              <option value="no">Urut: Nomor Urut</option>
              <option value="name">Urut: Nama (A–Z)</option>
              <option value="hours_desc">Urut: Jam Kerja Tertinggi</option>
              <option value="leave_desc">Urut: Cuti Terbanyak</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto sheet-scroll">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="text-center font-semibold px-3 py-2.5 w-10">
                  No
                </th>
                <th className="text-left font-semibold px-3 py-2.5 min-w-[200px]">
                  Nama Pegawai &amp; NIP
                </th>
                <th className="text-left font-semibold px-3 py-2.5 min-w-[150px]">
                  Tempat Kerja
                </th>
                <th className="text-left font-semibold px-3 py-2.5">Status</th>
                <th className="text-left font-semibold px-3 py-2.5">Kelompok</th>
                <th className="text-right font-semibold px-3 py-2.5">
                  Hari Kerja
                </th>
                <th className="text-right font-semibold px-3 py-2.5">
                  Total Jam
                </th>
                <th className="text-right font-semibold px-2.5 py-2.5">Shift</th>
                <th className="text-right font-semibold px-2.5 py-2.5">Rajal</th>
                <th className="text-right font-semibold px-2.5 py-2.5">
                  Normal
                </th>
                <th className="text-right font-semibold px-2.5 py-2.5">OFF</th>
                <th className="text-right font-semibold px-2.5 py-2.5">CT</th>
                <th className="text-right font-semibold px-2.5 py-2.5">Izin</th>
                {mode === 'annual' && (
                  <th className="text-right font-semibold px-3 py-2.5">
                    Sisa Cuti
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedEmployeeRows.map((row, idx) => (
                <tr key={row.employee.id} className="hover:bg-slate-50/80">
                  <td className="px-3 py-2 text-center font-mono tabular-nums text-slate-400">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-medium text-slate-900">
                      {row.employee.nama}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {row.employee.nip || '-'}
                    </div>
                  </td>
                  <td
                    className="px-3 py-2 text-slate-700 max-w-[180px] truncate"
                    title={row.employee.tempatTugas}
                  >
                    {getShortFacilityName(row.employee.tempatTugas)}
                  </td>
                  <td className="px-3 py-2 font-medium text-slate-700 whitespace-nowrap">
                    {row.employee.statusKepegawaian}
                  </td>
                  <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                    {row.employee.jadwalJamKerja}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-800">
                    {row.workDays}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-teal-700">
                    {row.totalHours.toLocaleString('id-ID')}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-600">
                    {row.shiftDays || '-'}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-600">
                    {row.rajalDays || '-'}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-600">
                    {row.normalDays || '-'}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums text-red-700">
                    {row.offDays}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums font-semibold text-pink-700">
                    {row.leaveDays || '-'}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-600">
                    {row.izinDays || '-'}
                  </td>
                  {mode === 'annual' && (
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      <span
                        className={
                          row.remainingLeave <= 2
                            ? 'text-red-700 font-semibold'
                            : 'text-slate-700'
                        }
                      >
                        {row.remainingLeave}
                      </span>
                      <span className="text-slate-400">/{row.quota}</span>
                    </td>
                  )}
                </tr>
              ))}
              {sortedEmployeeRows.length === 0 && (
                <tr>
                  <td
                    colSpan={mode === 'annual' ? 14 : 13}
                    className="px-4 py-10 text-center text-slate-400"
                  >
                    Tidak ada pegawai sesuai filter Tempat Kerja dan Status yang dipilih.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
