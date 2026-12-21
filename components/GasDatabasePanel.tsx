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
  FileJson,
  FolderSync,
  Globe,
  Play,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import {
  AdminAccount,
  Employee,
  FieldReport,
  HolidayItem,
  LeaveQuotaMap,
  LeaveRequest,
  LeaveSettings,
  PicWaContactsMap,
  ScheduleStore,
  ShiftCodeConfig,
  SpreadsheetDbConfig,
} from '@/lib/types';
import { GAS_APPSSCRIPT_JSON, GAS_CODE_GS } from '@/lib/gas-template';
import { callGasEndpoint, isValidGasWebAppUrl } from '@/lib/gas-client';

export interface GasDatabasePayload {
  employees: Employee[];
  schedules: ScheduleStore;
  leaveRequests: LeaveRequest[];
  fieldReports: FieldReport[];
  shiftCodes: ShiftCodeConfig[];
  holidays: HolidayItem[];
  leaveQuotas: LeaveQuotaMap;
  leaveSettings: LeaveSettings;
  picWaContacts: PicWaContactsMap;
  adminAccounts: AdminAccount[];
}

export interface GasPullResponseData {
  employees?: Employee[];
  schedules?: ScheduleStore;
  leaveRequests?: LeaveRequest[];
  fieldReports?: FieldReport[];
  shiftCodes?: ShiftCodeConfig[];
  holidays?: HolidayItem[];
  leaveQuotas?: LeaveQuotaMap;
  leaveSettings?: Partial<LeaveSettings> | null;
  picWaContacts?: PicWaContactsMap;
  adminAccounts?: AdminAccount[];
}

interface GasDatabasePanelProps {
  spreadsheetDb: SpreadsheetDbConfig;
  autoRefreshSeconds: number;
  onUpdateSpreadsheetDb: (next: SpreadsheetDbConfig) => void;
  onSaveGlobalGasConfig: (
    gasWebAppUrl: string,
    gasApiToken: string
  ) => Promise<{ savedOnServer: boolean; error?: string }>;
  onGetDatabasePayload: () => GasDatabasePayload;
  onApplyGasPullData: (
    data: GasPullResponseData,
    meta: { spreadsheetName?: string; summary: string; version?: string }
  ) => void;
  onRecordGasVersion: (version?: string) => void;
  onToast: (msg: string) => void;
}

type GasActionState =
  | null
  | 'save'
  | 'ping'
  | 'setup'
  | 'push'
  | 'pull'
  | 'drive';

