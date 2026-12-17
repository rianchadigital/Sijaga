'use client';

import React from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  CheckCircle2,
  Download,
  Printer,
} from 'lucide-react';
import {
  Employee,
  LeaveQuotaMap,
  LeaveRequest,
  LeaveSettings,
  MonthSchedule,
  ScheduleStore,
} from '@/lib/types';
import {
  getShortFacilityName,
  INDONESIAN_MONTHS,
} from '@/lib/schedule-defaults';
import {
  computeEmployeeLeaveSummaries,
  computeFacilityLeaveStrength,
} from '@/lib/leave-utils';
import { exportMonthlyLeaveTakersCsv, triggerCsvDownload } from '@/lib/csv';

interface LeaveRecapViewProps {
  employees: Employee[];
  allEmployees: Employee[];
  schedules: ScheduleStore;
  monthSchedule: MonthSchedule;
  year: number;
  month: number;
  selectedFacility: string;
  leaveQuotas: LeaveQuotaMap;
  leaveSettings: LeaveSettings;
  leaveRequests?: LeaveRequest[];
  onUpdateEmployeeQuota: (empId: string, quota: number) => void;
  onUpdateLeaveSettings: (patch: Partial<LeaveSettings>) => void;
  onSelectFacilityFilter: (facility: string) => void;
  onExportLeaveCsv: () => void;
  onOpenPdfLeaveRecap: () => void;
  onOpenPdfMonthlyLeaveTakers?: () => void;
}

type EmployeeRecapFilter = 'all' | 'month-leave' | 'year-leave' | 'low-quota';

