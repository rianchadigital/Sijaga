'use client';

import React from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Lock,
  MessageCircle,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdminAccount,
  Employee,
  HolidayItem,
  LeaveQuotaMap,
  LeaveRequest,
  LeaveRequestStatus,
  LeaveSettings,
  MonthSchedule,
  PicWaContactsMap,
  ScheduleStore,
} from '@/lib/types';
import {
  formatIsoDate,
  getCurrentPeriod,
  getMonthKey,
  getShortFacilityName,
  INDONESIAN_MONTHS,
} from '@/lib/schedule-defaults';
import {
  computeRequestedLeaveDates,
  getEmployeeAnnualLeaveCount,
  getEmployeeQuota,
  isLeaveCode,
} from '@/lib/leave-utils';
import {
  buildLeaveApprovalWhatsAppText,
  buildLeaveRequestWhatsAppText,
  buildLeaveRequestWhatsAppUrl,
  formatWhatsAppDisplay,
  getSijagaPortalUrl,
  normalizeWhatsAppNumber,
  resolveLeaveRequestPic,
} from '@/lib/whatsapp-utils';
import {
  canAccountValidateUnit,
  normalizeAdminAccount,
  normalizeLeaveRequestStatus,
  normalizeValidationUnit,
  resolvePicForValidationUnit,
} from '@/lib/validation-units';

interface LeaveRequestViewProps {
  isAdmin: boolean;
  currentAdmin: AdminAccount | null;
  adminAccounts: AdminAccount[];
  allEmployees: Employee[];
  facilities: string[];
  schedules: ScheduleStore;
  currentMonthSchedule: MonthSchedule;
  holidays: HolidayItem[];
  year: number;
  month: number;
  activeFacilityFilter: string;
  searchQuery: string;
  leaveQuotas: LeaveQuotaMap;
  leaveSettings: LeaveSettings;
  leaveRequests: LeaveRequest[];
  picWaContacts: PicWaContactsMap;
  onSubmitRequest: (
    payload: Omit<LeaveRequest, 'id' | 'status' | 'createdAt'>
  ) => void;
  onApproveRequest: (requestId: string, note: string) => void;
  onRejectRequest: (requestId: string, note: string) => void;
  onRevokeApproval: (requestId: string) => void;
  onViewInCalendar?: (year: number, month: number) => void;
}