export default function GasDatabasePanel({
  spreadsheetDb,
  autoRefreshSeconds,
  onUpdateSpreadsheetDb,
  onSaveGlobalGasConfig,
  onGetDatabasePayload,
  onApplyGasPullData,
  onRecordGasVersion,
  onToast,
}: GasDatabasePanelProps) {
  const [urlDraft, setUrlDraft] = React.useState<string | null>(null);
  const [tokenDraft, setTokenDraft] = React.useState<string | null>(null);
  const [showToken, setShowToken] = React.useState(false);
  const [showCodeViewer, setShowCodeViewer] = React.useState(true);
  const [copiedCode, setCopiedCode] = React.useState(false);
  const [copiedManifest, setCopiedManifest] = React.useState(false);
  const [busyAction, setBusyAction] = React.useState<GasActionState>(null);
  const [statusError, setStatusError] = React.useState<string | null>(null);
  const [needsStaticConfigUpload, setNeedsStaticConfigUpload] =
    React.useState(false);
  const [statusInfo, setStatusInfo] = React.useState<{
    title: string;
    detail: string;
    sheets?: Record<string, number>;
  } | null>(null);

  const isDriveAuthError = Boolean(
    statusError &&
      /DriveApp|getFolderById|auth\/drive|izin|authorizeDriveFolder/i.test(
        statusError
      )
  );

  const effectiveGasUrl = urlDraft ?? spreadsheetDb.gasWebAppUrl ?? '';
  const effectiveToken = tokenDraft ?? spreadsheetDb.gasApiToken ?? '';

  const handleDownloadGlobalConfigJson = (targetUrl?: string) => {
    const cleanUrl = (targetUrl ?? effectiveGasUrl).trim();
    if (!cleanUrl || !isValidGasWebAppUrl(cleanUrl)) {
      setStatusError(
        'Masukkan URL Web App Google Apps Script yang valid terlebih dahulu (https://script.google.com/macros/s/.../exec).'
      );
      return;
    }
    const content = `${JSON.stringify(
      {
        gasWebAppUrl: cleanUrl,
        autoRefreshSeconds: Math.max(2, autoRefreshSeconds || 2),
      },
      null,
      2
    )}\n`;
    const blob = new Blob([content], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sijaga-config.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onToast(
      'File sijaga-config.json diunduh. Unggah ke folder public_html Hostinger atau public/ di GitHub agar aktif di semua browser.'
    );
  };

  const handleSaveGasConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = effectiveGasUrl.trim();
    if (cleanUrl && !isValidGasWebAppUrl(cleanUrl)) {
      setStatusError(
        'URL tidak valid. Harus berupa tautan HTTPS Google Apps Script (https://script.google.com/macros/s/.../exec).'
      );
      return;
    }

    setBusyAction('save');
    setStatusError(null);
    setStatusInfo(null);
    setNeedsStaticConfigUpload(false);

    try {
      const result = await onSaveGlobalGasConfig(
        cleanUrl,
        effectiveToken.trim()
      );
      setUrlDraft(null);
      setTokenDraft(null);

      if (result.error) {
        setStatusError(result.error);
        return;
      }

      if (!cleanUrl) {
        setStatusInfo({
          title: 'Koneksi Database Global Dikosongkan',
          detail:
            'URL Google Apps Script telah dihapus dari konfigurasi global.',
        });
        return;
      }

      if (result.savedOnServer) {
        setStatusInfo({
          title: 'Database GAS Tersimpan Global untuk Semua Browser',
          detail: `Semua pengguna di komputer maupun HP kini otomatis terhubung ke database Google Sheets ini dengan auto-refresh setiap ${autoRefreshSeconds} detik tanpa penyimpanan lokal browser.`,
        });
      } else {
        setNeedsStaticConfigUpload(true);
        setStatusInfo({
          title: 'Koneksi GAS Aktif — Selesaikan 1 Langkah untuk Hostinger Statis',
          detail:
            'Karena aplikasi berjalan di hosting statis (tanpa server Node.js), klik tombol "Unduh sijaga-config.json" di bawah lalu unggah ke folder public_html Hostinger (atau simpan di GitHub) agar semua browser otomatis terhubung.',
        });
      }
    } finally {
      setBusyAction(null);
    }
  };

  const invokeGas = async (
    action:
      | 'ping'
      | 'setup'
      | 'pullAll'
      | 'pushAll'
      | 'syncPhotosToDrive'
      | 'testDrive',
    payload?: unknown
  ) => {
    const targetUrl = effectiveGasUrl.trim();
    if (!targetUrl) {
      setStatusError(
        'Masukkan URL Web App Google Apps Script (/exec) terlebih dahulu.'
      );
      return null;
    }

    return callGasEndpoint({
      webAppUrl: targetUrl,
      token: effectiveToken.trim(),
      action,
      payload,
    });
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
        detail: `Koneksi Google Apps Script aktif. Auto-refresh setiap ${autoRefreshSeconds} detik siap digunakan secara global.`,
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

      if (typeof data.version === 'string') {
        onRecordGasVersion(data.version);
      }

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
            : `Seluruh 7 sheet database sudah tersedia dan header telah diverifikasi (${existing.join(', ')}).`,
      });
      onToast('Struktur 7 sheet database berhasil disiapkan melalui setupDatabase().');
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

      if (typeof data.version === 'string') {
        onRecordGasVersion(data.version);
      }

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
        detail: `${summaryText}. Semua browser lain akan memperbarui tampilan otomatis dalam ${autoRefreshSeconds} detik.`,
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
        version: typeof data.version === 'string' ? data.version : undefined,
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

  const handleSyncPhotosToDrive = async () => {
    setBusyAction('drive');
    setStatusError(null);
    setStatusInfo(null);
    try {
      const payload = onGetDatabasePayload();
      const data = await invokeGas('syncPhotosToDrive', {
        fieldReports: payload.fieldReports,
      });
      if (!data) return;

      const uploaded = Number(data.uploadedCount || 0);
      const already = Number(data.alreadySyncedCount || 0);
      const failed = Number(data.failedCount || 0);
      const driveErr =
        typeof data.driveError === 'string' ? data.driveError : '';
      const folderName =
        typeof data.folderName === 'string' ? data.folderName : 'Folder Drive';

      if (typeof data.version === 'string' && data.version) {
        onRecordGasVersion(data.version);
      }

      if (driveErr) {
        setStatusError(
          `Sinkronisasi foto ke Google Drive (${folderName}) terkendala: ${driveErr}. Pastikan Anda sudah menyalin Code.gs terbaru, menjalankan fungsi authorizeDriveFolder() di Apps Script untuk menyetujui izin Google Drive, lalu Deploy Versi Baru.`
        );
      } else {
        setStatusInfo({
          title: `Sinkronisasi Foto Google Drive Berhasil (${folderName})`,
          detail: `${uploaded} foto baru berhasil disimpan ke Google Drive (13W8gUOKqksqWi5nWJA654g2Z4JAlUBDp), ${already} foto sudah tersimpan sebelumnya${failed > 0 ? `, ${failed} gagal` : ''}.`,
        });
        onToast(
          `Foto Lapor tersinkron ke Google Drive: ${uploaded} baru diunggah, ${already} sudah ada.`
        );
      }
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? `${err.message} — Pastikan Code.gs terbaru sudah disalin ke Apps Script, jalankan fungsi authorizeDriveFolder(), lalu Deploy Versi Baru.`
          : 'Gagal menyinkronkan foto ke Google Drive.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(GAS_CODE_GS);
      setCopiedCode(true);
      onToast('Kode Code.gs terbaru disalin ke clipboard.');
      setTimeout(() => setCopiedCode(false), 2200);
    } catch {
      onToast('Gagal menyalin otomatis. Gunakan tombol Unduh Code.gs.');
    }
  };

  const handleCopyManifest = async () => {
    try {
      await navigator.clipboard.writeText(GAS_APPSSCRIPT_JSON);
      setCopiedManifest(true);
      onToast('Isi appsscript.json (dengan izin Google Drive) disalin ke clipboard.');
      setTimeout(() => setCopiedManifest(false), 2200);
    } catch {
      onToast('Gagal menyalin appsscript.json otomatis.');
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
    onToast('File Code.gs terbaru berhasil diunduh.');
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-teal-700 shrink-0" />
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Database Global Google Apps Script (Semua Browser · Auto-Refresh{' '}
              {autoRefreshSeconds} Detik)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Seluruh data pegawai, jadwal, permohonan cuti, kode shift, libur nasional, dan akun Admin/PIC disimpan terpusat di Google Sheets (tanpa penyimpanan lokal browser). Setiap perubahan otomatis tersinkron ke seluruh browser setiap{' '}
            <strong className="text-slate-700">{autoRefreshSeconds} detik</strong>.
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
        {/* Global GAS Connection Form */}
        <form onSubmit={handleSaveGasConfig} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8">
              <label
                htmlFor="gas-webapp-url"
                className="block font-medium text-slate-700 mb-1"
              >
                URL Web App Google Apps Script Global (berakhiran /exec)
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
                API Token (Opsional, tidak disimpan di browser)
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
            <div className="text-[11px] text-slate-600">
              Sinkronisasi 2-arah otomatis aktif (pengajuan cuti, validasi, jadwal, &amp; auto-refresh setiap{' '}
              <strong className="text-teal-800">{autoRefreshSeconds} detik</strong>
              ). Data tidak disimpan di lokal browser.
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {effectiveGasUrl.trim() && isValidGasWebAppUrl(effectiveGasUrl) && (
                <button
                  type="button"
                  onClick={() => handleDownloadGlobalConfigJson()}
                  className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap"
                >
                  <FileJson className="w-3.5 h-3.5 text-teal-700" />
                  <span>Unduh sijaga-config.json</span>
                </button>
              )}

              <button
                type="submit"
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-40 whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>
                  {busyAction === 'save'
                    ? 'Menyimpan Global...'
                    : 'Simpan Global (Semua Browser)'}
                </span>
              </button>
            </div>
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
            className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            <span>
              {busyAction === 'push'
                ? 'Mengirim ke Sheets...'
                : 'Kirim Semua Data (Push)'}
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
                : 'Tarik Data Terbaru (Pull)'}
            </span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null || !effectiveGasUrl.trim()}
            onClick={handleSyncPhotosToDrive}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-sky-900 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 disabled:opacity-40 whitespace-nowrap"
          >
            <FolderSync
              className={`w-3.5 h-3.5 ${busyAction === 'drive' ? 'animate-spin' : ''}`}
            />
            <span>
              {busyAction === 'drive'
                ? 'Mengunggah Foto ke Drive...'
                : 'Uji & Sinkron Foto ke Drive'}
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
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 space-y-3">
            <div>{statusError}</div>

            {isDriveAuthError && (
              <div className="p-3 bg-white border border-red-200/80 rounded-lg text-slate-800 space-y-2.5">
                <div className="font-semibold text-red-900">
                  Solusi Pasti Izin Google Drive (oauthScopes appsscript.json):
                </div>
                <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-700 leading-relaxed">
                  <li>
                    Buka editor <strong>Apps Script</strong> → klik{' '}
                    <strong>Setelan Proyek</strong> (ikon roda gigi) → centang{' '}
                    <strong>Tampilkan file manifes &quot;appsscript.json&quot; di editor</strong>.
                  </li>
                  <li>
                    Kembali ke tab <strong>Editor</strong> → buka file{' '}
                    <code className="font-mono text-teal-800">appsscript.json</code> → ganti isinya dengan kode di bawah (klik <strong>Salin appsscript.json</strong>), lalu <strong>Simpan (Ctrl+S)</strong>.
                  </li>
                  <li>
                    Buka <code className="font-mono text-teal-800">Code.gs</code> terbaru → pastikan sudah ditempel &amp; disimpan → pilih fungsi{' '}
                    <code className="font-mono text-teal-800">authorizeDriveFolder</code> di dropdown toolbar atas → klik <strong>Jalankan</strong> → klik{' '}
                    <strong>Tinjau izin → Lanjutan → Buka ... (tidak aman) → Izinkan</strong>.
                  </li>
                  <li>
                    Klik <strong>Terapkan → Kelola deployment → Edit (ikon pensil) → Versi: Versi baru → Terapkan</strong> (wajib Versi baru agar izin Drive aktif di Web App).
                  </li>
                </ol>
                <div className="relative rounded-lg border border-slate-200 bg-slate-900 text-slate-100 overflow-hidden">
                  <div className="px-3 py-1.5 bg-slate-800 border-b border-slate-700 flex items-center justify-between text-[11px]">
                    <span className="font-mono text-teal-300">appsscript.json</span>
                    <button
                      type="button"
                      onClick={handleCopyManifest}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-teal-200 hover:text-white bg-slate-700 rounded"
                    >
                      {copiedManifest ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Salin appsscript.json</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-2.5 text-[10.5px] leading-relaxed font-mono overflow-auto max-h-44">
                    <code>{GAS_APPSSCRIPT_JSON}</code>
                  </pre>
                </div>
              </div>
            )}
          </div>
        )}

        {statusInfo && (
          <div className="p-4 bg-teal-50/70 border border-teal-200 rounded-lg space-y-2.5 text-xs">
            <div className="font-semibold text-teal-900">{statusInfo.title}</div>
            <div className="text-teal-800 leading-relaxed">{statusInfo.detail}</div>

            {needsStaticConfigUpload && (
              <div className="pt-1 space-y-2">
                <button
                  type="button"
                  onClick={() => handleDownloadGlobalConfigJson()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>Unduh sijaga-config.json Sekarang</span>
                </button>
                <div className="text-[11px] text-slate-700 bg-white border border-teal-200 rounded-lg p-3 space-y-1">
                  <div>
                    <strong>Cara 1 (Langsung di Hostinger):</strong> Masuk ke{' '}
                    <strong>Hostinger → File Manager → public_html</strong>, lalu unggah file{' '}
                    <code className="font-mono text-teal-800">sijaga-config.json</code> (timpa yang lama). Semua browser langsung terhubung otomatis!
                  </div>
                  <div>
                    <strong>Cara 2 (Permanen via GitHub):</strong> Buka GitHub →{' '}
                    <strong>Settings → Secrets and variables → Actions → Variables</strong> → tambah variabel{' '}
                    <code className="font-mono text-teal-800">NEXT_PUBLIC_GAS_WEB_APP_URL</code> berisi URL{' '}
                    <code className="font-mono">/exec</code> di atas (atau ganti isi file{' '}
                    <code className="font-mono">public/sijaga-config.json</code> di repositori).
                  </div>
                </div>
              </div>
            )}

            {statusInfo.sheets && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 pt-2">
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

        {/* 7-Sheet Architecture & Code.gs Viewer */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowCodeViewer((v) => !v)}
            className="w-full px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 text-left hover:bg-slate-100/70 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Code2 className="w-4 h-4 text-teal-700" />
              <span className="font-display text-xs font-semibold text-slate-900">
                Script Code.gs Terbaru &amp; Panduan setupDatabase() (7 Sheet + Auto-Refresh 2 Detik)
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
                    Tempel kode <code className="font-mono">Code.gs</code> terbaru, simpan, lalu jalankan{' '}
                    <code className="font-mono text-teal-800">setupDatabase</code>.
                  </p>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-[11px] font-semibold text-teal-700">
                    LANGKAH 3
                  </div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    Deploy Versi Baru
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Klik <strong>Terapkan</strong> → <strong>Deployment baru</strong> (atau Kelola → Versi baru), jenis{' '}
                    <strong>Aplikasi Web</strong>, akses: <strong>Siapa saja</strong>.
                  </p>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-[11px] font-semibold text-teal-700">
                    LANGKAH 4
                  </div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    Simpan Global &amp; Push
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Tempel URL <code className="font-mono">/exec</code> di atas, klik{' '}
                    <strong>Simpan Global</strong> lalu <strong>Kirim Semua Data (Push)</strong>.
                  </p>
                </div>
              </div>

              {/* Schema list (8 sheets) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                {[
                  { name: 'DB_PEGAWAI', desc: 'Master pegawai' },
                  { name: 'DB_JADWAL', desc: 'Jadwal d1–d31 / bulan' },
                  { name: 'DB_PERMOHONAN_CUTI', desc: 'Pengajuan & validasi' },
                  { name: 'DB_LAPORAN_PEGAWAI', desc: 'Lapor & link Drive' },
                  { name: 'DB_KODE_SHIFT', desc: 'Kode & jam kerja' },
                  { name: 'DB_LIBUR_NASIONAL', desc: 'Daftar libur nasional' },
                  { name: 'DB_PENGATURAN', desc: 'Jatah & kontak PIC' },
                  { name: 'DB_ADMIN', desc: 'Akun Admin & PIC' },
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

              {/* Manifest appsscript.json (Wajib untuk izin Google Drive) */}
              <div className="rounded-lg border border-sky-200 bg-sky-50/60 overflow-hidden">
                <div className="px-3.5 py-2 bg-sky-100/70 border-b border-sky-200 flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-sky-950">
                    appsscript.json (Manifes Izin Google Drive — Folder ID: 13W8gUOKqksqWi5nWJA654g2Z4JAlUBDp)
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyManifest}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-sky-900 bg-white border border-sky-200 hover:bg-sky-50 rounded shrink-0"
                  >
                    {copiedManifest ? (
                      <>
                        <Check className="w-3 h-3 text-teal-700" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Salin appsscript.json</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-3 text-[10.5px] leading-relaxed font-mono text-slate-800 overflow-auto max-h-40">
                  <code>{GAS_APPSSCRIPT_JSON}</code>
                </pre>
              </div>

              {/* Code Viewer */}
              <div className="relative rounded-lg border border-slate-200 bg-slate-900 text-slate-100 overflow-hidden">
                <div className="px-3.5 py-2 bg-slate-800 border-b border-slate-700 flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-2 font-mono text-slate-300">
                    <Play className="w-3 h-3 text-teal-400" />
                    <span>Code.gs — setupDatabase() + pullIfChanged() + onEdit()</span>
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
