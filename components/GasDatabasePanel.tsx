'use client';

import React from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  CloudDownload,
  CloudUpload,
  Code2,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  Play,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import {
  Employee,
  HolidayItem,
  LeaveQuotaMap,
  LeaveRequest,
  LeaveSettings,
  ScheduleStore,
  ShiftCodeConfig,
  SpreadsheetDbConfig,
} from '@/lib/types';
import { GAS_CODE_GS } from '@/lib/gas-template';

export interface GasDatabasePayload {
  employees: Employee[];
  schedules: ScheduleStore;
  leaveRequests: LeaveRequest[];
  shiftCodes: ShiftCodeConfig[];
  holidays: HolidayItem[];
  leaveQuotas: LeaveQuotaMap;
  leaveSettings: LeaveSettings;
}

export interface GasPullResponseData {
  employees?: Employee[];
  schedules?: ScheduleStore;
  leaveRequests?: LeaveRequest[];
  shiftCodes?: ShiftCodeConfig[];
  holidays?: HolidayItem[];
  leaveQuotas?: LeaveQuotaMap;
  leaveSettings?: Partial<LeaveSettings> | null;
}

interface GasDatabasePanelProps {
  spreadsheetDb: SpreadsheetDbConfig;
  onUpdateSpreadsheetDb: (next: SpreadsheetDbConfig) => void;
  onGetDatabasePayload: () => GasDatabasePayload;
  onApplyGasPullData: (
    data: GasPullResponseData,
    meta: { spreadsheetName?: string; summary: string }
  ) => void;
  onToast: (msg: string) => void;
}

type GasActionState = null | 'ping' | 'setup' | 'push' | 'pull';

