'use client';

import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { FilterState, ShiftCodeConfig } from '@/lib/types';
import {
  getCurrentPeriod,
  getDaysInMonth,
  getSelectableYears,
  getShortFacilityName,
  INDONESIAN_MONTHS,
} from '@/lib/schedule-defaults';

interface FilterBarProps {
  filters: FilterState;
  onChange: (patch: Partial<FilterState>) => void;
  onReset: () => void;
  facilities: string[];
  jadwalGroups: string[];
  statuses: string[];
  jabatans: string[];
  shiftCodes: ShiftCodeConfig[];
  showMonthAndShiftFilter?: boolean;
  filteredCount: number;
  totalCount: number;
}

export default function FilterBar({
  filters,
  onChange,
  onReset,
  facilities,
  jadwalGroups,
  statuses,
  jabatans,
  shiftCodes,
  showMonthAndShiftFilter = true,
  filteredCount,
  totalCount,
}: FilterBarProps) {
  const [showAdvanced, setShowAdvanced] = React.useState(false);
  const daysInMonth = getDaysInMonth(filters.year, filters.month);
  const currentPeriod = React.useMemo(() => getCurrentPeriod(), []);
  const selectableYears = React.useMemo(
    () => getSelectableYears(filters.year),
    [filters.year]
  );
  const minYear = selectableYears[0];
  const maxYear = selectableYears[selectableYears.length - 1];
  const isViewingCurrentMonth =
    filters.year === currentPeriod.year && filters.month === currentPeriod.month;

  const activeFilterCount = [
    filters.tempatTugas,
    filters.jadwalJamKerja,
    filters.statusKepegawaian,
    filters.jabatan,
    showMonthAndShiftFilter ? filters.shiftCodeFilter : '',
    filters.search.trim(),
  ].filter(Boolean).length;

  const handleStepMonth = (delta: number) => {
    let nextMonth = filters.month + delta;
    let nextYear = filters.year;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear = Math.max(minYear, nextYear - 1);
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear = Math.min(maxYear, nextYear + 1);
    }
    onChange({ year: nextYear, month: nextMonth, shiftCodeDay: 'all' });
  };

  return (
    <section
      aria-label="Filter data jadwal pegawai"
      className="bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-2xl p-4 sm:p-5 space-y-3.5"
    >
      {/* Row 1: Primary Filters — Bulan/Tahun, Tempat Tugas, Status Jam Kerja, Pencarian */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-3 items-end">
        {/* Month & Year Picker */}
        {showMonthAndShiftFilter && (
          <div className="xl:col-span-3">
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-600">
                Periode Bulan
              </label>
              {!isViewingCurrentMonth && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      year: currentPeriod.year,
                      month: currentPeriod.month,
                      shiftCodeDay: 'all',
                    })
                  }
                  className="text-[11px] font-medium text-teal-700 hover:text-teal-900 hover:underline transition-colors"
                >
                  Bulan Ini
                </button>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleStepMonth(-1)}
                aria-label="Bulan sebelumnya"
                className="h-9 w-8 flex items-center justify-center border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 hover:text-slate-900 shrink-0 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <select
                aria-label="Pilih bulan"
                value={filters.month}
                onChange={(e) =>
                  onChange({ month: Number(e.target.value), shiftCodeDay: 'all' })
                }
                className="h-9 flex-1 min-w-0 px-2.5 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              >
                {INDONESIAN_MONTHS.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                aria-label="Pilih tahun"
                value={filters.year}
                onChange={(e) =>
                  onChange({ year: Number(e.target.value), shiftCodeDay: 'all' })
                }
                className="h-9 w-[76px] px-2 text-xs font-mono tabular-nums font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 shrink-0"
              >
                {selectableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleStepMonth(1)}
                aria-label="Bulan berikutnya"
                className="h-9 w-8 flex items-center justify-center border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 hover:text-slate-900 shrink-0 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Filter Tempat Tugas */}
        <div className={showMonthAndShiftFilter ? 'xl:col-span-3' : 'xl:col-span-4'}>
          <label
            htmlFor="filter-tempat-tugas"
            className="block text-xs font-medium text-slate-600 mb-1"
          >
            Tempat Tugas
          </label>
          <select
            id="filter-tempat-tugas"
            value={filters.tempatTugas}
            onChange={(e) => onChange({ tempatTugas: e.target.value })}
            className="h-9 w-full px-2.5 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
          >
            <option value="">Semua Tempat Tugas</option>
            {facilities.map((fac) => (
              <option key={fac} value={fac}>
                {getShortFacilityName(fac)}
              </option>
            ))}
          </select>
        </div>

        {/* Filter Status Jam Kerja / Kelompok Jadwal */}
        <div className={showMonthAndShiftFilter ? 'xl:col-span-2' : 'xl:col-span-3'}>
          <label
            htmlFor="filter-jadwal"
            className="block text-xs font-medium text-slate-600 mb-1"
          >
            Status Jam Kerja
          </label>
          <select
            id="filter-jadwal"
            value={filters.jadwalJamKerja}
            onChange={(e) => onChange({ jadwalJamKerja: e.target.value })}
            className="h-9 w-full px-2.5 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
          >
            <option value="">Semua Kelompok</option>
            {jadwalGroups.map((grp) => (
              <option key={grp} value={grp}>
                {grp}
              </option>
            ))}
          </select>
        </div>

        {/* Filter Status Kepegawaian */}
        <div className="xl:col-span-2">
          <label
            htmlFor="filter-status-pegawai"
            className="block text-xs font-medium text-slate-600 mb-1"
          >
            Status Kepegawaian
          </label>
          <select
            id="filter-status-pegawai"
            value={filters.statusKepegawaian}
            onChange={(e) => onChange({ statusKepegawaian: e.target.value })}
            className="h-9 w-full px-2.5 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
          >
            <option value="">Semua Status</option>
            {statuses.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {/* Search Input */}
        <div className={showMonthAndShiftFilter ? 'xl:col-span-2' : 'xl:col-span-3'}>
          <label
            htmlFor="filter-search"
            className="block text-xs font-medium text-slate-600 mb-1"
          >
            Cari Pegawai
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="filter-search"
              type="text"
              value={filters.search}
              onChange={(e) => onChange({ search: e.target.value })}
              placeholder="Nama, NIP, Jabatan..."
              className="h-9 w-full pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>
        </div>
      </div>

      {/* Row 2: Secondary filter strip (Kode Jam Kerja, Jabatan, Quick Group Segmented Tabs, Reset) */}
      <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        {/* Segmented quick filter for Status Jam Kerja */}
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
          {['', ...jadwalGroups].map((grp) => {
            const active = filters.jadwalJamKerja === grp;
            return (
              <button
                key={grp || 'all'}
                type="button"
                onClick={() => onChange({ jadwalJamKerja: grp })}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {grp || 'Semua'}
              </button>
            );
          })}
        </div>

        {/* Right controls: Toggle Advanced (Kode Jam Kerja + Jabatan) + Result count + Reset */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="text-slate-500 font-mono tabular-nums whitespace-nowrap">
            {filteredCount} / {totalCount} pegawai
          </span>

          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showAdvanced || filters.jabatan || filters.shiftCodeFilter
                ? 'border-teal-700 bg-teal-50 text-teal-900'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filter Lanjutan</span>
          </button>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset ({activeFilterCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Expandable Advanced Filter Row: Kode Jam Kerja, Tanggal Spesifik, Jabatan */}
      {showAdvanced && (
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {showMonthAndShiftFilter && (
            <>
              <div>
                <label
                  htmlFor="filter-kode-shift"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Filter Berdasarkan Kode Jam Kerja
                </label>
                <select
                  id="filter-kode-shift"
                  value={filters.shiftCodeFilter}
                  onChange={(e) => onChange({ shiftCodeFilter: e.target.value })}
                  className="h-9 w-full px-2.5 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                >
                  <option value="">Semua Kode Jam Kerja</option>
                  <option value="__EMPTY__">Ada Hari Belum Terisi</option>
                  {shiftCodes.map((sc) => (
                    <option key={sc.code} value={sc.code}>
                      {sc.code} — {sc.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="filter-tanggal-kode"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Cek Pada Tanggal (Untuk Filter Kode)
                </label>
                <select
                  id="filter-tanggal-kode"
                  disabled={!filters.shiftCodeFilter}
                  value={filters.shiftCodeDay}
                  onChange={(e) =>
                    onChange({
                      shiftCodeDay:
                        e.target.value === 'all' ? 'all' : Number(e.target.value),
                    })
                  }
                  className="h-9 w-full px-2.5 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg disabled:bg-slate-50 disabled:text-slate-400 focus:outline-none focus:border-teal-700"
                >
                  <option value="all">Sepanjang Bulan {INDONESIAN_MONTHS[filters.month - 1]}</option>
                  {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      Tanggal {d} {INDONESIAN_MONTHS[filters.month - 1]}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="filter-jabatan"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Filter Berdasarkan Jabatan (KEP MENPAN RB)
            </label>
            <select
              id="filter-jabatan"
              value={filters.jabatan}
              onChange={(e) => onChange({ jabatan: e.target.value })}
              className="h-9 w-full px-2.5 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            >
              <option value="">Semua Jabatan ({jabatans.length})</option>
              {jabatans.map((jab) => (
                <option key={jab} value={jab}>
                  {jab}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </section>
  );
}
