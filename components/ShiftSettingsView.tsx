'use client';

import React from 'react';
import {
  Check,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Link2,
  MessageCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AdminAccount,
  HolidayItem,
  PicWaContactsMap,
  ShiftCategory,
  ShiftCodeConfig,
  ShiftColorTone,
  SpreadsheetDbConfig,
} from '@/lib/types';
import {
  getShortFacilityName,
  INDONESIAN_MONTHS,
  TONE_STYLES,
} from '@/lib/schedule-defaults';
import {
  formatWhatsAppDisplay,
  normalizeWhatsAppNumber,
} from '@/lib/whatsapp-utils';
import { ImportedCsvResult, parseImportedCsv } from '@/lib/csv';
import { hashPassword } from '@/lib/auth-utils';
import GasDatabasePanel, {
  GasDatabasePayload,
  GasPullResponseData,
} from './GasDatabasePanel';

interface ShiftSettingsViewProps {
  shiftCodes: ShiftCodeConfig[];
  onUpdateShiftCodes: (next: ShiftCodeConfig[]) => void;
  onResetShiftCodes: () => void;
  holidays: HolidayItem[];
  onUpdateHolidays: (next: HolidayItem[]) => void;
  spreadsheetDb: SpreadsheetDbConfig;
  autoRefreshSeconds: number;
  onUpdateSpreadsheetDb: (next: SpreadsheetDbConfig) => void;
  onSaveGlobalGasConfig: (
    gasWebAppUrl: string,
    gasApiToken: string
  ) => Promise<{ savedOnServer: boolean; error?: string }>;
  onSyncSpreadsheetResult: (
    result: ImportedCsvResult,
    replaceEmployees: boolean,
    syncedUrl: string
  ) => void;
  onGetDatabasePayload: () => GasDatabasePayload;
  onApplyGasPullData: (
    data: GasPullResponseData,
    meta: { spreadsheetName?: string; summary: string; version?: string }
  ) => void;
  onRecordGasVersion: (version?: string) => void;
  onToast: (msg: string) => void;
  onOpenCsvImport: () => void;
  onExportJsonBackup: () => void;
  onImportJsonBackup: (jsonText: string) => void;
  adminAccounts: AdminAccount[];
  currentAdmin: AdminAccount | null;
  onUpdateAdminAccounts: (next: AdminAccount[]) => void;
  facilities: string[];
  picWaContacts: PicWaContactsMap;
  onUpdatePicWaContacts: (next: PicWaContactsMap) => void;
  year: number;
  month: number;
  onResetAllAppData: () => void;
}

const CATEGORIES: ShiftCategory[] = [
  'Shift',
  'Rawat Jalan',
  'Manajemen',
  'PJLP',
  'Libur & Cuti',
];

const TONES: { value: ShiftColorTone; label: string }[] = [
  { value: 'red', label: 'Merah Blok (Libur)' },
  { value: 'teal', label: 'Teal' },
  { value: 'cyan', label: 'Cyan' },
  { value: 'sky', label: 'Biru Langit' },
  { value: 'blue', label: 'Biru' },
  { value: 'indigo', label: 'Indigo' },
  { value: 'violet', label: 'Ungu' },
  { value: 'fuchsia', label: 'Magenta / Fuchsia' },
  { value: 'emerald', label: 'Hijau Emerald' },
  { value: 'green', label: 'Hijau Tua' },
  { value: 'lime', label: 'Hijau Lime' },
  { value: 'yellow', label: 'Kuning Cerah' },
  { value: 'amber', label: 'Kuning Amber' },
  { value: 'orange', label: 'Oranye' },
  { value: 'rose', label: 'Merah Muda (Pink)' },
  { value: 'slate', label: 'Abu Gelap (Slate)' },
  { value: 'zinc', label: 'Hitam Arang (Zinc)' },
];

type SettingsSectionTab = 'database' | 'shifts' | 'access';

