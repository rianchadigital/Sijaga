'use client';

import React from 'react';
import { FileText, Printer, X } from 'lucide-react';
import {
  Employee,
  FilterState,
  HolidayItem,
  LeaveQuotaMap,
  LeaveSettings,
  MonthSchedule,
  ScheduleStore,
  ShiftCodeConfig,
} from '@/lib/types';
import { INDONESIAN_MONTHS } from '@/lib/schedule-defaults';
import {
  generateSchedulePdf,
  PdfExportOptions,
  PdfPaperSize,
  PdfReportType,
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
  filters: FilterState;
  onClose: () => void;
  onGenerated: (filename: string) => void;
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
  filters,
  onClose,
  onGenerated,
}: PdfExportModalProps) {
  const monthName = INDONESIAN_MONTHS[filters.month - 1];
  const [reportType, setReportType] =
    React.useState<PdfReportType>(defaultReportType);
  const [paperSize, setPaperSize] = React.useState<PdfPaperSize>('f4');
  const [includeLegend, setIncludeLegend] = React.useState(true);
  const [includeSignature, setIncludeSignature] = React.useState(true);
  const [cityAndDate, setCityAndDate] = React.useState(
    `Kepulauan Seribu Selatan, 01 ${monthName} ${filters.year}`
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

  if (!open) return null;

  const handleDownloadPdf = (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const options: PdfExportOptions = {
        reportType,
        paperSize,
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
        monthSchedule,
        shiftCodes,
        holidays,
        filters,
        options,
        {
          schedules,
          leaveQuotas,
          leaveSettings,
        }
      );
      onGenerated(filename);
      onClose();
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-teal-700" />
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Cetak Laporan PDF Jadwal Kerja
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog cetak PDF"
            className="p-1 text-slate-400 hover:text-slate-700 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleDownloadPdf} className="p-5 space-y-4 text-xs">
          {/* Active Scope Summary */}
          <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Periode:{' '}
              <strong className="text-slate-900">
                {monthName} {filters.year}
              </strong>
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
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
              <strong className="text-slate-900">{employees.length}</strong> pegawai
            </span>
          </div>

          {/* Report Type & Paper Size */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Jenis Laporan
              </label>
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value as PdfReportType)}
                className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              >
                <option value="schedule">
                  Jadwal Bulanan (Matriks Tgl 1–31)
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
                <option value="leave-recap">
                  Rekap &amp; Kekuatan Cuti Pegawai
                </option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Ukuran Kertas (Landscape)
              </label>
              <select
                value={paperSize}
                onChange={(e) => setPaperSize(e.target.value as PdfPaperSize)}
                className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              >
                <option value="f4">F4 / Folio Landscape (330 × 215 mm)</option>
                <option value="a4">A4 Landscape (297 × 210 mm)</option>
              </select>
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap items-center gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeLegend}
                onChange={(e) => setIncludeLegend(e.target.checked)}
                className="accent-teal-700"
              />
              <span>Sertakan legenda kode &amp; daftar libur nasional</span>
            </label>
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
                <label className="block font-medium text-slate-700 mb-1">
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
                <div className="space-y-2 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-semibold text-slate-800">
                    Penandatangan Kiri (Mengetahui)
                  </div>
                  <input
                    type="text"
                    value={leftSignerRole}
                    onChange={(e) => setLeftSignerRole(e.target.value)}
                    placeholder="Jabatan"
                    className="w-full h-8 px-2 bg-white border border-slate-200 rounded"
                  />
                  <input
                    type="text"
                    value={leftSignerName}
                    onChange={(e) => setLeftSignerName(e.target.value)}
                    placeholder="Nama Pejabat"
                    className="w-full h-8 px-2 bg-white border border-slate-200 rounded"
                  />
                  <input
                    type="text"
                    value={leftSignerNip}
                    onChange={(e) => setLeftSignerNip(e.target.value)}
                    placeholder="NIP"
                    className="w-full h-8 px-2 font-mono bg-white border border-slate-200 rounded"
                  />
                </div>

                <div className="space-y-2 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-semibold text-slate-800">
                    Penandatangan Kanan (Dibuat Oleh)
                  </div>
                  <input
                    type="text"
                    value={rightSignerRole}
                    onChange={(e) => setRightSignerRole(e.target.value)}
                    placeholder="Jabatan"
                    className="w-full h-8 px-2 bg-white border border-slate-200 rounded"
                  />
                  <input
                    type="text"
                    value={rightSignerName}
                    onChange={(e) => setRightSignerName(e.target.value)}
                    placeholder="Nama Pejabat"
                    className="w-full h-8 px-2 bg-white border border-slate-200 rounded"
                  />
                  <input
                    type="text"
                    value={rightSignerNip}
                    onChange={(e) => setRightSignerNip(e.target.value)}
                    placeholder="NIP"
                    className="w-full h-8 px-2 font-mono bg-white border border-slate-200 rounded"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={generating || employees.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-40 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{generating ? 'Menyiapkan PDF...' : 'Unduh Laporan PDF'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