function formatDateId(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${INDONESIAN_MONTHS[m - 1].slice(0, 3)} ${y}`;
}

function formatTimestamp(iso: string): string {
  try {
    const dt = new Date(iso);
    return dt.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function LeaveRequestView({
  isAdmin,
  currentAdmin,
  adminAccounts,
  allEmployees,
  facilities,
  schedules,
  currentMonthSchedule,
  holidays,
  year,
  month,
  activeFacilityFilter,
  searchQuery,
  leaveQuotas,
  leaveSettings,
  leaveRequests,
  picWaContacts,
  onSubmitRequest,
  onApproveRequest,
  onRejectRequest,
  onRevokeApproval,
  onViewInCalendar,
}: LeaveRequestViewProps) {
  const normalizedAdmin = React.useMemo(
    () => (currentAdmin ? normalizeAdminAccount(currentAdmin) : null),
    [currentAdmin]
  );
  const isUnitScopedPic = Boolean(
    normalizedAdmin &&
      normalizedAdmin.role === 'pic' &&
      normalizedAdmin.assignedUnits &&
      normalizedAdmin.assignedUnits.length > 0
  );

  const [adminSubTab, setAdminSubTab] = React.useState<'validate' | 'input'>(
    'validate'
  );
  const [statusFilter, setStatusFilter] = React.useState<
    'all' | LeaveRequestStatus
  >(isAdmin ? 'pending' : 'all');
  const [onlyMyUnits, setOnlyMyUnits] = React.useState<boolean>(
    isUnitScopedPic
  );

  const employeeById = React.useMemo(
    () => new Map(allEmployees.map((e) => [e.id, e])),
    [allEmployees]
  );

  // Form state (Public Employee Input — no login required)
  const todayPeriod = React.useMemo(() => getCurrentPeriod(), []);
  const defaultIso =
    year === todayPeriod.year && month === todayPeriod.month
      ? formatIsoDate(todayPeriod.year, todayPeriod.month, todayPeriod.day)
      : formatIsoDate(year, month, 1);
  const [formFacility, setFormFacility] = React.useState<string>(
    activeFacilityFilter || ''
  );
  const [selectedEmpId, setSelectedEmpId] = React.useState<string>('');
  const [empSearch, setEmpSearch] = React.useState<string>('');
  const [empDropdownOpen, setEmpDropdownOpen] = React.useState<boolean>(false);
  const [empHighlightIdx, setEmpHighlightIdx] = React.useState<number>(0);
  const empComboRef = React.useRef<HTMLDivElement>(null);

  // Replacement employee searchable combobox (sourced directly from database roster)
  const [replacementEmpId, setReplacementEmpId] = React.useState<string>('');
  const [repSearch, setRepSearch] = React.useState<string>('');
  const [repDropdownOpen, setRepDropdownOpen] = React.useState<boolean>(false);
  const [repHighlightIdx, setRepHighlightIdx] = React.useState<number>(0);
  const repComboRef = React.useRef<HTMLDivElement>(null);

  const subscribeNoop = React.useCallback(() => () => {}, []);
  const appValidationUrl = React.useSyncExternalStore(
    subscribeNoop,
    getSijagaPortalUrl,
    () => ''
  );

  React.useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        empComboRef.current &&
        !empComboRef.current.contains(e.target as Node)
      ) {
        setEmpDropdownOpen(false);
      }
      if (
        repComboRef.current &&
        !repComboRef.current.contains(e.target as Node)
      ) {
        setRepDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const [leaveCode, setLeaveCode] = React.useState<'CT' | 'IZIN'>('CT');
  const [startDate, setStartDate] = React.useState<string>(defaultIso);
  const [endDate, setEndDate] = React.useState<string>(defaultIso);
  const [skipOffDays, setSkipOffDays] = React.useState<boolean>(true);
  const [reason, setReason] = React.useState<string>('');
  const [contactPhone, setContactPhone] = React.useState<string>('');
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = React.useState<string | null>(
    null
  );
  const [lastSubmittedRequest, setLastSubmittedRequest] =
    React.useState<LeaveRequest | null>(null);
  const [copiedWaText, setCopiedWaText] = React.useState(false);
  const [lastApprovedWa, setLastApprovedWa] = React.useState<{
    requestId: string;
    employeeName: string;
    phoneDisplay: string;
    waUrl: string;
    waText: string;
  } | null>(null);
  const [copiedApprovedWaId, setCopiedApprovedWaId] = React.useState<
    string | null
  >(null);

  // Per-request validator note draft
  const [noteDrafts, setNoteDrafts] = React.useState<Record<string, string>>(
    {}
  );

  const formEmployeeOptions = React.useMemo(() => {
    if (!formFacility) return allEmployees;
    return allEmployees.filter((e) => e.tempatTugas === formFacility);
  }, [allEmployees, formFacility]);

  const filteredEmployeeOptions = React.useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return formEmployeeOptions;
    return formEmployeeOptions.filter((emp) => {
      const hay = `${emp.no} ${emp.nama} ${emp.nip} ${emp.jabatan} ${emp.tempatTugas} ${emp.validasiUnitKerja || ''} ${emp.statusKepegawaian}`.toLowerCase();
      return hay.includes(q);
    });
  }, [formEmployeeOptions, empSearch]);

  const selectedEmployee = React.useMemo(
    () => allEmployees.find((e) => e.id === selectedEmpId) || null,
    [allEmployees, selectedEmpId]
  );

  const selectedReplacement = React.useMemo(
    () => allEmployees.find((e) => e.id === replacementEmpId) || null,
    [allEmployees, replacementEmpId]
  );

  const filteredReplacementOptions = React.useMemo(() => {
    const q = repSearch.trim().toLowerCase();
    const candidates = allEmployees.filter((emp) => emp.id !== selectedEmpId);
    const matched = !q
      ? candidates
      : candidates.filter((emp) => {
          const hay = `${emp.no} ${emp.nama} ${emp.nip} ${emp.jabatan} ${emp.tempatTugas} ${emp.validasiUnitKerja || ''} ${emp.statusKepegawaian}`.toLowerCase();
          return hay.includes(q);
        });
    if (!selectedEmployee) return matched;
    // Prioritize colleagues from the same facility at the top of the list
    return [...matched].sort((a, b) => {
      const aSame = a.tempatTugas === selectedEmployee.tempatTugas ? 0 : 1;
      const bSame = b.tempatTugas === selectedEmployee.tempatTugas ? 0 : 1;
      if (aSame !== bSame) return aSame - bSame;
      return a.no - b.no;
    });
  }, [allEmployees, selectedEmpId, selectedEmployee, repSearch]);

  const handleSelectEmployeeOption = (emp: Employee) => {
    setSelectedEmpId(emp.id);
    setEmpSearch(emp.nama);
    setEmpDropdownOpen(false);
    setEmpHighlightIdx(0);
    if (replacementEmpId === emp.id) {
      setReplacementEmpId('');
      setRepSearch('');
    }
  };

  const handleSelectReplacementOption = (emp: Employee) => {
    setReplacementEmpId(emp.id);
    setRepSearch(emp.nama);
    setRepDropdownOpen(false);
    setRepHighlightIdx(0);
  };

  const currentMonthKey = getMonthKey(year, month);

  const selectedEmpBalance = React.useMemo(() => {
    if (!selectedEmployee) return null;
    const reqYear = Number(startDate.slice(0, 4)) || year;
    const used = getEmployeeAnnualLeaveCount(
      schedules,
      currentMonthKey,
      currentMonthSchedule,
      selectedEmployee.id,
      reqYear
    );
    const quota = getEmployeeQuota(
      selectedEmployee.id,
      leaveQuotas,
      leaveSettings.defaultAnnualQuota
    );
    return {
      year: reqYear,
      used,
      quota,
      remaining: quota - used,
    };
  }, [
    selectedEmployee,
    startDate,
    year,
    schedules,
    currentMonthKey,
    currentMonthSchedule,
    leaveQuotas,
    leaveSettings.defaultAnnualQuota,
  ]);

  const computedDates = React.useMemo(
    () => computeRequestedLeaveDates(startDate, endDate, holidays, skipOffDays),
    [startDate, endDate, holidays, skipOffDays]
  );

  // Check if any requested date exceeds facility concurrent leave capacity
  const capacityWarnings = React.useMemo(() => {
    if (!selectedEmployee || computedDates.dates.length === 0) return [];
    const unitStaff = allEmployees.filter(
      (e) => e.tempatTugas === selectedEmployee.tempatTugas
    );
    const maxAllowed = Math.max(
      1,
      Math.floor((unitStaff.length * leaveSettings.maxConcurrentPct) / 100)
    );

    const warnings: { iso: string; currentCount: number; maxAllowed: number }[] =
      [];

    for (const d of computedDates.dates) {
      const mKey = getMonthKey(d.year, d.month);
      const sched =
        mKey === currentMonthKey ? currentMonthSchedule : schedules[mKey];
      let onLeave = 0;
      if (sched) {
        for (const emp of unitStaff) {
          if (
            emp.id !== selectedEmployee.id &&
            isLeaveCode(sched[emp.id]?.[d.day])
          ) {
            onLeave++;
          }
        }
      }
      if (onLeave + 1 > maxAllowed) {
        warnings.push({
          iso: d.iso,
          currentCount: onLeave,
          maxAllowed,
        });
      }
    }

    return warnings;
  }, [
    selectedEmployee,
    computedDates.dates,
    allEmployees,
    leaveSettings.maxConcurrentPct,
    currentMonthKey,
    currentMonthSchedule,
    schedules,
  ]);

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmittedNotice(null);

    if (!selectedEmployee) {
      setFormError('Silakan pilih nama pegawai terlebih dahulu.');
      return;
    }
    if (!startDate || !endDate || startDate > endDate) {
      setFormError(
        'Tanggal selesai harus sama atau lebih besar dari tanggal mulai.'
      );
      return;
    }
    if (computedDates.dates.length === 0) {
      setFormError(
        'Rentang tanggal yang dipilih hanya berisi hari Sabtu, Minggu, atau Hari Libur Nasional. Pilih hari kerja efektif.'
      );
      return;
    }
    if (!selectedReplacement) {
      setFormError(
        'Silakan pilih nama pegawai pengganti selama cuti dari database pegawai.'
      );
      return;
    }
    if (selectedReplacement.id === selectedEmployee.id) {
      setFormError(
        'Pegawai pengganti tidak boleh sama dengan pegawai yang mengajukan cuti.'
      );
      return;
    }
    if (!reason.trim()) {
      setFormError('Alasan / keterangan permohonan cuti wajib diisi.');
      return;
    }

    const validationUnit = normalizeValidationUnit(
      selectedEmployee.validasiUnitKerja,
      selectedEmployee
    );
    const picInfo = resolvePicForValidationUnit(
      validationUnit,
      picWaContacts,
      adminAccounts
    );

    const requestPayload: Omit<LeaveRequest, 'id' | 'status' | 'createdAt'> = {
      employeeId: selectedEmployee.id,
      employeeName: selectedEmployee.nama,
      employeeNip: selectedEmployee.nip,
      tempatTugas: selectedEmployee.tempatTugas,
      validasiUnitKerja: validationUnit,
      jadwalJamKerja: selectedEmployee.jadwalJamKerja,
      statusKepegawaian: selectedEmployee.statusKepegawaian,
      leaveCode,
      startDate,
      endDate,
      dates: computedDates.dates,
      totalDays: computedDates.dates.length,
      reason: reason.trim(),
      contactPhone: contactPhone.trim(),
      replacementEmployeeId: selectedReplacement.id,
      replacementEmployeeName: selectedReplacement.nama,
      replacementEmployeeNip: selectedReplacement.nip,
      replacementJabatan: selectedReplacement.jabatan,
    };

    onSubmitRequest(requestPayload);

    setLastSubmittedRequest({
      ...requestPayload,
      id: `preview-${Date.now()}`,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
    setCopiedWaText(false);
    setSubmittedNotice(
      `Permohonan ${leaveCode} atas nama ${selectedEmployee.nama} (${computedDates.dates.length} hari, pengganti: ${selectedReplacement.nama}) berhasil dikirim ke PIC ${validationUnit} (${picInfo.picName}).`
    );
    setReason('');
    setContactPhone('');
    setReplacementEmpId('');
    setRepSearch('');
  };

  const handleCopyWaMessage = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWaText(true);
      setTimeout(() => setCopiedWaText(false), 2000);
    } catch {
      setCopiedWaText(false);
    }
  };

  const handleCopyApprovedWaMessage = async (reqId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedApprovedWaId(reqId);
      setTimeout(
        () => setCopiedApprovedWaId((cur) => (cur === reqId ? null : cur)),
        2000
      );
    } catch {
      setCopiedApprovedWaId(null);
    }
  };

  const openWhatsAppLinkSafely = (url: string) => {
    try {
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch {
      // Confirmation banner link remains clickable as fallback
    }
  };

  const handleApproveAndNotifyWa = (
    req: LeaveRequest,
    reqPic: { unit: string; picName: string; waNumber: string },
    noteDraft: string
  ) => {
    onApproveRequest(req.id, noteDraft);

    const normalizedEmpWa = normalizeWhatsAppNumber(req.contactPhone || '');
    if (!normalizedEmpWa) {
      setLastApprovedWa(null);
      return;
    }

    const validatorName = normalizedAdmin?.displayName || reqPic.picName;
    const validatorRole =
      normalizedAdmin?.roleTitle || `PIC Validasi ${reqPic.unit}`;
    const updatedReq: LeaveRequest = {
      ...req,
      status: 'approved',
      validatorNote: noteDraft.trim() || req.validatorNote,
      validatedBy: validatorName,
      validatedRole: validatorRole,
    };
    const waText = buildLeaveApprovalWhatsAppText(
      updatedReq,
      {
        unit: reqPic.unit,
        validatorName,
        validatorRole,
      },
      appValidationUrl
    );
    const waUrl = buildLeaveRequestWhatsAppUrl(normalizedEmpWa, waText);

    setLastApprovedWa({
      requestId: req.id,
      employeeName: req.employeeName,
      phoneDisplay: formatWhatsAppDisplay(normalizedEmpWa),
      waUrl,
      waText,
    });
    openWhatsAppLinkSafely(waUrl);
  };

  // Filter leave requests for list / validation queue
  const filteredRequests = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leaveRequests.filter((req) => {
      const normStatus = normalizeLeaveRequestStatus(req.status);
      if (statusFilter !== 'all' && normStatus !== statusFilter) return false;
      if (activeFacilityFilter && req.tempatTugas !== activeFacilityFilter) {
        return false;
      }
      if (isUnitScopedPic && onlyMyUnits) {
        const emp = employeeById.get(req.employeeId);
        const pic = resolveLeaveRequestPic(
          req,
          emp,
          picWaContacts,
          adminAccounts
        );
        if (!canAccountValidateUnit(normalizedAdmin, pic.unit)) {
          return false;
        }
      }
      if (q) {
        const hay = `${req.employeeName} ${req.employeeNip} ${req.tempatTugas} ${req.validasiUnitKerja || ''} ${req.replacementEmployeeName || ''} ${req.reason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    leaveRequests,
    statusFilter,
    activeFacilityFilter,
    isUnitScopedPic,
    onlyMyUnits,
    employeeById,
    picWaContacts,
    adminAccounts,
    normalizedAdmin,
    searchQuery,
  ]);

  const { statusCounts, otherUnitsPendingCount, totalAllRequestsCount } =
    React.useMemo(() => {
      let pending = 0;
      let approved = 0;
      let rejected = 0;
      let otherPending = 0;
      let totalAll = 0;

      for (const r of leaveRequests) {
        if (activeFacilityFilter && r.tempatTugas !== activeFacilityFilter) {
          continue;
        }
        const normStatus = normalizeLeaveRequestStatus(r.status);
        totalAll++;
        if (isUnitScopedPic && onlyMyUnits) {
          const emp = employeeById.get(r.employeeId);
          const pic = resolveLeaveRequestPic(
            r,
            emp,
            picWaContacts,
            adminAccounts
          );
          if (!canAccountValidateUnit(normalizedAdmin, pic.unit)) {
            if (normStatus === 'pending') otherPending++;
            continue;
          }
        }
        if (normStatus === 'pending') pending++;
        else if (normStatus === 'approved') approved++;
        else if (normStatus === 'rejected') rejected++;
      }
      return {
        statusCounts: {
          pending,
          approved,
          rejected,
          all: pending + approved + rejected,
        },
        otherUnitsPendingCount: otherPending,
        totalAllRequestsCount: totalAll,
      };
    }, [
      leaveRequests,
      activeFacilityFilter,
      isUnitScopedPic,
      onlyMyUnits,
      employeeById,
      picWaContacts,
      adminAccounts,
      normalizedAdmin,
    ]);

  const renderFormSection = () => (
    <section
      aria-label="Formulir pengajuan permohonan cuti pegawai"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200">
        <h2 className="font-display text-sm font-semibold text-slate-900">
          Formulir Permohonan Cuti Pegawai
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Pegawai dapat langsung mengajukan cuti tanpa login. Setelah divalidasi PIC/Pimpinan, jadwal &amp; kalender cuti otomatis terisi <strong className="font-mono text-pink-700">CT</strong>.
        </p>
      </div>

      <form onSubmit={handleSubmitForm} className="p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Facility helper filter */}
          <div>
            <label
              htmlFor="req-facility"
              className="block font-medium text-slate-700 mb-1"
            >
              Filter Tempat Tugas (Opsional)
            </label>
            <select
              id="req-facility"
              value={formFacility}
              onChange={(e) => {
                setFormFacility(e.target.value);
                setSelectedEmpId('');
                setEmpSearch('');
                setEmpHighlightIdx(0);
              }}
              className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            >
              <option value="">Semua Tempat Tugas ({allEmployees.length})</option>
              {facilities.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          {/* Searchable Employee Combobox */}
          <div ref={empComboRef} className="relative">
            <label
              htmlFor="req-employee-search"
              className="block font-medium text-slate-700 mb-1"
            >
              Nama Pegawai <span className="text-red-600">*</span>
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="req-employee-search"
                type="text"
                role="combobox"
                aria-expanded={empDropdownOpen}
                aria-controls="req-employee-listbox"
                aria-autocomplete="list"
                autoComplete="off"
                value={empSearch}
                onFocus={() => {
                  setEmpDropdownOpen(true);
                  setEmpHighlightIdx(0);
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setEmpSearch(val);
                  setEmpDropdownOpen(true);
                  setEmpHighlightIdx(0);
                  if (selectedEmployee && val !== selectedEmployee.nama) {
                    setSelectedEmpId('');
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setEmpDropdownOpen(true);
                    setEmpHighlightIdx((prev) =>
                      filteredEmployeeOptions.length === 0
                        ? 0
                        : Math.min(prev + 1, filteredEmployeeOptions.length - 1)
                    );
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setEmpHighlightIdx((prev) => Math.max(0, prev - 1));
                  } else if (e.key === 'Enter' && empDropdownOpen) {
                    const target = filteredEmployeeOptions[empHighlightIdx];
                    if (target) {
                      e.preventDefault();
                      handleSelectEmployeeOption(target);
                    }
                  } else if (e.key === 'Escape') {
                    setEmpDropdownOpen(false);
                  }
                }}
                placeholder="Ketik nama, NIP, atau unit pegawai..."
                className="w-full h-9 pl-8 pr-14 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                {(empSearch || selectedEmpId) && (
                  <button
                    type="button"
                    aria-label="Hapus pilihan pegawai"
                    onClick={() => {
                      setSelectedEmpId('');
                      setEmpSearch('');
                      setEmpDropdownOpen(true);
                      setEmpHighlightIdx(0);
                    }}
                    className="p-1 text-slate-400 hover:text-slate-700 rounded"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Buka daftar pegawai"
                  onClick={() => setEmpDropdownOpen((v) => !v)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded"
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${
                      empDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
            </div>

            {empDropdownOpen && (
              <div
                id="req-employee-listbox"
                role="listbox"
                className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden"
              >
                <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[10.5px] text-slate-500 flex items-center justify-between">
                  <span>
                    Menampilkan {filteredEmployeeOptions.length} dari{' '}
                    {formEmployeeOptions.length} pegawai
                  </span>
                  <span className="font-mono text-slate-400">↑↓ Enter</span>
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                  {filteredEmployeeOptions.length === 0 ? (
                    <div className="px-3 py-4 text-center text-slate-500">
                      Pegawai &ldquo;{empSearch}&rdquo; tidak ditemukan.
                    </div>
                  ) : (
                    filteredEmployeeOptions.map((emp, idx) => {
                      const isSelected = emp.id === selectedEmpId;
                      const isHighlighted = idx === empHighlightIdx;
                      const unitLabel = normalizeValidationUnit(
                        emp.validasiUnitKerja,
                        emp
                      );
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => setEmpHighlightIdx(idx)}
                          onClick={() => handleSelectEmployeeOption(emp)}
                          className={`w-full px-3 py-2 text-left transition-colors flex items-start justify-between gap-2 ${
                            isSelected
                              ? 'bg-teal-50 text-teal-950'
                              : isHighlighted
                                ? 'bg-slate-100 text-slate-900'
                                : 'bg-white text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-medium truncate">
                              <span className="font-mono text-slate-400 mr-1.5">
                                {emp.no}.
                              </span>
                              {emp.nama}
                            </div>
                            <div className="text-[10.5px] text-slate-500 truncate mt-0.5">
                              {getShortFacilityName(emp.tempatTugas)} ·{' '}
                              <span className="font-medium text-teal-800">
                                {unitLabel}
                              </span>{' '}
                              · {emp.statusKepegawaian}
                            </div>
                          </div>
                          {isSelected && (
                            <Check className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Selected Employee Info & Quota Strip */}
        {selectedEmployee && selectedEmpBalance && (() => {
          const empUnit = normalizeValidationUnit(
            selectedEmployee.validasiUnitKerja,
            selectedEmployee
          );
          const selectedUnitPic = resolvePicForValidationUnit(
            empUnit,
            picWaContacts,
            adminAccounts
          );
          return (
            <div className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold text-slate-900">
                  {selectedEmployee.nama}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  NIP {selectedEmployee.nip} · {selectedEmployee.tempatTugas} ·{' '}
                  {selectedEmployee.jadwalJamKerja} ·{' '}
                  {selectedEmployee.statusKepegawaian}
                </div>
                <div className="text-[11px] text-emerald-800 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>
                    Validasi Unit:{' '}
                    <strong className="text-teal-900">
                      {selectedUnitPic.unit}
                    </strong>{' '}
                    · PIC:{' '}
                    <strong>{selectedUnitPic.picName}</strong>
                    {selectedUnitPic.waNumber ? (
                      <span className="font-mono ml-1">
                        ({formatWhatsAppDisplay(selectedUnitPic.waNumber)})
                      </span>
                    ) : (
                      <span className="text-slate-500 ml-1">
                        (No. WA belum diatur Admin)
                      </span>
                    )}
                  </span>
                </div>
              </div>
              <div className="text-right font-mono tabular-nums shrink-0">
                <div className="text-[11px] text-slate-500">
                  Sisa Hak Cuti {selectedEmpBalance.year}
                </div>
                <div
                  className={`text-sm font-semibold ${
                    selectedEmpBalance.remaining <= 0
                      ? 'text-red-700'
                      : selectedEmpBalance.remaining <= 3
                        ? 'text-amber-700'
                        : 'text-teal-800'
                  }`}
                >
                  {selectedEmpBalance.remaining} / {selectedEmpBalance.quota} hari
                </div>
              </div>
            </div>
          );
        })()}

        {/* Leave Type & Date Range */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label
              htmlFor="req-code"
              className="block font-medium text-slate-700 mb-1"
            >
              Jenis Permohonan
            </label>
            <select
              id="req-code"
              value={leaveCode}
              onChange={(e) => setLeaveCode(e.target.value as 'CT' | 'IZIN')}
              className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            >
              <option value="CT">CT — Cuti Tahunan</option>
              <option value="IZIN">IZIN — Izin Resmi</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="req-start"
              className="block font-medium text-slate-700 mb-1"
            >
              Tanggal Mulai <span className="text-red-600">*</span>
            </label>
            <input
              id="req-start"
              type="date"
              required
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                if (e.target.value > endDate) {
                  setEndDate(e.target.value);
                }
              }}
              className="w-full h-9 px-2.5 font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          <div>
            <label
              htmlFor="req-end"
              className="block font-medium text-slate-700 mb-1"
            >
              Tanggal Selesai <span className="text-red-600">*</span>
            </label>
            <input
              id="req-end"
              type="date"
              required
              min={startDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full h-9 px-2.5 font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>
        </div>

        {/* Weekend / Holiday skip toggle + effective date preview */}
        <div className="space-y-2">
          <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={skipOffDays}
              onChange={(e) => setSkipOffDays(e.target.checked)}
              className="accent-teal-700"
            />
            <span>
              Lewati otomatis hari Sabtu, Minggu, dan Hari Libur Nasional (tetap{' '}
              <strong className="font-mono text-red-700">OFF</strong>)
            </span>
          </label>

          {computedDates.dates.length > 0 && (
            <div className="px-3.5 py-2.5 bg-teal-50/70 border border-teal-200 rounded-lg text-teal-900">
              <div className="font-medium font-mono tabular-nums">
                Total diajukan: {computedDates.dates.length} hari kerja
                {computedDates.skippedOffDays > 0
                  ? ` (${computedDates.skippedOffDays} hari libur dilewati)`
                  : ''}
              </div>
              <div className="text-[11px] text-teal-800 mt-1 font-mono">
                Tanggal:{' '}
                {computedDates.dates.map((d) => formatDateId(d.iso)).join(', ')}
              </div>
            </div>
          )}

          {selectedEmpBalance &&
            leaveCode === 'CT' &&
            computedDates.dates.length > selectedEmpBalance.remaining && (
              <div className="px-3.5 py-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  Jumlah pengajuan ({computedDates.dates.length} hari) melebihi sisa hak cuti tahun {selectedEmpBalance.year} ({selectedEmpBalance.remaining} hari). Permohonan tetap dapat diajukan untuk pertimbangan PIC/Pimpinan.
                </span>
              </div>
            )}

          {capacityWarnings.length > 0 && (
            <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg text-red-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <span>
                Peringatan kekuatan unit: tanggal{' '}
                {capacityWarnings.map((w) => formatDateId(w.iso)).join(', ')}{' '}
                berpotensi melebihi batas cuti serentak ({capacityWarnings[0].maxAllowed} org/hari) di{' '}
                {selectedEmployee?.tempatTugas}.
              </span>
            </div>
          )}
        </div>

        {/* Pegawai Pengganti Selama Cuti (Diambil dari Database Pegawai) */}
        <div ref={repComboRef} className="relative">
          <label
            htmlFor="req-replacement-search"
            className="block font-medium text-slate-700 mb-1"
          >
            Pegawai Pengganti Selama Cuti (Dari Database Pegawai){' '}
            <span className="text-red-600">*</span>
          </label>
          <div className="relative">
            <UserCheck className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="req-replacement-search"
              type="text"
              role="combobox"
              aria-expanded={repDropdownOpen}
              aria-controls="req-replacement-listbox"
              aria-autocomplete="list"
              autoComplete="off"
              value={repSearch}
              onFocus={() => {
                setRepDropdownOpen(true);
                setRepHighlightIdx(0);
              }}
              onChange={(e) => {
                const val = e.target.value;
                setRepSearch(val);
                setRepDropdownOpen(true);
                setRepHighlightIdx(0);
                if (selectedReplacement && val !== selectedReplacement.nama) {
                  setReplacementEmpId('');
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setRepDropdownOpen(true);
                  setRepHighlightIdx((prev) =>
                    filteredReplacementOptions.length === 0
                      ? 0
                      : Math.min(prev + 1, filteredReplacementOptions.length - 1)
                  );
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setRepHighlightIdx((prev) => Math.max(0, prev - 1));
                } else if (e.key === 'Enter' && repDropdownOpen) {
                  const target = filteredReplacementOptions[repHighlightIdx];
                  if (target) {
                    e.preventDefault();
                    handleSelectReplacementOption(target);
                  }
                } else if (e.key === 'Escape') {
                  setRepDropdownOpen(false);
                }
              }}
              placeholder="Ketik nama, NIP, jabatan, atau unit pegawai pengganti..."
              className="w-full h-9 pl-8 pr-14 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
            <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
              {(repSearch || replacementEmpId) && (
                <button
                  type="button"
                  aria-label="Hapus pilihan pegawai pengganti"
                  onClick={() => {
                    setReplacementEmpId('');
                    setRepSearch('');
                    setRepDropdownOpen(true);
                    setRepHighlightIdx(0);
                  }}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                aria-label="Buka daftar pegawai pengganti"
                onClick={() => setRepDropdownOpen((v) => !v)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    repDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>
          </div>

          {selectedReplacement && (
            <div className="mt-1.5 px-3 py-1.5 bg-teal-50/60 border border-teal-200/80 rounded-lg text-[11px] text-teal-950 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-semibold text-teal-800">Pengganti terpilih:</span>
              <span className="font-medium">{selectedReplacement.nama}</span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="text-slate-600">{selectedReplacement.jabatan}</span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="text-slate-600">
                {getShortFacilityName(selectedReplacement.tempatTugas)}
              </span>
            </div>
          )}

          {repDropdownOpen && (
            <div
              id="req-replacement-listbox"
              role="listbox"
              className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden"
            >
              <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[10.5px] text-slate-500 flex items-center justify-between">
                <span>
                  Menampilkan {filteredReplacementOptions.length} pegawai pengganti dari database
                </span>
                <span className="font-mono text-slate-400">↑↓ Enter</span>
              </div>
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                {filteredReplacementOptions.length === 0 ? (
                  <div className="px-3 py-4 text-center text-slate-500">
                    Pegawai pengganti &ldquo;{repSearch}&rdquo; tidak ditemukan.
                  </div>
                ) : (
                  filteredReplacementOptions.map((emp, idx) => {
                    const isSelected = emp.id === replacementEmpId;
                    const isHighlighted = idx === repHighlightIdx;
                    const isSameUnit =
                      selectedEmployee &&
                      emp.tempatTugas === selectedEmployee.tempatTugas;
                    return (
                      <button
                        key={emp.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setRepHighlightIdx(idx)}
                        onClick={() => handleSelectReplacementOption(emp)}
                        className={`w-full px-3 py-2 text-left transition-colors flex items-start justify-between gap-2 ${
                          isSelected
                            ? 'bg-teal-50 text-teal-950'
                            : isHighlighted
                              ? 'bg-slate-100 text-slate-900'
                              : 'bg-white text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-medium truncate flex items-center gap-1.5">
                            <span className="font-mono text-slate-400">
                              {emp.no}.
                            </span>
                            <span className="truncate">{emp.nama}</span>
                            {isSameUnit && (
                              <span className="text-[9.5px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.2 rounded shrink-0">
                                1 Lokasi
                              </span>
                            )}
                          </div>
                          <div className="text-[10.5px] text-slate-500 truncate mt-0.5">
                            {emp.jabatan} · {getShortFacilityName(emp.tempatTugas)} ·{' '}
                            {emp.jadwalJamKerja}
                          </div>
                        </div>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Reason & Contact */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div className="md:col-span-2">
            <label
              htmlFor="req-reason"
              className="block font-medium text-slate-700 mb-1"
            >
              Alasan / Keperluan Cuti <span className="text-red-600">*</span>
            </label>
            <input
              id="req-reason"
              type="text"
              required
              maxLength={240}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Keperluan keluarga di luar kota"
              className="w-full h-9 px-3 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          <div>
            <label
              htmlFor="req-phone"
              className="block font-medium text-slate-700 mb-1"
            >
              No. HP / WhatsApp Pegawai (Notifikasi ACC)
            </label>
            <input
              id="req-phone"
              type="tel"
              maxLength={24}
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className="w-full h-9 px-3 font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Diisi agar notifikasi persetujuan cuti &amp; arahan input WEHOPE / Kepegawaian otomatis terkirim ke WA Anda saat divalidasi.
            </p>
          </div>
        </div>

        {formError && (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-800 font-medium"
          >
            {formError}
          </div>
        )}

        {submittedNotice && (
          <div
            role="status"
            className="p-4 bg-teal-50 border border-teal-200 rounded-xl text-teal-950 space-y-3"
          >
            <div className="flex items-start gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <span>{submittedNotice}</span>
            </div>

            {lastSubmittedRequest && (() => {
              const lastEmp = employeeById.get(lastSubmittedRequest.employeeId);
              const picInfo = resolveLeaveRequestPic(
                lastSubmittedRequest,
                lastEmp,
                picWaContacts,
                adminAccounts
              );
              const waText = buildLeaveRequestWhatsAppText(
                lastSubmittedRequest,
                picInfo,
                appValidationUrl
              );
              const waUrl = buildLeaveRequestWhatsAppUrl(
                picInfo.waNumber,
                waText
              );

              return (
                <div className="pt-2.5 border-t border-teal-200/80 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>
                        Kirim WhatsApp ke {picInfo.picName} (PIC {picInfo.unit})
                      </span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyWaMessage(waText)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-900 bg-white border border-teal-200 rounded-lg hover:bg-teal-100/50 transition-colors whitespace-nowrap"
                    >
                      {copiedWaText ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Pesan WA Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin Format Pesan WA</span>
                        </>
                      )}
                    </button>
                  </div>

                  {picInfo.waNumber ? (
                    <div className="text-[11px] text-teal-800">
                      Tujuan WA PIC {picInfo.unit} ({picInfo.picName}):{' '}
                      <span className="font-mono font-semibold">
                        {formatWhatsAppDisplay(picInfo.waNumber)}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[11px] text-amber-800">
                      Nomor WhatsApp PIC {picInfo.unit} ({picInfo.picName}) belum diatur oleh Admin — tombol di atas akan membuka WhatsApp agar Anda dapat memilih kontak PIC secara langsung dengan format pesan yang sudah terisi.
                    </div>
                  )}

                  <pre className="p-3 bg-white border border-teal-200/80 rounded-lg text-[11px] leading-relaxed text-slate-700 whitespace-pre-wrap font-sans max-h-48 overflow-y-auto">
                    {waText}
                  </pre>
                </div>
              );
            })()}
          </div>
        )}

        <div className="pt-2 border-t border-slate-100 flex items-center justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Kirim Permohonan Cuti</span>
          </button>
        </div>
      </form>
    </section>
  );

  const renderQueueSection = () => (
    <section
      aria-label={
        isAdmin ? 'Antrean validasi permohonan cuti' : 'Status permohonan cuti'
      }
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900">
            {isAdmin
              ? 'Validasi Permohonan Cuti (PIC / Pimpinan)'
              : 'Daftar Status Permohonan Cuti'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isAdmin
              ? 'Menyetujui permohonan otomatis mengisi kode CT di Sheet Jam Kerja, Kalender Cuti, dan Rekap Cuti.'
              : 'Pantau status validasi permohonan cuti yang telah diajukan oleh pegawai.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isUnitScopedPic && normalizedAdmin?.assignedUnits && (
            <div className="flex items-center gap-1 p-0.5 bg-teal-50 border border-teal-200 rounded-lg">
              <button
                type="button"
                onClick={() => setOnlyMyUnits(true)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  onlyMyUnits
                    ? 'bg-teal-700 text-white'
                    : 'text-teal-800 hover:bg-teal-100'
                }`}
              >
                Unit Saya ({normalizedAdmin.assignedUnits.join(', ')})
              </button>
              <button
                type="button"
                onClick={() => setOnlyMyUnits(false)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  !onlyMyUnits
                    ? 'bg-teal-700 text-white'
                    : 'text-teal-800 hover:bg-teal-100'
                }`}
              >
                Semua Unit
              </button>
            </div>
          )}

          {/* Status Segmented Control */}
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            {(
              [
                { id: 'pending', label: `Menunggu (${statusCounts.pending})` },
                { id: 'approved', label: `Disetujui (${statusCounts.approved})` },
                { id: 'rejected', label: `Ditolak (${statusCounts.rejected})` },
                { id: 'all', label: `Semua (${statusCounts.all})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active Validator Scope Banner (Visible when logged in as PIC / Super Admin) */}
      {isAdmin && normalizedAdmin && (
        <div className="px-5 py-2.5 bg-teal-50/70 border-b border-teal-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-teal-950">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
            <span>
              Mode Validasi Aktif:{' '}
              <strong>{normalizedAdmin.displayName}</strong> (
              {normalizedAdmin.role === 'superadmin'
                ? 'Super Admin — Akses Validasi Semua Unit'
                : `PIC Unit: ${
                    normalizedAdmin.assignedUnits &&
                    normalizedAdmin.assignedUnits.length > 0
                      ? normalizedAdmin.assignedUnits.join(', ')
                      : 'Semua Unit'
                  }`}
              )
            </span>
          </div>
          {isUnitScopedPic && onlyMyUnits && otherUnitsPendingCount > 0 && (
            <button
              type="button"
              onClick={() => setOnlyMyUnits(false)}
              className="text-[11px] font-semibold text-teal-800 underline hover:text-teal-950"
            >
              Lihat {otherUnitsPendingCount} pengajuan menunggu di unit lain
            </button>
          )}
        </div>
      )}

      {/* Approval WhatsApp Notification Banner */}
      {isAdmin && lastApprovedWa && (
        <div
          role="status"
          className="px-5 py-3.5 bg-emerald-50 border-b border-emerald-200 text-emerald-950 space-y-2.5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2 text-xs font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>
                Cuti atas nama <strong>{lastApprovedWa.employeeName}</strong> telah disetujui. WhatsApp pemberitahuan resmi (arahan lanjut input WEHOPE / Kepegawaian) dibuka menuju{' '}
                <span className="font-mono font-semibold">
                  {lastApprovedWa.phoneDisplay}
                </span>
                .
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLastApprovedWa(null)}
              aria-label="Tutup pemberitahuan WhatsApp"
              className="p-1 text-emerald-700 hover:text-emerald-950 hover:bg-emerald-100 rounded-md"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={lastApprovedWa.waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Kirim Ulang WA ke {lastApprovedWa.employeeName}</span>
            </a>
            <button
              type="button"
              onClick={() =>
                handleCopyApprovedWaMessage(
                  lastApprovedWa.requestId,
                  lastApprovedWa.waText
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-900 bg-white border border-emerald-200 rounded-lg hover:bg-emerald-100/60 transition-colors whitespace-nowrap"
            >
              {copiedApprovedWaId === lastApprovedWa.requestId ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Pesan Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin Pesan Persetujuan</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {filteredRequests.length === 0 ? (
        <div className="py-12 px-6 text-center space-y-3">
          <div className="text-xs text-slate-500">
            {isUnitScopedPic && onlyMyUnits
              ? `Belum ada permohonan cuti (${statusFilter === 'pending' ? 'Menunggu' : statusFilter === 'approved' ? 'Disetujui' : statusFilter === 'rejected' ? 'Ditolak' : 'Semua'}) untuk unit ${normalizedAdmin?.assignedUnits?.join(', ')}.`
              : 'Belum ada permohonan cuti pada kategori ini.'}
          </div>
          {isUnitScopedPic && onlyMyUnits && totalAllRequestsCount > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyMyUnits(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100"
              >
                <span>
                  Tampilkan Semua Unit ({totalAllRequestsCount} total
                  {otherUnitsPendingCount > 0
                    ? `, ${otherUnitsPendingCount} menunggu`
                    : ''}
                  )
                </span>
              </button>
            </div>
          )}
          {statusFilter !== 'all' && statusCounts.all > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                Tampilkan semua status ({statusCounts.all})
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {filteredRequests.map((req) => {
            const normStatus = normalizeLeaveRequestStatus(req.status);
            const reqYear = req.dates[0]?.year || year;
            const usedAnnual = getEmployeeAnnualLeaveCount(
              schedules,
              currentMonthKey,
              currentMonthSchedule,
              req.employeeId,
              reqYear
            );
            const empQuota = getEmployeeQuota(
              req.employeeId,
              leaveQuotas,
              leaveSettings.defaultAnnualQuota
            );
            const remainingQuota = empQuota - usedAnnual;

            const emp = employeeById.get(req.employeeId);
            const reqPic = resolveLeaveRequestPic(
              req,
              emp,
              picWaContacts,
              adminAccounts
            );
            const canValidateThis = canAccountValidateUnit(
              normalizedAdmin,
              reqPic.unit
            );
            const reqWaText = buildLeaveRequestWhatsAppText(
              req,
              reqPic,
              appValidationUrl
            );
            const reqWaUrl = buildLeaveRequestWhatsAppUrl(
              reqPic.waNumber,
              reqWaText
            );
            const normalizedEmpWa = normalizeWhatsAppNumber(
              req.contactPhone || ''
            );
            const empApprovalWaText =
              normStatus === 'approved' && normalizedEmpWa
                ? buildLeaveApprovalWhatsAppText(
                    req,
                    {
                      unit: reqPic.unit,
                      validatorName: req.validatedBy || reqPic.picName,
                      validatorRole:
                        req.validatedRole ||
                        req.validatorRole ||
                        `PIC Validasi ${reqPic.unit}`,
                    },
                    appValidationUrl
                  )
                : '';
            const empApprovalWaUrl =
              empApprovalWaText && normalizedEmpWa
                ? buildLeaveRequestWhatsAppUrl(
                    normalizedEmpWa,
                    empApprovalWaText
                  )
                : '';

            return (
              <div
                key={req.id}
                className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4 hover:bg-slate-50/50 transition-colors"
              >
                {/* Left: Request Information */}
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-display text-sm font-semibold text-slate-900">
                      {req.employeeName}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded">
                      {reqPic.unit}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-mono font-semibold text-pink-700">
                      {req.leaveCode} ({req.totalDays} hari)
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    {normStatus === 'pending' && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Menunggu Validasi</span>
                      </span>
                    )}
                    {normStatus === 'approved' && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Disetujui &amp; Masuk Kalender</span>
                      </span>
                    )}
                    {normStatus === 'rejected' && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Ditolak</span>
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-500">
                    {req.tempatTugas} · PIC Validator:{' '}
                    <strong className="text-slate-700">{reqPic.picName}</strong>{' '}
                    · {req.jadwalJamKerja} · {req.statusKepegawaian} · NIP{' '}
                    {req.employeeNip}
                  </div>

                  <div className="text-xs text-slate-800 pt-1">
                    <span className="font-medium text-slate-600">
                      Periode Cuti:{' '}
                    </span>
                    <span className="font-mono font-medium">
                      {formatDateId(req.startDate)}
                      {req.endDate !== req.startDate
                        ? ` s.d. ${formatDateId(req.endDate)}`
                        : ''}
                    </span>
                    <span className="text-slate-400 mx-1.5" aria-hidden="true">
                      |
                    </span>
                    <span className="font-mono text-[11px] text-slate-600">
                      {req.dates.map((d) => formatDateId(d.iso)).join(', ')}
                    </span>
                  </div>

                  <div className="text-xs text-slate-700">
                    <span className="font-medium text-slate-600">Alasan: </span>
                    {req.reason}
                    {req.contactPhone && (
                      <span className="text-slate-500 font-mono ml-2">
                        (Kontak: {req.contactPhone})
                      </span>
                    )}
                  </div>

                  {req.replacementEmployeeName && (
                    <div className="text-xs text-teal-900 flex flex-wrap items-center gap-1.5 pt-0.5">
                      <UserCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                      <span className="font-medium text-slate-600">
                        Pengganti Selama Cuti:
                      </span>
                      <strong className="font-semibold text-slate-900">
                        {req.replacementEmployeeName}
                      </strong>
                      {req.replacementJabatan && (
                        <span className="text-[11px] text-slate-500">
                          ({req.replacementJabatan})
                        </span>
                      )}
                    </div>
                  )}

                  <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-0.5 pt-0.5">
                    <span>Diajukan: {formatTimestamp(req.createdAt)}</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      Sisa hak cuti {reqYear}: {remainingQuota}/{empQuota} hr
                    </span>
                    {req.validatedBy && req.validatedAt && (
                      <span className="text-slate-600">
                        Divalidasi oleh <strong>{req.validatedBy}</strong> (
                        {req.validatedRole || req.validatorRole || 'PIC/Pimpinan'}) ·{' '}
                        {formatTimestamp(req.validatedAt)}
                      </span>
                    )}
                  </div>

                  {req.validatorNote && (
                    <div className="text-xs text-slate-700 pt-1">
                      <span className="font-medium text-slate-600">
                        Catatan PIC/Pimpinan:{' '}
                      </span>
                      {req.validatorNote}
                    </div>
                  )}

                  <div className="pt-1.5 flex flex-wrap items-center gap-2">
                    {normStatus === 'approved' && empApprovalWaUrl && (
                      <a
                        href={empApprovalWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-600 border border-emerald-700 rounded-md hover:bg-emerald-700 transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>
                          Kirim WA Persetujuan ke Pegawai (
                          {formatWhatsAppDisplay(normalizedEmpWa)})
                        </span>
                      </a>
                    )}
                    <a
                      href={reqWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                      <span>
                        Kirim WA ke {reqPic.picName} (PIC {reqPic.unit})
                      </span>
                    </a>
                    {normStatus === 'approved' &&
                      onViewInCalendar &&
                      req.dates.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onViewInCalendar(
                              req.dates[0].year,
                              req.dates[0].month
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 transition-colors whitespace-nowrap"
                        >
                          <CalendarDays className="w-3.5 h-3.5 text-teal-700" />
                          <span>
                            Lihat di Kalender ({INDONESIAN_MONTHS[req.dates[0].month - 1]}{' '}
                            {req.dates[0].year})
                          </span>
                        </button>
                      )}
                  </div>
                </div>

                {/* Right: Admin / PIC Validation Controls */}
                {isAdmin && (
                  <div className="w-full lg:w-[300px] shrink-0 space-y-2">
                    {!canValidateThis ? (
                      <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600 flex items-start gap-2">
                        <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>
                          Validasi khusus oleh{' '}
                          <strong className="text-slate-800">
                            PIC {reqPic.unit} ({reqPic.picName})
                          </strong>{' '}
                          atau Super Admin.
                        </span>
                      </div>
                    ) : (
                      <>
                        {normStatus === 'pending' && (
                          <div className="p-3 bg-teal-50/50 border border-teal-200 rounded-lg space-y-2">
                            <div className="text-[11px] font-semibold text-teal-900">
                              Validasi PIC {reqPic.unit}
                            </div>
                            <input
                              type="text"
                              value={noteDrafts[req.id] || ''}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.value,
                                }))
                              }
                              placeholder="Catatan validasi PIC / Pimpinan (opsional)"
                              className="w-full h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleApproveAndNotifyWa(
                                    req,
                                    reqPic,
                                    noteDrafts[req.id] || ''
                                  )
                                }
                                className="flex-1 inline-flex items-center justify-center gap-1.5 h-8.5 px-3 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Setujui &amp; Isi {req.leaveCode}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onRejectRequest(
                                    req.id,
                                    noteDrafts[req.id] || ''
                                  )
                                }
                                className="inline-flex items-center justify-center gap-1 h-8.5 px-3 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors whitespace-nowrap"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Tolak</span>
                              </button>
                            </div>
                            {normalizedEmpWa ? (
                              <div className="flex items-center gap-1.5 text-[11px] text-emerald-800">
                                <MessageCircle className="w-3 h-3 text-emerald-600 shrink-0" />
                                <span>
                                  Otomatis kirim WA persetujuan ke{' '}
                                  <strong className="font-mono">
                                    {formatWhatsAppDisplay(normalizedEmpWa)}
                                  </strong>
                                </span>
                              </div>
                            ) : (
                              <div className="text-[11px] text-slate-500">
                                No. WA pegawai belum diisi pada pengajuan ini.
                              </div>
                            )}
                          </div>
                        )}

                        {normStatus === 'approved' && (
                          <div className="flex lg:justify-end">
                            <button
                              type="button"
                              onClick={() => onRevokeApproval(req.id)}
                              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-red-700 hover:border-red-200 hover:bg-red-50 transition-colors whitespace-nowrap"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Batalkan Persetujuan</span>
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-5">
      {/* Admin sub-navigation to switch between Validation Queue & Manual Input */}
      {isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setAdminSubTab('validate')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                adminSubTab === 'validate'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>Antrean Validasi PIC/Pimpinan ({statusCounts.pending})</span>
            </button>
            <button
              type="button"
              onClick={() => setAdminSubTab('input')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                adminSubTab === 'input'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Input Permohonan Baru</span>
            </button>
          </div>
        </div>
      )}

      {isAdmin ? (
        adminSubTab === 'validate' ? (
          renderQueueSection()
        ) : (
          renderFormSection()
        )
      ) : (
        <div className="space-y-5">
          {renderFormSection()}
          {renderQueueSection()}
        </div>
      )}
    </div>
  );
}