export default function ShiftSettingsView({
  shiftCodes,
  onUpdateShiftCodes,
  onResetShiftCodes,
  holidays,
  onUpdateHolidays,
  spreadsheetDb,
  autoRefreshSeconds,
  onUpdateSpreadsheetDb,
  onSaveGlobalGasConfig,
  onSyncSpreadsheetResult,
  onGetDatabasePayload,
  onApplyGasPullData,
  onRecordGasVersion,
  onToast,
  onOpenCsvImport,
  onExportJsonBackup,
  onImportJsonBackup,
  adminAccounts,
  currentAdmin,
  onUpdateAdminAccounts,
  facilities,
  picWaContacts,
  onUpdatePicWaContacts,
  year,
  month,
  onResetAllAppData,
}: ShiftSettingsViewProps) {
  const [sectionTab, setSectionTab] =
    React.useState<SettingsSectionTab>('database');

  // Spreadsheet Database state
  const [urlDraft, setUrlDraft] = React.useState<string | null>(null);
  const [sheetNameDraft, setSheetNameDraft] = React.useState<string | null>(
    null
  );
  const effectiveUrl = urlDraft ?? spreadsheetDb.sheetUrl;
  const effectiveSheetName = sheetNameDraft ?? spreadsheetDb.sheetName;
  const [urlSaved, setUrlSaved] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);
  const [syncError, setSyncError] = React.useState<string | null>(null);
  const [syncPreview, setSyncPreview] = React.useState<{
    parsed: ImportedCsvResult;
    resolvedUrl: string;
  } | null>(null);
  const [replaceEmployeesOnSync, setReplaceEmployeesOnSync] =
    React.useState(true);
  const [confirmAppReset, setConfirmAppReset] = React.useState(false);
  const jsonInputRef = React.useRef<HTMLInputElement>(null);

  // Shift codes & holidays state
  const [newCode, setNewCode] = React.useState('');
  const [newLabel, setNewLabel] = React.useState('');
  const [newStart, setNewStart] = React.useState('07:30');
  const [newEnd, setNewEnd] = React.useState('15:00');
  const [newHours, setNewHours] = React.useState('7.5');
  const [newCategory, setNewCategory] = React.useState<ShiftCategory>('Shift');
  const [newHolidayDate, setNewHolidayDate] = React.useState('');
  const [newHolidayName, setNewHolidayName] = React.useState('');

  // Admin account management state
  const [newAdminUser, setNewAdminUser] = React.useState('');
  const [newAdminName, setNewAdminName] = React.useState('');
  const [newAdminRole, setNewAdminRole] = React.useState('PIC Kepegawaian');
  const [newAdminPass, setNewAdminPass] = React.useState('');
  const [adminFormMsg, setAdminFormMsg] = React.useState<string | null>(null);
  const [pwChangeId, setPwChangeId] = React.useState<string | null>(null);
  const [pwChangeValue, setPwChangeValue] = React.useState('');

  // PIC WhatsApp per Tempat Tugas draft state
  const [picWaDrafts, setPicWaDrafts] = React.useState<PicWaContactsMap>({});
  const [picWaDirty, setPicWaDirty] = React.useState(false);
  const [picWaSaved, setPicWaSaved] = React.useState(false);

  const effectivePicWaContacts = picWaDirty ? picWaDrafts : picWaContacts;

  const handleEditPicWaField = (
    facility: string,
    field: 'picName' | 'waNumber',
    value: string
  ) => {
    const base = picWaDirty ? picWaDrafts : picWaContacts;
    const current = base[facility] || { picName: '', waNumber: '' };
    setPicWaDrafts({
      ...base,
      [facility]: {
        ...current,
        [field]: value,
      },
    });
    setPicWaDirty(true);
    setPicWaSaved(false);
  };

  const handleSavePicWaContacts = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: PicWaContactsMap = {};
    for (const fac of facilities) {
      const entry = effectivePicWaContacts[fac];
      if (!entry) continue;
      const picName = entry.picName.trim();
      const waNumber = normalizeWhatsAppNumber(entry.waNumber);
      if (picName || waNumber) {
        cleaned[fac] = { picName, waNumber };
      }
    }
    onUpdatePicWaContacts(cleaned);
    setPicWaDirty(false);
    setPicWaSaved(true);
    setTimeout(() => setPicWaSaved(false), 2500);
  };

  const handleSaveSpreadsheetConfig = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSpreadsheetDb({
      ...spreadsheetDb,
      sheetUrl: effectiveUrl.trim(),
      sheetName: effectiveSheetName.trim() || 'Sheet Jam Kerja',
    });
    setUrlDraft(null);
    setSheetNameDraft(null);
    setUrlSaved(true);
    setTimeout(() => setUrlSaved(false), 2000);
  };

  const handleFetchGoogleSheet = async () => {
    const targetUrl = effectiveUrl.trim();
    if (!targetUrl) {
      setSyncError('Masukkan URL Google Sheets terlebih dahulu.');
      return;
    }
    setSyncing(true);
    setSyncError(null);
    setSyncPreview(null);
    try {
      const res = await fetch('/api/sheets-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
      });
      if (res.status === 404 || res.status === 405) {
        setSyncError(
          'Mode hosting statis terdeteksi (endpoint server /api tidak aktif). Gunakan integrasi Google Apps Script (GAS / Code.gs) di atas atau fitur Impor File CSV Lokal.'
        );
        return;
      }
      const data = (await res.json()) as {
        csvText?: string;
        resolvedUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.csvText) {
        setSyncError(data.error || 'Gagal menarik data dari Google Sheets.');
        return;
      }
      const parsed = parseImportedCsv(data.csvText);
      setSyncPreview({
        parsed,
        resolvedUrl: data.resolvedUrl || targetUrl,
      });
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Gagal membaca format CSV dari Google Sheets.'
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleApplySheetSync = () => {
    if (!syncPreview) return;
    onSyncSpreadsheetResult(
      syncPreview.parsed,
      replaceEmployeesOnSync,
      effectiveUrl.trim()
    );
    setSyncPreview(null);
    setUrlDraft(null);
    setSheetNameDraft(null);
  };

  const handleJsonRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const txt = typeof reader.result === 'string' ? reader.result : '';
      if (txt) onImportJsonBackup(txt);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleFieldChange = (idx: number, patch: Partial<ShiftCodeConfig>) => {
    onUpdateShiftCodes(
      shiftCodes.map((sc, i) => (i === idx ? { ...sc, ...patch } : sc))
    );
  };

  const handleAddShift = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCode.trim();
    if (!trimmed) return;
    if (
      shiftCodes.some((s) => s.code.toLowerCase() === trimmed.toLowerCase())
    ) {
      return;
    }
    const parsedHours = Math.max(0, Number(newHours) || 0);
    onUpdateShiftCodes([
      ...shiftCodes,
      {
        code: trimmed,
        label: newLabel.trim() || trimmed,
        startTime: parsedHours > 0 ? newStart : '-',
        endTime: parsedHours > 0 ? newEnd : '-',
        hours: parsedHours,
        category: newCategory,
        isWorkDay: parsedHours > 0,
        tone: 'teal',
        description: 'Kode jam kerja kustom',
      },
    ]);
    setNewCode('');
    setNewLabel('');
  };

  const handleAddHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHolidayDate || !newHolidayName.trim()) return;
    const filtered = holidays.filter((h) => h.date !== newHolidayDate);
    onUpdateHolidays(
      [...filtered, { date: newHolidayDate, name: newHolidayName.trim() }].sort(
        (a, b) => a.date.localeCompare(b.date)
      )
    );
    setNewHolidayDate('');
    setNewHolidayName('');
  };

  const handleAddAdminAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminFormMsg(null);
    const uname = newAdminUser.trim().toLowerCase();
    if (!uname || !newAdminName.trim() || newAdminPass.length < 6) {
      setAdminFormMsg(
        'Username, nama lengkap, dan sandi (min. 6 karakter) wajib diisi.'
      );
      return;
    }
    if (adminAccounts.some((a) => a.username.toLowerCase() === uname)) {
      setAdminFormMsg('Username tersebut sudah terdaftar.');
      return;
    }
    const passwordHash = await hashPassword(newAdminPass);
    onUpdateAdminAccounts([
      ...adminAccounts,
      {
        id: `adm-${Date.now()}`,
        username: uname,
        displayName: newAdminName.trim(),
        roleTitle: newAdminRole.trim() || 'PIC Kepegawaian',
        passwordHash,
      },
    ]);
    setNewAdminUser('');
    setNewAdminName('');
    setNewAdminPass('');
    setAdminFormMsg(`Akun PIC/Admin "${uname}" berhasil ditambahkan.`);
  };

  const handleSaveNewPassword = async (accountId: string) => {
    if (pwChangeValue.length < 6) {
      setAdminFormMsg('Kata sandi baru minimal 6 karakter.');
      return;
    }
    const passwordHash = await hashPassword(pwChangeValue);
    onUpdateAdminAccounts(
      adminAccounts.map((a) =>
        a.id === accountId ? { ...a, passwordHash } : a
      )
    );
    setPwChangeId(null);
    setPwChangeValue('');
    setAdminFormMsg('Kata sandi akun berhasil diperbarui.');
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit max-w-full overflow-x-auto">
        {(
          [
            {
              id: 'database',
              label: 'Database Spreadsheet',
              icon: Database,
            },
            {
              id: 'shifts',
              label: 'Kode Jam Kerja & Libur',
              icon: SlidersHorizontal,
            },
            {
              id: 'access',
              label: 'Akses Admin & PIC',
              icon: ShieldCheck,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = sectionTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSectionTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DATABASE SPREADSHEET */}
      {sectionTab === 'database' && (
        <div className="space-y-5">
          {/* Google Apps Script (GAS / Code.gs) 2-Way Global Spreadsheet Database */}
          <GasDatabasePanel
            spreadsheetDb={spreadsheetDb}
            autoRefreshSeconds={autoRefreshSeconds}
            onUpdateSpreadsheetDb={onUpdateSpreadsheetDb}
            onSaveGlobalGasConfig={onSaveGlobalGasConfig}
            onGetDatabasePayload={onGetDatabasePayload}
            onApplyGasPullData={onApplyGasPullData}
            onRecordGasVersion={onRecordGasVersion}
            onToast={onToast}
          />

          {/* Google Sheets Read-Only CSV Sync Card */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Pengaturan Database Spreadsheet (Google Sheets)
                </h2>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Hubungkan tautan Google Sheets master pegawai / sheet jam kerja (pastikan akses berbagi{' '}
                  <strong className="text-slate-700">
                    &ldquo;Siapa saja yang memiliki link dapat melihat&rdquo;
                  </strong>{' '}
                  atau publikasi CSV). Data yang ditarik dapat langsung disinkronkan ke periode{' '}
                  <strong className="text-slate-800">
                    {INDONESIAN_MONTHS[month - 1]} {year}
                  </strong>
                  .
                </p>
              </div>
              {effectiveUrl && (
                <a
                  href={effectiveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka Spreadsheet</span>
                </a>
              )}
            </div>

            <form
              onSubmit={handleSaveSpreadsheetConfig}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-4">
                  <label className="block font-medium text-slate-700 mb-1">
                    Nama Database / Sheet Acuan
                  </label>
                  <input
                    type="text"
                    value={effectiveSheetName}
                    onChange={(e) => setSheetNameDraft(e.target.value)}
                    placeholder="Contoh: KALENDER PEGAWAI 2026 - Jam Kerja"
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div className="md:col-span-8">
                  <label className="block font-medium text-slate-700 mb-1">
                    URL Google Sheets (Link Share atau Published CSV)
                  </label>
                  <div className="relative">
                    <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="url"
                      value={effectiveUrl}
                      onChange={(e) => setUrlDraft(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/..."
                      className="w-full h-9 pl-9 pr-3 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-[11px] text-slate-500">
                  {spreadsheetDb.lastSyncedAt ? (
                    <span>
                      Sinkronisasi terakhir:{' '}
                      <strong className="text-slate-700">
                        {new Date(spreadsheetDb.lastSyncedAt).toLocaleString(
                          'id-ID'
                        )}
                      </strong>
                      {spreadsheetDb.lastSyncSummary
                        ? ` · ${spreadsheetDb.lastSyncSummary}`
                        : ''}
                    </span>
                  ) : (
                    <span>
                      Belum pernah disinkronkan dari Google Sheets online.
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    {urlSaved ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-teal-700" />
                        <span>Tautan Tersimpan</span>
                      </>
                    ) : (
                      <span>Simpan Konfigurasi</span>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={syncing || !effectiveUrl.trim()}
                    onClick={handleFetchGoogleSheet}
                    className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {syncing
                        ? 'Menarik Data...'
                        : 'Tarik & Sinkronkan Google Sheets'}
                    </span>
                  </button>
                </div>
              </div>
            </form>

            {syncError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                {syncError}
              </div>
            )}

            {syncPreview && (
              <div className="p-4 bg-teal-50/70 border border-teal-200 rounded-lg space-y-2.5 text-xs">
                <div className="font-semibold text-teal-900">
                  Data Google Sheets berhasil dibaca dan siap diterapkan
                </div>
                <div className="font-mono tabular-nums text-teal-800">
                  {syncPreview.parsed.employees.length} pegawai terbaca ·{' '}
                  {syncPreview.parsed.filledCellsCount.toLocaleString('id-ID')}{' '}
                  sel jadwal terisi
                  {syncPreview.parsed.detectedMonthLabel
                    ? ` · Header: ${syncPreview.parsed.detectedMonthLabel}`
                    : ''}
                </div>
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceEmployeesOnSync}
                    onChange={(e) =>
                      setReplaceEmployeesOnSync(e.target.checked)
                    }
                    className="accent-teal-700"
                  />
                  <span>
                    Perbarui daftar master pegawai sesuai isi Google Sheets
                  </span>
                </label>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleApplySheetSync}
                    className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
                  >
                    Terapkan ke {INDONESIAN_MONTHS[month - 1]} {year}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSyncPreview(null)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Local CSV & Full JSON Database Backup / Restore */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-slate-900 font-display text-sm font-semibold">
                  <FileSpreadsheet className="w-4 h-4 text-teal-700" />
                  <span>Impor Spreadsheet CSV Lokal</span>
                </div>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Unggah file CSV yang diunduh dari Excel atau Google Sheets untuk memperbarui daftar pegawai dan jadwal bulan aktif.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCsvImport}
                className="mt-4 w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Unggah File CSV</span>
              </button>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-slate-900 font-display text-sm font-semibold">
                  <Database className="w-4 h-4 text-teal-700" />
                  <span>Cadangan Database Lengkap (JSON)</span>
                </div>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Ekspor atau pulihkan seluruh database (pegawai, jadwal semua bulan, permohonan cuti, jatah cuti, &amp; pengaturan) antar perangkat admin.
                </p>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onExportJsonBackup}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Backup</span>
                </button>
                <input
                  ref={jsonInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleJsonRestoreFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => jsonInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Pulihkan</span>
                </button>
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Reset Data Awal Spreadsheet
                </h2>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Kembalikan seluruh data aplikasi ke kondisi awal 157 pegawai dari spreadsheet master PKM Kepulauan Seribu Selatan dan sinkronkan ke database Google Sheets.
                </p>
              </div>
              <div className="mt-4">
                {!confirmAppReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmAppReset(true)}
                    className="w-full py-2 px-3 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors"
                  >
                    Kembalikan Data Awal
                  </button>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-rose-800 font-medium">
                      Yakin reset data ke kondisi awal?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onResetAllAppData();
                          setConfirmAppReset(false);
                        }}
                        className="flex-1 py-1.5 text-xs font-medium text-white bg-rose-600 rounded-lg hover:bg-rose-700"
                      >
                        Ya, Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAppReset(false)}
                        className="flex-1 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: KODE JAM KERJA & LIBUR NASIONAL */}
      {sectionTab === 'shifts' && (
        <div className="space-y-5">
          {/* Master Shift Codes Table */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Master Kode Jam Kerja ({shiftCodes.length} Kode)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Perubahan jam masuk, pulang, durasi, dan warna blok langsung berlaku pada Sheet Jam Kerja dan Cetak PDF.
                </p>
              </div>
              <button
                type="button"
                onClick={onResetShiftCodes}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset 17 Kode Bawaan</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[880px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="px-4 py-2.5 w-28">Kode</th>
                    <th className="px-3 py-2.5">Keterangan / Nama Shift</th>
                    <th className="px-3 py-2.5 w-32">Kategori</th>
                    <th className="px-3 py-2.5 w-24">Masuk</th>
                    <th className="px-3 py-2.5 w-24">Pulang</th>
                    <th className="px-3 py-2.5 w-20 text-right">Jam</th>
                    <th className="px-3 py-2.5 w-24 text-center">Hari Kerja</th>
                    <th className="px-3 py-2.5 w-32">Warna Sel</th>
                    <th className="px-3 py-2.5 w-12" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {shiftCodes.map((sc, idx) => {
                    const toneStyle = TONE_STYLES[sc.tone];
                    return (
                      <tr key={sc.code} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2">
                          <span
                            className={`inline-block px-2 py-1 rounded border font-mono text-[11px] font-semibold whitespace-nowrap ${toneStyle.cell}`}
                          >
                            {sc.code}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            value={sc.label}
                            onChange={(e) =>
                              handleFieldChange(idx, { label: e.target.value })
                            }
                            className="w-full h-8 px-2 text-xs text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-teal-700 focus:bg-white rounded focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <select
                            value={sc.category}
                            onChange={(e) =>
                              handleFieldChange(idx, {
                                category: e.target.value as ShiftCategory,
                              })
                            }
                            className="h-8 px-2 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-teal-700"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            value={sc.startTime}
                            onChange={(e) =>
                              handleFieldChange(idx, {
                                startTime: e.target.value,
                              })
                            }
                            className="w-20 h-8 px-2 font-mono tabular-nums text-xs border border-slate-200 rounded focus:outline-none focus:border-teal-700"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            value={sc.endTime}
                            onChange={(e) =>
                              handleFieldChange(idx, {
                                endTime: e.target.value,
                              })
                            }
                            className="w-20 h-8 px-2 font-mono tabular-nums text-xs border border-slate-200 rounded focus:outline-none focus:border-teal-700"
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            max="24"
                            value={sc.hours}
                            onChange={(e) =>
                              handleFieldChange(idx, {
                                hours: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-16 h-8 px-2 text-right font-mono tabular-nums text-xs border border-slate-200 rounded focus:outline-none focus:border-teal-700"
                          />
                        </td>
                        <td className="px-3 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={sc.isWorkDay}
                            onChange={(e) =>
                              handleFieldChange(idx, {
                                isWorkDay: e.target.checked,
                              })
                            }
                            aria-label={`Hitung ${sc.code} sebagai hari kerja efektif`}
                            className="w-4 h-4 accent-teal-700 rounded cursor-pointer"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <select
                            value={sc.tone}
                            onChange={(e) =>
                              handleFieldChange(idx, {
                                tone: e.target.value as ShiftColorTone,
                              })
                            }
                            className="h-8 px-2 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-teal-700"
                          >
                            {TONES.map((t) => (
                              <option key={t.value} value={t.value}>
                                {t.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateShiftCodes(
                                shiftCodes.filter((_, i) => i !== idx)
                              )
                            }
                            aria-label={`Hapus kode ${sc.code}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <form
              onSubmit={handleAddShift}
              className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-end gap-2.5 text-xs"
            >
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Kode Baru
                </label>
                <input
                  type="text"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder="Misal: DL"
                  className="h-8 w-24 px-2.5 font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
              <div className="flex-1 min-w-[160px]">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Keterangan
                </label>
                <input
                  type="text"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Misal: Dinas Luar"
                  className="h-8 w-full px-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Masuk
                </label>
                <input
                  type="text"
                  value={newStart}
                  onChange={(e) => setNewStart(e.target.value)}
                  className="h-8 w-20 px-2 font-mono bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Pulang
                </label>
                <input
                  type="text"
                  value={newEnd}
                  onChange={(e) => setNewEnd(e.target.value)}
                  className="h-8 w-20 px-2 font-mono bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Jam
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={newHours}
                  onChange={(e) => setNewHours(e.target.value)}
                  className="h-8 w-16 px-2 font-mono bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Kategori
                </label>
                <select
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as ShiftCategory)
                  }
                  className="h-8 px-2 bg-white border border-slate-200 rounded-lg"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1 h-8 px-3 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Kode</span>
              </button>
            </form>
          </section>

          {/* National Holidays */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Daftar Hari Libur Nasional &amp; Tanggal Merah
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tanggal merah otomatis berwarna merah blok (OFF) dan dilewati saat pengajuan cuti pegawai.
              </p>
            </div>

            <form
              onSubmit={handleAddHoliday}
              className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2 text-xs"
            >
              <input
                type="date"
                required
                value={newHolidayDate}
                onChange={(e) => setNewHolidayDate(e.target.value)}
                className="h-8 px-2.5 font-mono bg-white border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                required
                value={newHolidayName}
                onChange={(e) => setNewHolidayName(e.target.value)}
                placeholder="Nama hari libur / cuti bersama"
                className="h-8 flex-1 min-w-[200px] px-2.5 bg-white border border-slate-200 rounded-lg"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 h-8 px-3 font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah</span>
              </button>
            </form>

            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 text-xs">
              {holidays.map((h) => (
                <div
                  key={h.date}
                  className="px-5 py-2 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono tabular-nums text-red-700 font-medium shrink-0">
                      {h.date}
                    </span>
                    <span className="text-slate-700 truncate">{h.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateHolidays(
                        holidays.filter((x) => x.date !== h.date)
                      )
                    }
                    aria-label={`Hapus libur ${h.name}`}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: AKSES ADMIN & PIC (RAHASIAA) */}
      {sectionTab === 'access' && (
        <div className="space-y-5">
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Cara Akses Login Rahasia Admin / PIC / Pimpinan
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Tombol login disembunyikan sepenuhnya dari tampilan pegawai. Gunakan salah satu cara rahasia berikut untuk membuka dialog login Admin/PIC:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="font-semibold text-slate-900">
                  1. Pintasan Keyboard
                </div>
                <div className="mt-1 font-mono text-teal-800 font-medium">
                  Ctrl + Shift + A
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  (atau Cmd + Shift + A di Mac)
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="font-semibold text-slate-900">
                  2. Klik Rahasia Footer
                </div>
                <div className="mt-1 text-slate-700">
                  Klik cepat 3× pada teks footer sidebar
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  &ldquo;Dinas Kesehatan Provinsi DKI Jakarta&rdquo;
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="font-semibold text-slate-900">
                  3. Tautan Khusus Admin
                </div>
                <div className="mt-1 font-mono text-teal-800 font-medium">
                  ?portal=admin
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Tambahkan di akhir alamat URL aplikasi
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Daftar Akun PIC / Pimpinan / Admin ({adminAccounts.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Kelola akun validator cuti dan admin pengelola jadwal. Kata sandi tersimpan dalam bentuk hash SHA-256.
              </p>
            </div>

            {adminFormMsg && (
              <div className="mx-5 mt-4 p-3 bg-teal-50 border border-teal-200 rounded-lg text-xs text-teal-900 font-medium">
                {adminFormMsg}
              </div>
            )}

            <div className="divide-y divide-slate-100 text-xs">
              {adminAccounts.map((acc) => {
                const isSelf = currentAdmin?.id === acc.id;
                return (
                  <div
                    key={acc.id}
                    className="px-5 py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-medium text-slate-900">
                        {acc.displayName}{' '}
                        {isSelf && (
                          <span className="text-teal-700 font-normal">
                            (Sedang Login)
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Username:{' '}
                        <span className="font-mono text-slate-800">
                          {acc.username}
                        </span>{' '}
                        · {acc.roleTitle}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {pwChangeId === acc.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="password"
                            value={pwChangeValue}
                            onChange={(e) => setPwChangeValue(e.target.value)}
                            placeholder="Sandi baru (min 6)"
                            className="h-8 w-36 px-2.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveNewPassword(acc.id)}
                            className="h-8 px-2.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPwChangeId(null);
                              setPwChangeValue('');
                            }}
                            className="h-8 px-2 text-xs text-slate-500 hover:text-slate-900"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setPwChangeId(acc.id);
                              setPwChangeValue('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                            <span>Ubah Sandi</span>
                          </button>
                          {adminAccounts.length > 1 && !isSelf && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateAdminAccounts(
                                  adminAccounts.filter((a) => a.id !== acc.id)
                                )
                              }
                              aria-label={`Hapus akun ${acc.username}`}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add New PIC/Admin Form */}
            <form
              onSubmit={handleAddAdminAccount}
              className="px-5 py-4 bg-slate-50 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end text-xs"
            >
              <div className="lg:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Username Baru
                </label>
                <input
                  type="text"
                  required
                  value={newAdminUser}
                  onChange={(e) => setNewAdminUser(e.target.value)}
                  placeholder="pic_pari"
                  className="w-full h-8 px-2.5 font-mono bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div className="lg:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Nama Lengkap Validator
                </label>
                <input
                  type="text"
                  required
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Nama Pejabat / PIC"
                  className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div className="lg:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Jabatan / Peran
                </label>
                <input
                  type="text"
                  value={newAdminRole}
                  onChange={(e) => setNewAdminRole(e.target.value)}
                  placeholder="PIC / Koordinator Unit"
                  className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Kata Sandi
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newAdminPass}
                  onChange={(e) => setNewAdminPass(e.target.value)}
                  placeholder="Min. 6 karakter"
                  className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div className="lg:col-span-2">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1 h-8 px-3 font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah PIC</span>
                </button>
              </div>
            </form>
          </section>

          {/* Kontak WhatsApp PIC per Tempat Tugas */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <form onSubmit={handleSavePicWaContacts}>
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <MessageCircle className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                  <div>
                    <h2 className="font-display text-sm font-semibold text-slate-900">
                      Kontak WhatsApp PIC per Tempat Tugas ({facilities.length} Unit)
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Nomor WhatsApp PIC di masing-masing unit akan menjadi tujuan otomatis saat pegawai mengirim notifikasi permohonan cuti melalui WhatsApp. Tersimpan global di database GAS.
                    </p>
                  </div>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
                >
                  {picWaSaved ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Tersimpan ke Database</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>Simpan Kontak WA PIC</span>
                    </>
                  )}
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[680px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                      <th className="px-5 py-2.5">Tempat Tugas / Unit</th>
                      <th className="px-3 py-2.5 w-60">Nama PIC Unit</th>
                      <th className="px-3 py-2.5 w-56">No. WhatsApp PIC (08... / 628...)</th>
                      <th className="px-4 py-2.5 w-44">Format Tujuan WA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {facilities.map((fac) => {
                      const entry = effectivePicWaContacts[fac] || {
                        picName: '',
                        waNumber: '',
                      };
                      const formattedPreview = formatWhatsAppDisplay(
                        entry.waNumber
                      );
                      return (
                        <tr key={fac} className="hover:bg-slate-50/70">
                          <td className="px-5 py-2.5">
                            <div className="font-semibold text-slate-900">
                              {getShortFacilityName(fac)}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {fac}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              type="text"
                              value={entry.picName}
                              onChange={(e) =>
                                handleEditPicWaField(
                                  fac,
                                  'picName',
                                  e.target.value
                                )
                              }
                              placeholder="Contoh: Ibu Siti (PIC Kepegawaian)"
                              className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              type="tel"
                              value={entry.waNumber}
                              onChange={(e) =>
                                handleEditPicWaField(
                                  fac,
                                  'waNumber',
                                  e.target.value
                                )
                              }
                              placeholder="0812xxxxxxxx"
                              className="w-full h-8 px-2.5 font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                            />
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px]">
                            {formattedPreview ? (
                              <span className="text-emerald-700 font-medium">
                                {formattedPreview}
                              </span>
                            ) : (
                              <span className="text-slate-400">
                                Belum diatur
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