export default function GasDatabasePanel({
  spreadsheetDb,
  onUpdateSpreadsheetDb,
  onGetDatabasePayload,
  onApplyGasPullData,
  onToast,
}: GasDatabasePanelProps) {
  const [urlDraft, setUrlDraft] = React.useState<string | null>(null);
  const [tokenDraft, setTokenDraft] = React.useState<string | null>(null);
  const [showToken, setShowToken] = React.useState(false);
  const [showCodeViewer, setShowCodeViewer] = React.useState(true);
  const [copiedCode, setCopiedCode] = React.useState(false);
  const [busyAction, setBusyAction] = React.useState<GasActionState>(null);
  const [statusError, setStatusError] = React.useState<string | null>(null);
  const [statusInfo, setStatusInfo] = React.useState<{
    title: string;
    detail: string;
    sheets?: Record<string, number>;
  } | null>(null);

  const effectiveGasUrl = urlDraft ?? spreadsheetDb.gasWebAppUrl ?? '';
  const effectiveToken = tokenDraft ?? spreadsheetDb.gasApiToken ?? '';
  const autoSyncLeave = Boolean(spreadsheetDb.gasAutoSyncLeave);

  const handleSaveGasConfig = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSpreadsheetDb({
      ...spreadsheetDb,
      gasWebAppUrl: effectiveGasUrl.trim(),
      gasApiToken: effectiveToken.trim(),
    });
    setUrlDraft(null);
    setTokenDraft(null);
    onToast('Konfigurasi Google Apps Script berhasil disimpan.');
  };

  const invokeGas = async (
    action: 'ping' | 'setup' | 'pullAll' | 'pushAll',
    payload?: unknown
  ) => {
    const targetUrl = effectiveGasUrl.trim();
    if (!targetUrl) {
      setStatusError(
        'Masukkan URL Web App Google Apps Script (/exec) terlebih dahulu.'
      );
      return null;
    }

    const res = await fetch('/api/gas-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webAppUrl: targetUrl,
        token: effectiveToken.trim(),
        action,
        payload,
      }),
    });

    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok || data.ok === false) {
      throw new Error(
        typeof data.error === 'string'
          ? data.error
          : 'Gagal terhubung ke Google Apps Script.'
      );
    }
    return data;
  };

  const handlePing = async () => {
    setBusyAction('ping');
    setStatusError(null);
    setStatusInfo(null);
    try {
      const data = await invokeGas('ping');
      if (!data) return;
      const ssName =
        typeof data.spreadsheetName === 'string'
          ? data.spreadsheetName
          : 'Google Spreadsheet';
      const sheets =
        data.sheets && typeof data.sheets === 'object'
          ? (data.sheets as Record<string, number>)
          : undefined;

      onUpdateSpreadsheetDb({
        ...spreadsheetDb,
        gasWebAppUrl: effectiveGasUrl.trim(),
        gasApiToken: effectiveToken.trim(),
        gasSpreadsheetName: ssName,
      });
      setUrlDraft(null);
      setTokenDraft(null);

      setStatusInfo({
        title: `Terhubung ke Spreadsheet: ${ssName}`,
        detail:
          'Koneksi Google Apps Script aktif. Anda dapat menjalankan setupDatabase(), Push, atau Pull data.',
        sheets,
      });
      onToast(`Koneksi GAS berhasil (${ssName}).`);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Gagal uji koneksi GAS.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleRemoteSetup = async () => {
    setBusyAction('setup');
    setStatusError(null);
    setStatusInfo(null);
    try {
      const data = await invokeGas('setup');
      if (!data) return;
      const ssName =
        typeof data.spreadsheetName === 'string'
          ? data.spreadsheetName
          : 'Google Spreadsheet';
      const created = Array.isArray(data.createdSheets)
        ? (data.createdSheets as string[])
        : [];
      const existing = Array.isArray(data.existingSheets)
        ? (data.existingSheets as string[])
        : [];

      onUpdateSpreadsheetDb({
        ...spreadsheetDb,
        gasWebAppUrl: effectiveGasUrl.trim(),
        gasApiToken: effectiveToken.trim(),
        gasSpreadsheetName: ssName,
        gasLastSyncedAt: new Date().toISOString(),
        gasLastSyncSummary: `setupDatabase() selesai (${created.length} sheet baru, ${existing.length} sudah ada)`,
      });

      setStatusInfo({
        title: `setupDatabase() Berhasil pada "${ssName}"`,
        detail:
          created.length > 0
            ? `Sheet baru dibuat: ${created.join(', ')}.${existing.length > 0 ? ` Sheet sudah tersedia: ${existing.join(', ')}.` : ''}`
            : `Seluruh 6 sheet database sudah tersedia dan header telah diverifikasi (${existing.join(', ')}).`,
      });
      onToast('Struktur 6 sheet database berhasil disiapkan melalui setupDatabase().');
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Gagal menjalankan setupDatabase().'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handlePushAll = async () => {
    setBusyAction('push');
    setStatusError(null);
    setStatusInfo(null);
    try {
      const payload = onGetDatabasePayload();
      const data = await invokeGas('pushAll', payload);
      if (!data) return;
      const ssName =
        typeof data.spreadsheetName === 'string'
          ? data.spreadsheetName
          : spreadsheetDb.gasSpreadsheetName || 'Google Spreadsheet';
      const summaryObj = (data.summary || {}) as Record<string, number>;
      const summaryText = `Push ke GAS: ${summaryObj.employees ?? payload.employees.length} pegawai, ${summaryObj.scheduleRows ?? 0} baris jadwal (${summaryObj.months ?? 0} bulan), ${summaryObj.leaveRequests ?? payload.leaveRequests.length} permohonan cuti`;

      onUpdateSpreadsheetDb({
        ...spreadsheetDb,
        gasWebAppUrl: effectiveGasUrl.trim(),
        gasApiToken: effectiveToken.trim(),
        gasSpreadsheetName: ssName,
        gasLastSyncedAt: new Date().toISOString(),
        gasLastSyncSummary: summaryText,
      });

      setStatusInfo({
        title: `Data Berhasil Dikirim ke "${ssName}"`,
        detail: summaryText,
      });
      onToast('Seluruh database berhasil dikirim ke Google Sheets via GAS.');
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Gagal mengirim data ke GAS.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handlePullAll = async () => {
    setBusyAction('pull');
    setStatusError(null);
    setStatusInfo(null);
    try {
      const data = await invokeGas('pullAll');
      if (!data) return;
      const ssName =
        typeof data.spreadsheetName === 'string'
          ? data.spreadsheetName
          : spreadsheetDb.gasSpreadsheetName || 'Google Spreadsheet';
      const pulled = (data.data || {}) as GasPullResponseData;
      const empCount = Array.isArray(pulled.employees)
        ? pulled.employees.length
        : 0;
      const monthCount =
        pulled.schedules && typeof pulled.schedules === 'object'
          ? Object.keys(pulled.schedules).length
          : 0;
      const cutiCount = Array.isArray(pulled.leaveRequests)
        ? pulled.leaveRequests.length
        : 0;

      const summaryText = `Pull dari GAS: ${empCount} pegawai, ${monthCount} bulan jadwal, ${cutiCount} permohonan cuti`;

      onApplyGasPullData(pulled, {
        spreadsheetName: ssName,
        summary: summaryText,
      });

      setStatusInfo({
        title: `Data Berhasil Ditarik dari "${ssName}"`,
        detail: summaryText,
      });
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Gagal menarik data dari GAS.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(GAS_CODE_GS);
      setCopiedCode(true);
      onToast('Kode Code.gs disalin ke clipboard.');
      setTimeout(() => setCopiedCode(false), 2200);
    } catch {
      onToast('Gagal menyalin otomatis. Gunakan tombol Unduh Code.gs.');
    }
  };

  const handleDownloadCode = () => {
    const blob = new Blob([GAS_CODE_GS], {
      type: 'text/javascript;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Code.gs';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onToast('File Code.gs berhasil diunduh.');
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-teal-700 shrink-0" />
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Database Spreadsheet via Google Apps Script (GAS / Code.gs)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Jadikan Google Spreadsheet sebagai database 2-arah (baca &amp; tulis) untuk master pegawai, jadwal bulanan/tahunan, permohonan cuti, kode shift, dan libur nasional menggunakan script{' '}
            <code className="font-mono text-slate-800">Code.gs</code> dan fungsi{' '}
            <code className="font-mono text-teal-800">setupDatabase()</code>.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap"
          >
            {copiedCode ? (
              <>
                <Check className="w-3.5 h-3.5 text-teal-700" />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Code.gs</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownloadCode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh Code.gs</span>
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* GAS Connection Form */}
        <form onSubmit={handleSaveGasConfig} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8">
              <label
                htmlFor="gas-webapp-url"
                className="block font-medium text-slate-700 mb-1"
              >
                URL Web App Google Apps Script (berakhiran /exec)
              </label>
              <input
                id="gas-webapp-url"
                type="url"
                value={effectiveGasUrl}
                onChange={(e) => setUrlDraft(e.target.value)}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className="w-full h-9 px-3 font-mono text-[11.5px] border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="gas-api-token"
                className="block font-medium text-slate-700 mb-1"
              >
                API Token (Opsional, sesuai Script Properties)
              </label>
              <div className="relative">
                <input
                  id="gas-api-token"
                  type={showToken ? 'text' : 'password'}
                  value={effectiveToken}
                  onChange={(e) => setTokenDraft(e.target.value)}
                  placeholder="Kosongkan jika tanpa token"
                  className="w-full h-9 pl-3 pr-9 font-mono text-[11.5px] border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((v) => !v)}
                  aria-label={showToken ? 'Sembunyikan token' : 'Lihat token'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showToken ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={autoSyncLeave}
                onChange={(e) =>
                  onUpdateSpreadsheetDb({
                    ...spreadsheetDb,
                    gasAutoSyncLeave: e.target.checked,
                  })
                }
                className="accent-teal-700"
              />
              <span>
                Otomatis kirim permohonan cuti pegawai baru ke sheet{' '}
                <code className="font-mono text-slate-800">
                  DB_PERMOHONAN_CUTI
                </code>
              </span>
            </label>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <span>Simpan Koneksi GAS</span>
            </button>
          </div>
        </form>

        {/* Action Buttons Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            disabled={busyAction !== null || !effectiveGasUrl.trim()}
            onClick={handlePing}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${busyAction === 'ping' ? 'animate-spin' : ''}`}
            />
            <span>{busyAction === 'ping' ? 'Menguji...' : 'Uji Koneksi (Ping)'}</span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null || !effectiveGasUrl.trim()}
            onClick={handleRemoteSetup}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 disabled:opacity-40 whitespace-nowrap"
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>
              {busyAction === 'setup'
                ? 'Menjalankan setupDatabase()...'
                : 'Jalankan setupDatabase()'}
            </span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null || !effectiveGasUrl.trim()}
            onClick={handlePushAll}
            className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-40 whitespace-nowrap"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            <span>
              {busyAction === 'push'
                ? 'Mengirim ke Sheets...'
                : 'Kirim Database (Push)'}
            </span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null || !effectiveGasUrl.trim()}
            onClick={handlePullAll}
            className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium text-slate-800 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 disabled:opacity-40 whitespace-nowrap"
          >
            <CloudDownload className="w-3.5 h-3.5" />
            <span>
              {busyAction === 'pull'
                ? 'Menarik dari Sheets...'
                : 'Tarik Database (Pull)'}
            </span>
          </button>
        </div>

        {/* Last Sync Summary */}
        {spreadsheetDb.gasLastSyncedAt && (
          <div className="text-[11px] text-slate-500">
            Sinkronisasi GAS terakhir:{' '}
            <strong className="text-slate-700">
              {new Date(spreadsheetDb.gasLastSyncedAt).toLocaleString('id-ID')}
            </strong>
            {spreadsheetDb.gasSpreadsheetName
              ? ` · ${spreadsheetDb.gasSpreadsheetName}`
              : ''}
            {spreadsheetDb.gasLastSyncSummary
              ? ` · ${spreadsheetDb.gasLastSyncSummary}`
              : ''}
          </div>
        )}

        {/* Error & Status Feedback */}
        {statusError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
            {statusError}
          </div>
        )}

        {statusInfo && (
          <div className="p-4 bg-teal-50/70 border border-teal-200 rounded-lg space-y-2 text-xs">
            <div className="font-semibold text-teal-900">{statusInfo.title}</div>
            <div className="text-teal-800">{statusInfo.detail}</div>
            {statusInfo.sheets && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2">
                {Object.entries(statusInfo.sheets).map(([sheetName, rows]) => (
                  <div
                    key={sheetName}
                    className="px-2.5 py-1.5 bg-white border border-teal-200/80 rounded-md flex items-center justify-between gap-2"
                  >
                    <span className="font-mono text-[11px] text-slate-700 truncate">
                      {sheetName}
                    </span>
                    <span
                      className={`font-mono tabular-nums text-[11px] font-semibold shrink-0 ${
                        rows < 0 ? 'text-amber-700' : 'text-teal-700'
                      }`}
                    >
                      {rows < 0 ? 'Belum ada' : `${rows} baris`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 6-Sheet Architecture & Code.gs Viewer */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowCodeViewer((v) => !v)}
            className="w-full px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 text-left hover:bg-slate-100/70 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Code2 className="w-4 h-4 text-teal-700" />
              <span className="font-display text-xs font-semibold text-slate-900">
                Script Code.gs &amp; Panduan setupDatabase() (6 Sheet Database Otomatis)
              </span>
            </div>
            {showCodeViewer ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </button>

          {showCodeViewer && (
            <div className="p-4 space-y-4 bg-white">
              {/* 4-step guide */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-[11px] font-semibold text-teal-700">
                    LANGKAH 1
                  </div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    Buka Apps Script
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Buka Google Sheets → klik menu <strong>Ekstensi</strong> →{' '}
                    <strong>Apps Script</strong>.
                  </p>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-[11px] font-semibold text-teal-700">
                    LANGKAH 2
                  </div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    Tempel Code.gs &amp; Setup
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Tempel kode <code className="font-mono">Code.gs</code>, simpan, lalu klik{' '}
                    <strong>Jalankan</strong> pada fungsi{' '}
                    <code className="font-mono text-teal-800">setupDatabase</code>.
                  </p>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-[11px] font-semibold text-teal-700">
                    LANGKAH 3
                  </div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    Deploy Web App
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Klik <strong>Terapkan</strong> → <strong>Deployment baru</strong> → jenis{' '}
                    <strong>Aplikasi Web</strong>, akses: <strong>Siapa saja</strong>.
                  </p>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-[11px] font-semibold text-teal-700">
                    LANGKAH 4
                  </div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    Hubungkan &amp; Push
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Tempel URL <code className="font-mono">/exec</code> di atas, klik{' '}
                    <strong>Uji Koneksi</strong> lalu <strong>Kirim Database (Push)</strong>.
                  </p>
                </div>
              </div>

              {/* Schema list */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
                {[
                  { name: 'DB_PEGAWAI', desc: 'Master 157 pegawai' },
                  { name: 'DB_JADWAL', desc: 'Jadwal d1–d31 / bulan' },
                  { name: 'DB_PERMOHONAN_CUTI', desc: 'Pengajuan & validasi' },
                  { name: 'DB_KODE_SHIFT', desc: '13 kode & jam kerja' },
                  { name: 'DB_LIBUR_NASIONAL', desc: 'Daftar libur nasional' },
                  { name: 'DB_PENGATURAN', desc: 'Jatah & aturan cuti' },
                ].map((tbl) => (
                  <div
                    key={tbl.name}
                    className="px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <div className="font-mono font-semibold text-teal-800 truncate">
                      {tbl.name}
                    </div>
                    <div className="text-slate-500 mt-0.5 truncate">
                      {tbl.desc}
                    </div>
                  </div>
                ))}
              </div>

              {/* Code Viewer */}
              <div className="relative rounded-lg border border-slate-200 bg-slate-900 text-slate-100 overflow-hidden">
                <div className="px-3.5 py-2 bg-slate-800 border-b border-slate-700 flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-2 font-mono text-slate-300">
                    <Play className="w-3 h-3 text-teal-400" />
                    <span>Code.gs — setupDatabase() + doGet() + doPost()</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-teal-200 hover:text-white bg-slate-700 rounded"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Salin</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-3.5 text-[11px] leading-relaxed font-mono overflow-auto max-h-[340px] sheet-scroll">
                  <code>{GAS_CODE_GS}</code>
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