export default function LeaveRecapView({
  employees,
  allEmployees,
  schedules,
  monthSchedule,
  year,
  month,
  selectedFacility,
  leaveQuotas,
  leaveSettings,
  leaveRequests = [],
  onUpdateEmployeeQuota,
  onUpdateLeaveSettings,
  onSelectFacilityFilter,
  onExportLeaveCsv,
  onOpenPdfLeaveRecap,
  onOpenPdfMonthlyLeaveTakers,
}: LeaveRecapViewProps) {
  const [subFilter, setSubFilter] = React.useState<EmployeeRecapFilter>('all');
  const monthName = INDONESIAN_MONTHS[month - 1];
  const shortMonth = monthName.slice(0, 3);

  // Per-employee leave summaries for currently filtered employees
  const summaries = React.useMemo(
    () =>
      computeEmployeeLeaveSummaries(
        employees,
        schedules,
        monthSchedule,
        year,
        month,
        leaveQuotas,
        leaveSettings
      ),
    [employees, schedules, monthSchedule, year, month, leaveQuotas, leaveSettings]
  );

  // Per-facility leave strength table (computed for filtered scope; if filtered to 1 facility,
  // also compute all-facility baseline so user can compare or click another facility)
  const facilityStrengths = React.useMemo(
    () =>
      computeFacilityLeaveStrength(
        employees,
        summaries,
        monthSchedule,
        year,
        month,
        leaveSettings
      ),
    [employees, summaries, monthSchedule, year, month, leaveSettings]
  );

  const totals = React.useMemo(() => {
    let monthDays = 0;
    let monthEmployees = 0;
    let yearDays = 0;
    let totalQuota = 0;
    let totalRemaining = 0;
    let lowQuotaCount = 0;

    for (const s of summaries) {
      monthDays += s.monthLeaveCount;
      if (s.monthLeaveCount > 0) monthEmployees++;
      yearDays += s.annualLeaveCount;
      totalQuota += s.annualQuota;
      totalRemaining += s.remainingQuota;
      if (s.remainingQuota <= 3) lowQuotaCount++;
    }

    return {
      monthDays,
      monthEmployees,
      yearDays,
      totalQuota,
      totalRemaining,
      avgRemaining: summaries.length > 0 ? totalRemaining / summaries.length : 0,
      lowQuotaCount,
    };
  }, [summaries]);

  const visibleSummaries = React.useMemo(() => {
    if (subFilter === 'month-leave') {
      return summaries.filter((s) => s.monthLeaveCount > 0);
    }
    if (subFilter === 'year-leave') {
      return summaries.filter((s) => s.annualLeaveCount > 0);
    }
    if (subFilter === 'low-quota') {
      return summaries.filter((s) => s.remainingQuota <= 3);
    }
    return summaries;
  }, [summaries, subFilter]);

  // Dedicated monthly leave takers list (employees who actually took CT or IZIN in this month)
  const monthlyLeaveTakers = React.useMemo(
    () =>
      summaries.filter((s) => s.monthLeaveCount > 0 || s.monthIzinCount > 0),
    [summaries]
  );

  // Replacement employee lookup from approved leave requests in the selected month
  const monthlyReplacementMap = React.useMemo(() => {
    const map = new Map<string, string[]>();
    const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
    for (const req of leaveRequests) {
      if (req.status !== 'approved' || !req.replacementEmployeeName) continue;
      const matchesMonth =
        (Array.isArray(req.dates) &&
          req.dates.some((d) => d.year === year && d.month === month)) ||
        (req.startDate && req.startDate.startsWith(monthPrefix)) ||
        (req.endDate && req.endDate.startsWith(monthPrefix));
      if (!matchesMonth) continue;
      const list = map.get(req.employeeId) || [];
      if (!list.includes(req.replacementEmployeeName)) {
        list.push(req.replacementEmployeeName);
      }
      map.set(req.employeeId, list);
    }
    return map;
  }, [leaveRequests, year, month]);

  const totalMonthIzinDays = React.useMemo(
    () => monthlyLeaveTakers.reduce((acc, s) => acc + s.monthIzinCount, 0),
    [monthlyLeaveTakers]
  );

  const handleExportMonthlyTakersCsv = () => {
    const csv = exportMonthlyLeaveTakersCsv(
      employees,
      schedules,
      monthSchedule,
      year,
      month,
      leaveQuotas,
      leaveSettings,
      leaveRequests
    );
    const filename = `Rekap_Bulanan_Pegawai_Cuti_${monthName}_${year}.csv`;
    triggerCsvDownload(csv, filename);
  };

  return (
    <div className="space-y-5">
      {/* Top 4-Column Metric Strip */}
      <section
        aria-label="Ringkasan rekapitulasi cuti"
        className="bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80"
      >
        <div className="p-4 lg:p-5">
          <div className="text-xs font-medium text-slate-500">
            Pegawai Terfilter
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {employees.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 truncate">
            {selectedFacility
              ? getShortFacilityName(selectedFacility)
              : `Seluruh Tempat Tugas (${allEmployees.length} total)`}
          </div>
        </div>

        <div className="p-4 lg:p-5">
          <div className="text-xs font-medium text-slate-500">
            Cuti Bulan {monthName}
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-pink-700">
            {totals.monthDays} hr
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {totals.monthEmployees} pegawai mengambil cuti
          </div>
        </div>

        <div className="p-4 lg:p-5">
          <div className="text-xs font-medium text-slate-500">
            Total Cuti Tahun {year}
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {totals.yearDays} hr
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Dari total hak {totals.totalQuota.toLocaleString('id-ID')} hari
          </div>
        </div>

        <div className="p-4 lg:p-5">
          <div className="text-xs font-medium text-slate-500">
            Sisa Kekuatan Cuti ({year})
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-teal-800">
            {totals.totalRemaining.toLocaleString('id-ID')} hr
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Rata-rata {totals.avgRemaining.toFixed(1)} hr / pegawai
          </div>
        </div>
      </section>

      {/* Section 0: Laporan Rekapitulasi Bulanan Pegawai yang Sudah Mengambil Cuti */}
      <section
        aria-label="Laporan rekapitulasi bulanan pegawai yang mengambil cuti"
        className="bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <CalendarCheck2 className="w-4 h-4 text-teal-700 shrink-0" />
              <h2 className="font-display text-sm font-bold text-slate-900">
                Laporan Rekapitulasi Bulanan Pegawai Mengambil Cuti — {monthName} {year}
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Daftar pegawai yang sudah mengambil cuti (<strong className="font-mono text-pink-700">CT</strong>) atau izin (<strong className="font-mono text-orange-700">IZIN</strong>) pada bulan {monthName} {year} ·{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-700">
                {monthlyLeaveTakers.length} pegawai
              </span>{' '}
              ·{' '}
              <span className="font-mono tabular-nums font-semibold text-pink-700">
                {totals.monthDays} hr cuti
              </span>
              {totalMonthIzinDays > 0 && (
                <>
                  {' '}
                  ·{' '}
                  <span className="font-mono tabular-nums font-semibold text-orange-700">
                    {totalMonthIzinDays} hr izin
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportMonthlyTakersCsv}
              disabled={monthlyLeaveTakers.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Unduh CSV Cuti {shortMonth}</span>
            </button>
            <button
              type="button"
              onClick={onOpenPdfMonthlyLeaveTakers || onOpenPdfLeaveRecap}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 rounded-xl hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak PDF Cuti {shortMonth}</span>
            </button>
          </div>
        </div>

        <div className="sheet-scroll overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="px-3.5 py-2.5 text-center w-11">No</th>
                <th className="px-4 py-2.5 min-w-[200px]">Nama Pegawai &amp; NIP</th>
                <th className="px-3 py-2.5 min-w-[175px]">Tempat Tugas · Jabatan</th>
                <th className="px-3 py-2.5 min-w-[180px]">
                  Tanggal Cuti ({shortMonth} {year})
                </th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">Cuti (CT)</th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">Izin</th>
                <th className="px-3 py-2.5 min-w-[160px]">Pengganti Cuti</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">
                  Cuti {year} / Sisa
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {monthlyLeaveTakers.map((s, idx) => {
                const reps = monthlyReplacementMap.get(s.emp.id) || [];
                return (
                  <tr key={s.emp.id} className="hover:bg-slate-50/80">
                    <td className="px-3.5 py-3 text-center font-mono tabular-nums text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {s.emp.nama}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                        {s.emp.nip} · {s.emp.statusKepegawaian}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="text-slate-800 font-medium">
                        {getShortFacilityName(s.emp.tempatTugas)}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[210px]">
                        {s.emp.jabatan}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px]">
                      {s.monthLeaveDays.length > 0 ? (
                        <span className="text-pink-700 font-semibold">
                          {s.monthLeaveDays.map((d) => `${d} ${shortMonth}`).join(', ')}
                        </span>
                      ) : (
                        <span className="text-orange-700 font-medium">
                          Izin ({s.monthIzinCount} hari)
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      {s.monthLeaveCount > 0 ? (
                        <span className="font-bold text-pink-700">
                          {s.monthLeaveCount} hr
                        </span>
                      ) : (
                        <span className="text-slate-300">0</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      {s.monthIzinCount > 0 ? (
                        <span className="font-semibold text-orange-700">
                          {s.monthIzinCount} hr
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-slate-700">
                      {reps.length > 0 ? (
                        <span className="font-medium text-teal-800">
                          {reps.join(', ')}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      <span className="font-semibold text-slate-900">
                        {s.annualLeaveCount} hr
                      </span>
                      <span className="text-slate-400"> / </span>
                      <span
                        className={`font-semibold ${
                          s.remainingQuota <= 3 ? 'text-amber-700' : 'text-teal-800'
                        }`}
                      >
                        sisa {s.remainingQuota}
                      </span>
                    </td>
                  </tr>
                );
              })}

              {monthlyLeaveTakers.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    Belum ada pegawai yang mengambil cuti atau izin pada bulan{' '}
                    <strong className="text-slate-700">
                      {monthName} {year}
                    </strong>
                    .
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 1: Kekuatan Cuti Berdasarkan Tempat Tugas */}
      <section
        aria-label="Kekuatan cuti berdasarkan tempat tugas"
        className="bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-2xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Kekuatan Cuti Berdasarkan Tempat Kerja (Tempat Tugas)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau rasio cuti serentak, kesiagaan personel pelayanan, dan sisa kuota cuti tahunan per unit kerja.
            </p>
          </div>

          {/* Inline Leave Strength Parameters */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="whitespace-nowrap">Hak Cuti/Thn:</span>
              <input
                type="number"
                min={0}
                max={60}
                value={leaveSettings.defaultAnnualQuota}
                onChange={(e) =>
                  onUpdateLeaveSettings({
                    defaultAnnualQuota: Math.max(0, Math.min(60, Number(e.target.value) || 0)),
                  })
                }
                className="w-14 h-8 px-2 text-right font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <span className="text-slate-400">hr</span>
            </label>

            <label className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="whitespace-nowrap">Batas Serentak:</span>
              <input
                type="number"
                min={1}
                max={50}
                value={leaveSettings.maxConcurrentPct}
                onChange={(e) =>
                  onUpdateLeaveSettings({
                    maxConcurrentPct: Math.max(1, Math.min(50, Number(e.target.value) || 10)),
                  })
                }
                className="w-14 h-8 px-2 text-right font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <span className="text-slate-400">%</span>
            </label>

            {selectedFacility && (
              <button
                type="button"
                onClick={() => onSelectFacilityFilter('')}
                className="px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 whitespace-nowrap"
              >
                Tampilkan Semua Lokasi
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="px-5 py-2.5">Tempat Tugas</th>
                <th className="px-3 py-2.5 text-right">Pegawai</th>
                <th className="px-3 py-2.5 text-right">
                  Batas Cuti / Hr ({leaveSettings.maxConcurrentPct}%)
                </th>
                <th className="px-3 py-2.5 text-right">Puncak Cuti ({shortMonth})</th>
                <th className="px-3 py-2.5 text-right">Siaga Min.</th>
                <th className="px-3 py-2.5 text-right">Cuti Bln Ini</th>
                <th className="px-3 py-2.5 text-right">Cuti Thn {year}</th>
                <th className="px-5 py-2.5 text-right">Sisa / Total Hak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {facilityStrengths.map((fac) => {
                const isSelected = selectedFacility === fac.tempatTugas;
                return (
                  <tr
                    key={fac.tempatTugas}
                    onClick={() =>
                      onSelectFacilityFilter(isSelected ? '' : fac.tempatTugas)
                    }
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">
                        {fac.tempatTugas}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {fac.employeesTakingLeaveThisMonth} pegawai mengambil cuti pada {monthName}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums font-medium text-slate-800">
                      {fac.totalEmployees} org
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600">
                      ≤ {fac.maxConcurrentAllowed} org
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      {fac.peakConcurrentDay ? (
                        <span
                          className={
                            fac.isOverCapacity
                              ? 'text-red-700 font-semibold'
                              : 'text-slate-800'
                          }
                        >
                          {fac.peakConcurrentCount} org (Tgl {fac.peakConcurrentDay})
                        </span>
                      ) : (
                        <span className="text-slate-400">0 org</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5 font-mono tabular-nums">
                        <span
                          className={`font-semibold ${
                            fac.isOverCapacity ? 'text-red-700' : 'text-teal-800'
                          }`}
                        >
                          {fac.minReadinessPct.toFixed(1)}%
                        </span>
                        {fac.isOverCapacity ? (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-sans font-semibold text-red-700">
                            <AlertTriangle className="w-3 h-3" />
                            <span>Perhatian</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-sans font-medium text-teal-700">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Aman</span>
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums font-medium text-pink-700">
                      {fac.monthLeaveDaysTotal} hr
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800">
                      {fac.annualLeaveDaysTotal} hr
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">
                      <span className="font-semibold text-slate-900">
                        {fac.totalRemainingQuota.toLocaleString('id-ID')}
                      </span>
                      <span className="text-slate-400">
                        {' '}
                        / {fac.totalAnnualQuota.toLocaleString('id-ID')} hr
                      </span>
                    </td>
                  </tr>
                );
              })}

              {facilityStrengths.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    Tidak ada data tempat tugas yang sesuai dengan filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 2: Rekap Cuti Setiap Pegawai */}
      <section
        aria-label="Rekap cuti setiap pegawai"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Rekap Cuti &amp; Sisa Hak Cuti Setiap Pegawai
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Akumulasi otomatis dari kode <strong className="font-mono text-pink-700">CT</strong> sepanjang tahun {year}. Hak cuti dapat disesuaikan per pegawai.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportLeaveCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Unduh CSV Cuti</span>
            </button>
            <button
              type="button"
              onClick={onOpenPdfLeaveRecap}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak PDF Cuti</span>
            </button>
          </div>
        </div>

        {/* Sub-filter Segmented Bar */}
        <div className="px-5 py-2.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full">
            {(
              [
                { id: 'all', label: `Semua (${summaries.length})` },
                {
                  id: 'month-leave',
                  label: `Cuti ${shortMonth} (${totals.monthEmployees})`,
                },
                {
                  id: 'year-leave',
                  label: `Cuti Tahun ${year} (${summaries.filter((s) => s.annualLeaveCount > 0).length})`,
                },
                {
                  id: 'low-quota',
                  label: `Sisa ≤ 3 Hari (${totals.lowQuotaCount})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  subFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-xs font-mono tabular-nums text-slate-500">
            Menampilkan {visibleSummaries.length} pegawai
          </span>
        </div>

        {/* Detailed Employee Leave Table */}
        <div className="sheet-scroll overflow-x-auto max-h-[560px]">
          <table className="w-full text-left border-collapse min-w-[960px]">
            <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2.5 text-center w-11">No</th>
                <th className="px-4 py-2.5 min-w-[210px]">Nama Pegawai &amp; NIP</th>
                <th className="px-3 py-2.5 min-w-[175px]">Tempat Tugas · Jadwal</th>
                <th className="px-3 py-2.5 min-w-[160px]">
                  Tanggal Cuti ({shortMonth} {year})
                </th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">
                  Cuti {shortMonth}
                </th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">
                  Cuti {year}
                </th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">
                  Hak / Thn
                </th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">
                  Sisa Cuti
                </th>
                <th className="px-3 py-2.5 whitespace-nowrap">Status</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">
                  Izin ({shortMonth})
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {visibleSummaries.map((s) => (
                <tr key={s.emp.id} className="hover:bg-slate-50/80">
                  <td className="px-3 py-2.5 text-center font-mono tabular-nums text-slate-400">
                    {s.emp.no}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-slate-900">
                      {s.emp.nama}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                      {s.emp.nip} · {s.emp.statusKepegawaian}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="text-slate-700">
                      {getShortFacilityName(s.emp.tempatTugas)}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {s.emp.jadwalJamKerja}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700">
                    {s.monthLeaveDays.length > 0 ? (
                      <span className="text-pink-700 font-medium">
                        {s.monthLeaveDays.map((d) => `${d} ${shortMonth}`).join(', ')}
                      </span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {s.monthLeaveCount > 0 ? (
                      <span className="font-semibold text-pink-700">
                        {s.monthLeaveCount} hr
                      </span>
                    ) : (
                      <span className="text-slate-300">0</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums font-medium text-slate-800">
                    {s.annualLeaveCount} hr
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <input
                      type="number"
                      min={0}
                      max={60}
                      aria-label={`Hak cuti tahunan ${s.emp.nama}`}
                      value={s.annualQuota}
                      onChange={(e) =>
                        onUpdateEmployeeQuota(
                          s.emp.id,
                          Math.max(0, Math.min(60, Number(e.target.value) || 0))
                        )
                      }
                      className="w-14 h-7 px-1.5 text-right font-mono tabular-nums text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-teal-700"
                    />
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono tabular-nums font-semibold ${
                      s.remainingQuota < 0
                        ? 'text-red-700'
                        : s.remainingQuota === 0
                          ? 'text-red-600'
                          : s.remainingQuota <= 3
                            ? 'text-amber-700'
                            : 'text-teal-800'
                    }`}
                  >
                    {s.remainingQuota} hr
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span
                      className={`text-xs font-medium ${
                        s.quotaStatus === 'Melebihi' || s.quotaStatus === 'Habis'
                          ? 'text-red-700 font-semibold'
                          : s.quotaStatus === 'Menipis'
                            ? 'text-amber-700 font-semibold'
                            : 'text-teal-700'
                      }`}
                    >
                      {s.quotaStatus}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-500">
                    {s.monthIzinCount > 0 ? `${s.monthIzinCount} hr` : '—'}
                  </td>
                </tr>
              ))}

              {visibleSummaries.length === 0 && (
                <tr>
                  <td
                    colSpan={10}
                    className="px-5 py-12 text-center text-slate-500"
                  >
                    Tidak ada data pegawai pada filter status cuti ini.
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
