'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2 } from 'lucide-react';
import {
  ActiveTab,
  AdminAccount,
  Employee,
  FilterState,
  HolidayItem,
  LeaveQuotaMap,
  LeaveRequest,
  LeaveSettings,
  ReportPeriodMode,
  ScheduleStore,
  ShiftCodeConfig,
  SpreadsheetDbConfig,
} from '@/lib/types';
import {
  DEFAULT_HOLIDAYS,
  DEFAULT_SHIFT_CODES,
  generateEmployeeMonthSchedule,
  generateMonthScheduleForEmployees,
  getDaysInMonth,
  getMonthKey,
  INDONESIAN_MONTHS,
} from '@/lib/schedule-defaults';
import {
  exportLeaveRecapToCsv,
  exportMonthToCsv,
  exportRecapToCsv,
  ImportedCsvResult,
  triggerCsvDownload,
} from '@/lib/csv';
import { DEFAULT_LEAVE_SETTINGS, isLeaveCode } from '@/lib/leave-utils';
import { computeWorkReport, exportWorkReportToCsv } from '@/lib/report-utils';
import { getDefaultAdminAccounts } from '@/lib/auth-utils';
import Sidebar from './Sidebar';
import TopHeader from './TopHeader';
import FilterBar from './FilterBar';
import ScheduleGrid from './ScheduleGrid';
import LeaveCalendarView from './LeaveCalendarView';
import LeaveRequestView from './LeaveRequestView';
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
import { PdfReportType } from '@/lib/pdf-export';

const STORAGE_KEYS = {
  employees: 'pkm_kss_employees_v1',
  schedules: 'pkm_kss_schedules_v2',
  shiftCodes: 'pkm_kss_shift_codes_v3',
  holidays: 'pkm_kss_holidays_v1',
  refUrl: 'pkm_kss_ref_url_v1',
  leaveQuotas: 'pkm_kss_leave_quotas_v1',
  leaveSettings: 'pkm_kss_leave_settings_v1',
  leaveRequests: 'pkm_kss_leave_requests_v1',
  adminAccounts: 'pkm_kss_admin_accounts_v1',
  spreadsheetDb: 'pkm_kss_spreadsheet_db_v1',
};

const ADMIN_SESSION_KEY = 'pkm_kss_admin_session_v1';

const DEFAULT_SPREADSHEET_DB: SpreadsheetDbConfig = {
  sheetUrl: '',
  sheetName: 'Jam Kerja',
  lastSyncedAt: undefined,
  lastSyncSummary: '',
};

