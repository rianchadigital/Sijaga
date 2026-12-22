'use client';

import React from 'react';
import Image from 'next/image';
import { Download, ExternalLink, FileText, Printer, X } from 'lucide-react';
import {
  Employee,
  FieldReport,
  FilterState,
  HolidayItem,
  LeaveQuotaMap,
  LeaveRequest,
  LeaveSettings,
  MonthSchedule,
  ScheduleStore,
  ShiftCodeConfig,
} from '@/lib/types';
import {
  generateMonthScheduleForEmployees,
  getMonthKey,
  getSelectableYears,
  INDONESIAN_MONTHS,
} from '@/lib/schedule-defaults';
import { computeEmployeeLeaveSummaries } from '@/lib/leave-utils';
import {
  areInstitutionalLogosLoaded,
  generateSchedulePdf,
  PdfDeliveryMode,
  PdfExportOptions,
  PdfPaperSize,
  PdfReportType,
  preloadInstitutionalLogos,
} from '@/lib/pdf-export';

interface PdfExportModalProps {
  open: boolean;
  defaultReportType: PdfReportType;
  employees: Employee[];
  schedules: ScheduleStore;
  monthSchedule: MonthSchedule;
  shiftCodes: ShiftCodeConfig[];
  holidays: HolidayItem[];
  leaveQuotas: LeaveQuotaMap;
  leaveSettings: LeaveSettings;
  leaveRequests?: LeaveRequest[];
  fieldReports?: FieldReport[];
  canPrintFieldReportRecap?: boolean;
  filters: FilterState;
  onClose: () => void;
  onGenerated: (filename: string, mode: PdfDeliveryMode) => void;
}

