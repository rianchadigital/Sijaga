'use client';

import React from 'react';
import { FileSpreadsheet, Upload, X } from 'lucide-react';
import { ImportedCsvResult, parseImportedCsv } from '@/lib/csv';
import { INDONESIAN_MONTHS } from '@/lib/schedule-defaults';

interface ImportModalProps {
  open: boolean;
  year: number;
  month: number;
  onClose: () => void;
  onApplyImport: (
    result: ImportedCsvResult,
    replaceEmployees: boolean
  ) => void;
}

export default function ImportModal({
  open,
  year,
  month,
  onClose,
  onApplyImport,
}: ImportModalProps) {
  const [rawText, setRawText] = React.useState('');
  const [preview, setPreview] = React.useState<ImportedCsvResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [replaceEmployees, setReplaceEmployees] = React.useState(true);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleAnalyze = (text: string) => {
    setRawText(text);
    setError(null);
    if (!text.trim()) {
      setPreview(null);
      return;
    }
    try {
      const parsed = parseImportedCsv(text);
      setPreview(parsed);
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : 'Gagal membaca file CSV.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      handleAnalyze(text);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleConfirm = () => {
    if (!preview) return;
    onApplyImport(preview, replaceEmployees);
    setRawText('');
    setPreview(null);
    setError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl shadow-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-teal-700" />
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Impor Spreadsheet CSV
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog impor"
            className="p-1 text-slate-400 hover:text-slate-700 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <p className="text-slate-600 leading-relaxed">
            Unggah file <span className="font-mono">.csv</span> dari Google Sheets atau Excel dengan struktur kolom{' '}
            <span className="font-mono text-slate-800">
              NO, NAMA DENGAN GELAR, TEMPAT TUGAS, JABATAN, JADWAL JAM KERJA, STATUS KEPEGAWAIAN, NIP, 1..31
            </span>
            . Jadwal akan diterapkan ke periode aktif{' '}
            <span className="font-semibold text-slate-900">
              {INDONESIAN_MONTHS[month - 1]} {year}
            </span>
            .
          </p>

          {/* File upload trigger */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-5 px-4 border border-dashed border-slate-300 rounded-xl bg-slate-50 hover:bg-slate-100/80 hover:border-teal-600 transition-colors flex flex-col items-center justify-center gap-1.5 text-slate-600"
            >
              <Upload className="w-5 h-5 text-teal-700" />
              <span className="font-medium text-slate-800">
                Pilih file CSV dari perangkat
              </span>
              <span className="text-[11px] text-slate-500">
                Atau tempel isi CSV pada kolom di bawah
              </span>
            </button>
          </div>

          <div>
            <textarea
              rows={4}
              value={rawText}
              onChange={(e) => handleAnalyze(e.target.value)}
              placeholder="Tempel teks CSV di sini (opsional)..."
              className="w-full p-2.5 font-mono text-[11px] border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800">
              {error}
            </div>
          )}

          {preview && (
            <div className="p-3.5 bg-teal-50/70 border border-teal-200 rounded-lg space-y-2">
              <div className="font-semibold text-teal-900">
                File CSV valid dan siap diimpor
              </div>
              <div className="text-teal-800 font-mono tabular-nums">
                {preview.employees.length} pegawai terdeteksi ·{' '}
                {preview.filledCellsCount.toLocaleString('id-ID')} sel jadwal terisi
                {preview.detectedMonthLabel
                  ? ` · Header: ${preview.detectedMonthLabel}`
                  : ''}
              </div>
              <label className="flex items-center gap-2 pt-1 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={replaceEmployees}
                  onChange={(e) => setReplaceEmployees(e.target.checked)}
                  className="accent-teal-700"
                />
                <span>Perbarui master daftar pegawai sesuai file CSV</span>
              </label>
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!preview}
              onClick={handleConfirm}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-40"
            >
              Terapkan Impor
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
