'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Lock } from 'lucide-react';
import {
  ActiveTab,
  AdminAccount,
  Employee,
  FieldReport,
  FilterState,
  HolidayItem,
  LeaveQuotaMap,
  LeaveRequest,
  LeaveSettings,
  PicWaContactsMap,
  ReportPeriodMode,
  ScheduleStore,
  ShiftCodeConfig,
  SpreadsheetDbConfig,
} from '@/lib/types';
import {
  DEFAULT_HOLIDAYS,
  DEFAULT_JADWAL_GROUPS,
  DEFAULT_SHIFT_CODES,
  FIELD_REPORT_SHIFT_CODES,
  generateEmployeeMonthSchedule,
  generateMonthScheduleForEmployees,
  getCurrentPeriod,
  getDaysInMonth,
  getMonthKey,
  INDONESIAN_MONTHS,
  normalizeScheduleStore,
  PJLP_DEFAULT_SHIFT_CODES,
  sortJadwalGroups,
} from '@/lib/schedule-defaults';
import {
  exportFieldReportsToCsv,
  exportLeaveRecapToCsv,
  exportMonthToCsv,
  exportRecapToCsv,
  ImportedCsvResult,
  triggerCsvDownload,
} from '@/lib/csv';
import {
  computeRequestedLeaveDates,
  DEFAULT_LEAVE_SETTINGS,
  isLeaveCode,
} from '@/lib/leave-utils';
import { computeWorkReport, exportWorkReportToCsv } from '@/lib/report-utils';
import {
  getDefaultAdminAccounts,
  mergeAdminAccountsWithDefaults,
} from '@/lib/auth-utils';
import { resolveLeaveRequestPic } from '@/lib/whatsapp-utils';
import {
  canAccountAccessAdminMenus,
  canAccountEditSchedule,
  canAccountManageUsers,
  canAccountValidateAnyLeave,
  canAccountValidateFieldReports,
  canAccountValidateUnit,
  canAccountViewFieldReportPhotos,
  getCoordinatorDefaultJadwalGroup,
  getDefaultPicWaContacts,
  isCoordinatorRole,
  isRestrictedPustuPic,
  mergePicWaContactsWithDefaults,
  normalizeAdminAccount,
  normalizeEmployeeRecord,
  normalizeLeaveRequestStatus,
} from '@/lib/validation-units';
import {
  callGasEndpoint,
  callLocalServerDb,
  loadGlobalGasConfig,
  saveGlobalGasConfigToServer,
} from '@/lib/gas-client';
import Sidebar from './Sidebar';
import TopHeader from './TopHeader';
import MobileFloatingNav from './MobileFloatingNav';
import FilterBar from './FilterBar';
import ScheduleGrid from './ScheduleGrid';
import LeaveCalendarView from './LeaveCalendarView';
import LeaveRequestView from './LeaveRequestView';
import FieldReportView from './FieldReportView';
import LeaveRecapView from './LeaveRecapView';
import ReportsView from './ReportsView';
import RecapView from './RecapView';
import EmployeeDirectoryView from './EmployeeDirectoryView';
import ShiftSettingsView from './ShiftSettingsView';
import {
  GasDatabasePayload,
  GasPullResponseData,
} from './GasDatabasePanel';
import ImportModal from './ImportModal';
import PdfExportModal from './PdfExportModal';
import AdminLoginModal from './AdminLoginModal';
import { PdfDeliveryMode, PdfReportType } from '@/lib/pdf-export';

const DEFAULT_SPREADSHEET_DB: SpreadsheetDbConfig = {
  sheetUrl: '',
  sheetName: 'Jam Kerja',
  lastSyncedAt: undefined,
  lastSyncSummary: '',
  gasWebAppUrl: '',
  gasApiToken: '',
};

function createDefaultFilters(): FilterState {
  const { year, month } = getCurrentPeriod();
  return {
    year,
    month,
    tempatTugas: '',
    jadwalJamKerja: '',
    statusKepegawaian: '',
    jabatan: '',
    shiftCodeFilter: '',
    shiftCodeDay: 'all',
    search: '',
  };
}

const ADMIN_ONLY_TABS: ReadonlySet<ActiveTab> = new Set([
  'leave-recap',
  'reports',
  'recap',
  'employees',
  'settings',
]);

interface WorkspaceAppProps {
  initialEmployees: Employee[];
}