export default function PdfExportModal({
  open,
  defaultReportType,
  employees,
  schedules,
  monthSchedule,
  shiftCodes,
  holidays,
  leaveQuotas,
  leaveSettings,
  leaveRequests = [],
  fieldReports = [],
  canPrintFieldReportRecap = true,
  filters,
  onClose,
  onGenerated,
}: PdfExportModalProps) {
  const safeDefaultReportType: PdfReportType =
    !canPrintFieldReportRecap &&
    (defaultReportType === 'field-report-recap' ||
      defaultReportType === 'ceremony-report-recap')
      ? 'schedule'
      : defaultReportType;

  const [reportType, setReportType] = React.useState<PdfReportType>(
    safeDefaultReportType
  );
  const [selectedYear, setSelectedYear] = React.useState<number>(filters.year);
  const [selectedMonth, setSelectedMonth] = React.useState<number>(
    filters.month
  );
  const [paperSize, setPaperSize] = React.useState<PdfPaperSize>('f4');
  const [includeLegend, setIncludeLegend] = React.useState(true);
  const [includeSignature, setIncludeSignature] = React.useState(true);

  const monthName = INDONESIAN_MONTHS[selectedMonth - 1];
  const selectableYears = React.useMemo(
    () => getSelectableYears(selectedYear),
    [selectedYear]
  );

  const [cityAndDate, setCityAndDate] = React.useState(
    `Kepulauan Seribu Selatan, 01 ${INDONESIAN_MONTHS[filters.month - 1]} ${filters.year}`
  );
  const [leftSignerRole, setLeftSignerRole] = React.useState(
    'Kepala Puskesmas Kepulauan Seribu Selatan'
  );
  const [leftSignerName, setLeftSignerName] = React.useState(
    'dr. Ignatius Dendy Purnama'
  );
  const [leftSignerNip, setLeftSignerNip] = React.useState(
    '198607192014031004'
  );
  const [rightSignerRole, setRightSignerRole] = React.useState(
    'Kepala Subbagian Tata Usaha'
  );
  const [rightSignerName, setRightSignerName] = React.useState(
    'Saeful Muslimin, SKM'
  );
  const [rightSignerNip, setRightSignerNip] = React.useState(
    '197305291995031001'
  );
  const [generating, setGenerating] = React.useState(false);

  // Eagerly preload institutional Jakarta & Kesehatan logos when dialog opens
  React.useEffect(() => {
    if (!open) return;
    void preloadInstitutionalLogos();
  }, [open]);

  const effectiveMonthSchedule = React.useMemo<MonthSchedule>(() => {
    if (selectedYear === filters.year && selectedMonth === filters.month) {
      return monthSchedule;
    }
    const key = getMonthKey(selectedYear, selectedMonth);
    if (schedules[key]) return schedules[key];
    return generateMonthScheduleForEmployees(
      employees,
      selectedYear,
      selectedMonth,
      holidays
    );
  }, [
    selectedYear,
    selectedMonth,
    filters.year,
    filters.month,
    monthSchedule,
    schedules,
    employees,
    holidays,
  ]);

  const effectiveFilters = React.useMemo<FilterState>(
    () => ({
      ...filters,
      year: selectedYear,
      month: selectedMonth,
    }),
    [filters, selectedYear, selectedMonth]
  );

  // Live count preview for monthly leave takers & monthly field reports
  const monthlyLeaveTakersCount = React.useMemo(() => {
    if (reportType !== 'leave-monthly-takers') return 0;
    const summaries = computeEmployeeLeaveSummaries(
      employees,
      schedules,
      effectiveMonthSchedule,
      selectedYear,
      selectedMonth,
      leaveQuotas,
      leaveSettings
    );
    return summaries.filter(
      (s) => s.monthLeaveCount > 0 || s.monthIzinCount > 0
    ).length;
  }, [
    reportType,
    employees,
    schedules,
    effectiveMonthSchedule,
    selectedYear,
    selectedMonth,
    leaveQuotas,
    leaveSettings,
  ]);

  const monthlyFieldReportsCount = React.useMemo(() => {
    if (reportType !== 'field-report-recap') return 0;
    const prefix = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
    return fieldReports.filter((r) => (r.activityDate || '').startsWith(prefix))
      .length;
  }, [reportType, fieldReports, selectedYear, selectedMonth]);

  const monthlyCeremonyReportsCount = React.useMemo(() => {
    if (reportType !== 'ceremony-report-recap') return 0;
    const prefix = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
    return fieldReports.filter(
      (r) =>
        r.reportType === 'UPACARA' &&
        (r.activityDate || '').startsWith(prefix)
    ).length;
  }, [reportType, fieldReports, selectedYear, selectedMonth]);

  if (!open) return null;

  const executeGenerate = (deliveryMode: PdfDeliveryMode) => {
    const options: PdfExportOptions = {
      reportType,
      paperSize,
      deliveryMode,
      includeLegend,
      includeSignature,
      cityAndDate,
      leftSignerRole,
      leftSignerName,
      leftSignerNip,
      rightSignerRole,
      rightSignerName,
      rightSignerNip,
    };
    const filename = generateSchedulePdf(
      employees,
      effectiveMonthSchedule,
      shiftCodes,
      holidays,
      effectiveFilters,
      options,
      {
        schedules,
        leaveQuotas,
        leaveSettings,
        leaveRequests,
        fieldReports,
      }
    );
    onGenerated(filename, deliveryMode);
    onClose();
  };

  const runPdfExport = (deliveryMode: PdfDeliveryMode) => {
    setGenerating(true);
    if (areInstitutionalLogosLoaded()) {
      try {
        executeGenerate(deliveryMode);
      } finally {
        setGenerating(false);
      }
      return;
    }
    void preloadInstitutionalLogos()
      .catch(() => {})
      .finally(() => {
        try {
          executeGenerate(deliveryMode);
        } finally {
          setGenerating(false);
        }
      });
  };

  const handleSubmitNewTab = (e: React.FormEvent) => {
    e.preventDefault();
    runPdfExport('new-tab');
  };

  const isDisabled =
    generating ||
    (reportType !== 'field-report-recap' &&
      reportType !== 'ceremony-report-recap' &&
      employees.length === 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-teal-700" />
            <h3 className="font-display text-sm font-bold text-slate-900">
              Cetak Laporan PDF (Buka di Tab Baru)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog cetak PDF"
            className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmitNewTab}
          className="p-5 space-y-4 text-xs overflow-y-auto"
        >
          {/* Active Scope Summary */}
          <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Periode:{' '}
              <strong className="text-slate-900">
                {reportType === 'annual-report'
                  ? `Tahun ${selectedYear}`
                  : `${monthName} ${selectedYear}`}
              </strong>
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            {reportType === 'leave-monthly-takers' ? (
              <span className="font-mono tabular-nums text-pink-700 font-semibold">
                {monthlyLeaveTakersCount} pegawai mengambil cuti/izin bulan ini
              </span>
            ) : reportType === 'field-report-recap' ? (
              <span className="font-mono tabular-nums text-teal-800 font-semibold">
                {monthlyFieldReportsCount} laporan pegawai bulan {monthName}
              </span>
            ) : reportType === 'ceremony-report-recap' ? (
              <span className="font-mono tabular-nums text-emerald-800 font-semibold">
                {monthlyCeremonyReportsCount} laporan upacara bulan {monthName} (dengan foto)
              </span>
            ) : (
              <>
                <span>
                  Lokasi:{' '}
                  <strong className="text-slate-900">
                    {filters.tempatTugas || 'Semua Lokasi'}
                  </strong>
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono tabular-nums">
                  <strong className="text-slate-900">{employees.length}</strong>{' '}
                  pegawai
                </span>
              </>
            )}
          </div>

          {/* Institutional PDF Header Logo Preview */}
          <div className="px-3.5 py-2 bg-teal-50/50 border border-teal-200/70 rounded-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Image
                src="/assets/aistudio/logo_jaya_raya_39f2d81c.png"
                alt="Logo DKI Jakarta Jaya Raya"
                width={24}
                height={27}
                referrerPolicy="no-referrer"
                className="object-contain shrink-0"
              />
              <div className="text-[11px] leading-tight text-slate-700">
                <div className="font-semibold text-teal-950">
                  Kop Surat PDF Resmi Aktif
                </div>
                <div className="text-slate-500">
                  Menampilkan Logo Jaya Raya &amp; Logo Kesehatan di setiap PDF
                </div>
              </div>
            </div>
            <Image
              src="/assets/aistudio/logo_kesehatan_21921a03.png"
              alt="Logo Kesehatan Puskesmas"
              width={24}
              height={26}
              referrerPolicy="no-referrer"
              className="object-contain shrink-0"
            />
          </div>

          {/* Report Type & Paper Size */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Jenis Laporan PDF
              </label>
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value as PdfReportType)}
                className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700"
              >
                <option value="schedule">
                  Jadwal Bulanan (Matriks Tgl 1–31)
                </option>
                <option value="leave-monthly-takers">
                  Laporan Cuti Bulanan (Khusus Pegawai yang Cuti)
                </option>
                {canPrintFieldReportRecap && (
                  <>
                    <option value="ceremony-report-recap">
                      Laporan Rekap Upacara (Dengan Foto)
                    </option>
                    <option value="field-report-recap">
                      Rekapitulasi &amp; Validasi Lapor (Dengan Foto)
                    </option>
                  </>
                )}
                <option value="leave-recap">
                  Rekap &amp; Kekuatan Cuti (Semua Pegawai)
                </option>
                <option value="monthly-report">
                  Laporan Bulanan (Per Tempat Kerja &amp; Status)
                </option>
                <option value="annual-report">
                  Laporan Tahunan 12 Bulan (Per Tempat Kerja &amp; Status)
                </option>
                <option value="recap">
                  Rekapitulasi Jam Kerja &amp; Total Shift
                </option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Ukuran Kertas (Landscape)
              </label>
              <select
                value={paperSize}
                onChange={(e) => setPaperSize(e.target.value as PdfPaperSize)}
                className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700"
              >
                <option value="f4">F4 / Folio Landscape (330 × 215 mm)</option>
                <option value="a4">A4 Landscape (297 × 210 mm)</option>
              </select>
            </div>
          </div>

          {/* Interactive Month & Year Filter for PDF */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {reportType !== 'annual-report' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Filter Bulan Cetak
                </label>
                <select
                  value={selectedMonth}
                  onChange={(e) => {
                    const nextMonth = Number(e.target.value);
                    setSelectedMonth(nextMonth);
                    setCityAndDate(
                      `Kepulauan Seribu Selatan, 01 ${INDONESIAN_MONTHS[nextMonth - 1]} ${selectedYear}`
                    );
                  }}
                  className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700"
                >
                  {INDONESIAN_MONTHS.map((mLabel, idx) => (
                    <option key={mLabel} value={idx + 1}>
                      {mLabel}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Filter Tahun Cetak
              </label>
              <select
                value={selectedYear}
                onChange={(e) => {
                  const nextYear = Number(e.target.value);
                  setSelectedYear(nextYear);
                  setCityAndDate(
                    `Kepulauan Seribu Selatan, 01 ${INDONESIAN_MONTHS[selectedMonth - 1]} ${nextYear}`
                  );
                }}
                className="w-full h-9 px-2.5 font-mono tabular-nums bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700"
              >
                {selectableYears.map((yOpt) => (
                  <option key={yOpt} value={yOpt}>
                    {yOpt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap items-center gap-5 pt-1">
            {(reportType === 'schedule' || reportType === 'recap') && (
              <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeLegend}
                  onChange={(e) => setIncludeLegend(e.target.checked)}
                  className="accent-teal-700"
                />
                <span>Sertakan legenda kode &amp; daftar libur nasional</span>
              </label>
            )}
            <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeSignature}
                onChange={(e) => setIncludeSignature(e.target.checked)}
                className="accent-teal-700"
              />
              <span>Sertakan blok tanda tangan pejabat</span>
            </label>
          </div>

          {/* Signature Block Editor */}
          {includeSignature && (
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Tempat &amp; Tanggal Pengesahan
                </label>
                <input
                  type="text"
                  value={cityAndDate}
                  onChange={(e) => setCityAndDate(e.target.value)}
                  className="w-full h-8 px-2.5 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="font-semibold text-slate-800">
                    Penandatangan Kiri (Mengetahui)
                  </div>
                  <input
                    type="text"
                    value={leftSignerRole}
                    onChange={(e) => setLeftSignerRole(e.target.value)}
                    placeholder="Jabatan"
                    className="w-full h-8 px-2 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={leftSignerName}
                    onChange={(e) => setLeftSignerName(e.target.value)}
                    placeholder="Nama Pejabat"
                    className="w-full h-8 px-2 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={leftSignerNip}
                    onChange={(e) => setLeftSignerNip(e.target.value)}
                    placeholder="NIP"
                    className="w-full h-8 px-2 font-mono bg-white border border-slate-200 rounded-lg"
                  />
                </div>

                <div className="space-y-2 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="font-semibold text-slate-800">
                    Penandatangan Kanan (Dibuat Oleh)
                  </div>
                  <input
                    type="text"
                    value={rightSignerRole}
                    onChange={(e) => setRightSignerRole(e.target.value)}
                    placeholder="Jabatan"
                    className="w-full h-8 px-2 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={rightSignerName}
                    onChange={(e) => setRightSignerName(e.target.value)}
                    placeholder="Nama Pejabat"
                    className="w-full h-8 px-2 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={rightSignerNip}
                    onChange={(e) => setRightSignerNip(e.target.value)}
                    placeholder="NIP"
                    className="w-full h-8 px-2 font-mono bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={isDisabled}
              onClick={() => runPdfExport('download')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl disabled:opacity-40 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh (.pdf)</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isDisabled}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-xl hover:bg-teal-800 disabled:opacity-40 transition-colors shadow-sm"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>
                  {generating ? 'Menyiapkan PDF...' : 'Cetak PDF (Tab Baru)'}
                </span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
