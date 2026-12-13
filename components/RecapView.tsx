'use client';

import React from 'react';
import { Download, Printer } from 'lucide-react';
import { Employee, MonthSchedule, ShiftCodeConfig } from '@/lib/types';
import {
  getDaysInMonth,
  getShortFacilityName,
  INDONESIAN_MONTHS,
} from '@/lib/schedule-defaults';

interface RecapViewProps {
  employees: Employee[];
  monthSchedule: MonthSchedule;
  shiftCodes: ShiftCodeConfig[];
  year: number;
  month: number;
  onExportRecap: () => void;
  onOpenPdfRecap: () => void;
}

export default function RecapView({
  employees,
  monthSchedule,
  shiftCodes,
  year,
  month,
  onExportRecap,
  onOpenPdfRecap,
}: RecapViewProps) {
  const daysInMonth = getDaysInMonth(year, month);
  const shiftMap = React.useMemo(
    () => new Map(shiftCodes.map((s) => [s.code, s])),
    [shiftCodes]
  );

  const recap = React.useMemo(() => {
    let totalWorkDays = 0;
    let totalHours = 0;
    let totalLeave = 0; // CT + IZIN
    let totalOff = 0;

    const codeTotals: Record<string, number> = {};
    const facilityStats = new Map<
      string,
      { count: number; workDays: number; hours: number; leave: number }
    >();

    const rows: {
      emp: Employee;
      counts: Record<string, number>;
      empWorkDays: number;
      empHours: number;
    }[] = [];

    for (const emp of employees) {
      const row = monthSchedule[emp.id] || {};
      const counts: Record<string, number> = {};
      let empWorkDays = 0;
      let empHours = 0;
      let empLeave = 0;

      for (let d = 1; d <= daysInMonth; d++) {
        const code = row[d];
        if (!code) continue;
        counts[code] = (counts[code] || 0) + 1;
        codeTotals[code] = (codeTotals[code] || 0) + 1;

        const cfg = shiftMap.get(code);
        if (cfg) {
          if (cfg.isWorkDay) empWorkDays++;
          empHours += cfg.hours;
        }
        if (code === 'CT' || code === 'IZIN') {
          empLeave++;
          totalLeave++;
        } else if (code === 'OFF') {
          totalOff++;
        }
      }

      totalWorkDays += empWorkDays;
      totalHours += empHours;

      const curFac = facilityStats.get(emp.tempatTugas) || {
        count: 0,
        workDays: 0,
        hours: 0,
        leave: 0,
      };
      curFac.count += 1;
      curFac.workDays += empWorkDays;
      curFac.hours += empHours;
      curFac.leave += empLeave;
      facilityStats.set(emp.tempatTugas, curFac);

      rows.push({
        emp,
        counts,
        empWorkDays,
        empHours,
      });
    }

    const avgHours = employees.length > 0 ? totalHours / employees.length : 0;

    return {
      rows,
      totalWorkDays,
      totalHours,
      avgHours,
      totalLeave,
      totalOff,
      codeTotals,
      facilityStats: Array.from(facilityStats.entries()).sort(
        (a, b) => b[1].count - a[1].count
      ),
    };
  }, [employees, monthSchedule, daysInMonth, shiftMap]);

  return (
    <div className="space-y-5">
      {/* Top 4-Column Structural Metric Strip (Single-elevation, hairline dividers) */}
      <section
        aria-label="Ringkasan statistik bulanan"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-4 lg:p-5">
          <div className="text-xs font-medium text-slate-500">
            Pegawai Terfilter
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {employees.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Periode {INDONESIAN_MONTHS[month - 1]} {year}
          </div>
        </div>

        <div className="p-4 lg:p-5">
          <div className="text-xs font-medium text-slate-500">
            Total Hari Kerja Efektif
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {recap.totalWorkDays.toLocaleString('id-ID')}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Akumulasi seluruh dinas aktif
          </div>
        </div>

        <div className="p-4 lg:p-5">
          <div className="text-xs font-medium text-slate-500">
            Rata-Rata Jam / Pegawai
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-teal-800">
            {recap.avgHours.toFixed(1)} jam
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Total {recap.totalHours.toLocaleString('id-ID', { maximumFractionDigits: 1 })} jam
          </div>
        </div>

        <div className="p-4 lg:p-5">
          <div className="text-xs font-medium text-slate-500">
            Cuti &amp; Izin (CT / IZIN)
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {recap.totalLeave}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Libur / OFF: {recap.totalOff.toLocaleString('id-ID')} hari
          </div>
        </div>
      </section>

      {/* Facility Breakdown & Shift Code Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Per-Facility Summary */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Distribusi Beban Kerja per Tempat Tugas
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="px-5 py-2.5">Tempat Tugas</th>
                  <th className="px-3 py-2.5 text-right">Pegawai</th>
                  <th className="px-3 py-2.5 text-right">Hari Efektif</th>
                  <th className="px-3 py-2.5 text-right">Total Jam</th>
                  <th className="px-5 py-2.5 text-right">Rata-Rata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {recap.facilityStats.map(([facility, stat]) => {
                  const avg = stat.count > 0 ? stat.hours / stat.count : 0;
                  return (
                    <tr key={facility} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-medium text-slate-900">
                        {facility}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                        {stat.count}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                        {stat.workDays.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums font-medium text-slate-900">
                        {stat.hours.toLocaleString('id-ID', {
                          maximumFractionDigits: 1,
                        })}{' '}
                        j
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-teal-800 font-medium">
                        {avg.toFixed(1)} j
                      </td>
                    </tr>
                  );
                })}
                {recap.facilityStats.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-8 text-center text-slate-500"
                    >
                      Belum ada data untuk ditampilkan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Code Distribution */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Total Penggunaan Kode Jam Kerja
            </h2>
          </div>
          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-xs">
            {shiftCodes.map((sc) => {
              const count = recap.codeTotals[sc.code] || 0;
              return (
                <div
                  key={sc.code}
                  className="flex items-center justify-between py-1.5 border-b border-slate-100"
                >
                  <span className="font-mono font-medium text-slate-800">
                    {sc.code}
                  </span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {count.toLocaleString('id-ID')}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Per-Employee Detailed Recap Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Rekapitulasi Rinci per Pegawai
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Akumulasi jumlah hari per kode shift dan total jam kerja untuk{' '}
              {INDONESIAN_MONTHS[month - 1]} {year}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onExportRecap}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Unduh Rekap CSV</span>
            </button>
            <button
              type="button"
              onClick={onOpenPdfRecap}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak PDF Rekap</span>
            </button>
          </div>
        </div>

        <div className="sheet-scroll overflow-x-auto max-h-[540px]">
          <table className="w-max min-w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="sticky left-0 z-20 bg-slate-50 px-3 py-2.5 text-center border-r border-slate-200 w-10">
                  No
                </th>
                <th className="sticky left-10 z-20 bg-slate-50 px-3 py-2.5 border-r border-slate-200 min-w-[210px]">
                  Nama Pegawai
                </th>
                {shiftCodes.map((sc) => (
                  <th
                    key={sc.code}
                    className="px-2 py-2.5 text-right font-mono whitespace-nowrap"
                    title={sc.label}
                  >
                    {sc.code}
                  </th>
                ))}
                <th className="px-3 py-2.5 text-right border-l border-slate-200 whitespace-nowrap">
                  Hari Efektif
                </th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">
                  Total Jam
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {recap.rows.map(({ emp, counts, empWorkDays, empHours }) => (
                <tr key={emp.id} className="hover:bg-slate-50/80">
                  <td className="sticky left-0 z-10 bg-white px-3 py-2 text-center font-mono tabular-nums text-slate-400 border-r border-slate-100">
                    {emp.no}
                  </td>
                  <td className="sticky left-10 z-10 bg-white px-3 py-2 border-r border-slate-200 max-w-[220px]">
                    <div className="font-medium text-slate-900 truncate">
                      {emp.nama}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {getShortFacilityName(emp.tempatTugas)} · {emp.jadwalJamKerja}
                    </div>
                  </td>
                  {shiftCodes.map((sc) => {
                    const val = counts[sc.code] || 0;
                    return (
                      <td
                        key={sc.code}
                        className={`px-2 py-2 text-right font-mono tabular-nums ${
                          val > 0 ? 'text-slate-800 font-medium' : 'text-slate-300'
                        }`}
                      >
                        {val || '—'}
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-slate-800 border-l border-slate-200">
                    {empWorkDays}
                  </td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums font-semibold text-teal-800">
                    {empHours % 1 === 0 ? empHours : empHours.toFixed(1)} j
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