const DEFAULT_FILTERS: FilterState = {
  year: 2026,
  month: 1, // Januari 2026 (matches uploaded spreadsheet header)
  tempatTugas: '',
  jadwalJamKerja: '',
  statusKepegawaian: '',
  jabatan: '',
  shiftCodeFilter: '',
  shiftCodeDay: 'all',
  search: '',
};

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
  const [activeTab, setActiveTab] = React.useState<ActiveTab>('sheet');
  const [reportMode, setReportMode] =
    React.useState<ReportPeriodMode>('monthly');
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [importModalOpen, setImportModalOpen] = React.useState(false);
  const [pdfModalOpen, setPdfModalOpen] = React.useState(false);
  const [pdfReportType, setPdfReportType] =
    React.useState<PdfReportType>('schedule');
  const [adminLoginOpen, setAdminLoginOpen] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);

  const [employees, setEmployees] = React.useState<Employee[]>(initialEmployees);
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
  const [adminAccounts, setAdminAccounts] = React.useState<AdminAccount[]>([]);
  const [currentAdmin, setCurrentAdmin] = React.useState<AdminAccount | null>(
    null
  );
  const [schedules, setSchedules] = React.useState<ScheduleStore>(() => ({
    '2026-01': generateMonthScheduleForEmployees(
      initialEmployees,
      2026,
      1,
      DEFAULT_HOLIDAYS
    ),
  }));
  const [hydrated, setHydrated] = React.useState(false);
  const [filters, setFilters] = React.useState<FilterState>(DEFAULT_FILTERS);

  const isAdmin = currentAdmin !== null;

  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = React.useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

  // Load persisted data, default admin accounts, session, and URL secret trigger once on mount
  React.useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      try {
        const savedEmp = localStorage.getItem(STORAGE_KEYS.employees);
        if (savedEmp) {
          const parsed = JSON.parse(savedEmp) as Employee[];
          if (Array.isArray(parsed) && parsed.length > 0) setEmployees(parsed);
        }
        const savedShifts = localStorage.getItem(STORAGE_KEYS.shiftCodes);
        if (savedShifts) {
          const parsed = JSON.parse(savedShifts) as ShiftCodeConfig[];
          if (Array.isArray(parsed) && parsed.length > 0) setShiftCodes(parsed);
        }
        const savedHol = localStorage.getItem(STORAGE_KEYS.holidays);
        if (savedHol) {
          const parsed = JSON.parse(savedHol) as HolidayItem[];
          if (Array.isArray(parsed)) setHolidays(parsed);
        }
        const savedSched = localStorage.getItem(STORAGE_KEYS.schedules);
        if (savedSched) {
          const parsed = JSON.parse(savedSched) as ScheduleStore;
          if (parsed && typeof parsed === 'object') setSchedules(parsed);
        }

        const savedDb = localStorage.getItem(STORAGE_KEYS.spreadsheetDb);
        if (savedDb) {
          const parsed = JSON.parse(savedDb) as Partial<SpreadsheetDbConfig>;
          if (parsed && typeof parsed === 'object') {
            setSpreadsheetDb((prev) => ({ ...prev, ...parsed }));
          }
        } else {
          const legacyUrl = localStorage.getItem(STORAGE_KEYS.refUrl);
          if (legacyUrl) {
            setSpreadsheetDb((prev) => ({ ...prev, sheetUrl: legacyUrl }));
          }
        }

        const savedQuotas = localStorage.getItem(STORAGE_KEYS.leaveQuotas);
        if (savedQuotas) {
          const parsed = JSON.parse(savedQuotas) as LeaveQuotaMap;
          if (parsed && typeof parsed === 'object') setLeaveQuotas(parsed);
        }
        const savedLeaveSettings = localStorage.getItem(
          STORAGE_KEYS.leaveSettings
        );
        if (savedLeaveSettings) {
          const parsed = JSON.parse(savedLeaveSettings) as Partial<LeaveSettings>;
          if (parsed && typeof parsed === 'object') {
            setLeaveSettings((prev) => ({ ...prev, ...parsed }));
          }
        }
        const savedRequests = localStorage.getItem(STORAGE_KEYS.leaveRequests);
        if (savedRequests) {
          const parsed = JSON.parse(savedRequests) as LeaveRequest[];
          if (Array.isArray(parsed)) setLeaveRequests(parsed);
        }

        let resolvedAccounts: AdminAccount[] = [];
        const savedAccounts = localStorage.getItem(STORAGE_KEYS.adminAccounts);
        if (savedAccounts) {
          const parsed = JSON.parse(savedAccounts) as AdminAccount[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            resolvedAccounts = parsed;
          }
        }
        if (resolvedAccounts.length === 0) {
          resolvedAccounts = await getDefaultAdminAccounts();
        }
        if (!active) return;
        setAdminAccounts(resolvedAccounts);

        const savedAdminId = sessionStorage.getItem(ADMIN_SESSION_KEY);
        if (savedAdminId) {
          const matchedAdmin = resolvedAccounts.find(
            (acc) => acc.id === savedAdminId
          );
          if (matchedAdmin) {
            setCurrentAdmin(matchedAdmin);
          }
        }

        // Check discreet URL portal trigger (?portal=admin or #admin)
        const url = new URL(window.location.href);
        const wantsPortal =
          url.searchParams.get('portal') === 'admin' ||
          url.hash === '#admin';
        if (wantsPortal) {
          url.searchParams.delete('portal');
          if (url.hash === '#admin') url.hash = '';
          window.history.replaceState({}, '', url.pathname + url.search);
          if (!savedAdminId) {
            setAdminLoginOpen(true);
          }
        }
      } catch {
        // Ignore corrupt storage and continue with clean defaults
        const defaults = await getDefaultAdminAccounts();
        if (active) setAdminAccounts(defaults);
      } finally {
        if (active) setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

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

  // Persist changes back to localStorage after initial hydration
  React.useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.employees, JSON.stringify(employees));
    } catch {
      // Ignore quota errors
    }
  }, [employees, hydrated]);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.schedules, JSON.stringify(schedules));
    } catch {
      // Ignore quota errors
    }
  }, [schedules, hydrated]);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.shiftCodes, JSON.stringify(shiftCodes));
    } catch {
      // Ignore quota errors
    }
  }, [shiftCodes, hydrated]);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.holidays, JSON.stringify(holidays));
    } catch {
      // Ignore quota errors
    }
  }, [holidays, hydrated]);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEYS.leaveQuotas,
        JSON.stringify(leaveQuotas)
      );
    } catch {
      // Ignore quota errors
    }
  }, [leaveQuotas, hydrated]);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEYS.leaveSettings,
        JSON.stringify(leaveSettings)
      );
    } catch {
      // Ignore quota errors
    }
  }, [leaveSettings, hydrated]);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEYS.leaveRequests,
        JSON.stringify(leaveRequests)
      );
    } catch {
      // Ignore quota errors
    }
  }, [leaveRequests, hydrated]);

  React.useEffect(() => {
    if (!hydrated || adminAccounts.length === 0) return;
    try {
      localStorage.setItem(
        STORAGE_KEYS.adminAccounts,
        JSON.stringify(adminAccounts)
      );
    } catch {
      // Ignore quota errors
    }
  }, [adminAccounts, hydrated]);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      const { gasApiToken: _omittedToken, ...safeDbConfig } = spreadsheetDb;
      void _omittedToken;
      localStorage.setItem(
        STORAGE_KEYS.spreadsheetDb,
        JSON.stringify(safeDbConfig)
      );
    } catch {
      // Ignore quota errors
    }
  }, [spreadsheetDb, hydrated]);

  const monthKey = getMonthKey(filters.year, filters.month);

  // Automatically apply default schedule rules (Sabtu/Minggu/Libur Nasional = OFF,
  // Rajal: Sen=Rajal S, Sel-Kam=Rajal N, Jum=Rajal J; Manajemen: Sen-Kam=Normal, Jum=Normal J)
  // for any month that has not yet been manually modified.
  const currentMonthSchedule = React.useMemo(() => {
    if (schedules[monthKey]) {
      return schedules[monthKey];
    }
    return generateMonthScheduleForEmployees(
      employees,
      filters.year,
      filters.month,
      holidays
    );
  }, [schedules, monthKey, employees, filters.year, filters.month, holidays]);

  // Count total leave days (CT) this month across all employees for sidebar indicator
  const leaveCountThisMonth = React.useMemo(() => {
    const days = getDaysInMonth(filters.year, filters.month);
    let total = 0;
    for (const emp of employees) {
      const row = currentMonthSchedule[emp.id];
      if (!row) continue;
      for (let d = 1; d <= days; d++) {
        if (isLeaveCode(row[d])) total++;
      }
    }
    return total;
  }, [employees, currentMonthSchedule, filters.year, filters.month]);

  const pendingLeaveCount = React.useMemo(
    () => leaveRequests.filter((r) => r.status === 'pending').length,
    [leaveRequests]
  );

  // Distinct filter options derived from live employee roster
  const { facilities, jadwalGroups, statuses, jabatans } = React.useMemo(() => {
    const facSet = new Set<string>();
    const grpSet = new Set<string>();
    const stSet = new Set<string>();
    const jabSet = new Set<string>();
    for (const e of employees) {
      if (e.tempatTugas) facSet.add(e.tempatTugas);
      if (e.jadwalJamKerja) grpSet.add(e.jadwalJamKerja);
      if (e.statusKepegawaian) stSet.add(e.statusKepegawaian);
      if (e.jabatan) jabSet.add(e.jabatan);
    }
    return {
      facilities: Array.from(facSet).sort(),
      jadwalGroups: Array.from(grpSet),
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
      ...DEFAULT_FILTERS,
      year: prev.year,
      month: prev.month,
    }));
  }, []);

  const handleSelectTab = React.useCallback(
    (tab: ActiveTab) => {
      if (!isAdmin && ADMIN_ONLY_TABS.has(tab)) {
        return;
      }
      setActiveTab(tab);
    },
    [isAdmin]
  );

  const handleAdminLoginSuccess = React.useCallback(
    (account: AdminAccount) => {
      setCurrentAdmin(account);
      try {
        sessionStorage.setItem(ADMIN_SESSION_KEY, account.id);
      } catch {
        // Ignore session storage errors
      }
      showToast(`Masuk sebagai ${account.displayName} (${account.roleTitle}).`);
    },
    [showToast]
  );

  const handleLogoutAdmin = React.useCallback(() => {
    setCurrentAdmin(null);
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // Ignore
    }
    setActiveTab((prev) => (ADMIN_ONLY_TABS.has(prev) ? 'sheet' : prev));
    showToast('Keluar dari mode Admin/PIC.');
  }, [showToast]);

  const handleSetCell = React.useCallback(
    (employeeId: string, day: number, code: string) => {
      if (!isAdmin) return;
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
    [isAdmin, monthKey, employees, filters.year, filters.month, holidays]
  );

  const handleAutoFillFiltered = React.useCallback(() => {
    if (!isAdmin) return;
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
      `Pola jadwal otomatis diterapkan untuk ${filteredEmployees.length} pegawai (${INDONESIAN_MONTHS[filters.month - 1]} ${filters.year}).`
    );
  }, [
    isAdmin,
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
      if (!isAdmin) return;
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
      showToast(`Pola otomatis diterapkan untuk ${emp.nama}.`);
    },
    [isAdmin, holidays, monthKey, employees, filters.year, filters.month, showToast]
  );

  const handleClearRow = React.useCallback(
    (emp: Employee) => {
      if (!isAdmin) return;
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
      showToast(`Jadwal ${emp.nama} dikosongkan.`);
    },
    [isAdmin, monthKey, employees, filters.year, filters.month, holidays, showToast]
  );

  const handleCopyPreviousMonth = React.useCallback(() => {
    if (!isAdmin) return;
    const prevMonth = filters.month === 1 ? 12 : filters.month - 1;
    const prevYear = filters.month === 1 ? filters.year - 1 : filters.year;
    const prevKey = getMonthKey(prevYear, prevMonth);
    const source =
      schedules[prevKey] ||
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
      `Jadwal disalin dari ${INDONESIAN_MONTHS[prevMonth - 1]} ${prevYear} untuk ${filteredEmployees.length} pegawai.`
    );
  }, [
    isAdmin,
    filters.month,
    filters.year,
    schedules,
    employees,
    holidays,
    monthKey,
    filteredEmployees,
    showToast,
  ]);

  const handleClearFiltered = React.useCallback(() => {
    if (!isAdmin) return;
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
      `Jadwal dikosongkan untuk ${filteredEmployees.length} pegawai pada ${INDONESIAN_MONTHS[filters.month - 1]} ${filters.year}.`
    );
  }, [
    isAdmin,
    monthKey,
    employees,
    holidays,
    filteredEmployees,
    filters.month,
    filters.year,
    showToast,
  ]);

  const handleUpdateHolidays = React.useCallback(
    (nextHolidays: HolidayItem[]) => {
      if (!isAdmin) return;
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
      }
    },
    [isAdmin, holidays, showToast]
  );

  const handleAssignLeave = React.useCallback(
    (employeeId: string, day: number) => {
      if (!isAdmin) return;
      handleSetCell(employeeId, day, 'CT');
      const emp = employees.find((e) => e.id === employeeId);
      showToast(
        `${emp ? emp.nama : 'Pegawai'} ditetapkan Cuti (CT) pada ${day} ${INDONESIAN_MONTHS[filters.month - 1]} ${filters.year}.`
      );
    },
    [isAdmin, handleSetCell, employees, filters.month, filters.year, showToast]
  );

  const handleCancelLeave = React.useCallback(
    (emp: Employee, day: number) => {
      if (!isAdmin) return;
      const holidayDates = new Set(holidays.map((h) => h.date));
      const defaultRow = generateEmployeeMonthSchedule(
        emp,
        filters.year,
        filters.month,
        holidayDates
      );
      const restoredCode = defaultRow[day] || '';
      handleSetCell(emp.id, day, restoredCode);
      showToast(
        `Cuti ${emp.nama} tgl ${day} dibatalkan (dikembalikan ke ${restoredCode || 'kosong'}).`
      );
    },
    [isAdmin, holidays, filters.year, filters.month, handleSetCell, showToast]
  );

  // Employee Leave Request Submission (Open without login!)
  const handleSubmitLeaveRequest = React.useCallback(
    (payload: Omit<LeaveRequest, 'id' | 'status' | 'createdAt'>) => {
      const newReq: LeaveRequest = {
        ...payload,
        id: `lr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      setLeaveRequests((prev) => [newReq, ...prev]);

      // Optional automatic push to Google Apps Script DB_PERMOHONAN_CUTI when configured
      if (spreadsheetDb.gasAutoSyncLeave && spreadsheetDb.gasWebAppUrl) {
        fetch('/api/gas-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            webAppUrl: spreadsheetDb.gasWebAppUrl,
            token: spreadsheetDb.gasApiToken || '',
            action: 'submitLeaveRequest',
            payload: newReq,
          }),
        }).catch(() => {
          // Keep local record intact even if GAS endpoint is temporarily unreachable
        });
      }

      showToast(
        `Permohonan ${payload.leaveCode} untuk ${payload.employeeName} (${payload.dates.length} hari) terkirim menunggu validasi PIC/Pimpinan.`
      );
    },
    [
      spreadsheetDb.gasAutoSyncLeave,
      spreadsheetDb.gasWebAppUrl,
      spreadsheetDb.gasApiToken,
      showToast,
    ]
  );

  // Admin / PIC Approves Leave Request -> Auto-writes CT / IZIN across all affected months
  const handleApproveLeaveRequest = React.useCallback(
    (requestId: string, note: string) => {
      if (!isAdmin || !currentAdmin) return;
      const target = leaveRequests.find((r) => r.id === requestId);
      if (!target) return;

      setSchedules((prev) => {
        const nextStore = { ...prev };
        for (const d of target.dates) {
          const mKey = getMonthKey(d.year, d.month);
          const baseMonth =
            nextStore[mKey] ||
            generateMonthScheduleForEmployees(
              employees,
              d.year,
              d.month,
              holidays
            );
          const existingEmpRow = { ...(baseMonth[target.employeeId] || {}) };
          existingEmpRow[d.day] = target.leaveCode;
          nextStore[mKey] = {
            ...baseMonth,
            [target.employeeId]: existingEmpRow,
          };
        }
        return nextStore;
      });

      setLeaveRequests((prev) =>
        prev.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: 'approved',
                validatedBy: currentAdmin.displayName,
                validatedRole: currentAdmin.roleTitle,
                validatedAt: new Date().toISOString(),
                validatorNote: note.trim() || undefined,
              }
            : r
        )
      );

      showToast(
        `Permohonan ${target.employeeName} disetujui. ${target.dates.length} hari otomatis masuk Kalender Cuti & Sheet Jam Kerja (${target.leaveCode}).`
      );
    },
    [isAdmin, currentAdmin, leaveRequests, employees, holidays, showToast]
  );

  // Admin / PIC Rejects Leave Request
  const handleRejectLeaveRequest = React.useCallback(
    (requestId: string, note: string) => {
      if (!isAdmin || !currentAdmin) return;
      const target = leaveRequests.find((r) => r.id === requestId);
      if (!target) return;

      setLeaveRequests((prev) =>
        prev.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: 'rejected',
                validatedBy: currentAdmin.displayName,
                validatedRole: currentAdmin.roleTitle,
                validatedAt: new Date().toISOString(),
                validatorNote: note.trim() || 'Ditolak oleh PIC/Pimpinan',
              }
            : r
        )
      );
      showToast(`Permohonan cuti ${target.employeeName} ditolak.`);
    },
    [isAdmin, currentAdmin, leaveRequests, showToast]
  );

  // Admin / PIC Revokes Approved Leave Request -> Restores default employee schedule for those dates
  const handleRevokeApproval = React.useCallback(
    (requestId: string) => {
      if (!isAdmin || !currentAdmin) return;
      const target = leaveRequests.find((r) => r.id === requestId);
      if (!target) return;

      const emp = employees.find((e) => e.id === target.employeeId);
      const holidayDates = new Set(holidays.map((h) => h.date));

      setSchedules((prev) => {
        const nextStore = { ...prev };
        for (const d of target.dates) {
          const mKey = getMonthKey(d.year, d.month);
          const baseMonth =
            nextStore[mKey] ||
            generateMonthScheduleForEmployees(
              employees,
              d.year,
              d.month,
              holidays
            );
          const existingEmpRow = { ...(baseMonth[target.employeeId] || {}) };
          if (emp) {
            const defaultRow = generateEmployeeMonthSchedule(
              emp,
              d.year,
              d.month,
              holidayDates
            );
            if (defaultRow[d.day]) {
              existingEmpRow[d.day] = defaultRow[d.day];
            } else {
              delete existingEmpRow[d.day];
            }
          } else {
            delete existingEmpRow[d.day];
          }
          nextStore[mKey] = {
            ...baseMonth,
            [target.employeeId]: existingEmpRow,
          };
        }
        return nextStore;
      });

      setLeaveRequests((prev) =>
        prev.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: 'rejected',
                validatedBy: currentAdmin.displayName,
                validatedRole: currentAdmin.roleTitle,
                validatedAt: new Date().toISOString(),
                validatorNote: 'Persetujuan dibatalkan oleh PIC/Admin',
              }
            : r
        )
      );

      showToast(
        `Persetujuan cuti ${target.employeeName} dibatalkan dan jadwal kerja dikembalikan ke pola bawaan.`
      );
    },
    [isAdmin, currentAdmin, leaveRequests, employees, holidays, showToast]
  );

  const handleUpdateEmployeeQuota = React.useCallback(
    (empId: string, quota: number) => {
      if (!isAdmin) return;
      setLeaveQuotas((prev) => ({ ...prev, [empId]: quota }));
    },
    [isAdmin]
  );

  const handleUpdateLeaveSettings = React.useCallback(
    (patch: Partial<LeaveSettings>) => {
      if (!isAdmin) return;
      setLeaveSettings((prev) => ({ ...prev, ...patch }));
    },
    [isAdmin]
  );

  const openPdfModal = React.useCallback(
    (type?: PdfReportType) => {
      if (type) {
        setPdfReportType(type);
      } else if (activeTab === 'reports') {
        setPdfReportType(
          reportMode === 'annual' ? 'annual-report' : 'monthly-report'
        );
      } else if (activeTab === 'recap') {
        setPdfReportType('recap');
      } else if (
        activeTab === 'leave-recap' ||
        activeTab === 'leave-calendar'
      ) {
        setPdfReportType('leave-recap');
      } else {
        setPdfReportType('schedule');
      }
      setPdfModalOpen(true);
    },
    [activeTab, reportMode]
  );

  const handleExportLeaveCsv = React.useCallback(() => {
    const targetList =
      filteredEmployees.length > 0 ? filteredEmployees : employees;
    const csv = exportLeaveRecapToCsv(
      targetList,
      schedules,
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
    schedules,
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
        schedules,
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
    filteredEmployees,
    employees,
    schedules,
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
      if (!isAdmin) return;
      if (replaceEmployees) {
        setEmployees(result.employees);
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
      showToast(
        `Impor berhasil: ${result.employees.length} pegawai, ${result.filledCellsCount} sel jadwal diterapkan.`
      );
    },
    [isAdmin, monthKey, showToast]
  );

  const handleSyncSpreadsheetResult = React.useCallback(
    (
      result: ImportedCsvResult,
      replaceEmployees: boolean,
      syncedUrl: string
    ) => {
      if (!isAdmin) return;
      if (replaceEmployees && result.employees.length > 0) {
        setEmployees(result.employees);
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
      showToast(`Sinkronisasi Google Sheets berhasil: ${summary}.`);
    },
    [isAdmin, monthKey, filters.month, filters.year, showToast]
  );

  const handleGetDatabasePayload = React.useCallback((): GasDatabasePayload => {
    // Ensure active month is included in schedules payload
    const mergedSchedules: ScheduleStore = {
      ...schedules,
      [monthKey]: currentMonthSchedule,
    };
    return {
      employees,
      schedules: mergedSchedules,
      leaveRequests,
      shiftCodes,
      holidays,
      leaveQuotas,
      leaveSettings,
    };
  }, [
    employees,
    schedules,
    monthKey,
    currentMonthSchedule,
    leaveRequests,
    shiftCodes,
    holidays,
    leaveQuotas,
    leaveSettings,
  ]);

  const handleApplyGasPullData = React.useCallback(
    (
      data: GasPullResponseData,
      meta: { spreadsheetName?: string; summary: string }
    ) => {
      if (!isAdmin) return;
      if (Array.isArray(data.employees) && data.employees.length > 0) {
        setEmployees(data.employees);
      }
      if (
        data.schedules &&
        typeof data.schedules === 'object' &&
        Object.keys(data.schedules).length > 0
      ) {
        setSchedules((prev) => ({ ...prev, ...data.schedules }));
      }
      if (Array.isArray(data.leaveRequests)) {
        setLeaveRequests(data.leaveRequests);
      }
      if (Array.isArray(data.shiftCodes) && data.shiftCodes.length > 0) {
        setShiftCodes(data.shiftCodes);
      }
      if (Array.isArray(data.holidays) && data.holidays.length > 0) {
        setHolidays(data.holidays);
      }
      if (data.leaveQuotas && typeof data.leaveQuotas === 'object') {
        setLeaveQuotas(data.leaveQuotas);
      }
      if (data.leaveSettings && typeof data.leaveSettings === 'object') {
        setLeaveSettings((prev) => ({
          ...prev,
          ...(data.leaveSettings as Partial<LeaveSettings>),
        }));
      }
      setSpreadsheetDb((prev) => ({
        ...prev,
        gasSpreadsheetName: meta.spreadsheetName || prev.gasSpreadsheetName,
        gasLastSyncedAt: new Date().toISOString(),
        gasLastSyncSummary: meta.summary,
      }));
      showToast(`Sinkronisasi Pull GAS berhasil: ${meta.summary}.`);
    },
    [isAdmin, showToast]
  );

  const handleExportJsonBackup = React.useCallback(() => {
    const { gasApiToken: _omittedToken, ...safeSpreadsheetDb } = spreadsheetDb;
    void _omittedToken;
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      employees,
      schedules,
      shiftCodes,
      holidays,
      leaveQuotas,
      leaveSettings,
      leaveRequests,
      spreadsheetDb: safeSpreadsheetDb,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const stamp = new Date().toISOString().slice(0, 10);
    link.download = `BACKUP_KALENDER_PEGAWAI_PKMKSS_${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Backup database JSON lengkap berhasil diunduh.');
  }, [
    employees,
    schedules,
    shiftCodes,
    holidays,
    leaveQuotas,
    leaveSettings,
    leaveRequests,
    spreadsheetDb,
    showToast,
  ]);

  const handleImportJsonBackup = React.useCallback(
    (jsonText: string) => {
      if (!isAdmin) return;
      try {
        const parsed = JSON.parse(jsonText) as Record<string, unknown>;
        if (!parsed || typeof parsed !== 'object') {
          showToast('Format file backup JSON tidak valid.');
          return;
        }
        if (Array.isArray(parsed.employees) && parsed.employees.length > 0) {
          setEmployees(parsed.employees as Employee[]);
        }
        if (parsed.schedules && typeof parsed.schedules === 'object') {
          setSchedules(parsed.schedules as ScheduleStore);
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
          setLeaveRequests(parsed.leaveRequests as LeaveRequest[]);
        }
        if (parsed.spreadsheetDb && typeof parsed.spreadsheetDb === 'object') {
          setSpreadsheetDb((prev) => ({
            ...prev,
            ...(parsed.spreadsheetDb as Partial<SpreadsheetDbConfig>),
          }));
        }
        showToast('Database berhasil dipulihkan dari file backup JSON.');
      } catch {
        showToast('Gagal membaca file backup JSON. Pastikan file tidak rusak.');
      }
    },
    [isAdmin, showToast]
  );

  const handleSaveEmployee = React.useCallback(
    (emp: Employee, isNew: boolean) => {
      if (!isAdmin) return;
      setEmployees((prev) => {
        if (isNew) {
          const maxNo = prev.reduce((acc, item) => Math.max(acc, item.no), 0);
          return [...prev, { ...emp, no: maxNo + 1 }];
        }
        return prev.map((item) => (item.id === emp.id ? emp : item));
      });
      showToast(
        isNew
          ? `Pegawai ${emp.nama} berhasil ditambahkan.`
          : `Data ${emp.nama} berhasil diperbarui.`
      );
    },
    [isAdmin, showToast]
  );

  const handleDeleteEmployee = React.useCallback(
    (empId: string) => {
      if (!isAdmin) return;
      setEmployees((prev) => prev.filter((e) => e.id !== empId));
      showToast('Data pegawai berhasil dihapus.');
    },
    [isAdmin, showToast]
  );

  const handleResetAllAppData = React.useCallback(() => {
    if (!isAdmin) return;
    try {
      Object.values(STORAGE_KEYS).forEach((k) => {
        if (k !== STORAGE_KEYS.adminAccounts) {
          localStorage.removeItem(k);
        }
      });
    } catch {
      // Ignore
    }
    setEmployees(initialEmployees);
    setShiftCodes(DEFAULT_SHIFT_CODES);
    setHolidays(DEFAULT_HOLIDAYS);
    setSpreadsheetDb(DEFAULT_SPREADSHEET_DB);
    setLeaveQuotas({});
    setLeaveSettings(DEFAULT_LEAVE_SETTINGS);
    setLeaveRequests([]);
    setSchedules({
      '2026-01': generateMonthScheduleForEmployees(
        initialEmployees,
        2026,
        1,
        DEFAULT_HOLIDAYS
      ),
    });
    setFilters(DEFAULT_FILTERS);
    showToast('Data dikembalikan ke spreadsheet awal (157 pegawai).');
  }, [isAdmin, initialEmployees, showToast]);

  const showFilterBar =
    activeTab !== 'settings' &&
    activeTab !== 'reports' &&
    !(activeTab === 'leave-request' && !isAdmin);

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        employees={employees}
        selectedFacility={filters.tempatTugas}
        onQuickFilterFacility={(fac) => {
          handlePatchFilters({ tempatTugas: fac });
          if (activeTab === 'settings') setActiveTab('sheet');
        }}
        leaveCountThisMonth={leaveCountThisMonth}
        pendingLeaveCount={pendingLeaveCount}
        isAdmin={isAdmin}
        currentAdmin={currentAdmin}
        onSecretAdminTrigger={() => setAdminLoginOpen(true)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopHeader
          activeTab={activeTab}
          year={filters.year}
          month={filters.month}
          isAdmin={isAdmin}
          onLogoutAdmin={handleLogoutAdmin}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenPdfExport={() => openPdfModal()}
          onExportCsv={handleExportCsv}
        />

        <main className="flex-1 p-4 lg:p-6 space-y-4 max-w-[1680px] w-full mx-auto">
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
              key={`${activeTab}-${isAdmin ? 'admin' : 'public'}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'sheet' && (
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
                  readOnly={!isAdmin}
                />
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
                  onAssignLeave={handleAssignLeave}
                  onCancelLeave={handleCancelLeave}
                  onGoToSheet={() => setActiveTab('sheet')}
                  onGoToLeaveRequest={() => setActiveTab('leave-request')}
                  readOnly={!isAdmin}
                />
              )}

              {activeTab === 'leave-request' && (
                <LeaveRequestView
                  isAdmin={isAdmin}
                  allEmployees={employees}
                  facilities={facilities}
                  schedules={schedules}
                  currentMonthSchedule={currentMonthSchedule}
                  holidays={holidays}
                  year={filters.year}
                  month={filters.month}
                  activeFacilityFilter={filters.tempatTugas}
                  searchQuery={filters.search}
                  leaveQuotas={leaveQuotas}
                  leaveSettings={leaveSettings}
                  leaveRequests={leaveRequests}
                  onSubmitRequest={handleSubmitLeaveRequest}
                  onApproveRequest={handleApproveLeaveRequest}
                  onRejectRequest={handleRejectLeaveRequest}
                  onRevokeApproval={handleRevokeApproval}
                />
              )}

              {isAdmin && activeTab === 'leave-recap' && (
                <LeaveRecapView
                  employees={filteredEmployees}
                  allEmployees={employees}
                  schedules={schedules}
                  monthSchedule={currentMonthSchedule}
                  year={filters.year}
                  month={filters.month}
                  selectedFacility={filters.tempatTugas}
                  leaveQuotas={leaveQuotas}
                  leaveSettings={leaveSettings}
                  onUpdateEmployeeQuota={handleUpdateEmployeeQuota}
                  onUpdateLeaveSettings={handleUpdateLeaveSettings}
                  onSelectFacilityFilter={(fac) =>
                    handlePatchFilters({ tempatTugas: fac })
                  }
                  onExportLeaveCsv={handleExportLeaveCsv}
                  onOpenPdfLeaveRecap={() => openPdfModal('leave-recap')}
                />
              )}

              {isAdmin && activeTab === 'reports' && (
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
                  schedules={schedules}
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

              {isAdmin && activeTab === 'recap' && (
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

              {isAdmin && activeTab === 'employees' && (
                <EmployeeDirectoryView
                  employees={filteredEmployees}
                  allFacilities={facilities}
                  allJadwalGroups={jadwalGroups}
                  allStatuses={statuses}
                  onSaveEmployee={handleSaveEmployee}
                  onDeleteEmployee={handleDeleteEmployee}
                />
              )}

              {isAdmin && activeTab === 'settings' && (
                <ShiftSettingsView
                  shiftCodes={shiftCodes}
                  onUpdateShiftCodes={setShiftCodes}
                  onResetShiftCodes={() => {
                    setShiftCodes(DEFAULT_SHIFT_CODES);
                    showToast('13 kode jam kerja bawaan dikembalikan.');
                  }}
                  holidays={holidays}
                  onUpdateHolidays={handleUpdateHolidays}
                  spreadsheetDb={spreadsheetDb}
                  onUpdateSpreadsheetDb={(next) => {
                    setSpreadsheetDb(next);
                  }}
                  onSyncSpreadsheetResult={handleSyncSpreadsheetResult}
                  onGetDatabasePayload={handleGetDatabasePayload}
                  onApplyGasPullData={handleApplyGasPullData}
                  onToast={showToast}
                  onOpenCsvImport={() => setImportModalOpen(true)}
                  onExportJsonBackup={handleExportJsonBackup}
                  onImportJsonBackup={handleImportJsonBackup}
                  adminAccounts={adminAccounts}
                  currentAdmin={currentAdmin}
                  onUpdateAdminAccounts={(next) => {
                    setAdminAccounts(next);
                    showToast('Daftar akun Admin/PIC berhasil diperbarui.');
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

      {/* CSV Import Modal (Admin only) */}
      {isAdmin && (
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
        schedules={schedules}
        monthSchedule={currentMonthSchedule}
        shiftCodes={shiftCodes}
        holidays={holidays}
        leaveQuotas={leaveQuotas}
        leaveSettings={leaveSettings}
        filters={filters}
        onClose={() => setPdfModalOpen(false)}
        onGenerated={(filename) =>
          showToast(`Laporan PDF berhasil diunduh: ${filename}`)
        }
      />

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg shadow-lg max-w-md"
          >
            <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
