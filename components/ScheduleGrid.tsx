'use client';

import React from 'react';
import {
  AlertCircle,
  Brush,
  CheckCircle2,
  Copy,
  Database,
  Eraser,
  MousePointerClick,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  Employee,
  HolidayItem,
  MonthSchedule,
  ShiftCodeConfig,
} from '@/lib/types';
import {
  formatIsoDate,
  formatMonthKeyLabel,
  getDaysInMonth,
  getMonthKey,
  getShortFacilityName,
  INDONESIAN_DAY_SHORT,
  INDONESIAN_MONTHS,
  TONE_STYLES,
} from '@/lib/schedule-defaults';

interface ScheduleGridProps {
  employees: Employee[];
  monthSchedule: MonthSchedule;
  shiftCodes: ShiftCodeConfig[];
  holidays: HolidayItem[];
  year: number;
  month: number;
  onSetCell: (employeeId: string, day: number, code: string) => void;
  onAutoFillFiltered: () => void;
  onCopyPreviousMonth: () => void;
  onClearFiltered: () => void;
  onAutoFillRow: (emp: Employee) => void;
  onClearRow: (emp: Employee) => void;
  onResetFilters: () => void;
  onOpenImport: () => void;
  pendingChangesCount?: number;
  isSaving?: boolean;
  onSaveSchedule?: () => Promise<void> | void;
  onDiscardChanges?: () => void;
  savedMonthKeys?: string[];
  isCurrentMonthSaved?: boolean;
  onSelectSavedMonth?: (year: number, month: number) => void;
  readOnly?: boolean;
}

interface PopoverState {
  employeeId: string;
  employeeName: string;
  day: number;
  top: number;
  left: number;
}

interface ScheduleRowProps {
  emp: Employee;
  rowSchedule: Record<number, string> | undefined;
  days: number[];
  weekendDays: Set<number>;
  holidayMap: Map<number, string>;
  shiftMap: Map<string, ShiftCodeConfig>;
  paintCode: string | null;
  activeCellKey: string | null;
  onCellClick: (
    e: React.MouseEvent<HTMLButtonElement>,
    emp: Employee,
    day: number
  ) => void;
  onCellMouseEnter: (empId: string, day: number) => void;
  onAutoFillRow: (emp: Employee) => void;
  onClearRow: (emp: Employee) => void;
  readOnly: boolean;
}