export default function WorkspaceApp({ initialEmployees }: WorkspaceAppProps) {
  const [rawActiveTab, setActiveTab] = React.useState<ActiveTab>('sheet');
  const [reportMode, setReportMode] =
    React.useState<ReportPeriodMode>('monthly');
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [importModalOpen, setImportModalOpen] = React.useState(false);
  const [pdfModalOpen, setPdfModalOpen] = React.useState(false);
  const [pdfReportType, setPdfReportType] =
    React.useState<PdfReportType>('schedule');
  const [adminLoginOpen, setAdminLoginOpen] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);

  const [employees, setEmployees] = React.useState<Employee[]>(() =>
    initialEmployees.map((e) => normalizeEmployeeRecord(e))
  );
  const [shiftCodes, setShiftCodes] =
    React.useState<ShiftCodeConfig[]>(DEFAULT_SHIFT_CODES);
  const [holidays, setHolidays] =
    React.useState<HolidayItem[]>(DEFAULT_HOLIDAYS);
  const [spreadsheetDb, setSpreadsheetDb] = React.useState<SpreadsheetDbConfig>(
    DEFAULT_SPREADSHEET_DB
  );
  const [leaveQuotas, setLeaveQuotas] = React.useState<LeaveQuotaMap>({});
  const [leaveSettings, setLeaveSettings] = React.useState<LeaveSettings>(
    DEFAULT_LEAVE_SETTINGS
  );
  const [leaveRequests, setLeaveRequests] = React.useState<LeaveRequest[]>([]);
  const [fieldReports, setFieldReports] = React.useState<FieldReport[]>([]);
  const [picWaContacts, setPicWaContacts] = React.useState<PicWaContactsMap>(
    () => getDefaultPicWaContacts()
  );
  const [adminAccounts, setAdminAccounts] = React.useState<AdminAccount[]>([]);
  const [currentAdmin, setCurrentAdmin] = React.useState<AdminAccount | null>(
    null
  );
  const [schedules, setSchedules] = React.useState<ScheduleStore>(() => {
    const normalizedInit = initialEmployees.map((e) =>
      normalizeEmployeeRecord(e)
    );
    const { year, month } = getCurrentPeriod();
    return {
      [getMonthKey(year, month)]: generateMonthScheduleForEmployees(
        normalizedInit,
        year,
        month,
        DEFAULT_HOLIDAYS
      ),
    };
  });
  const [hydrated, setHydrated] = React.useState(false);
  const [autoRefreshSeconds, setAutoRefreshSeconds] = React.useState(2);
  const [filters, setFilters] = React.useState<FilterState>(() =>
    createDefaultFilters()
  );
  const [pendingScheduleEdits, setPendingScheduleEdits] = React.useState(0);
  const [savingSchedule, setSavingSchedule] = React.useState(false);
  const [syncingDrivePhotos, setSyncingDrivePhotos] = React.useState(false);
  const [persistedMonthKeys, setPersistedMonthKeys] = React.useState<string[]>(
    []
  );

  const activeAdmin = React.useMemo(() => {
    if (!currentAdmin) return null;
    const latest = adminAccounts.find((a) => a.id === currentAdmin.id);
    return normalizeAdminAccount(latest || currentAdmin);
  }, [currentAdmin, adminAccounts]);

  const isAdmin = activeAdmin !== null;
  const isCoordinator = isCoordinatorRole(activeAdmin);
  const hasFullAdminMenus = canAccountAccessAdminMenus(activeAdmin);
  const canValidateLeave = canAccountValidateAnyLeave(activeAdmin);
  const canValidateFieldReports = canAccountValidateFieldReports(activeAdmin);
  const canViewFieldReportPhotos = canAccountViewFieldReportPhotos(activeAdmin);
  const isPustuPicRestricted = isRestrictedPustuPic(activeAdmin);
  const canEditSchedule = canAccountEditSchedule(activeAdmin);
  const canManageUsers = canAccountManageUsers(activeAdmin);
  const activeTab: ActiveTab =
    (rawActiveTab === 'settings' && !canManageUsers) ||
    (ADMIN_ONLY_TABS.has(rawActiveTab) && !hasFullAdminMenus)
      ? 'sheet'
      : rawActiveTab;

  // Synchronization refs (in-memory only — zero localStorage/sessionStorage)
  const defaultAdminsRef = React.useRef<AdminAccount[]>([]);
  const lastDbVersionRef = React.useRef<string>('');
  const isPushingRef = React.useRef<boolean>(false);
  const inFlightPushRef = React.useRef<boolean>(false);
  const pendingPushRef = React.useRef<boolean>(false);
  const pushTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasUnsavedScheduleRef = React.useRef<boolean>(false);
  const savedSchedulesSnapshotRef = React.useRef<ScheduleStore | null>(null);
  const rawSchedulesRef = React.useRef<ScheduleStore>(schedules);
  const openedFromPortalRef = React.useRef<boolean>(false);
  const portalTargetTabRef = React.useRef<ActiveTab | null>(null);

  React.useEffect(() => {
    rawSchedulesRef.current = schedules;
  }, [schedules]);

  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = React.useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const applyRemoteGasData = React.useCallback(
    (
      pulled: GasPullResponseData,
      meta?: {
        spreadsheetName?: string;
        summary?: string;
        version?: string;
        recordSyncMeta?: boolean;
      }
    ) => {
      if (meta?.version) {
        lastDbVersionRef.current = meta.version;
      }
      const hasEmp =
        Array.isArray(pulled.employees) && pulled.employees.length > 0;
      const normalizedSchedules = normalizeScheduleStore(pulled.schedules);
      const savedKeys = Object.keys(normalizedSchedules).sort();
      const hasSchedules = savedKeys.length > 0;
      const normalizedRequests: LeaveRequest[] = Array.isArray(
        pulled.leaveRequests
      )
        ? pulled.leaveRequests.map((lr) => ({
            ...lr,
            status: normalizeLeaveRequestStatus(lr.status),
          }))
        : [];
      const hasRequests = normalizedRequests.length > 0;
      const pulledFieldReports: FieldReport[] = Array.isArray(
        pulled.fieldReports
      )
        ? pulled.fieldReports
        : [];
      const hasFieldReports = pulledFieldReports.length > 0;

      if (hasEmp) {
        setEmployees(
          (pulled.employees as Employee[]).map((e) =>
            normalizeEmployeeRecord(e)
          )
        );
      }
      if (hasSchedules) {
        setPersistedMonthKeys(savedKeys);
      }
      if (
        hasSchedules &&
        (!hasUnsavedScheduleRef.current || Boolean(meta?.recordSyncMeta))
      ) {
        setSchedules(normalizedSchedules);
        if (meta?.recordSyncMeta && hasUnsavedScheduleRef.current) {
          hasUnsavedScheduleRef.current = false;
          savedSchedulesSnapshotRef.current = null;
          setPendingScheduleEdits(0);
        }
      }
      if (
        Array.isArray(pulled.leaveRequests) &&
        (hasRequests || hasEmp || hasSchedules)
      ) {
        setLeaveRequests(normalizedRequests);
      }
      if (
        Array.isArray(pulled.fieldReports) &&
        (hasFieldReports || hasEmp || hasSchedules)
      ) {
        setFieldReports(pulledFieldReports);
      }
      if (Array.isArray(pulled.shiftCodes) && pulled.shiftCodes.length > 0) {
        // Ensure PJLP & Field Report (DLAW/DLAK/DLP/SAKIT) shift codes exist even on older DBs
        const existingCodes = new Set(
          pulled.shiftCodes.map((s) => s.code.trim().toLowerCase())
        );
        const missingRequired = [
          ...PJLP_DEFAULT_SHIFT_CODES,
          ...FIELD_REPORT_SHIFT_CODES,
        ].filter((p) => !existingCodes.has(p.code.trim().toLowerCase()));
        setShiftCodes(
          missingRequired.length > 0
            ? [...pulled.shiftCodes, ...missingRequired]
            : pulled.shiftCodes
        );
      }
      if (Array.isArray(pulled.holidays)) {
        setHolidays(pulled.holidays);
      }
      if (pulled.leaveQuotas && typeof pulled.leaveQuotas === 'object') {
        setLeaveQuotas(pulled.leaveQuotas);
      }
      if (pulled.leaveSettings && typeof pulled.leaveSettings === 'object') {
        setLeaveSettings((prev) => ({
          ...prev,
          ...(pulled.leaveSettings as Partial<LeaveSettings>),
        }));
      }
      if (pulled.picWaContacts && typeof pulled.picWaContacts === 'object') {
        setPicWaContacts(mergePicWaContactsWithDefaults(pulled.picWaContacts));
      }
      if (
        Array.isArray(pulled.adminAccounts) &&
        pulled.adminAccounts.length > 0
      ) {
        setAdminAccounts(
          mergeAdminAccountsWithDefaults(
            pulled.adminAccounts,
            defaultAdminsRef.current
          )
        );
      }

      if (meta?.recordSyncMeta) {
        setSpreadsheetDb((prev) => ({
          ...prev,
          gasSpreadsheetName: meta.spreadsheetName || prev.gasSpreadsheetName,
          gasLastSyncedAt: new Date().toISOString(),
          gasLastSyncSummary: meta.summary || prev.gasLastSyncSummary,
        }));
      } else if (meta?.spreadsheetName) {
        setSpreadsheetDb((prev) =>
          prev.gasSpreadsheetName === meta.spreadsheetName
            ? prev
            : { ...prev, gasSpreadsheetName: meta.spreadsheetName }
        );
      }
    },
    []
  );

  // Load default admin accounts, global GAS config (shared across all browsers),
  // initial database pull from GAS (or built-in server DB fallback), and secret URL trigger once on mount
  React.useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      try {
        const [defaults, globalConfig] = await Promise.all([
          getDefaultAdminAccounts(),
          loadGlobalGasConfig(),
        ]);
        if (!active) return;

        defaultAdminsRef.current = defaults;
        setAdminAccounts(defaults);
        setAutoRefreshSeconds(globalConfig.autoRefreshSeconds || 2);

        let loadedFromRemote = false;

        if (globalConfig.gasWebAppUrl) {
          setSpreadsheetDb((prev) => ({
            ...prev,
            gasWebAppUrl: globalConfig.gasWebAppUrl,
          }));

          // Immediately pull latest global database state from GAS
          try {
            const res = await callGasEndpoint({
              webAppUrl: globalConfig.gasWebAppUrl,
              action: 'pullAll',
            });
            if (active && res && res.data && typeof res.data === 'object') {
              applyRemoteGasData(res.data as GasPullResponseData, {
                spreadsheetName:
                  typeof res.spreadsheetName === 'string'
                    ? res.spreadsheetName
                    : undefined,
                version:
                  typeof res.version === 'string' ? res.version : undefined,
              });
              loadedFromRemote = true;
            }
          } catch {
            // Fall through to server DB if GAS is temporarily unreachable
          }
        }

        // Pull from built-in global server DB (/api/local-db) if GAS is not configured or unreachable
        if (!loadedFromRemote) {
          try {
            const localRes = await callLocalServerDb('pullAll');
            if (
              active &&
              localRes &&
              localRes.ok &&
              localRes.data &&
              typeof localRes.data === 'object'
            ) {
              applyRemoteGasData(localRes.data as GasPullResponseData, {
                version:
                  typeof localRes.version === 'string'
                    ? localRes.version
                    : undefined,
              });
            }
          } catch {
            // Continue gracefully with initial roster
          }
        }

        // Check discreet URL portal trigger (?portal=admin or #admin, with optional &tab=field-report)
        const url = new URL(window.location.href);
        const wantsPortal =
          url.searchParams.get('portal') === 'admin' ||
          url.hash === '#admin';
        const requestedTab = url.searchParams.get('tab');
        if (wantsPortal) {
          openedFromPortalRef.current = true;
          if (requestedTab === 'field-report') {
            portalTargetTabRef.current = 'field-report';
          }
          url.searchParams.delete('portal');
          url.searchParams.delete('tab');
          if (url.hash === '#admin') url.hash = '';
          window.history.replaceState({}, '', url.pathname + url.search);
          setAdminLoginOpen(true);
        }
      } catch {
        const defaults = await getDefaultAdminAccounts();
        if (active) {
          defaultAdminsRef.current = defaults;
          setAdminAccounts(defaults);
        }
      } finally {
        if (active) setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, [applyRemoteGasData]);

  // Secret keyboard shortcut: Ctrl + Shift + A (or Cmd + Shift + A) opens Admin/PIC Login
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === 'a'
      ) {
        e.preventDefault();
        if (!isAdmin) {
          setAdminLoginOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAdmin]);

  // Cleanup pending debounce timer on unmount
  React.useEffect(() => {
    return () => {
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const monthKey = getMonthKey(filters.year, filters.month);

  // Authoritative overlay: ensure every validated/approved leave request (CT / IZIN)
  // AND every approved field report (DLAW / DLAK / DLP / SAKIT) is ALWAYS reflected
  // on the schedule & calendar across all browsers, even if DB_JADWAL lags.
  const effectiveSchedules = React.useMemo<ScheduleStore>(() => {
    const approvedLeaves = leaveRequests.filter(
      (r) => normalizeLeaveRequestStatus(r.status) === 'approved'
    );
    const approvedReports = fieldReports.filter((r) => r.status === 'approved');
    if (approvedLeaves.length === 0 && approvedReports.length === 0) {
      return schedules;
    }

    const nextStore: ScheduleStore = { ...schedules };
    const clonedMonths = new Set<string>();

    const ensureClonedMonth = (y: number, m: number): string => {
      const mKey = getMonthKey(y, m);
      if (!clonedMonths.has(mKey)) {
        const baseMonth =
          nextStore[mKey] ||
          generateMonthScheduleForEmployees(employees, y, m, holidays);
        nextStore[mKey] = { ...baseMonth };
        clonedMonths.add(mKey);
      }
      return mKey;
    };

    for (const req of approvedLeaves) {
      const dates =
        Array.isArray(req.dates) && req.dates.length > 0
          ? req.dates
          : computeRequestedLeaveDates(req.startDate, req.endDate, holidays, true)
              .dates;

      for (const d of dates) {
        const mKey = ensureClonedMonth(d.year, d.month);
        const monthMap = nextStore[mKey];
        const empRow = { ...(monthMap[req.employeeId] || {}) };
        empRow[d.day] = req.leaveCode;
        monthMap[req.employeeId] = empRow;
      }
    }

    for (const rep of approvedReports) {
      const parts = (rep.activityDate || '').split('-').map(Number);
      if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) continue;
      const [y, m, d] = parts;
      const mKey = ensureClonedMonth(y, m);
      const monthMap = nextStore[mKey];
      const empRow = { ...(monthMap[rep.employeeId] || {}) };
      empRow[d] = rep.reportType;
      monthMap[rep.employeeId] = empRow;
    }

    return nextStore;
  }, [schedules, leaveRequests, fieldReports, employees, holidays]);

  // Automatically apply default schedule rules (Sabtu/Minggu/Libur Nasional = OFF,
  // Rajal: Sen=Rajal S, Sel-Kam=Rajal N, Jum=Rajal J; Manajemen: Sen-Kam=Normal, Jum=Normal J)
  // for any month that has not yet been manually modified, with approved leaves & field reports overlaid.
  const currentMonthSchedule = React.useMemo(() => {
    if (effectiveSchedules[monthKey]) {
      return effectiveSchedules[monthKey];
    }
    return generateMonthScheduleForEmployees(
      employees,
      filters.year,
      filters.month,
      holidays
    );
  }, [effectiveSchedules, monthKey, employees, filters.year, filters.month, holidays]);

  // Keep latest state snapshot in ref for race-free write-through sync to GAS
  const latestStateRef = React.useRef({
    employees,
    schedules: effectiveSchedules,
    monthKey,
    currentMonthSchedule,
    leaveRequests,
    fieldReports,
    shiftCodes,
    holidays,
    leaveQuotas,
    leaveSettings,
    picWaContacts,
    adminAccounts,
    spreadsheetDb,
  });

  React.useEffect(() => {
    latestStateRef.current = {
      employees,
      schedules: effectiveSchedules,
      monthKey,
      currentMonthSchedule,
      leaveRequests,
      fieldReports,
      shiftCodes,
      holidays,
      leaveQuotas,
      leaveSettings,
      picWaContacts,
      adminAccounts,
      spreadsheetDb,
    };
  }, [
    employees,
    effectiveSchedules,
    monthKey,
    currentMonthSchedule,
    leaveRequests,
    fieldReports,
    shiftCodes,
    holidays,
    leaveQuotas,
    leaveSettings,
    picWaContacts,
    adminAccounts,
    spreadsheetDb,
  ]);

  const flushGasPush = React.useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    if (inFlightPushRef.current) {
      pendingPushRef.current = true;
      return { ok: true };
    }
    inFlightPushRef.current = true;
    isPushingRef.current = true;
    let lastError: string | undefined;
    let anySucceeded = false;

    try {
      let shouldContinue = true;
      while (shouldContinue) {
        shouldContinue = false;
        const snap = latestStateRef.current;
        const webAppUrl = (snap.spreadsheetDb.gasWebAppUrl || '').trim();

        const payload: GasDatabasePayload = {
          employees: snap.employees,
          schedules: {
            ...snap.schedules,
            [snap.monthKey]: snap.currentMonthSchedule,
          },
          leaveRequests: snap.leaveRequests,
          fieldReports: snap.fieldReports,
          shiftCodes: snap.shiftCodes,
          holidays: snap.holidays,
          leaveQuotas: snap.leaveQuotas,
          leaveSettings: snap.leaveSettings,
          picWaContacts: snap.picWaContacts,
          adminAccounts: snap.adminAccounts,
        };

        if (!webAppUrl) {
          // Persist globally via built-in Next.js server database (/api/local-db)
          const localRes = await callLocalServerDb('pushAll', payload);
          if (localRes && localRes.ok) {
            if (typeof localRes.version === 'string' && localRes.version) {
              lastDbVersionRef.current = localRes.version;
            }
            anySucceeded = true;
            lastError = undefined;
          } else {
            lastError =
              (localRes && typeof localRes.error === 'string'
                ? localRes.error
                : undefined) ||
              'URL Database GAS belum diatur. Hubungkan Google Apps Script di menu Pengaturan & Database.';
          }
          if (pendingPushRef.current) {
            pendingPushRef.current = false;
            shouldContinue = true;
          }
          continue;
        }

        let pushedThisCycle = false;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const res = await callGasEndpoint({
              webAppUrl,
              token: (snap.spreadsheetDb.gasApiToken || '').trim(),
              action: 'pushAll',
              payload,
            });
            if (typeof res.version === 'string' && res.version) {
              lastDbVersionRef.current = res.version;
            }
            setSpreadsheetDb((prev) => ({
              ...prev,
              gasSpreadsheetName:
                typeof res.spreadsheetName === 'string'
                  ? res.spreadsheetName
                  : prev.gasSpreadsheetName,
              gasLastSyncedAt: new Date().toISOString(),
              gasLastSyncSummary: 'Sinkronisasi otomatis ke GAS berhasil',
            }));
            // Also mirror silently to server DB when available
            void callLocalServerDb('pushAll', payload);
            pushedThisCycle = true;
            anySucceeded = true;
            lastError = undefined;
            break;
          } catch (err) {
            lastError =
              err instanceof Error
                ? err.message
                : 'Gagal menyimpan ke Google Apps Script';
            if (attempt === 0) {
              await new Promise((r) => setTimeout(r, 900));
            }
          }
        }

        if (!pushedThisCycle && !pendingPushRef.current) {
          break;
        }

        if (pendingPushRef.current) {
          pendingPushRef.current = false;
          shouldContinue = true;
        }
      }
    } finally {
      inFlightPushRef.current = false;
      isPushingRef.current = false;
    }

    return { ok: anySucceeded && !lastError, error: lastError };
  }, []);

  const scheduleGasPush = React.useCallback(
    (immediate = false) => {
      isPushingRef.current = true;
      if (inFlightPushRef.current) {
        pendingPushRef.current = true;
        return;
      }
      if (pushTimerRef.current) {
        clearTimeout(pushTimerRef.current);
      }
      pushTimerRef.current = setTimeout(
        () => {
          pushTimerRef.current = null;
          void flushGasPush();
        },
        immediate ? 60 : 450
      );
    },
    [flushGasPush]
  );

  // Automatic 2-second auto-refresh & synchronization loop (GAS or built-in server DB -> App)
  const activeGasUrl = (spreadsheetDb.gasWebAppUrl || '').trim();
  const activeGasToken = (spreadsheetDb.gasApiToken || '').trim();

  React.useEffect(() => {
    if (!hydrated) return;

    let cancelled = false;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    const intervalMs = Math.max(2000, (autoRefreshSeconds || 2) * 1000);

    const runPoll = async () => {
      if (cancelled) return;
      if (!document.hidden && !isPushingRef.current) {
        try {
          if (activeGasUrl) {
            const res = await callGasEndpoint({
              webAppUrl: activeGasUrl,
              token: activeGasToken,
              action: 'pullIfChanged',
              payload: { lastVersion: lastDbVersionRef.current },
            });
            if (!cancelled && !isPushingRef.current && res) {
              const incomingVer =
                typeof res.version === 'string' ? res.version : undefined;
              if (res.changed === true && res.data && typeof res.data === 'object') {
                applyRemoteGasData(res.data as GasPullResponseData, {
                  spreadsheetName:
                    typeof res.spreadsheetName === 'string'
                      ? res.spreadsheetName
                      : undefined,
                  version: incomingVer,
                });
              } else if (incomingVer) {
                lastDbVersionRef.current = incomingVer;
              }
            }
          } else {
            const localRes = await callLocalServerDb('pullIfChanged', {
              lastVersion: lastDbVersionRef.current,
            });
            if (!cancelled && !isPushingRef.current && localRes && localRes.ok) {
              const incomingVer =
                typeof localRes.version === 'string'
                  ? localRes.version
                  : undefined;
              if (
                localRes.changed === true &&
                localRes.data &&
                typeof localRes.data === 'object'
              ) {
                applyRemoteGasData(localRes.data as GasPullResponseData, {
                  version: incomingVer,
                });
              } else if (incomingVer) {
                lastDbVersionRef.current = incomingVer;
              }
            }
          }
        } catch {
          // Silently ignore transient polling failures
        }
      }
      if (!cancelled) {
        pollTimer = setTimeout(() => {
          void runPoll();
        }, intervalMs);
      }
    };

    pollTimer = setTimeout(() => {
      void runPoll();
    }, intervalMs);

    const handleVisibilityChange = () => {
      if (!document.hidden && !cancelled) {
        if (pollTimer) clearTimeout(pollTimer);
        void runPoll();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);

    return () => {
      cancelled = true;
      if (pollTimer) clearTimeout(pollTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
    };
  }, [
    hydrated,
    activeGasUrl,
    activeGasToken,
    autoRefreshSeconds,
    applyRemoteGasData,
  ]);

  // Count total leave/permission days (CT & IZIN) this month across all employees for sidebar indicator
  const leaveCountThisMonth = React.useMemo(() => {
    const days = getDaysInMonth(filters.year, filters.month);
    let total = 0;
    for (const emp of employees) {
      const row = currentMonthSchedule[emp.id];
      if (!row) continue;
      for (let d = 1; d <= days; d++) {
        const code = (row[d] || '').trim().toUpperCase();
        if (isLeaveCode(row[d]) || code === 'IZIN') total++;
      }
    }
    return total;
  }, [employees, currentMonthSchedule, filters.year, filters.month]);

  const pendingLeaveCount = React.useMemo(() => {
    if (!canValidateLeave) return 0;
    const pending = leaveRequests.filter(
      (r) => normalizeLeaveRequestStatus(r.status) === 'pending'
    );
    if (!activeAdmin || activeAdmin.role !== 'pic') {
      return pending.length;
    }
    const empMap = new Map(employees.map((e) => [e.id, e]));
    return pending.filter((r) => {
      const pic = resolveLeaveRequestPic(
        r,
        empMap.get(r.employeeId),
        picWaContacts,
        adminAccounts
      );
      return canAccountValidateUnit(activeAdmin, pic.unit);
    }).length;
  }, [
    canValidateLeave,
    leaveRequests,
    activeAdmin,
    employees,
    picWaContacts,
    adminAccounts,
  ]);

  const pendingFieldReportCount = React.useMemo(() => {
    if (!canValidateLeave) return 0;
    return fieldReports.filter((r) => r.status === 'pending').length;
  }, [canValidateLeave, fieldReports]);

  // Distinct filter options derived from live employee roster + canonical schedule groups (incl. PJLP)
  const { facilities, jadwalGroups, statuses, jabatans } = React.useMemo(() => {
    const facSet = new Set<string>();
    const grpSet = new Set<string>(DEFAULT_JADWAL_GROUPS);
    const stSet = new Set<string>();
    const jabSet = new Set<string>();
    for (const e of employees) {
      if (e.tempatTugas) facSet.add(e.tempatTugas);
      if (e.jadwalJamKerja) grpSet.add(e.jadwalJamKerja.trim());
      if (e.statusKepegawaian) stSet.add(e.statusKepegawaian);
      if (e.jabatan) jabSet.add(e.jabatan);
    }
    return {
      facilities: Array.from(facSet).sort(),
      jadwalGroups: sortJadwalGroups(grpSet),
      statuses: Array.from(stSet),
      jabatans: Array.from(jabSet).sort(),
    };
  }, [employees]);

  // Filtered employees
  const filteredEmployees = React.useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const daysInMonth = getDaysInMonth(filters.year, filters.month);

    return employees.filter((emp) => {
      if (filters.tempatTugas && emp.tempatTugas !== filters.tempatTugas) {
        return false;
      }
      if (
        filters.jadwalJamKerja &&
        emp.jadwalJamKerja !== filters.jadwalJamKerja
      ) {
        return false;
      }
      if (
        filters.statusKepegawaian &&
        emp.statusKepegawaian !== filters.statusKepegawaian
      ) {
        return false;
      }
      if (filters.jabatan && emp.jabatan !== filters.jabatan) {
        return false;
      }
      if (q) {
        const hay = `${emp.nama} ${emp.nip} ${emp.jabatan} ${emp.tempatTugas}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (
        filters.shiftCodeFilter &&
        activeTab !== 'employees' &&
        activeTab !== 'leave-request' &&
        activeTab !== 'field-report' &&
        activeTab !== 'reports'
      ) {
        const row = currentMonthSchedule[emp.id] || {};
        if (filters.shiftCodeDay !== 'all') {
          const val = row[filters.shiftCodeDay] || '';
          if (filters.shiftCodeFilter === '__EMPTY__') {
            if (val !== '') return false;
          } else if (val !== filters.shiftCodeFilter) {
            return false;
          }
        } else {
          if (filters.shiftCodeFilter === '__EMPTY__') {
            let hasEmpty = false;
            for (let d = 1; d <= daysInMonth; d++) {
              if (!row[d]) {
                hasEmpty = true;
                break;
              }
            }
            if (!hasEmpty) return false;
          } else {
            let matched = false;
            for (let d = 1; d <= daysInMonth; d++) {
              if (row[d] === filters.shiftCodeFilter) {
                matched = true;
                break;
              }
            }
            if (!matched) return false;
          }
        }
      }

      return true;
    });
  }, [employees, filters, currentMonthSchedule, activeTab]);

  const handlePatchFilters = React.useCallback((patch: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetFilters = React.useCallback(() => {
    setFilters((prev) => ({
      ...createDefaultFilters(),
      year: prev.year,
      month: prev.month,
    }));
  }, []);

  const handleSelectTab = React.useCallback(
    (tab: ActiveTab) => {
      if (!hasFullAdminMenus && ADMIN_ONLY_TABS.has(tab)) {
        return;
      }
      if (tab === 'settings' && !canManageUsers) {
        return;
      }
      setActiveTab(tab);
    },
    [hasFullAdminMenus, canManageUsers]
  );

  const handleAdminLoginSuccess = React.useCallback(
    (account: AdminAccount) => {
      const normalized = normalizeAdminAccount(account);
      setCurrentAdmin(normalized);

      if (normalized.role === 'coordinator') {
        openedFromPortalRef.current = false;
        portalTargetTabRef.current = null;
        setActiveTab('sheet');
        const defaultGroup = getCoordinatorDefaultJadwalGroup(normalized);
        if (defaultGroup) {
          setFilters((prev) => ({ ...prev, jadwalJamKerja: defaultGroup }));
          showToast(
            `Masuk sebagai ${normalized.displayName} — Menampilkan jadwal ${defaultGroup} (Mode Edit Jadwal).`
          );
          return;
        }
      } else if (openedFromPortalRef.current) {
        const targetTab = portalTargetTabRef.current;
        openedFromPortalRef.current = false;
        portalTargetTabRef.current = null;
        if (targetTab === 'field-report') {
          setActiveTab('field-report');
        } else if (canAccountValidateAnyLeave(normalized)) {
          setActiveTab('leave-request');
        }
      }

      showToast(
        `Masuk sebagai ${normalized.displayName} (${normalized.roleTitle}).`
      );
    },
    [showToast]
  );

  const handleLogoutAdmin = React.useCallback(() => {
    const wasCoordinator = isCoordinatorRole(activeAdmin);
    setCurrentAdmin(null);
    setActiveTab((prev) => (ADMIN_ONLY_TABS.has(prev) ? 'sheet' : prev));
    if (wasCoordinator) {
      setFilters((prev) => ({ ...prev, jadwalJamKerja: '' }));
    }
    showToast(
      wasCoordinator
        ? 'Keluar dari mode PIC Koordinator.'
        : 'Keluar dari mode Admin/PIC.'
    );
  }, [activeAdmin, showToast]);

  const markScheduleDraftEdit = React.useCallback(() => {
    if (!hasUnsavedScheduleRef.current) {
      savedSchedulesSnapshotRef.current = rawSchedulesRef.current;
      hasUnsavedScheduleRef.current = true;
    }
    setPendingScheduleEdits((c) => c + 1);
  }, []);

  const handleSetCell = React.useCallback(
    (employeeId: string, day: number, code: string) => {
      if (!canEditSchedule) return;
      markScheduleDraftEdit();
      setSchedules((prev) => {
        const existingMonth =
          prev[monthKey] ||
          generateMonthScheduleForEmployees(
            employees,
            filters.year,
            filters.month,
            holidays
          );
        const existingEmp = { ...(existingMonth[employeeId] || {}) };
        if (code === '') {
          delete existingEmp[day];
        } else {
          existingEmp[day] = code;
        }
        return {
          ...prev,
          [monthKey]: {
            ...existingMonth,
            [employeeId]: existingEmp,
          },
        };
      });
    },
    [
      canEditSchedule,
      markScheduleDraftEdit,
      monthKey,
      employees,
      filters.year,
      filters.month,
      holidays,
    ]
  );

  const handleAutoFillFiltered = React.useCallback(() => {
    if (!canEditSchedule) return;
    markScheduleDraftEdit();
    const holidayDates = new Set(holidays.map((h) => h.date));
    setSchedules((prev) => {
      const baseMonth =
        prev[monthKey] ||
        generateMonthScheduleForEmployees(
          employees,
          filters.year,
          filters.month,
          holidays
        );
      const nextMonth = { ...baseMonth };
      for (const emp of filteredEmployees) {
        nextMonth[emp.id] = generateEmployeeMonthSchedule(
          emp,
          filters.year,
          filters.month,
          holidayDates
        );
      }
      return { ...prev, [monthKey]: nextMonth };
    });
    showToast(
      `Pola jadwal otomatis diterapkan untuk ${filteredEmployees.length} pegawai. Klik "Simpan Jadwal" untuk menyimpan ke database.`
    );
  }, [
    canEditSchedule,
    markScheduleDraftEdit,
    holidays,
    monthKey,
    employees,
    filteredEmployees,
    filters.year,
    filters.month,
    showToast,
  ]);

  const handleAutoFillRow = React.useCallback(
    (emp: Employee) => {
      if (!canEditSchedule) return;
      markScheduleDraftEdit();
      const holidayDates = new Set(holidays.map((h) => h.date));
      setSchedules((prev) => {
        const baseMonth =
          prev[monthKey] ||
          generateMonthScheduleForEmployees(
            employees,
            filters.year,
            filters.month,
            holidays
          );
        return {
          ...prev,
          [monthKey]: {
            ...baseMonth,
            [emp.id]: generateEmployeeMonthSchedule(
              emp,
              filters.year,
              filters.month,
              holidayDates
            ),
          },
        };
      });
      showToast(
        `Pola otomatis diterapkan untuk ${emp.nama}. Klik "Simpan Jadwal" untuk menyimpan.`
      );
    },
    [
      canEditSchedule,
      markScheduleDraftEdit,
      holidays,
      monthKey,
      employees,
      filters.year,
      filters.month,
      showToast,
    ]
  );

  const handleClearRow = React.useCallback(
    (emp: Employee) => {
      if (!canEditSchedule) return;
      markScheduleDraftEdit();
      setSchedules((prev) => {
        const baseMonth =
          prev[monthKey] ||
          generateMonthScheduleForEmployees(
            employees,
            filters.year,
            filters.month,
            holidays
          );
        const nextMonth = { ...baseMonth };
        nextMonth[emp.id] = {};
        return { ...prev, [monthKey]: nextMonth };
      });
      showToast(
        `Jadwal ${emp.nama} dikosongkan. Klik "Simpan Jadwal" untuk menyimpan.`
      );
    },
    [
      canEditSchedule,
      markScheduleDraftEdit,
      monthKey,
      employees,
      filters.year,
      filters.month,
      holidays,
      showToast,
    ]
  );

  const handleCopyPreviousMonth = React.useCallback(() => {
    if (!canEditSchedule) return;
    markScheduleDraftEdit();
    const prevMonth = filters.month === 1 ? 12 : filters.month - 1;
    const prevYear = filters.month === 1 ? filters.year - 1 : filters.year;
    const prevKey = getMonthKey(prevYear, prevMonth);
    const source =
      effectiveSchedules[prevKey] ||
      generateMonthScheduleForEmployees(employees, prevYear, prevMonth, holidays);

    const daysInTarget = getDaysInMonth(filters.year, filters.month);
    setSchedules((prev) => {
      const baseMonth =
        prev[monthKey] ||
        generateMonthScheduleForEmployees(
          employees,
          filters.year,
          filters.month,
          holidays
        );
      const nextMonth = { ...baseMonth };
      for (const emp of filteredEmployees) {
        const srcRow = source[emp.id];
        if (!srcRow) continue;
        const copied: Record<number, string> = {};
        for (let d = 1; d <= daysInTarget; d++) {
          if (srcRow[d]) copied[d] = srcRow[d];
        }
        nextMonth[emp.id] = copied;
      }
      return { ...prev, [monthKey]: nextMonth };
    });
    showToast(
      `Jadwal disalin dari ${INDONESIAN_MONTHS[prevMonth - 1]} ${prevYear}. Klik "Simpan Jadwal" untuk menyimpan.`
    );
  }, [
    canEditSchedule,
    markScheduleDraftEdit,
    filters.month,
    filters.year,
    effectiveSchedules,
    employees,
    holidays,
    monthKey,
    filteredEmployees,
    showToast,
  ]);

  const handleClearFiltered = React.useCallback(() => {
    if (!canEditSchedule) return;
    markScheduleDraftEdit();
    setSchedules((prev) => {
      const baseMonth =
        prev[monthKey] ||
        generateMonthScheduleForEmployees(
          employees,
          filters.year,
          filters.month,
          holidays
        );
      const nextMonth = { ...baseMonth };
      for (const emp of filteredEmployees) {
        nextMonth[emp.id] = {};
      }
      return { ...prev, [monthKey]: nextMonth };
    });
    showToast(
      `Jadwal dikosongkan untuk ${filteredEmployees.length} pegawai. Klik "Simpan Jadwal" untuk menyimpan.`
    );
  }, [
    canEditSchedule,
    markScheduleDraftEdit,
    monthKey,
    employees,
    holidays,
    filteredEmployees,
    filters.month,
    filters.year,
    showToast,
  ]);

  const handleSaveScheduleChanges = React.useCallback(async () => {
    if (!canEditSchedule) return;
    setSavingSchedule(true);
    isPushingRef.current = true;
    try {
      if (pushTimerRef.current) {
        clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
      while (inFlightPushRef.current) {
        await new Promise((r) => setTimeout(r, 150));
      }

      // Ensure the active month schedule is explicitly materialized & saved
      const monthSnapshot = { ...currentMonthSchedule };
      const nextRawStore: ScheduleStore = {
        ...rawSchedulesRef.current,
        [monthKey]: monthSnapshot,
      };
      const nextEffStore: ScheduleStore = {
        ...effectiveSchedules,
        [monthKey]: monthSnapshot,
      };
      setSchedules(nextRawStore);
      latestStateRef.current = {
        ...latestStateRef.current,
        schedules: nextEffStore,
        monthKey,
        currentMonthSchedule: monthSnapshot,
      };

      const webAppUrl = (spreadsheetDb.gasWebAppUrl || '').trim();
      const monthLabel = `${INDONESIAN_MONTHS[filters.month - 1]} ${filters.year}`;

      if (webAppUrl) {
        let savedViaGas = false;
        try {
          const res = await callGasEndpoint({
            webAppUrl,
            token: (spreadsheetDb.gasApiToken || '').trim(),
            action: 'saveMonthSchedule',
            payload: {
              monthKey,
              monthSchedule: monthSnapshot,
              employees: latestStateRef.current.employees,
            },
          });
          if (typeof res.version === 'string' && res.version) {
            lastDbVersionRef.current = res.version;
          }
          if (Array.isArray(res.savedMonths)) {
            setPersistedMonthKeys(
              (res.savedMonths as string[]).map(String).sort()
            );
          } else {
            setPersistedMonthKeys((prev) =>
              Array.from(new Set([...prev, monthKey])).sort()
            );
          }
          setSpreadsheetDb((prev) => ({
            ...prev,
            gasSpreadsheetName:
              typeof res.spreadsheetName === 'string'
                ? res.spreadsheetName
                : prev.gasSpreadsheetName,
            gasLastSyncedAt: new Date().toISOString(),
            gasLastSyncSummary: `Jadwal ${monthLabel} tersimpan di DB_JADWAL`,
          }));
          // Mirror silently to server DB
          void callLocalServerDb('saveMonthSchedule', {
            monthKey,
            monthSchedule: monthSnapshot,
            employees: latestStateRef.current.employees,
          });
          savedViaGas = true;
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          // Backward-compatible fallback for older Code.gs deployments without saveMonthSchedule
          if (msg.toLowerCase().includes('action post tidak dikenal')) {
            isPushingRef.current = false;
            const fallbackRes = await flushGasPush();
            isPushingRef.current = true;
            if (fallbackRes.ok) {
              setPersistedMonthKeys((prev) =>
                Array.from(new Set([...prev, monthKey])).sort()
              );
              savedViaGas = true;
            } else {
              showToast(
                `Gagal menyimpan settingan jadwal ke database GAS: ${fallbackRes.error || 'Periksa koneksi.'}`
              );
              return;
            }
          } else {
            showToast(
              `Gagal menyimpan settingan jadwal ke database GAS: ${msg || 'Periksa koneksi.'}`
            );
            return;
          }
        }
        if (!savedViaGas) return;
      } else {
        // Persist per-month directly to global server database (/api/local-db -> data/sijaga-db.json)
        const localRes = await callLocalServerDb('saveMonthSchedule', {
          monthKey,
          monthSchedule: monthSnapshot,
          employees: latestStateRef.current.employees,
        });
        if (!localRes || !localRes.ok) {
          showToast(
            `Gagal menyimpan jadwal ${monthLabel}: ${
              (localRes && typeof localRes.error === 'string'
                ? localRes.error
                : undefined) ||
              'Atur URL Google Apps Script (GAS) di Pengaturan & Database agar penyimpanan aktif permanen.'
            }`
          );
          return;
        }
        if (typeof localRes.version === 'string' && localRes.version) {
          lastDbVersionRef.current = localRes.version;
        }
        if (Array.isArray(localRes.savedMonths)) {
          setPersistedMonthKeys(
            (localRes.savedMonths as string[]).map(String).sort()
          );
        } else {
          setPersistedMonthKeys((prev) =>
            Array.from(new Set([...prev, monthKey])).sort()
          );
        }
      }

      hasUnsavedScheduleRef.current = false;
      savedSchedulesSnapshotRef.current = null;
      setPendingScheduleEdits(0);
      showToast(
        `Settingan jadwal ${monthLabel} berhasil disimpan ke database & disinkronkan ke semua browser.`
      );
    } finally {
      isPushingRef.current = false;
      setSavingSchedule(false);
    }
  }, [
    canEditSchedule,
    effectiveSchedules,
    monthKey,
    currentMonthSchedule,
    spreadsheetDb.gasWebAppUrl,
    spreadsheetDb.gasApiToken,
    flushGasPush,
    filters.month,
    filters.year,
    showToast,
  ]);

  const handleDiscardScheduleChanges = React.useCallback(() => {
    if (savedSchedulesSnapshotRef.current) {
      setSchedules(savedSchedulesSnapshotRef.current);
    }
    hasUnsavedScheduleRef.current = false;
    savedSchedulesSnapshotRef.current = null;
    setPendingScheduleEdits(0);
    showToast('Perubahan jadwal yang belum disimpan dibatalkan.');
  }, [showToast]);

  const handleUpdateHolidays = React.useCallback(
    (nextHolidays: HolidayItem[]) => {
      if (!canManageUsers) return;
      const prevSet = new Set(holidays.map((h) => h.date));
      const added = nextHolidays.filter((h) => !prevSet.has(h.date));
      setHolidays(nextHolidays);

      if (added.length > 0) {
        setSchedules((prev) => {
          const updated = { ...prev };
          for (const h of added) {
            const [yStr, mStr, dStr] = h.date.split('-');
            const mKey = `${yStr}-${mStr}`;
            const dayNum = Number(dStr);
            if (!updated[mKey] || !dayNum) continue;
            const nextMonth = { ...updated[mKey] };
            for (const empId of Object.keys(nextMonth)) {
              nextMonth[empId] = { ...nextMonth[empId], [dayNum]: 'OFF' };
            }
            updated[mKey] = nextMonth;
          }
          return updated;
        });
        showToast('Hari libur nasional ditambahkan dan diset otomatis OFF.');
      } else if (nextHolidays.length < holidays.length) {
        showToast('Hari libur nasional dihapus dari database.');
      }
      scheduleGasPush(true);
    },
    [canManageUsers, holidays, scheduleGasPush, showToast]
  );

  const handleAssignLeave = React.useCallback(
    (employeeId: string, day: number) => {
      if (!canEditSchedule || isCoordinator) return;
      const prev = rawSchedulesRef.current;
      const existingMonth =
        prev[monthKey] ||
        generateMonthScheduleForEmployees(
          employees,
          filters.year,
          filters.month,
          holidays
        );
      const nextMonth = {
        ...existingMonth,
        [employeeId]: {
          ...(existingMonth[employeeId] || {}),
          [day]: 'CT',
        },
      };
      const nextSchedules: ScheduleStore = {
        ...prev,
        [monthKey]: nextMonth,
      };
      setSchedules(nextSchedules);
      latestStateRef.current = {
        ...latestStateRef.current,
        schedules: {
          ...effectiveSchedules,
          [monthKey]: {
            ...currentMonthSchedule,
            [employeeId]: {
              ...(currentMonthSchedule[employeeId] || {}),
              [day]: 'CT',
            },
          },
        },
        currentMonthSchedule: {
          ...currentMonthSchedule,
          [employeeId]: {
            ...(currentMonthSchedule[employeeId] || {}),
            [day]: 'CT',
          },
        },
      };
      void flushGasPush();
      const emp = employees.find((e) => e.id === employeeId);
      showToast(
        `${emp ? emp.nama : 'Pegawai'} ditetapkan Cuti (CT) pada ${day} ${INDONESIAN_MONTHS[filters.month - 1]} ${filters.year}.`
      );
    },
    [
      canEditSchedule,
      isCoordinator,
      monthKey,
      employees,
      filters.year,
      filters.month,
      holidays,
      effectiveSchedules,
      currentMonthSchedule,
      flushGasPush,
      showToast,
    ]
  );

  const handleCancelLeave = React.useCallback(
    (emp: Employee, day: number) => {
      if (!canEditSchedule || isCoordinator) return;
      const holidayDates = new Set(holidays.map((h) => h.date));
      const defaultRow = generateEmployeeMonthSchedule(
        emp,
        filters.year,
        filters.month,
        holidayDates
      );
      const restoredCode = defaultRow[day] || '';
      const prev = rawSchedulesRef.current;
      const existingMonth =
        prev[monthKey] ||
        generateMonthScheduleForEmployees(
          employees,
          filters.year,
          filters.month,
          holidays
        );
      const nextEmpRow = { ...(existingMonth[emp.id] || {}) };
      if (restoredCode) {
        nextEmpRow[day] = restoredCode;
      } else {
        delete nextEmpRow[day];
      }
      const nextMonth = {
        ...existingMonth,
        [emp.id]: nextEmpRow,
      };
      setSchedules({
        ...prev,
        [monthKey]: nextMonth,
      });

      const nextEffRow = { ...(currentMonthSchedule[emp.id] || {}) };
      if (restoredCode) {
        nextEffRow[day] = restoredCode;
      } else {
        delete nextEffRow[day];
      }
      const nextEffMonth = {
        ...currentMonthSchedule,
        [emp.id]: nextEffRow,
      };
      latestStateRef.current = {
        ...latestStateRef.current,
        schedules: {
          ...effectiveSchedules,
          [monthKey]: nextEffMonth,
        },
        currentMonthSchedule: nextEffMonth,
      };
      void flushGasPush();
      showToast(
        `Cuti ${emp.nama} tgl ${day} dibatalkan (dikembalikan ke ${restoredCode || 'kosong'}).`
      );
    },
    [
      canEditSchedule,
      isCoordinator,
      holidays,
      filters.year,
      filters.month,
      monthKey,
      employees,
      currentMonthSchedule,
      effectiveSchedules,
      flushGasPush,
      showToast,
    ]
  );

  // Employee Leave Request Submission (Open without login -> Always pushes directly to Global GAS!)
  const handleSubmitLeaveRequest = React.useCallback(
    (payload: Omit<LeaveRequest, 'id' | 'status' | 'createdAt'>) => {
      const newReq: LeaveRequest = {
        ...payload,
        id: `lr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      setLeaveRequests((prev) => [newReq, ...prev]);

      const webAppUrl = (spreadsheetDb.gasWebAppUrl || '').trim();
      if (webAppUrl) {
        isPushingRef.current = true;
        callGasEndpoint({
          webAppUrl,
          token: (spreadsheetDb.gasApiToken || '').trim(),
          action: 'submitLeaveRequest',
          payload: newReq,
        })
          .then((res) => {
            if (typeof res.version === 'string' && res.version) {
              lastDbVersionRef.current = res.version;
            }
            void callLocalServerDb('submitLeaveRequest', newReq);
          })
          .catch(() => {
            showToast(
              'Permohonan cuti tampil sementara, namun gagal mengirim ke Google Sheets. Periksa koneksi internet.'
            );
          })
          .finally(() => {
            isPushingRef.current = false;
          });
      } else {
        isPushingRef.current = true;
        callLocalServerDb('submitLeaveRequest', newReq)
          .then((res) => {
            if (res && typeof res.version === 'string' && res.version) {
              lastDbVersionRef.current = res.version;
            }
          })
          .finally(() => {
            isPushingRef.current = false;
          });
      }

      showToast(
        `Permohonan ${payload.leaveCode} untuk ${payload.employeeName} (${payload.dates.length} hari) terkirim menunggu validasi PIC/Pimpinan.`
      );
    },
    [spreadsheetDb.gasWebAppUrl, spreadsheetDb.gasApiToken, showToast]
  );

  // Admin / PIC Approves Leave Request -> Auto-writes CT / IZIN across all affected months & syncs immediately to GAS
  const handleApproveLeaveRequest = React.useCallback(
    (requestId: string, note: string) => {
      if (!activeAdmin) return;
      const target = leaveRequests.find((r) => r.id === requestId);
      if (!target) return;

      const targetEmp = employees.find((e) => e.id === target.employeeId);
      const reqPic = resolveLeaveRequestPic(
        target,
        targetEmp,
        picWaContacts,
        adminAccounts
      );
      if (!canAccountValidateUnit(activeAdmin, reqPic.unit)) {
        showToast(
          `Validasi cuti unit ${reqPic.unit} hanya dapat dilakukan oleh PIC ${reqPic.unit} (${reqPic.picName}) atau Admin Utama.`
        );
        return;
      }

      const reqDates =
        Array.isArray(target.dates) && target.dates.length > 0
          ? target.dates
          : computeRequestedLeaveDates(
              target.startDate,
              target.endDate,
              holidays,
              true
            ).dates;

      const nextRawStore: ScheduleStore = { ...rawSchedulesRef.current };
      const nextEffStore: ScheduleStore = { ...effectiveSchedules };
      for (const d of reqDates) {
        const mKey = getMonthKey(d.year, d.month);
        const baseRawMonth =
          nextRawStore[mKey] ||
          generateMonthScheduleForEmployees(employees, d.year, d.month, holidays);
        nextRawStore[mKey] = {
          ...baseRawMonth,
          [target.employeeId]: {
            ...(baseRawMonth[target.employeeId] || {}),
            [d.day]: target.leaveCode,
          },
        };

        const baseEffMonth =
          nextEffStore[mKey] ||
          generateMonthScheduleForEmployees(employees, d.year, d.month, holidays);
        nextEffStore[mKey] = {
          ...baseEffMonth,
          [target.employeeId]: {
            ...(baseEffMonth[target.employeeId] || {}),
            [d.day]: target.leaveCode,
          },
        };
      }

      const nextLeaveRequests: LeaveRequest[] = leaveRequests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              dates: reqDates,
              status: 'approved',
              validatedBy: activeAdmin.displayName,
              validatedRole: activeAdmin.roleTitle,
              validatedAt: new Date().toISOString(),
              validatorNote: note.trim() || undefined,
            }
          : r
      );

      setSchedules(nextRawStore);
      setLeaveRequests(nextLeaveRequests);
      const affectedMonths = Array.from(
        new Set(reqDates.map((d) => getMonthKey(d.year, d.month)))
      );
      if (affectedMonths.length > 0) {
        setPersistedMonthKeys((prev) =>
          Array.from(new Set([...prev, ...affectedMonths])).sort()
        );
      }

      latestStateRef.current = {
        ...latestStateRef.current,
        schedules: nextEffStore,
        currentMonthSchedule: nextEffStore[monthKey] || currentMonthSchedule,
        leaveRequests: nextLeaveRequests,
      };

      void flushGasPush().then((res) => {
        if (!res.ok) {
          showToast(
            `Cuti disetujui lokal, tetapi gagal sinkron ke GAS: ${res.error || 'Periksa koneksi.'}`
          );
        }
      });

      const firstDate = reqDates[0];
      const periodInfo = firstDate
        ? `${INDONESIAN_MONTHS[firstDate.month - 1]} ${firstDate.year}`
        : '';
      const hasEmpWa = Boolean((target.contactPhone || '').trim());
      showToast(
        `Permohonan ${target.employeeName} disetujui. ${reqDates.length} hari otomatis masuk Kalender Cuti (${periodInfo})${
          hasEmpWa ? ' & notifikasi WA dibuka ke pegawai.' : ' & disinkronkan ke semua browser.'
        }`
      );
    },
    [
      activeAdmin,
      leaveRequests,
      employees,
      picWaContacts,
      adminAccounts,
      holidays,
      effectiveSchedules,
      monthKey,
      currentMonthSchedule,
      flushGasPush,
      showToast,
    ]
  );

  // Admin / PIC Rejects Leave Request
  const handleRejectLeaveRequest = React.useCallback(
    (requestId: string, note: string) => {
      if (!activeAdmin) return;
      const target = leaveRequests.find((r) => r.id === requestId);
      if (!target) return;

      const targetEmp = employees.find((e) => e.id === target.employeeId);
      const reqPic = resolveLeaveRequestPic(
        target,
        targetEmp,
        picWaContacts,
        adminAccounts
      );
      if (!canAccountValidateUnit(activeAdmin, reqPic.unit)) {
        showToast(
          `Validasi cuti unit ${reqPic.unit} hanya dapat dilakukan oleh PIC ${reqPic.unit} (${reqPic.picName}) atau Admin Utama.`
        );
        return;
      }

      const nextLeaveRequests: LeaveRequest[] = leaveRequests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'rejected',
              validatedBy: activeAdmin.displayName,
              validatedRole: activeAdmin.roleTitle,
              validatedAt: new Date().toISOString(),
              validatorNote: note.trim() || 'Ditolak oleh PIC/Pimpinan',
            }
          : r
      );
      setLeaveRequests(nextLeaveRequests);
      latestStateRef.current = {
        ...latestStateRef.current,
        leaveRequests: nextLeaveRequests,
      };
      void flushGasPush();
      showToast(`Permohonan cuti ${target.employeeName} ditolak.`);
    },
    [
      activeAdmin,
      leaveRequests,
      employees,
      picWaContacts,
      adminAccounts,
      flushGasPush,
      showToast,
    ]
  );

  // Admin / PIC Revokes Approved Leave Request -> Restores default employee schedule for those dates
  const handleRevokeApproval = React.useCallback(
    (requestId: string) => {
      if (!activeAdmin) return;
      const target = leaveRequests.find((r) => r.id === requestId);
      if (!target) return;

      const emp = employees.find((e) => e.id === target.employeeId);
      const reqPic = resolveLeaveRequestPic(
        target,
        emp,
        picWaContacts,
        adminAccounts
      );
      if (!canAccountValidateUnit(activeAdmin, reqPic.unit)) {
        showToast(
          `Pembatalan validasi cuti unit ${reqPic.unit} hanya dapat dilakukan oleh PIC ${reqPic.unit} (${reqPic.picName}) atau Admin Utama.`
        );
        return;
      }

      const reqDates =
        Array.isArray(target.dates) && target.dates.length > 0
          ? target.dates
          : computeRequestedLeaveDates(
              target.startDate,
              target.endDate,
              holidays,
              true
            ).dates;
      const holidayDates = new Set(holidays.map((h) => h.date));

      const nextRawStore: ScheduleStore = { ...rawSchedulesRef.current };
      const nextEffStore: ScheduleStore = { ...effectiveSchedules };
      for (const d of reqDates) {
        const mKey = getMonthKey(d.year, d.month);
        const baseRawMonth =
          nextRawStore[mKey] ||
          generateMonthScheduleForEmployees(employees, d.year, d.month, holidays);
        const nextRawRow = { ...(baseRawMonth[target.employeeId] || {}) };

        const baseEffMonth =
          nextEffStore[mKey] ||
          generateMonthScheduleForEmployees(employees, d.year, d.month, holidays);
        const nextEffRow = { ...(baseEffMonth[target.employeeId] || {}) };

        if (emp) {
          const defaultRow = generateEmployeeMonthSchedule(
            emp,
            d.year,
            d.month,
            holidayDates
          );
          if (defaultRow[d.day]) {
            nextRawRow[d.day] = defaultRow[d.day];
            nextEffRow[d.day] = defaultRow[d.day];
          } else {
            delete nextRawRow[d.day];
            delete nextEffRow[d.day];
          }
        } else {
          delete nextRawRow[d.day];
          delete nextEffRow[d.day];
        }

        nextRawStore[mKey] = {
          ...baseRawMonth,
          [target.employeeId]: nextRawRow,
        };
        nextEffStore[mKey] = {
          ...baseEffMonth,
          [target.employeeId]: nextEffRow,
        };
      }

      const nextLeaveRequests: LeaveRequest[] = leaveRequests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'rejected',
              validatedBy: activeAdmin.displayName,
              validatedRole: activeAdmin.roleTitle,
              validatedAt: new Date().toISOString(),
              validatorNote: 'Persetujuan dibatalkan oleh PIC/Admin',
            }
          : r
      );

      setSchedules(nextRawStore);
      setLeaveRequests(nextLeaveRequests);

      latestStateRef.current = {
        ...latestStateRef.current,
        schedules: nextEffStore,
        currentMonthSchedule: nextEffStore[monthKey] || currentMonthSchedule,
        leaveRequests: nextLeaveRequests,
      };

      void flushGasPush();
      showToast(
        `Persetujuan cuti ${target.employeeName} dibatalkan dan jadwal kerja dikembalikan ke pola bawaan.`
      );
    },
    [
      activeAdmin,
      leaveRequests,
      employees,
      picWaContacts,
      adminAccounts,
      holidays,
      effectiveSchedules,
      monthKey,
      currentMonthSchedule,
      flushGasPush,
      showToast,
    ]
  );

  // Employee Field Report Submission (DLAW / DLAK / DLP / SAKIT with compressed GPS photo)
  const handleSubmitFieldReport = React.useCallback(
    (payload: Omit<FieldReport, 'id' | 'status' | 'createdAt'>) => {
      const newReport: FieldReport = {
        ...payload,
        id: `fr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      setFieldReports((prev) => {
        const next = [newReport, ...prev];
        latestStateRef.current = {
          ...latestStateRef.current,
          fieldReports: next,
        };
        return next;
      });

      const webAppUrl = (spreadsheetDb.gasWebAppUrl || '').trim();
      if (webAppUrl) {
        isPushingRef.current = true;
        callGasEndpoint({
          webAppUrl,
          token: (spreadsheetDb.gasApiToken || '').trim(),
          action: 'submitFieldReport',
          payload: newReport,
        })
          .then((res) => {
            if (typeof res.version === 'string' && res.version) {
              lastDbVersionRef.current = res.version;
            }
            const driveUrl =
              typeof res.photoDriveUrl === 'string' ? res.photoDriveUrl : '';
            const driveFileId =
              typeof res.photoDriveFileId === 'string'
                ? res.photoDriveFileId
                : '';
            const driveError =
              typeof res.driveError === 'string' ? res.driveError : '';
            const enrichedReport: FieldReport =
              driveUrl || driveFileId
                ? {
                    ...newReport,
                    photoDriveUrl: driveUrl || newReport.photoDriveUrl,
                    photoDriveFileId: driveFileId || newReport.photoDriveFileId,
                  }
                : newReport;
            if (driveUrl || driveFileId) {
              setFieldReports((prev) => {
                const next = prev.map((r) =>
                  r.id === newReport.id ? enrichedReport : r
                );
                latestStateRef.current = {
                  ...latestStateRef.current,
                  fieldReports: next,
                };
                return next;
              });
              showToast(
                `Laporan & foto ${payload.employeeName} berhasil tersimpan ke Google Drive.`
              );
            } else if (driveError) {
              showToast(
                `Laporan tersimpan, tetapi foto belum masuk Google Drive: ${driveError}. Jalankan authorizeDriveFolder() di Apps Script lalu Deploy versi baru.`
              );
            }
            void callLocalServerDb('submitFieldReport', enrichedReport);
          })
          .catch(() => {
            // Still mirror to built-in server DB so report is never lost
            void callLocalServerDb('submitFieldReport', newReport);
            showToast(
              'Laporan tersimpan di server lokal, namun sinkronisasi ke Google Sheets gagal. Pastikan skrip GAS terbaru sudah di-deploy.'
            );
          })
          .finally(() => {
            isPushingRef.current = false;
          });
      } else {
        isPushingRef.current = true;
        callLocalServerDb('submitFieldReport', newReport)
          .then((res) => {
            if (res && typeof res.version === 'string' && res.version) {
              lastDbVersionRef.current = res.version;
            }
          })
          .finally(() => {
            isPushingRef.current = false;
          });
      }

      showToast(
        `Laporan ${payload.reportType} untuk ${payload.employeeName} (${payload.activityDate}) berhasil dikirim menunggu persetujuan Admin.`
      );
    },
    [spreadsheetDb.gasWebAppUrl, spreadsheetDb.gasApiToken, showToast]
  );

  // One-click sync of existing Lapor photos to Google Drive folder 13W8gUOKqksqWi5nWJA654g2Z4JAlUBDp
  const handleSyncFieldReportPhotosToDrive = React.useCallback(async () => {
    if (!canValidateFieldReports) return;
    const webAppUrl = (spreadsheetDb.gasWebAppUrl || '').trim();
    if (!webAppUrl) {
      showToast(
        'Hubungkan URL Web App Google Apps Script terlebih dahulu di Pengaturan.'
      );
      return;
    }
    setSyncingDrivePhotos(true);
    try {
      const res = await callGasEndpoint({
        webAppUrl,
        token: (spreadsheetDb.gasApiToken || '').trim(),
        action: 'syncPhotosToDrive',
        payload: { fieldReports: latestStateRef.current.fieldReports },
      });
      if (!res.ok) {
        const errMsg =
          typeof res.error === 'string' && res.error
            ? res.error
            : 'Gagal mengunggah foto ke Google Drive. Jalankan authorizeDriveFolder() di Apps Script lalu Deploy ulang.';
        showToast(errMsg);
        return;
      }
      const updatedItems = Array.isArray(res.updatedReports)
        ? (res.updatedReports as {
            id: string;
            photoDriveUrl?: string;
            photoDriveFileId?: string;
          }[])
        : Array.isArray(res.updated)
          ? (res.updated as {
              id: string;
              photoDriveUrl?: string;
              photoDriveFileId?: string;
            }[])
          : [];
      if (updatedItems.length > 0) {
        const map = new Map(updatedItems.map((u) => [u.id, u]));
        const nextReports = latestStateRef.current.fieldReports.map((r) => {
          const hit = map.get(r.id);
          if (!hit) return r;
          return {
            ...r,
            photoDriveUrl: hit.photoDriveUrl || r.photoDriveUrl,
            photoDriveFileId: hit.photoDriveFileId || r.photoDriveFileId,
          };
        });
        setFieldReports(nextReports);
        latestStateRef.current = {
          ...latestStateRef.current,
          fieldReports: nextReports,
        };
        const snap = latestStateRef.current;
        void callLocalServerDb('pushAll', {
          employees: snap.employees,
          schedules: snap.schedules,
          leaveRequests: snap.leaveRequests,
          fieldReports: nextReports,
          shiftCodes: snap.shiftCodes,
          holidays: snap.holidays,
          leaveQuotas: snap.leaveQuotas,
          leaveSettings: snap.leaveSettings,
          picWaContacts: snap.picWaContacts,
          adminAccounts: snap.adminAccounts,
        });
      }
      const uploadedCount =
        typeof res.uploadedCount === 'number'
          ? res.uploadedCount
          : updatedItems.length;
      const alreadySyncedCount =
        typeof res.alreadySyncedCount === 'number' ? res.alreadySyncedCount : 0;
      const failedCount =
        typeof res.failedCount === 'number' ? res.failedCount : 0;
      const driveError =
        typeof res.driveError === 'string' ? res.driveError : '';
      if (failedCount > 0 || driveError) {
        showToast(
          `Drive: ${uploadedCount} foto terunggah, ${failedCount} gagal (${driveError || 'periksa otorisasi Drive'}).`
        );
      } else if (uploadedCount > 0) {
        showToast(
          `${uploadedCount} foto Lapor berhasil disimpan ke Google Drive (${alreadySyncedCount} sudah tersinkron).`
        );
      } else {
        showToast(
          `Folder Google Drive aktif — seluruh foto (${alreadySyncedCount}) sudah tersinkron.`
        );
      }
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Gagal menghubungkan ke Google Drive.'
      );
    } finally {
      setSyncingDrivePhotos(false);
    }
  }, [
    canValidateFieldReports,
    spreadsheetDb.gasWebAppUrl,
    spreadsheetDb.gasApiToken,
    showToast,
  ]);

  // Admin / PIC Approves Field Report -> Auto-updates employee schedule cell to DLAW / DLAK / DLP / SAKIT
  const handleApproveFieldReport = React.useCallback(
    (reportId: string, note?: string) => {
      if (!activeAdmin || !canValidateFieldReports) return;
      const target = fieldReports.find((r) => r.id === reportId);
      if (!target) return;

      const parts = (target.activityDate || '').split('-').map(Number);
      if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
        showToast('Tanggal kegiatan pada laporan tidak valid.');
        return;
      }
      const [y, m, d] = parts;
      const targetMonthKey = getMonthKey(y, m);

      const nextRawStore: ScheduleStore = { ...rawSchedulesRef.current };
      const nextEffStore: ScheduleStore = { ...effectiveSchedules };

      const baseRawMonth =
        nextRawStore[targetMonthKey] ||
        generateMonthScheduleForEmployees(employees, y, m, holidays);
      const baseEffMonth =
        nextEffStore[targetMonthKey] ||
        generateMonthScheduleForEmployees(employees, y, m, holidays);

      const previousShiftCode =
        target.previousShiftCode ??
        (baseEffMonth[target.employeeId]?.[d] ||
          baseRawMonth[target.employeeId]?.[d] ||
          '');

      nextRawStore[targetMonthKey] = {
        ...baseRawMonth,
        [target.employeeId]: {
          ...(baseRawMonth[target.employeeId] || {}),
          [d]: target.reportType,
        },
      };
      nextEffStore[targetMonthKey] = {
        ...baseEffMonth,
        [target.employeeId]: {
          ...(baseEffMonth[target.employeeId] || {}),
          [d]: target.reportType,
        },
      };

      const nextReports: FieldReport[] = fieldReports.map((r) =>
        r.id === reportId
          ? {
              ...r,
              status: 'approved',
              previousShiftCode,
              validatedBy: activeAdmin.displayName,
              validatedRole: activeAdmin.roleTitle,
              validatedAt: new Date().toISOString(),
              validatorNote: note?.trim() || undefined,
            }
          : r
      );

      setSchedules(nextRawStore);
      setFieldReports(nextReports);
      setPersistedMonthKeys((prev) =>
        Array.from(new Set([...prev, targetMonthKey])).sort()
      );

      latestStateRef.current = {
        ...latestStateRef.current,
        schedules: nextEffStore,
        currentMonthSchedule: nextEffStore[monthKey] || currentMonthSchedule,
        fieldReports: nextReports,
      };

      void flushGasPush().then((res) => {
        if (!res.ok) {
          showToast(
            `Laporan disetujui lokal, tetapi gagal sinkron ke GAS: ${res.error || 'Periksa koneksi.'}`
          );
        }
      });

      showToast(
        `Laporan ${target.reportType} (${target.employeeName}) disetujui. Jadwal & Kalender tanggal ${d} ${INDONESIAN_MONTHS[m - 1]} ${y} otomatis menjadi ${target.reportType}.`
      );
    },
    [
      activeAdmin,
      canValidateFieldReports,
      fieldReports,
      effectiveSchedules,
      employees,
      holidays,
      monthKey,
      currentMonthSchedule,
      flushGasPush,
      showToast,
    ]
  );

  // Admin / PIC Rejects Field Report
  const handleRejectFieldReport = React.useCallback(
    (reportId: string, note?: string) => {
      if (!activeAdmin || !canValidateFieldReports) return;
      const target = fieldReports.find((r) => r.id === reportId);
      if (!target) return;

      const nextReports: FieldReport[] = fieldReports.map((r) =>
        r.id === reportId
          ? {
              ...r,
              status: 'rejected',
              validatedBy: activeAdmin.displayName,
              validatedRole: activeAdmin.roleTitle,
              validatedAt: new Date().toISOString(),
              validatorNote: note?.trim() || 'Ditolak oleh Admin/PIC',
            }
          : r
      );
      setFieldReports(nextReports);
      latestStateRef.current = {
        ...latestStateRef.current,
        fieldReports: nextReports,
      };
      void flushGasPush();
      showToast(
        `Laporan ${target.reportType} (${target.employeeName}) ditolak.`
      );
    },
    [activeAdmin, canValidateFieldReports, fieldReports, flushGasPush, showToast]
  );

  // Admin / PIC Bulk Approves Multiple Field Reports atomically (exclusive to menu Lapor)
  const handleBulkApproveFieldReports = React.useCallback(
    (reportIds: string[], note?: string) => {
      if (!activeAdmin || !canValidateFieldReports || reportIds.length === 0) {
        return;
      }
      const idSet = new Set(reportIds);
      const targets = fieldReports.filter(
        (r) => idSet.has(r.id) && r.status === 'pending'
      );
      if (targets.length === 0) return;

      const nextRawStore: ScheduleStore = { ...rawSchedulesRef.current };
      const nextEffStore: ScheduleStore = { ...effectiveSchedules };
      const touchedMonthKeys = new Set<string>();
      const approvedMeta = new Map<string, string>();
      const nowIso = new Date().toISOString();
      const trimmedNote = note?.trim() || undefined;

      let skippedInvalid = 0;
      for (const target of targets) {
        const parts = (target.activityDate || '').split('-').map(Number);
        if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
          skippedInvalid++;
          continue;
        }
        const [y, m, d] = parts;
        const targetMonthKey = getMonthKey(y, m);
        touchedMonthKeys.add(targetMonthKey);

        const baseRawMonth =
          nextRawStore[targetMonthKey] ||
          generateMonthScheduleForEmployees(employees, y, m, holidays);
        const baseEffMonth =
          nextEffStore[targetMonthKey] ||
          generateMonthScheduleForEmployees(employees, y, m, holidays);

        const previousShiftCode =
          target.previousShiftCode ??
          (baseEffMonth[target.employeeId]?.[d] ||
            baseRawMonth[target.employeeId]?.[d] ||
            '');

        nextRawStore[targetMonthKey] = {
          ...baseRawMonth,
          [target.employeeId]: {
            ...(baseRawMonth[target.employeeId] || {}),
            [d]: target.reportType,
          },
        };
        nextEffStore[targetMonthKey] = {
          ...baseEffMonth,
          [target.employeeId]: {
            ...(baseEffMonth[target.employeeId] || {}),
            [d]: target.reportType,
          },
        };
        approvedMeta.set(target.id, previousShiftCode);
      }

      if (approvedMeta.size === 0) {
        showToast('Tidak ada laporan valid yang dapat disetujui.');
        return;
      }

      const nextReports: FieldReport[] = fieldReports.map((r) => {
        if (!approvedMeta.has(r.id)) return r;
        return {
          ...r,
          status: 'approved',
          previousShiftCode: approvedMeta.get(r.id),
          validatedBy: activeAdmin.displayName,
          validatedRole: activeAdmin.roleTitle,
          validatedAt: nowIso,
          validatorNote: trimmedNote,
        };
      });

      setSchedules(nextRawStore);
      setFieldReports(nextReports);
      setPersistedMonthKeys((prev) =>
        Array.from(new Set([...prev, ...Array.from(touchedMonthKeys)])).sort()
      );

      latestStateRef.current = {
        ...latestStateRef.current,
        schedules: nextEffStore,
        currentMonthSchedule: nextEffStore[monthKey] || currentMonthSchedule,
        fieldReports: nextReports,
      };

      void flushGasPush().then((res) => {
        if (!res.ok) {
          showToast(
            `${approvedMeta.size} laporan disetujui lokal, tetapi gagal sinkron ke GAS: ${res.error || 'Periksa koneksi.'}`
          );
        }
      });

      showToast(
        `${approvedMeta.size} laporan berhasil disetujui sekaligus${
          skippedInvalid > 0 ? ` (${skippedInvalid} dilewati karena tanggal tidak valid)` : ''
        }. Jadwal & Kalender pegawai otomatis diperbarui.`
      );
    },
    [
      activeAdmin,
      canValidateFieldReports,
      fieldReports,
      effectiveSchedules,
      employees,
      holidays,
      monthKey,
      currentMonthSchedule,
      flushGasPush,
      showToast,
    ]
  );

  // Admin / PIC Bulk Rejects Multiple Field Reports atomically (exclusive to menu Lapor)
  const handleBulkRejectFieldReports = React.useCallback(
    (reportIds: string[], note?: string) => {
      if (!activeAdmin || !canValidateFieldReports || reportIds.length === 0) {
        return;
      }
      const idSet = new Set(reportIds);
      const pendingCount = fieldReports.filter(
        (r) => idSet.has(r.id) && r.status === 'pending'
      ).length;
      if (pendingCount === 0) return;

      const nowIso = new Date().toISOString();
      const trimmedNote = note?.trim() || 'Ditolak massal oleh Admin/PIC';

      const nextReports: FieldReport[] = fieldReports.map((r) =>
        idSet.has(r.id) && r.status === 'pending'
          ? {
              ...r,
              status: 'rejected',
              validatedBy: activeAdmin.displayName,
              validatedRole: activeAdmin.roleTitle,
              validatedAt: nowIso,
              validatorNote: trimmedNote,
            }
          : r
      );

      setFieldReports(nextReports);
      latestStateRef.current = {
        ...latestStateRef.current,
        fieldReports: nextReports,
      };
      void flushGasPush().then((res) => {
        if (!res.ok) {
          showToast(
            `${pendingCount} laporan ditolak lokal, tetapi gagal sinkron ke GAS: ${res.error || 'Periksa koneksi.'}`
          );
        }
      });
      showToast(`${pendingCount} laporan berhasil ditolak sekaligus.`);
    },
    [activeAdmin, canValidateFieldReports, fieldReports, flushGasPush, showToast]
  );

  // Admin / PIC Revokes Approved Field Report -> Restores previous schedule code
  const handleRevokeFieldReportApproval = React.useCallback(
    (reportId: string) => {
      if (!activeAdmin || !canValidateFieldReports) return;
      const target = fieldReports.find((r) => r.id === reportId);
      if (!target) return;

      const parts = (target.activityDate || '').split('-').map(Number);
      const nextRawStore: ScheduleStore = { ...rawSchedulesRef.current };
      const nextEffStore: ScheduleStore = { ...effectiveSchedules };

      if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
        const [y, m, d] = parts;
        const targetMonthKey = getMonthKey(y, m);
        const emp = employees.find((e) => e.id === target.employeeId);
        let restoredCode = target.previousShiftCode || '';
        if (!restoredCode && emp) {
          const holidayDates = new Set(holidays.map((h) => h.date));
          const defaultRow = generateEmployeeMonthSchedule(
            emp,
            y,
            m,
            holidayDates
          );
          restoredCode = defaultRow[d] || '';
        }

        const baseRawMonth =
          nextRawStore[targetMonthKey] ||
          generateMonthScheduleForEmployees(employees, y, m, holidays);
        const nextRawRow = { ...(baseRawMonth[target.employeeId] || {}) };
        if (restoredCode) {
          nextRawRow[d] = restoredCode;
        } else {
          delete nextRawRow[d];
        }
        nextRawStore[targetMonthKey] = {
          ...baseRawMonth,
          [target.employeeId]: nextRawRow,
        };

        const baseEffMonth =
          nextEffStore[targetMonthKey] ||
          generateMonthScheduleForEmployees(employees, y, m, holidays);
        const nextEffRow = { ...(baseEffMonth[target.employeeId] || {}) };
        if (restoredCode) {
          nextEffRow[d] = restoredCode;
        } else {
          delete nextEffRow[d];
        }
        nextEffStore[targetMonthKey] = {
          ...baseEffMonth,
          [target.employeeId]: nextEffRow,
        };
      }

      const nextReports: FieldReport[] = fieldReports.map((r) =>
        r.id === reportId
          ? {
              ...r,
              status: 'pending',
              validatedBy: undefined,
              validatedRole: undefined,
              validatedAt: undefined,
              validatorNote: undefined,
            }
          : r
      );

      setSchedules(nextRawStore);
      setFieldReports(nextReports);
      latestStateRef.current = {
        ...latestStateRef.current,
        schedules: nextEffStore,
        currentMonthSchedule: nextEffStore[monthKey] || currentMonthSchedule,
        fieldReports: nextReports,
      };
      void flushGasPush();
      showToast(
        `Persetujuan laporan ${target.reportType} (${target.employeeName}) dibatalkan dan jadwal kerja dikembalikan.`
      );
    },
    [
      activeAdmin,
      canValidateFieldReports,
      fieldReports,
      effectiveSchedules,
      employees,
      holidays,
      monthKey,
      currentMonthSchedule,
      flushGasPush,
      showToast,
    ]
  );

  const handleUpdateEmployeeQuota = React.useCallback(
    (empId: string, quota: number) => {
      if (!hasFullAdminMenus) return;
      setLeaveQuotas((prev) => ({ ...prev, [empId]: quota }));
      scheduleGasPush(false);
    },
    [hasFullAdminMenus, scheduleGasPush]
  );

  const handleUpdateLeaveSettings = React.useCallback(
    (patch: Partial<LeaveSettings>) => {
      if (!hasFullAdminMenus) return;
      setLeaveSettings((prev) => ({ ...prev, ...patch }));
      scheduleGasPush(false);
    },
    [hasFullAdminMenus, scheduleGasPush]
  );

  const openPdfModal = React.useCallback(
    (type?: PdfReportType) => {
      if (type) {
        if (
          (type === 'field-report-recap' ||
            type === 'ceremony-report-recap') &&
          !canValidateFieldReports
        ) {
          setPdfReportType('leave-monthly-takers');
        } else {
          setPdfReportType(type);
        }
      } else if (activeTab === 'reports') {
        setPdfReportType(
          reportMode === 'annual' ? 'annual-report' : 'monthly-report'
        );
      } else if (activeTab === 'recap') {
        setPdfReportType('recap');
      } else if (activeTab === 'field-report' && canValidateFieldReports) {
        setPdfReportType('field-report-recap');
      } else if (
        activeTab === 'leave-recap' ||
        activeTab === 'leave-calendar' ||
        activeTab === 'leave-request'
      ) {
        setPdfReportType('leave-monthly-takers');
      } else {
        setPdfReportType('schedule');
      }
      setPdfModalOpen(true);
    },
    [activeTab, reportMode, canValidateFieldReports]
  );

  const handleExportLeaveCsv = React.useCallback(() => {
    const targetList =
      filteredEmployees.length > 0 ? filteredEmployees : employees;
    const csv = exportLeaveRecapToCsv(
      targetList,
      effectiveSchedules,
      currentMonthSchedule,
      filters.year,
      filters.month,
      leaveQuotas,
      leaveSettings
    );
    triggerCsvDownload(
      csv,
      `REKAP_KEKUATAN_CUTI_${INDONESIAN_MONTHS[filters.month - 1].toUpperCase()}_${filters.year}.csv`
    );
    showToast('File CSV rekap & kekuatan cuti berhasil diunduh.');
  }, [
    filteredEmployees,
    employees,
    effectiveSchedules,
    currentMonthSchedule,
    filters.year,
    filters.month,
    leaveQuotas,
    leaveSettings,
    showToast,
  ]);

  const handleExportCsv = React.useCallback(() => {
    if (activeTab === 'reports') {
      const report = computeWorkReport({
        mode: reportMode,
        year: filters.year,
        month: filters.month,
        employees: filteredEmployees,
        schedules: effectiveSchedules,
        holidays,
        shiftCodes,
        leaveQuotas,
        leaveSettings,
      });
      const csv = exportWorkReportToCsv(report, filters);
      const periodPart =
        reportMode === 'annual'
          ? `TAHUN_${filters.year}`
          : `${INDONESIAN_MONTHS[filters.month - 1].toUpperCase()}_${filters.year}`;
      triggerCsvDownload(
        csv,
        `LAPORAN_${reportMode === 'annual' ? 'TAHUNAN' : 'BULANAN'}_${periodPart}.csv`
      );
      showToast(
        `File CSV ${reportMode === 'annual' ? 'Laporan Tahunan' : 'Laporan Bulanan'} berhasil diunduh.`
      );
      return;
    }

    if (activeTab === 'leave-recap' || activeTab === 'leave-calendar') {
      handleExportLeaveCsv();
      return;
    }

    if (activeTab === 'field-report') {
      const monthPrefix = `${filters.year}-${String(filters.month).padStart(2, '0')}`;
      const monthlyReports = fieldReports.filter((r) =>
        (r.activityDate || '').startsWith(monthPrefix)
      );
      const csv = exportFieldReportsToCsv(
        monthlyReports,
        filters.year,
        filters.month
      );
      triggerCsvDownload(
        csv,
        `REKAP_LAPORAN_PEGAWAI_${INDONESIAN_MONTHS[filters.month - 1].toUpperCase()}_${filters.year}.csv`
      );
      showToast('File CSV rekapitulasi laporan pegawai berhasil diunduh.');
      return;
    }

    const targetList =
      filteredEmployees.length > 0 ? filteredEmployees : employees;
    if (activeTab === 'recap') {
      const csv = exportRecapToCsv(
        targetList,
        currentMonthSchedule,
        shiftCodes,
        filters.year,
        filters.month
      );
      triggerCsvDownload(
        csv,
        `REKAP_JAM_KERJA_${INDONESIAN_MONTHS[filters.month - 1].toUpperCase()}_${filters.year}.csv`
      );
      showToast('File CSV rekapitulasi jam kerja berhasil diunduh.');
      return;
    }

    const csv = exportMonthToCsv(
      targetList,
      currentMonthSchedule,
      filters.year,
      filters.month
    );
    triggerCsvDownload(
      csv,
      `JADWAL_JAM_KERJA_${INDONESIAN_MONTHS[filters.month - 1].toUpperCase()}_${filters.year}.csv`
    );
    showToast(
      `Diekspor ${targetList.length} pegawai ke CSV (${INDONESIAN_MONTHS[filters.month - 1]} ${filters.year}).`
    );
  }, [
    activeTab,
    reportMode,
    handleExportLeaveCsv,
    fieldReports,
    filteredEmployees,
    employees,
    effectiveSchedules,
    holidays,
    leaveQuotas,
    leaveSettings,
    currentMonthSchedule,
    shiftCodes,
    filters,
    showToast,
  ]);

  const handleApplyImport = React.useCallback(
    (result: ImportedCsvResult, replaceEmployees: boolean) => {
      if (!canEditSchedule) return;
      if (replaceEmployees) {
        setEmployees(result.employees.map((e) => normalizeEmployeeRecord(e)));
      }
      if (result.filledCellsCount > 0) {
        setSchedules((prev) => ({
          ...prev,
          [monthKey]: {
            ...(prev[monthKey] || {}),
            ...result.schedule,
          },
        }));
      }
      scheduleGasPush(true);
      showToast(
        `Impor berhasil: ${result.employees.length} pegawai, ${result.filledCellsCount} sel jadwal diterapkan.`
      );
    },
    [canEditSchedule, monthKey, scheduleGasPush, showToast]
  );

  const handleSyncSpreadsheetResult = React.useCallback(
    (
      result: ImportedCsvResult,
      replaceEmployees: boolean,
      syncedUrl: string
    ) => {
      if (!canManageUsers) return;
      if (replaceEmployees && result.employees.length > 0) {
        setEmployees(result.employees.map((e) => normalizeEmployeeRecord(e)));
      }
      if (result.filledCellsCount > 0) {
        setSchedules((prev) => ({
          ...prev,
          [monthKey]: {
            ...(prev[monthKey] || {}),
            ...result.schedule,
          },
        }));
      }
      const summary = `${result.employees.length} pegawai, ${result.filledCellsCount} sel (${INDONESIAN_MONTHS[filters.month - 1]} ${filters.year})`;
      setSpreadsheetDb((prev) => ({
        ...prev,
        sheetUrl: syncedUrl,
        lastSyncedAt: new Date().toISOString(),
        lastSyncSummary: summary,
      }));
      scheduleGasPush(true);
      showToast(`Sinkronisasi Google Sheets berhasil: ${summary}.`);
    },
    [
      canManageUsers,
      monthKey,
      filters.month,
      filters.year,
      scheduleGasPush,
      showToast,
    ]
  );

  const handleGetDatabasePayload = React.useCallback((): GasDatabasePayload => {
    const mergedSchedules: ScheduleStore = {
      ...effectiveSchedules,
      [monthKey]: currentMonthSchedule,
    };
    return {
      employees,
      schedules: mergedSchedules,
      leaveRequests,
      fieldReports,
      shiftCodes,
      holidays,
      leaveQuotas,
      leaveSettings,
      picWaContacts,
      adminAccounts,
    };
  }, [
    employees,
    effectiveSchedules,
    monthKey,
    currentMonthSchedule,
    leaveRequests,
    fieldReports,
    shiftCodes,
    holidays,
    leaveQuotas,
    leaveSettings,
    picWaContacts,
    adminAccounts,
  ]);

  const handleApplyGasPullData = React.useCallback(
    (
      data: GasPullResponseData,
      meta: { spreadsheetName?: string; summary: string; version?: string }
    ) => {
      if (!canManageUsers) return;
      applyRemoteGasData(data, {
        spreadsheetName: meta.spreadsheetName,
        summary: meta.summary,
        version: meta.version,
        recordSyncMeta: true,
      });
      showToast(`Sinkronisasi Pull GAS berhasil: ${meta.summary}.`);
    },
    [canManageUsers, applyRemoteGasData, showToast]
  );

  const handleSaveGlobalGasConfig = React.useCallback(
    async (
      gasWebAppUrl: string,
      gasApiToken: string
    ): Promise<{ savedOnServer: boolean; error?: string }> => {
      const cleanUrl = gasWebAppUrl.trim();
      const cleanToken = gasApiToken.trim();

      const saveRes = await saveGlobalGasConfigToServer(
        cleanUrl,
        autoRefreshSeconds
      );
      if (saveRes.error) {
        return saveRes;
      }

      lastDbVersionRef.current = '';
      setSpreadsheetDb((prev) => ({
        ...prev,
        gasWebAppUrl: cleanUrl,
        gasApiToken: cleanToken,
      }));

      // Immediately pull latest data from newly connected global GAS database
      if (cleanUrl) {
        try {
          const pullRes = await callGasEndpoint({
            webAppUrl: cleanUrl,
            token: cleanToken,
            action: 'pullAll',
          });
          if (pullRes && pullRes.data && typeof pullRes.data === 'object') {
            applyRemoteGasData(pullRes.data as GasPullResponseData, {
              spreadsheetName:
                typeof pullRes.spreadsheetName === 'string'
                  ? pullRes.spreadsheetName
                  : undefined,
              version:
                typeof pullRes.version === 'string'
                  ? pullRes.version
                  : undefined,
              summary: 'Sinkronisasi awal dari database global GAS',
              recordSyncMeta: true,
            });
          }
        } catch {
          // Allow admin to run setupDatabase() or Push if GAS sheet is brand new
        }
      }

      showToast(
        saveRes.savedOnServer
          ? 'Konfigurasi GAS tersimpan secara GLOBAL untuk semua browser.'
          : 'Koneksi GAS aktif. Unduh sijaga-config.json agar aktif global di Hostinger statis.'
      );
      return saveRes;
    },
    [autoRefreshSeconds, applyRemoteGasData, showToast]
  );

  const handleRecordGasVersion = React.useCallback((version?: string) => {
    if (version) {
      lastDbVersionRef.current = version;
    }
  }, []);

  const handleExportJsonBackup = React.useCallback(() => {
    const { gasApiToken: _omittedToken, ...safeSpreadsheetDb } = spreadsheetDb;
    void _omittedToken;
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      employees,
      schedules: effectiveSchedules,
      shiftCodes,
      holidays,
      leaveQuotas,
      leaveSettings,
      leaveRequests,
      fieldReports,
      picWaContacts,
      spreadsheetDb: safeSpreadsheetDb,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const stamp = new Date().toISOString().slice(0, 10);
    link.download = `BACKUP_SIJAGA_PKMKSS_${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Backup database JSON lengkap berhasil diunduh.');
  }, [
    employees,
    effectiveSchedules,
    shiftCodes,
    holidays,
    leaveQuotas,
    leaveSettings,
    leaveRequests,
    fieldReports,
    picWaContacts,
    spreadsheetDb,
    showToast,
  ]);

  const handleImportJsonBackup = React.useCallback(
    (jsonText: string) => {
      if (!canManageUsers) return;
      try {
        const parsed = JSON.parse(jsonText) as Record<string, unknown>;
        if (!parsed || typeof parsed !== 'object') {
          showToast('Format file backup JSON tidak valid.');
          return;
        }
        if (Array.isArray(parsed.employees) && parsed.employees.length > 0) {
          setEmployees(
            (parsed.employees as Employee[]).map((e) =>
              normalizeEmployeeRecord(e)
            )
          );
        }
        if (parsed.schedules && typeof parsed.schedules === 'object') {
          const normalizedImportSched = normalizeScheduleStore(parsed.schedules);
          setSchedules(normalizedImportSched);
          setPersistedMonthKeys(Object.keys(normalizedImportSched).sort());
        }
        if (Array.isArray(parsed.shiftCodes) && parsed.shiftCodes.length > 0) {
          setShiftCodes(parsed.shiftCodes as ShiftCodeConfig[]);
        }
        if (Array.isArray(parsed.holidays)) {
          setHolidays(parsed.holidays as HolidayItem[]);
        }
        if (parsed.leaveQuotas && typeof parsed.leaveQuotas === 'object') {
          setLeaveQuotas(parsed.leaveQuotas as LeaveQuotaMap);
        }
        if (parsed.leaveSettings && typeof parsed.leaveSettings === 'object') {
          setLeaveSettings((prev) => ({
            ...prev,
            ...(parsed.leaveSettings as Partial<LeaveSettings>),
          }));
        }
        if (Array.isArray(parsed.leaveRequests)) {
          setLeaveRequests(
            (parsed.leaveRequests as LeaveRequest[]).map((lr) => ({
              ...lr,
              status: normalizeLeaveRequestStatus(lr.status),
            }))
          );
        }
        if (Array.isArray(parsed.fieldReports)) {
          setFieldReports(parsed.fieldReports as FieldReport[]);
        }
        if (parsed.picWaContacts && typeof parsed.picWaContacts === 'object') {
          setPicWaContacts(
            mergePicWaContactsWithDefaults(
              parsed.picWaContacts as PicWaContactsMap
            )
          );
        }
        if (parsed.spreadsheetDb && typeof parsed.spreadsheetDb === 'object') {
          setSpreadsheetDb((prev) => ({
            ...prev,
            ...(parsed.spreadsheetDb as Partial<SpreadsheetDbConfig>),
            gasWebAppUrl:
              prev.gasWebAppUrl ||
              ((parsed.spreadsheetDb as Partial<SpreadsheetDbConfig>)
                .gasWebAppUrl ??
                ''),
          }));
        }
        scheduleGasPush(true);
        showToast('Database berhasil dipulihkan dari file backup JSON.');
      } catch {
        showToast('Gagal membaca file backup JSON. Pastikan file tidak rusak.');
      }
    },
    [canManageUsers, scheduleGasPush, showToast]
  );

  const handleSaveEmployee = React.useCallback(
    (emp: Employee, isNew: boolean) => {
      if (!hasFullAdminMenus || (!canEditSchedule && !canManageUsers)) return;
      const normalized = normalizeEmployeeRecord(emp);
      setEmployees((prev) => {
        if (isNew) {
          const maxNo = prev.reduce((acc, item) => Math.max(acc, item.no), 0);
          return [...prev, { ...normalized, no: maxNo + 1 }];
        }
        return prev.map((item) =>
          item.id === normalized.id ? normalized : item
        );
      });
      scheduleGasPush(true);
      showToast(
        isNew
          ? `Pegawai ${normalized.nama} berhasil ditambahkan.`
          : `Data ${normalized.nama} berhasil diperbarui.`
      );
    },
    [hasFullAdminMenus, canEditSchedule, canManageUsers, scheduleGasPush, showToast]
  );

  const handleDeleteEmployee = React.useCallback(
    (empId: string) => {
      if (!hasFullAdminMenus || (!canEditSchedule && !canManageUsers)) return;
      setEmployees((prev) => prev.filter((e) => e.id !== empId));
      scheduleGasPush(true);
      showToast('Data pegawai berhasil dihapus.');
    },
    [hasFullAdminMenus, canEditSchedule, canManageUsers, scheduleGasPush, showToast]
  );

  const handleResetAllAppData = React.useCallback(() => {
    if (!canManageUsers) return;
    const normalizedInit = initialEmployees.map((e) =>
      normalizeEmployeeRecord(e)
    );
    setEmployees(normalizedInit);
    setShiftCodes(DEFAULT_SHIFT_CODES);
    setHolidays(DEFAULT_HOLIDAYS);
    setSpreadsheetDb((prev) => ({
      ...DEFAULT_SPREADSHEET_DB,
      gasWebAppUrl: prev.gasWebAppUrl,
      gasApiToken: prev.gasApiToken,
      gasSpreadsheetName: prev.gasSpreadsheetName,
    }));
    setLeaveQuotas({});
    setLeaveSettings(DEFAULT_LEAVE_SETTINGS);
    setLeaveRequests([]);
    setFieldReports([]);
    setPicWaContacts(getDefaultPicWaContacts());
    const { year: curYear, month: curMonth } = getCurrentPeriod();
    setSchedules({
      [getMonthKey(curYear, curMonth)]: generateMonthScheduleForEmployees(
        normalizedInit,
        curYear,
        curMonth,
        DEFAULT_HOLIDAYS
      ),
    });
    setFilters(createDefaultFilters());
    scheduleGasPush(true);
    showToast('Data dikembalikan ke spreadsheet awal (157 pegawai).');
  }, [canManageUsers, initialEmployees, scheduleGasPush, showToast]);

  const showFilterBar =
    activeTab !== 'settings' &&
    activeTab !== 'reports' &&
    activeTab !== 'field-report' &&
    !(activeTab === 'leave-request' && !canValidateLeave);

  return (
    <div className="min-h-screen flex bg-[#F4F7F8] text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        employees={employees}
        selectedFacility={filters.tempatTugas}
        onQuickFilterFacility={(fac) => {
          handlePatchFilters({ tempatTugas: fac });
          if (activeTab === 'settings') setActiveTab('sheet');
        }}
        selectedJadwalGroup={filters.jadwalJamKerja}
        onQuickFilterJadwalGroup={(grp) => {
          handlePatchFilters({ jadwalJamKerja: grp });
          if (activeTab === 'settings') setActiveTab('sheet');
        }}
        leaveCountThisMonth={leaveCountThisMonth}
        pendingLeaveCount={pendingLeaveCount}
        pendingFieldReportCount={
          canValidateFieldReports ? pendingFieldReportCount : 0
        }
        isAdmin={isAdmin}
        canAccessAdminMenus={hasFullAdminMenus}
        canValidateLeave={canValidateLeave}
        canManageUsers={canManageUsers}
        currentAdmin={activeAdmin}
        onOpenAdminLogin={() => setAdminLoginOpen(true)}
        onLogoutAdmin={handleLogoutAdmin}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopHeader
          activeTab={activeTab}
          year={filters.year}
          month={filters.month}
          isAdmin={isAdmin}
          currentAdmin={activeAdmin}
          canExportCsv={hasFullAdminMenus}
          canValidateLeave={canValidateLeave}
          isCoordinator={isCoordinator}
          onOpenAdminLogin={() => setAdminLoginOpen(true)}
          onLogoutAdmin={handleLogoutAdmin}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenPdfExport={() => openPdfModal()}
          onExportCsv={handleExportCsv}
        />

        <main className="flex-1 px-3.5 pt-4 pb-24 sm:px-5 lg:p-6 space-y-4 max-w-[1680px] w-full mx-auto">
          {/* Executive Institutional Overview Strip */}
          {(activeTab === 'sheet' ||
            activeTab === 'leave-calendar' ||
            activeTab === 'leave-request' ||
            activeTab === 'field-report') && (
            <section
              aria-label="Ringkasan operasional SIJAGA"
              className="rounded-2xl bg-gradient-to-br from-[#0C1B24] via-[#102937] to-[#0D4347] text-white px-5 py-4 sm:px-6 sm:py-5 shadow-[0_10px_28px_-12px_rgba(12,27,36,0.45)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-medium text-teal-200/90 tracking-[0.01em] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>PKM Kepulauan Seribu Selatan</span>
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                  <span className="font-mono tabular-nums text-white/90">
                    {INDONESIAN_MONTHS[filters.month - 1]} {filters.year}
                  </span>
                  {activeAdmin && (
                    <>
                      <span aria-hidden="true" className="text-white/30">
                        ·
                      </span>
                      <span className="text-teal-200 font-semibold">
                        {activeAdmin.displayName}
                      </span>
                    </>
                  )}
                </div>
                <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white leading-snug text-balance">
                  {activeTab === 'sheet'
                    ? 'Jadwal Jam Kerja & Kehadiran Pegawai'
                    : activeTab === 'leave-calendar'
                      ? 'Kalender Cuti & Kesiagaan Personel'
                      : activeTab === 'field-report'
                        ? canValidateFieldReports
                          ? 'Lapor & Rekapitulasi Pegawai'
                          : isPustuPicRestricted
                            ? 'Daftar Nama Lapor Pegawai'
                            : 'Lapor Pegawai'
                        : canValidateLeave
                          ? 'Permohonan & Validasi Cuti Pegawai'
                          : 'Portal Pengajuan Cuti Pegawai'}
                </h1>
              </div>

              {/* Tabular Operational Counters (Clean unboxed hairline strip) */}
              <div className="grid grid-cols-3 sm:flex sm:items-center gap-4 sm:gap-6 pt-3 lg:pt-0 border-t lg:border-t-0 border-white/10 shrink-0">
                <div>
                  <div className="text-[11px] text-slate-300">Pegawai Aktif</div>
                  <div className="font-mono tabular-nums text-lg sm:text-xl font-bold text-white leading-tight mt-0.5">
                    {filteredEmployees.length}
                    <span className="text-xs font-normal text-slate-400">
                      /{employees.length}
                    </span>
                  </div>
                </div>
                <div className="sm:pl-6 sm:border-l sm:border-white/15">
                  <div className="text-[11px] text-slate-300">Cuti Bulan Ini</div>
                  <div className="font-mono tabular-nums text-lg sm:text-xl font-bold text-teal-300 leading-tight mt-0.5">
                    {leaveCountThisMonth}
                  </div>
                </div>
                <div className="sm:pl-6 sm:border-l sm:border-white/15">
                  <div className="text-[11px] text-slate-300">
                    {activeTab === 'field-report'
                      ? 'Lapor Pending'
                      : 'Menunggu PIC'}
                  </div>
                  <div className="font-mono tabular-nums text-lg sm:text-xl font-bold text-amber-300 leading-tight mt-0.5">
                    {activeTab === 'field-report'
                      ? pendingFieldReportCount
                      : pendingLeaveCount}
                  </div>
                </div>
              </div>
            </section>
          )}

          {showFilterBar && (
            <FilterBar
              filters={filters}
              onChange={handlePatchFilters}
              onReset={handleResetFilters}
              facilities={facilities}
              jadwalGroups={jadwalGroups}
              statuses={statuses}
              jabatans={jabatans}
              shiftCodes={shiftCodes}
              showMonthAndShiftFilter={
                activeTab !== 'employees' && activeTab !== 'leave-request'
              }
              filteredCount={filteredEmployees.length}
              totalCount={employees.length}
            />
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeTab}-${activeAdmin?.id || 'public'}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'sheet' && (
                <div className="space-y-3">
                  {isAdmin && !canEditSchedule && (
                    <div className="flex items-center gap-2.5 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                      <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>
                        Akun <strong>{activeAdmin?.displayName}</strong> saat ini berada pada mode baca jadwal. Untuk menyunting sel jadwal, Admin Utama dapat mengaktifkan izin <strong>&ldquo;Boleh Setting Jadwal&rdquo;</strong> pada menu Pengaturan &rarr; Akses Admin &amp; PIC.
                      </span>
                    </div>
                  )}
                  <ScheduleGrid
                    employees={filteredEmployees}
                    monthSchedule={currentMonthSchedule}
                    shiftCodes={shiftCodes}
                    holidays={holidays}
                    year={filters.year}
                    month={filters.month}
                    onSetCell={handleSetCell}
                    onAutoFillFiltered={handleAutoFillFiltered}
                    onCopyPreviousMonth={handleCopyPreviousMonth}
                    onClearFiltered={handleClearFiltered}
                    onAutoFillRow={handleAutoFillRow}
                    onClearRow={handleClearRow}
                    onResetFilters={handleResetFilters}
                    onOpenImport={() => setImportModalOpen(true)}
                    readOnly={!canEditSchedule}
                    pendingChangesCount={pendingScheduleEdits}
                    isSaving={savingSchedule}
                    onSaveSchedule={handleSaveScheduleChanges}
                    onDiscardChanges={handleDiscardScheduleChanges}
                    savedMonthKeys={persistedMonthKeys}
                    isCurrentMonthSaved={persistedMonthKeys.includes(monthKey)}
                    onSelectSavedMonth={(y, m) =>
                      handlePatchFilters({ year: y, month: m })
                    }
                  />
                </div>
              )}

              {activeTab === 'leave-calendar' && (
                <LeaveCalendarView
                  employees={filteredEmployees}
                  monthSchedule={currentMonthSchedule}
                  holidays={holidays}
                  year={filters.year}
                  month={filters.month}
                  selectedFacility={filters.tempatTugas}
                  leaveSettings={leaveSettings}
                  leaveRequests={leaveRequests}
                  fieldReports={fieldReports}
                  onAssignLeave={handleAssignLeave}
                  onCancelLeave={handleCancelLeave}
                  onGoToSheet={() => setActiveTab('sheet')}
                  onGoToLeaveRequest={() => setActiveTab('leave-request')}
                  onJumpToMonth={(y, m) =>
                    handlePatchFilters({ year: y, month: m })
                  }
                  onOpenPdfMonthlyLeave={() =>
                    openPdfModal('leave-monthly-takers')
                  }
                  readOnly={!canEditSchedule || isCoordinator}
                />
              )}

              {activeTab === 'leave-request' && (
                <LeaveRequestView
                  isAdmin={canValidateLeave}
                  currentAdmin={activeAdmin}
                  adminAccounts={adminAccounts}
                  allEmployees={employees}
                  facilities={facilities}
                  schedules={effectiveSchedules}
                  currentMonthSchedule={currentMonthSchedule}
                  holidays={holidays}
                  year={filters.year}
                  month={filters.month}
                  activeFacilityFilter={filters.tempatTugas}
                  searchQuery={filters.search}
                  leaveQuotas={leaveQuotas}
                  leaveSettings={leaveSettings}
                  leaveRequests={leaveRequests}
                  picWaContacts={picWaContacts}
                  onSubmitRequest={handleSubmitLeaveRequest}
                  onApproveRequest={handleApproveLeaveRequest}
                  onRejectRequest={handleRejectLeaveRequest}
                  onRevokeApproval={handleRevokeApproval}
                  onViewInCalendar={(y, m) => {
                    handlePatchFilters({ year: y, month: m });
                    setActiveTab('leave-calendar');
                  }}
                />
              )}

              {activeTab === 'field-report' && (
                <FieldReportView
                  canValidate={canValidateFieldReports}
                  canViewPhotos={canViewFieldReportPhotos}
                  isReadOnlyNameList={isPustuPicRestricted}
                  hasGasConnected={Boolean(
                    (spreadsheetDb.gasWebAppUrl || '').trim()
                  )}
                  syncingDrivePhotos={syncingDrivePhotos}
                  onSyncPhotosToDrive={() =>
                    void handleSyncFieldReportPhotosToDrive()
                  }
                  onOpenPdfFieldReports={
                    canValidateFieldReports
                      ? () => openPdfModal('field-report-recap')
                      : undefined
                  }
                  onOpenPdfCeremonyReports={
                    canValidateFieldReports
                      ? () => openPdfModal('ceremony-report-recap')
                      : undefined
                  }
                  currentAdmin={activeAdmin}
                  allEmployees={employees}
                  year={filters.year}
                  month={filters.month}
                  fieldReports={fieldReports}
                  onSubmitReport={handleSubmitFieldReport}
                  onApproveReport={handleApproveFieldReport}
                  onRejectReport={handleRejectFieldReport}
                  onBulkApproveReports={handleBulkApproveFieldReports}
                  onBulkRejectReports={handleBulkRejectFieldReports}
                  onRevokeApproval={handleRevokeFieldReportApproval}
                  onChangePeriod={(y, m) =>
                    handlePatchFilters({ year: y, month: m })
                  }
                  onOpenScheduleAtDate={(y, m) => {
                    handlePatchFilters({ year: y, month: m });
                    setActiveTab('sheet');
                  }}
                  onOpenCalendarAtDate={(y, m) => {
                    handlePatchFilters({ year: y, month: m });
                    setActiveTab('leave-calendar');
                  }}
                />
              )}

              {hasFullAdminMenus && activeTab === 'leave-recap' && (
                <LeaveRecapView
                  employees={filteredEmployees}
                  allEmployees={employees}
                  schedules={effectiveSchedules}
                  monthSchedule={currentMonthSchedule}
                  year={filters.year}
                  month={filters.month}
                  selectedFacility={filters.tempatTugas}
                  leaveQuotas={leaveQuotas}
                  leaveSettings={leaveSettings}
                  leaveRequests={leaveRequests}
                  onUpdateEmployeeQuota={handleUpdateEmployeeQuota}
                  onUpdateLeaveSettings={handleUpdateLeaveSettings}
                  onSelectFacilityFilter={(fac) =>
                    handlePatchFilters({ tempatTugas: fac })
                  }
                  onExportLeaveCsv={handleExportLeaveCsv}
                  onOpenPdfMonthlyLeaveTakers={() =>
                    openPdfModal('leave-monthly-takers')
                  }
                  onOpenPdfLeaveRecap={() => openPdfModal('leave-recap')}
                />
              )}

              {hasFullAdminMenus && activeTab === 'reports' && (
                <ReportsView
                  mode={reportMode}
                  onChangeMode={setReportMode}
                  employees={filteredEmployees}
                  allEmployeesCount={employees.length}
                  filters={filters}
                  onPatchFilters={handlePatchFilters}
                  onResetFilters={handleResetFilters}
                  facilities={facilities}
                  statuses={statuses}
                  jadwalGroups={jadwalGroups}
                  schedules={effectiveSchedules}
                  holidays={holidays}
                  shiftCodes={shiftCodes}
                  leaveQuotas={leaveQuotas}
                  leaveSettings={leaveSettings}
                  onOpenPdfReport={(m) =>
                    openPdfModal(m === 'annual' ? 'annual-report' : 'monthly-report')
                  }
                  onToast={showToast}
                />
              )}

              {hasFullAdminMenus && activeTab === 'recap' && (
                <RecapView
                  employees={filteredEmployees}
                  monthSchedule={currentMonthSchedule}
                  shiftCodes={shiftCodes}
                  year={filters.year}
                  month={filters.month}
                  onExportRecap={handleExportCsv}
                  onOpenPdfRecap={() => openPdfModal('recap')}
                />
              )}

              {hasFullAdminMenus && activeTab === 'employees' && (
                <EmployeeDirectoryView
                  employees={filteredEmployees}
                  allFacilities={facilities}
                  allJadwalGroups={jadwalGroups}
                  allStatuses={statuses}
                  picWaContacts={picWaContacts}
                  adminAccounts={adminAccounts}
                  canEdit={canEditSchedule || canManageUsers}
                  onSaveEmployee={handleSaveEmployee}
                  onDeleteEmployee={handleDeleteEmployee}
                />
              )}

              {canManageUsers && activeTab === 'settings' && (
                <ShiftSettingsView
                  shiftCodes={shiftCodes}
                  onUpdateShiftCodes={(next) => {
                    setShiftCodes(next);
                    scheduleGasPush(false);
                  }}
                  onResetShiftCodes={() => {
                    setShiftCodes(DEFAULT_SHIFT_CODES);
                    scheduleGasPush(true);
                    showToast('22 kode jam kerja bawaan (termasuk PJLP & DLAW/DLAK/DLP/SAKIT/UPACARA) dikembalikan.');
                  }}
                  holidays={holidays}
                  onUpdateHolidays={handleUpdateHolidays}
                  spreadsheetDb={spreadsheetDb}
                  autoRefreshSeconds={autoRefreshSeconds}
                  onUpdateSpreadsheetDb={(next) => {
                    setSpreadsheetDb(next);
                  }}
                  onSaveGlobalGasConfig={handleSaveGlobalGasConfig}
                  onSyncSpreadsheetResult={handleSyncSpreadsheetResult}
                  onGetDatabasePayload={handleGetDatabasePayload}
                  onApplyGasPullData={handleApplyGasPullData}
                  onRecordGasVersion={handleRecordGasVersion}
                  onToast={showToast}
                  onOpenCsvImport={() => setImportModalOpen(true)}
                  onExportJsonBackup={handleExportJsonBackup}
                  onImportJsonBackup={handleImportJsonBackup}
                  adminAccounts={adminAccounts}
                  currentAdmin={activeAdmin}
                  onUpdateAdminAccounts={(next) => {
                    setAdminAccounts(next);
                    scheduleGasPush(true);
                    showToast('Daftar akun Admin/PIC berhasil diperbarui.');
                  }}
                  picWaContacts={picWaContacts}
                  onUpdatePicWaContacts={(next) => {
                    setPicWaContacts(next);
                    scheduleGasPush(true);
                    showToast('Kontak WhatsApp PIC per Validasi Unit Kerja berhasil disimpan.');
                  }}
                  year={filters.year}
                  month={filters.month}
                  onResetAllAppData={handleResetAllAppData}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Discreet Admin / PIC Login Modal */}
      <AdminLoginModal
        open={adminLoginOpen}
        accounts={adminAccounts}
        onClose={() => setAdminLoginOpen(false)}
        onSuccess={handleAdminLoginSuccess}
      />

      {/* CSV Import Modal (Schedule editors only) */}
      {canEditSchedule && (
        <ImportModal
          open={importModalOpen}
          year={filters.year}
          month={filters.month}
          onClose={() => setImportModalOpen(false)}
          onApplyImport={handleApplyImport}
        />
      )}

      {/* PDF Report Export Modal */}
      <PdfExportModal
        key={`${pdfModalOpen}-${pdfReportType}-${filters.year}-${filters.month}`}
        open={pdfModalOpen}
        defaultReportType={pdfReportType}
        employees={filteredEmployees.length > 0 ? filteredEmployees : employees}
        schedules={effectiveSchedules}
        monthSchedule={currentMonthSchedule}
        shiftCodes={shiftCodes}
        holidays={holidays}
        leaveQuotas={leaveQuotas}
        leaveSettings={leaveSettings}
        leaveRequests={leaveRequests}
        fieldReports={fieldReports}
        canPrintFieldReportRecap={canValidateFieldReports}
        filters={filters}
        onClose={() => setPdfModalOpen(false)}
        onGenerated={(filename: string, mode: PdfDeliveryMode) =>
          showToast(
            mode === 'new-tab'
              ? `Laporan PDF dibuka di tab baru: ${filename}`
              : `Laporan PDF berhasil diunduh: ${filename}`
          )
        }
      />

      {/* Smart Android Floating Bottom Navigation Dock & Sheet */}
      <MobileFloatingNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        leaveCountThisMonth={leaveCountThisMonth}
        pendingLeaveCount={pendingLeaveCount}
        pendingFieldReportCount={
          canValidateFieldReports ? pendingFieldReportCount : 0
        }
        isAdmin={isAdmin}
        canAccessAdminMenus={hasFullAdminMenus}
        canValidateLeave={canValidateLeave}
        canManageUsers={canManageUsers}
        currentAdmin={activeAdmin}
        facilities={facilities}
        selectedFacility={filters.tempatTugas}
        onQuickFilterFacility={(fac) => {
          handlePatchFilters({ tempatTugas: fac });
          if (activeTab === 'settings') setActiveTab('sheet');
        }}
        onOpenAdminLogin={() => setAdminLoginOpen(true)}
        onLogoutAdmin={handleLogoutAdmin}
        onOpenPdfExport={() => openPdfModal()}
        onExportCsv={handleExportCsv}
      />

      {/* Toast Notification (positioned cleanly above mobile floating dock) */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-24 inset-x-4 sm:inset-x-auto sm:right-5 lg:bottom-5 z-50 flex items-center gap-2 px-4 py-3 bg-[#0C1B24] text-white text-xs font-medium rounded-xl border border-white/10 shadow-xl max-w-md mx-auto sm:mx-0"
          >
            <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