const ScheduleRow = React.memo(function ScheduleRow({
  emp,
  rowSchedule,
  days,
  weekendDays,
  holidayMap,
  shiftMap,
  paintCode,
  activeCellKey,
  onCellClick,
  onCellMouseEnter,
  onAutoFillRow,
  onClearRow,
  readOnly,
}: ScheduleRowProps) {
  let workDays = 0;
  let totalHours = 0;
  for (const d of days) {
    const code = rowSchedule?.[d];
    if (!code) continue;
    const cfg = shiftMap.get(code);
    if (cfg) {
      if (cfg.isWorkDay) workDays++;
      totalHours += cfg.hours;
    }
  }

  return (
    <tr className="group border-b border-slate-100 hover:bg-slate-50/70 transition-colors">
      {/* Sticky No */}
      <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 px-2.5 py-1.5 text-center text-xs font-mono tabular-nums text-slate-400 border-r border-slate-100 w-[44px] min-w-[44px]">
        {emp.no}
      </td>

      {/* Sticky Employee Info */}
      <td className="sticky left-[44px] z-10 bg-white group-hover:bg-slate-50 px-2.5 sm:px-3 py-1.5 border-r border-slate-200 w-[172px] min-w-[172px] max-w-[172px] sm:w-[236px] sm:min-w-[236px] sm:max-w-[236px]">
        <div className="flex items-center justify-between gap-1.5">
          <div className="min-w-0">
            <div
              className="text-[12.5px] font-medium text-slate-900 truncate leading-snug"
              title={emp.nama}
            >
              {emp.nama}
            </div>
            <div className="text-[11px] text-slate-500 truncate mt-0.5 leading-tight">
              <span>{getShortFacilityName(emp.tempatTugas)}</span>
              <span className="mx-1 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-medium text-slate-700">{emp.jadwalJamKerja}</span>
              <span className="mx-1 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>{emp.statusKepegawaian}</span>
            </div>
          </div>

          {/* Subtle row quick-actions on hover (Admin only) */}
          {!readOnly && (
            <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 flex items-center gap-0.5 shrink-0 transition-opacity">
              <button
                type="button"
                onClick={() => onAutoFillRow(emp)}
                title={`Isi pola otomatis untuk ${emp.nama}`}
                className="p-1 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onClearRow(emp)}
                title={`Kosongkan jadwal ${emp.nama}`}
                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </td>

      {/* Day 1..31 Cells */}
      {days.map((day) => {
        const code = rowSchedule?.[day] || '';
        const cfg = code ? shiftMap.get(code) : undefined;
        const tone = cfg ? TONE_STYLES[cfg.tone] : null;
        const isHoliday = holidayMap.has(day);
        const isWeekend = weekendDays.has(day);
        const isSelected = activeCellKey === `${emp.id}:${day}`;

        return (
          <td
            key={day}
            className={`p-0.5 border-r border-slate-100 text-center align-middle w-[58px] min-w-[58px] ${
              isHoliday
                ? 'bg-rose-50/40'
                : isWeekend
                  ? 'bg-slate-50/70'
                  : ''
            }`}
          >
            <button
              type="button"
              disabled={readOnly}
              onClick={(e) => {
                if (!readOnly) onCellClick(e, emp, day);
              }}
              onMouseEnter={() => {
                if (!readOnly) onCellMouseEnter(emp.id, day);
              }}
              title={
                cfg
                  ? `${emp.nama} — Tgl ${day}: ${cfg.code} (${cfg.label}, ${cfg.startTime}–${cfg.endTime})`
                  : `${emp.nama} — Tgl ${day}: Belum diisi`
              }
              className={`w-full h-8 rounded font-medium whitespace-nowrap transition-colors select-none focus-visible:outline-2 focus-visible:outline-teal-700 ${
                code && code.length > 8
                  ? 'px-0.5 text-[9.5px] tracking-tight'
                  : 'px-1 text-[11px]'
              } ${
                readOnly
                  ? 'cursor-default'
                  : paintCode !== null
                    ? 'cursor-crosshair'
                    : 'cursor-pointer'
              } ${
                isSelected
                  ? 'ring-2 ring-teal-700 ring-offset-0 z-10 relative'
                  : ''
              } ${
                tone
                  ? `border ${tone.cell} ${readOnly ? '' : tone.cellHover}`
                  : code
                    ? 'border border-slate-200 bg-slate-100 text-slate-800'
                    : 'text-slate-300'
              }`}
            >
              {code || '·'}
            </button>
          </td>
        );
      })}

      {/* Summary Columns */}
      <td className="px-2.5 py-1.5 text-right text-xs font-mono tabular-nums font-medium text-slate-700 border-l border-slate-200 bg-slate-50/40 w-[64px] min-w-[64px]">
        {workDays} hr
      </td>
      <td className="px-2.5 py-1.5 text-right text-xs font-mono tabular-nums font-semibold text-slate-900 bg-slate-50/40 w-[76px] min-w-[76px]">
        {totalHours % 1 === 0 ? totalHours : totalHours.toFixed(1)} j
      </td>
    </tr>
  );
});

export default function ScheduleGrid({
  employees,
  monthSchedule,
  shiftCodes,
  holidays,
  year,
  month,
  onSetCell,
  onAutoFillFiltered,
  onCopyPreviousMonth,
  onClearFiltered,
  onAutoFillRow,
  onClearRow,
  onResetFilters,
  onOpenImport,
  pendingChangesCount = 0,
  isSaving = false,
  onSaveSchedule,
  onDiscardChanges,
  savedMonthKeys = [],
  isCurrentMonthSaved = false,
  onSelectSavedMonth,
  readOnly = false,
}: ScheduleGridProps) {
  const activeMonthKey = getMonthKey(year, month);
  const daysInMonth = getDaysInMonth(year, month);
  const days = React.useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => i + 1),
    [daysInMonth]
  );

  const shiftMap = React.useMemo(
    () => new Map(shiftCodes.map((s) => [s.code, s])),
    [shiftCodes]
  );

  const { dayMeta, weekendDays, holidayMap } = React.useMemo(() => {
    const holByIso = new Map(holidays.map((h) => [h.date, h.name]));
    const weekendSet = new Set<number>();
    const holMap = new Map<number, string>();
    const meta = days.map((d) => {
      const dow = new Date(year, month - 1, d).getDay();
      const iso = formatIsoDate(year, month, d);
      const holidayName = holByIso.get(iso);
      if (dow === 0 || dow === 6) weekendSet.add(d);
      if (holidayName) holMap.set(d, holidayName);
      return {
        day: d,
        dow,
        shortDay: INDONESIAN_DAY_SHORT[dow],
        isSunday: dow === 0,
        isSaturday: dow === 6,
        holidayName,
      };
    });
    return { dayMeta: meta, weekendDays: weekendSet, holidayMap: holMap };
  }, [days, year, month, holidays]);

  // Paint / Quick Brush state: null means Dropdown Select Mode, string means Brush Mode ('' = erase)
  const [paintCode, setPaintCode] = React.useState<string | null>(null);
  const [isMouseDown, setIsMouseDown] = React.useState(false);
  const [popover, setPopover] = React.useState<PopoverState | null>(null);
  const [confirmClear, setConfirmClear] = React.useState(false);
  const [confirmSaveOpen, setConfirmSaveOpen] = React.useState(false);

  React.useEffect(() => {
    const onUp = () => setIsMouseDown(false);
    window.addEventListener('mouseup', onUp);
    return () => window.removeEventListener('mouseup', onUp);
  }, []);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPopover(null);
        setConfirmClear(false);
        if (!isSaving) setConfirmSaveOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSaving]);

  // Calculate daily active working headcount for footer row
  const dailyHeadcount = React.useMemo(() => {
    const counts = new Map<number, number>();
    for (const d of days) counts.set(d, 0);
    for (const emp of employees) {
      const row = monthSchedule[emp.id];
      if (!row) continue;
      for (const d of days) {
        const code = row[d];
        if (!code) continue;
        const cfg = shiftMap.get(code);
        if (cfg ? cfg.isWorkDay : code !== 'OFF' && code !== 'CT' && code !== 'IZIN') {
          counts.set(d, (counts.get(d) || 0) + 1);
        }
      }
    }
    return counts;
  }, [employees, monthSchedule, days, shiftMap]);

  // Fill completeness percentage
  const fillStats = React.useMemo(() => {
    const totalCells = employees.length * daysInMonth;
    if (totalCells === 0) return { filled: 0, pct: 0 };
    let filled = 0;
    for (const emp of employees) {
      const row = monthSchedule[emp.id];
      if (!row) continue;
      for (let d = 1; d <= daysInMonth; d++) {
        if (row[d]) filled++;
      }
    }
    return {
      filled,
      pct: Math.round((filled / totalCells) * 100),
    };
  }, [employees, monthSchedule, daysInMonth]);

  const handleCellClick = React.useCallback(
    (e: React.MouseEvent<HTMLButtonElement>, emp: Employee, day: number) => {
      if (paintCode !== null) {
        onSetCell(emp.id, day, paintCode);
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      const popoverHeight = 360;
      const popoverWidth = 224;
      const spaceBelow = window.innerHeight - rect.bottom;
      const top =
        spaceBelow < popoverHeight
          ? Math.max(12, rect.top - popoverHeight + rect.height)
          : rect.bottom + 4;
      const left = Math.min(
        window.innerWidth - popoverWidth - 12,
        Math.max(12, rect.left)
      );
      setPopover({
        employeeId: emp.id,
        employeeName: emp.nama,
        day,
        top,
        left,
      });
    },
    [paintCode, onSetCell]
  );

  const handleCellMouseEnter = React.useCallback(
    (empId: string, day: number) => {
      if (isMouseDown && paintCode !== null) {
        onSetCell(empId, day, paintCode);
      }
    },
    [isMouseDown, paintCode, onSetCell]
  );

  const activeCellKey = popover ? `${popover.employeeId}:${popover.day}` : null;

  return (
    <section
      aria-label="Matriks Jadwal Jam Kerja"
      className="bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-2xl overflow-hidden flex flex-col"
    >
      {/* Spreadsheet Toolbar (Admin Edit Mode Only) */}
      {!readOnly ? (
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Input Mode (Dropdown vs Quick Brush Palette) */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setPaintCode(null)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  paintCode === null
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MousePointerClick className="w-3.5 h-3.5" />
                <span>Mode Pilih</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setPaintCode((prev) =>
                    prev === null ? shiftCodes[0]?.code || 'P1' : prev
                  )
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  paintCode !== null
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Brush className="w-3.5 h-3.5" />
                <span>Mode Kuas Cepat</span>
              </button>
            </div>

            <span className="hidden md:inline text-xs text-slate-500 font-mono tabular-nums">
              Terisi {fillStats.pct}%
            </span>
          </div>

          {/* Right: Bulk Schedule Operations */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onAutoFillFiltered}
              disabled={employees.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Isi Pola Otomatis</span>
            </button>

            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-slate-500" />
              <span>Impor CSV</span>
            </button>

            <button
              type="button"
              onClick={onCopyPreviousMonth}
              disabled={employees.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              <Copy className="w-3.5 h-3.5 text-slate-500" />
              <span>Salin Bulan Lalu</span>
            </button>

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={employees.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Kosongkan</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 border border-rose-200 rounded-lg text-xs">
                <span className="text-rose-800 font-medium whitespace-nowrap">
                  Kosongkan {employees.length} baris?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClearFiltered();
                    setConfirmClear(false);
                  }}
                  className="px-2 py-0.5 bg-rose-600 text-white font-medium rounded hover:bg-rose-700 whitespace-nowrap"
                >
                  Ya
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2 py-0.5 text-slate-600 hover:text-slate-900 whitespace-nowrap"
                >
                  Batal
                </button>
              </div>
            )}

            {onDiscardChanges && pendingChangesCount > 0 && (
              <button
                type="button"
                disabled={isSaving}
                onClick={onDiscardChanges}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Batalkan ({pendingChangesCount})</span>
              </button>
            )}

            {onSaveSchedule && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setConfirmSaveOpen(true)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  pendingChangesCount > 0
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
                    : 'bg-teal-700 text-white hover:bg-teal-800'
                } disabled:opacity-50`}
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {isSaving
                    ? 'Menyimpan...'
                    : pendingChangesCount > 0
                      ? `Simpan Jadwal (${pendingChangesCount})`
                      : 'Simpan Jadwal'}
                </span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span className="font-medium text-slate-800">
            Jadwal Jam Kerja {INDONESIAN_MONTHS[month - 1]} {year}
          </span>
          <span className="text-slate-500">
            Arahkan kursor pada sel kode untuk melihat rincian jam masuk &amp; pulang
          </span>
        </div>
      )}

      {/* Monthly Database Persistence Strip (Shows active month status + quick jump to saved months) */}
      <div className="px-4 py-2 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <Database className="w-3.5 h-3.5 text-teal-700 shrink-0" />
            <span>
              Status {INDONESIAN_MONTHS[month - 1]} {year}:
            </span>
          </span>
          {isCurrentMonthSaved ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span>Tersimpan di Database</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-slate-600 bg-white border border-slate-200 rounded">
              <span>Pola Bawaan (Belum Disimpan)</span>
            </span>
          )}
        </div>

        {savedMonthKeys.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500">
              Bulan tersimpan ({savedMonthKeys.length}):
            </span>
            {savedMonthKeys.map((mKey) => {
              const isSelected = mKey === activeMonthKey;
              const [yPart, mPart] = mKey.split('-').map(Number);
              return (
                <button
                  key={mKey}
                  type="button"
                  onClick={() => {
                    if (onSelectSavedMonth && yPart && mPart) {
                      onSelectSavedMonth(yPart, mPart);
                    }
                  }}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-teal-600 hover:text-teal-800'
                  }`}
                >
                  {formatMonthKeyLabel(mKey)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Unsaved Schedule Reminder Strip */}
      {!readOnly && pendingChangesCount > 0 && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Terdapat <strong>{pendingChangesCount} perubahan jadwal</strong> pada{' '}
              <strong>
                {INDONESIAN_MONTHS[month - 1]} {year}
              </strong>{' '}
              yang belum disimpan ke database. Klik tombol{' '}
              <strong>Simpan Jadwal</strong> setelah selesai mengatur absensi.
            </span>
          </div>
          {onSaveSchedule && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => setConfirmSaveOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-emerald-600 rounded-md hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan Sekarang</span>
            </button>
          )}
        </div>
      )}

      {/* Quick Brush Palette Strip (Visible when Mode Kuas Cepat is active in Admin mode) */}
      {!readOnly && paintCode !== null && (
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-slate-600 mr-1 whitespace-nowrap">
            Pilih kode kuas (klik atau seret di sel):
          </span>
          {shiftCodes.map((sc) => {
            const active = paintCode === sc.code;
            const tone = TONE_STYLES[sc.tone];
            return (
              <button
                key={sc.code}
                type="button"
                onClick={() => setPaintCode(sc.code)}
                title={`${sc.label} (${sc.startTime}–${sc.endTime})`}
                className={`px-2.5 py-1 text-xs rounded border transition-all whitespace-nowrap shrink-0 ${tone.cell} ${tone.cellHover} ${
                  active ? 'ring-2 ring-slate-900 ring-offset-1 scale-[1.03]' : 'opacity-90 hover:opacity-100'
                }`}
              >
                {sc.code}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setPaintCode('')}
            className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
              paintCode === ''
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Eraser className="w-3 h-3" />
            <span>Hapus Sel</span>
          </button>
        </div>
      )}

      {/* Main Scrollable Spreadsheet Matrix */}
      {employees.length === 0 ? (
        <div className="py-16 px-6 text-center">
          <p className="text-sm font-medium text-slate-800">
            Tidak ada pegawai yang sesuai dengan filter aktif.
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Ubah kombinasi filter tempat tugas, kelompok jadwal, atau kode jam kerja untuk melihat data.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 inline-flex items-center px-3.5 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
          >
            Reset Semua Filter
          </button>
        </div>
      ) : (
        <div
          className="sheet-scroll overflow-auto max-h-[calc(100vh-280px)] min-h-[420px] relative"
          onMouseDown={() => {
            if (paintCode !== null) setIsMouseDown(true);
          }}
        >
          <table className="border-collapse w-max min-w-full text-left">
            <thead className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="sticky left-0 z-30 bg-slate-50 px-2.5 py-2 text-center text-[11px] font-semibold text-slate-500 border-r border-slate-200 w-[44px] min-w-[44px]">
                  No
                </th>
                <th className="sticky left-[44px] z-30 bg-slate-50 px-2.5 sm:px-3 py-2 text-[11px] font-semibold text-slate-600 border-r border-slate-200 w-[172px] min-w-[172px] sm:w-[236px] sm:min-w-[236px]">
                  Pegawai · Tempat Tugas · Jadwal
                </th>
                {dayMeta.map((d) => (
                  <th
                    key={d.day}
                    title={
                      d.holidayName
                        ? `${d.day} ${INDONESIAN_MONTHS[month - 1]} ${year} — ${d.holidayName}`
                        : `${d.shortDay}, ${d.day} ${INDONESIAN_MONTHS[month - 1]} ${year}`
                    }
                    className={`px-1 py-1.5 text-center border-r border-slate-200/80 w-[58px] min-w-[58px] ${
                      d.holidayName || d.isSunday || d.isSaturday
                        ? 'bg-red-600 text-white'
                        : 'bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="text-xs font-mono tabular-nums font-semibold leading-tight">
                      {d.day}
                    </div>
                    <div className="text-[10px] font-normal opacity-90 leading-tight">
                      {d.shortDay}
                    </div>
                  </th>
                ))}
                <th className="px-2.5 py-2 text-right text-[11px] font-semibold text-slate-600 border-l border-slate-200 bg-slate-50 w-[64px] min-w-[64px]">
                  Efektif
                </th>
                <th className="px-2.5 py-2 text-right text-[11px] font-semibold text-slate-600 bg-slate-50 w-[76px] min-w-[76px]">
                  Total Jam
                </th>
              </tr>
            </thead>

            <tbody>
              {employees.map((emp) => (
                <ScheduleRow
                  key={emp.id}
                  emp={emp}
                  rowSchedule={monthSchedule[emp.id]}
                  days={days}
                  weekendDays={weekendDays}
                  holidayMap={holidayMap}
                  shiftMap={shiftMap}
                  paintCode={paintCode}
                  activeCellKey={activeCellKey}
                  onCellClick={handleCellClick}
                  onCellMouseEnter={handleCellMouseEnter}
                  onAutoFillRow={onAutoFillRow}
                  onClearRow={onClearRow}
                  readOnly={readOnly}
                />
              ))}
            </tbody>

            {/* Sticky Bottom Coverage Summary Row */}
            <tfoot className="sticky bottom-0 z-20 bg-slate-50 border-t-2 border-slate-200">
              <tr>
                <td
                  colSpan={2}
                  className="sticky left-0 z-30 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 border-r border-slate-200"
                >
                  Total Pegawai Bertugas / Hari
                </td>
                {dayMeta.map((d) => {
                  const cnt = dailyHeadcount.get(d.day) || 0;
                  return (
                    <td
                      key={d.day}
                      className={`px-1 py-2 text-center text-xs font-mono tabular-nums font-semibold border-r border-slate-200/70 ${
                        d.holidayName || d.isSunday
                          ? 'bg-rose-50/70 text-rose-800'
                          : 'text-slate-800'
                      }`}
                    >
                      {cnt}
                    </td>
                  );
                })}
                <td
                  colSpan={2}
                  className="px-2.5 py-2 text-right text-[11px] font-mono tabular-nums text-slate-500 border-l border-slate-200 bg-slate-50"
                >
                  {employees.length} org
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* Compact Shift Code Legend Footer with Solid Color Swatches */}
      <div className="px-4 py-2.5 bg-slate-50/70 border-t border-slate-200 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[11px] text-slate-600">
        <span className="font-semibold text-slate-700">Legenda Warna Kode:</span>
        {shiftCodes.map((sc) => {
          const tone = TONE_STYLES[sc.tone];
          return (
            <span key={sc.code} className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className={`inline-block px-1.5 py-0.5 rounded-xs text-[10px] font-mono leading-none ${tone.cell}`}
              >
                {sc.code}
              </span>
              <span className="text-slate-500">
                {sc.hours > 0 ? `${sc.startTime}–${sc.endTime}` : sc.label.split(' ')[0]}
              </span>
            </span>
          );
        })}
      </div>

      {/* Anchored Dropdown Cell Picker Popover (mirrors the Google Sheets dropdown) */}
      {popover && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setPopover(null)}
            aria-hidden="true"
          />
          <div
            role="listbox"
            aria-label={`Pilih kode jam kerja untuk ${popover.employeeName} tanggal ${popover.day}`}
            style={{ top: popover.top, left: popover.left }}
            className="fixed z-50 w-56 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden"
          >
            <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 truncate">
                  {popover.employeeName}
                </div>
                <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {popover.day} {INDONESIAN_MONTHS[month - 1]} {year}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPopover(null)}
                aria-label="Tutup pilihan"
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto py-1">
              {shiftCodes.map((sc) => {
                const currentCode =
                  monthSchedule[popover.employeeId]?.[popover.day] || '';
                const isSelected = currentCode === sc.code;
                const tone = TONE_STYLES[sc.tone];
                return (
                  <button
                    key={sc.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSetCell(popover.employeeId, popover.day, sc.code);
                      setPopover(null);
                    }}
                    className={`w-full px-3 py-1.5 flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-teal-50 text-teal-900 font-semibold'
                        : 'text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[11px] font-mono whitespace-nowrap border ${tone.cell}`}
                      >
                        {sc.code}
                      </span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
                      {sc.hours > 0 ? `${sc.startTime}–${sc.endTime}` : sc.label.split(' ')[0]}
                    </span>
                  </button>
                );
              })}

              <div className="my-1 border-t border-slate-100" />
              <button
                type="button"
                onClick={() => {
                  onSetCell(popover.employeeId, popover.day, '');
                  setPopover(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 text-left text-xs text-rose-700 hover:bg-rose-50 transition-colors"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Kosongkan sel</span>
              </button>
            </div>
          </div>
        </>
      )}
      {/* Confirm Save Schedule Popup Modal */}
      {confirmSaveOpen && onSaveSchedule && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-save-schedule-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
                  <Save className="w-4 h-4 text-teal-700" />
                </div>
                <h3
                  id="confirm-save-schedule-title"
                  className="font-display text-sm font-semibold text-slate-900"
                >
                  Yakin update settingan jadwal?
                </h3>
              </div>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setConfirmSaveOpen(false)}
                aria-label="Tutup konfirmasi"
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs text-slate-600 leading-relaxed">
              <p>
                Perubahan settingan jadwal jam kerja untuk periode{' '}
                <strong className="text-slate-900">
                  {INDONESIAN_MONTHS[month - 1]} {year}
                </strong>
                {pendingChangesCount > 0 ? (
                  <>
                    {' '}
                    (
                    <strong className="text-teal-800">
                      {pendingChangesCount} perubahan sel
                    </strong>
                    )
                  </>
                ) : null}{' '}
                akan disimpan ke database Google Sheets dan otomatis diperbarui pada seluruh browser pegawai dalam 2 detik.
              </p>
              <p className="text-[11.5px] text-slate-500">
                Pastikan seluruh kode shift sudah sesuai sebelum melanjutkan.
              </p>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setConfirmSaveOpen(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={async () => {
                  await onSaveSchedule();
                  setConfirmSaveOpen(false);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {isSaving ? 'Menyimpan...' : 'Ya, Update Settingan Jadwal'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
