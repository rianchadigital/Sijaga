'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FolderSync,
  MapPin,
  MessageCircle,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  SwitchCamera,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdminAccount,
  Employee,
  FieldReport,
  FieldReportStatus,
  FieldReportType,
} from '@/lib/types';
import {
  formatIsoDate,
  getCurrentPeriod,
  getSelectableYears,
  getShortFacilityName,
  INDONESIAN_MONTHS,
} from '@/lib/schedule-defaults';
import {
  compressPhotoFromBlob,
  compressPhotoFromVideo,
  formatWibTimestamp,
} from '@/lib/photo-utils';
import {
  ADMIN_LAPOR_WA_NUMBER,
  buildFieldReportWhatsAppText,
  buildFieldReportWhatsAppUrl,
  formatWhatsAppDisplay,
  getSijagaLaporPortalUrl,
} from '@/lib/whatsapp-utils';
import { exportFieldReportsToCsv, triggerCsvDownload } from '@/lib/csv';

interface FieldReportViewProps {
  canValidate: boolean;
  canViewPhotos?: boolean;
  isReadOnlyNameList?: boolean;
  hasGasConnected?: boolean;
  syncingDrivePhotos?: boolean;
  onSyncPhotosToDrive?: () => void;
  onOpenPdfFieldReports?: () => void;
  onOpenPdfCeremonyReports?: () => void;
  currentAdmin: AdminAccount | null;
  allEmployees: Employee[];
  year: number;
  month: number;
  fieldReports: FieldReport[];
  onSubmitReport: (
    report: Omit<FieldReport, 'id' | 'status' | 'createdAt'>
  ) => void;
  onApproveReport: (reportId: string, note?: string) => void;
  onRejectReport: (reportId: string, note?: string) => void;
  onBulkApproveReports?: (reportIds: string[], note?: string) => void;
  onBulkRejectReports?: (reportIds: string[], note?: string) => void;
  onRevokeApproval: (reportId: string) => void;
  onChangePeriod?: (year: number, month: number) => void;
  onOpenScheduleAtDate?: (year: number, month: number) => void;
  onOpenCalendarAtDate?: (year: number, month: number) => void;
}

const REPORT_TYPE_OPTIONS: {
  code: FieldReportType;
  label: string;
  desc: string;
  accent: string;
}[] = [
  {
    code: 'DLAW',
    label: 'Dinas Luar Awal',
    desc: 'Tugas luar di awal jam kerja',
    accent: 'text-cyan-800 bg-cyan-50 border-cyan-200',
  },
  {
    code: 'DLAK',
    label: 'Dinas Luar Akhir',
    desc: 'Tugas luar di akhir jam kerja',
    accent: 'text-sky-800 bg-sky-50 border-sky-200',
  },
  {
    code: 'DLP',
    label: 'Dinas Luar Penuh',
    desc: 'Tugas luar seharian penuh',
    accent: 'text-indigo-800 bg-indigo-50 border-indigo-200',
  },
  {
    code: 'SAKIT',
    label: 'Sakit',
    desc: 'Izin tidak masuk karena sakit',
    accent: 'text-amber-900 bg-amber-50 border-amber-200',
  },
  {
    code: 'UPACARA',
    label: 'Upacara',
    desc: 'Mengikuti upacara / apel resmi',
    accent: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  },
];

function formatDateId(iso: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
  const [y, m, d] = parts;
  const mName = INDONESIAN_MONTHS[m - 1]?.slice(0, 3) || String(m);
  return `${d} ${mName} ${y}`;
}

function getTypeStyle(type: FieldReportType): string {
  switch (type) {
    case 'DLAW':
      return 'bg-cyan-50 text-cyan-800 border-cyan-200';
    case 'DLAK':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'DLP':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'SAKIT':
      return 'bg-amber-50 text-amber-900 border-amber-200';
    case 'UPACARA':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  }
}

function getTypeLabel(type: FieldReportType): string {
  switch (type) {
    case 'DLAW':
      return 'Dinas Luar Awal';
    case 'DLAK':
      return 'Dinas Luar Akhir';
    case 'DLP':
      return 'Dinas Luar Penuh';
    case 'SAKIT':
      return 'Sakit';
    case 'UPACARA':
      return 'Upacara';
  }
}

export default function FieldReportView({
  canValidate,
  canViewPhotos: canViewPhotosProp,
  isReadOnlyNameList = false,
  hasGasConnected = false,
  syncingDrivePhotos = false,
  onSyncPhotosToDrive,
  onOpenPdfFieldReports,
  onOpenPdfCeremonyReports,
  currentAdmin,
  allEmployees,
  year,
  month,
  fieldReports,
  onSubmitReport,
  onApproveReport,
  onRejectReport,
  onBulkApproveReports,
  onBulkRejectReports,
  onRevokeApproval,
  onChangePeriod,
  onOpenScheduleAtDate,
  onOpenCalendarAtDate,
}: FieldReportViewProps) {
  const canViewPhotos =
    typeof canViewPhotosProp === 'boolean'
      ? canViewPhotosProp && !isReadOnlyNameList
      : canValidate && !isReadOnlyNameList;
  const canValidateFull = canValidate && !isReadOnlyNameList;
  const showRecapTab = canValidateFull || isReadOnlyNameList;

  const todayPeriod = React.useMemo(() => getCurrentPeriod(), []);
  const todayIso = formatIsoDate(
    todayPeriod.year,
    todayPeriod.month,
    todayPeriod.day
  );
  const monthName = INDONESIAN_MONTHS[month - 1];
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
  const selectableYears = React.useMemo(
    () => getSelectableYears(year),
    [year]
  );

  // Admin/PIC sub-tab: default to recap/validation (or read-only name list for Pustu PIC)
  const [rawSubTab, setSubTab] = React.useState<'recap' | 'form'>(
    showRecapTab ? 'recap' : 'form'
  );
  const subTab: 'recap' | 'form' = showRecapTab ? rawSubTab : 'form';

  const unsyncedDrivePhotoCount = React.useMemo(
    () =>
      fieldReports.filter((r) => Boolean(r.photoDataUrl && !r.photoDriveUrl))
        .length,
    [fieldReports]
  );

  // Employee searchable combobox state
  const [selectedEmpId, setSelectedEmpId] = React.useState<string>('');
  const [empSearch, setEmpSearch] = React.useState<string>('');
  const [empDropdownOpen, setEmpDropdownOpen] = React.useState(false);
  const [empHighlightIdx, setEmpHighlightIdx] = React.useState(0);
  const empComboRef = React.useRef<HTMLDivElement>(null);

  // Report fields
  const [reportType, setReportType] = React.useState<FieldReportType>('DLP');
  const [activityDate, setActivityDate] = React.useState<string>(todayIso);
  const [activityName, setActivityName] = React.useState<string>('');
  const [activityLocation, setActivityLocation] = React.useState<string>('');

  // GPS Coordinates & Reverse-Geocoded Kelurahan/Kecamatan state
  const [gpsStatus, setGpsStatus] = React.useState<
    'idle' | 'loading' | 'ready' | 'error'
  >('idle');
  const [gpsError, setGpsError] = React.useState<string | null>(null);
  const [latitude, setLatitude] = React.useState<number | null>(null);
  const [longitude, setLongitude] = React.useState<number | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = React.useState<number | null>(null);
  const [gpsKelurahan, setGpsKelurahan] = React.useState<string>('');
  const [gpsKecamatan, setGpsKecamatan] = React.useState<string>('');
  const [gpsAddress, setGpsAddress] = React.useState<string>('');
  const [gpsAddressLoading, setGpsAddressLoading] = React.useState(false);
  const geoReqIdRef = React.useRef(0);

  // Camera & compressed photo state (camera-only, no gallery upload)
  const [cameraActive, setCameraActive] = React.useState(false);
  const [facingMode, setFacingMode] = React.useState<'environment' | 'user'>(
    'environment'
  );
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [processingPhoto, setProcessingPhoto] = React.useState(false);
  const [photoDataUrl, setPhotoDataUrl] = React.useState<string>('');
  const [photoOriginalKb, setPhotoOriginalKb] = React.useState<number | undefined>(
    undefined
  );
  const [photoCompressedKb, setPhotoCompressedKb] = React.useState<
    number | undefined
  >(undefined);
  const [capturedAt, setCapturedAt] = React.useState<string>('');
  const [verificationCode, setVerificationCode] = React.useState<string>('');

  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const nativeCameraInputRef = React.useRef<HTMLInputElement>(null);

  const [formError, setFormError] = React.useState<string | null>(null);
  const [lastSubmittedWa, setLastSubmittedWa] = React.useState<{
    waUrl: string;
    waText: string;
    summary: string;
  } | null>(null);
  const [copiedWa, setCopiedWa] = React.useState(false);

  // Admin recap filters & photo viewer modal state
  const [scopeAllMonths, setScopeAllMonths] = React.useState(false);
  const [filterType, setFilterType] = React.useState<'all' | FieldReportType>(
    'all'
  );
  const [filterStatus, setFilterStatus] = React.useState<
    'all' | FieldReportStatus
  >('all');
  const [recapSearch, setRecapSearch] = React.useState('');
  const [noteDrafts, setNoteDrafts] = React.useState<Record<string, string>>({});
  const [selectedReportIds, setSelectedReportIds] = React.useState<Set<string>>(
    () => new Set()
  );
  const [bulkNote, setBulkNote] = React.useState<string>('');
  const selectAllRef = React.useRef<HTMLInputElement>(null);
  const [viewingReport, setViewingReport] = React.useState<FieldReport | null>(
    null
  );

  // Close employee dropdown on outside click
  React.useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        empComboRef.current &&
        !empComboRef.current.contains(e.target as Node)
      ) {
        setEmpDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Stop camera stream cleanly on unmount
  const stopCamera = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  React.useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // Geolocation reader + automatic reverse-geocoding for Kelurahan & Kecamatan
  const fetchGpsCoordinates = React.useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('error');
      setGpsError('Browser/perangkat tidak mendukung pembacaan GPS.');
      return;
    }
    setGpsStatus('loading');
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLatitude(lat);
        setLongitude(lng);
        setGpsAccuracy(pos.coords.accuracy);
        setGpsStatus('ready');
        setGpsError(null);

        // Fetch authoritative Kelurahan / Kecamatan automatically from coordinates
        const reqId = ++geoReqIdRef.current;
        setGpsAddressLoading(true);
        setGpsKelurahan('');
        setGpsKecamatan('');
        setGpsAddress('');
        fetch(
          `/api/reverse-geocode?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`
        )
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (reqId !== geoReqIdRef.current || !data || !data.ok) return;
            setGpsKelurahan(
              typeof data.kelurahan === 'string' ? data.kelurahan : ''
            );
            setGpsKecamatan(
              typeof data.kecamatan === 'string' ? data.kecamatan : ''
            );
            setGpsAddress(
              typeof data.fullAddress === 'string' ? data.fullAddress : ''
            );
          })
          .catch(() => {
            // Keep GPS coordinates even if reverse-geocoding fails transiently
          })
          .finally(() => {
            if (reqId === geoReqIdRef.current) {
              setGpsAddressLoading(false);
            }
          });
      },
      (err) => {
        setGpsStatus('error');
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError(
            'Izin lokasi (GPS) ditolak. Aktifkan izin lokasi di browser agar titik koordinat & kelurahan/kecamatan terbaca otomatis.'
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGpsError('Sinyal lokasi GPS sedang tidak tersedia.');
        } else {
          setGpsError(
            'Waktu pembacaan GPS habis. Tekan "Baca Ulang GPS" di area terbuka.'
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 15000,
      }
    );
  }, []);

  // Auto-read GPS when form view is shown (async callback avoids sync setState in effect)
  React.useEffect(() => {
    if (subTab !== 'form' || gpsStatus !== 'idle') return;
    const timer = setTimeout(() => {
      fetchGpsCoordinates();
    }, 0);
    return () => clearTimeout(timer);
  }, [subTab, gpsStatus, fetchGpsCoordinates]);

  const filteredEmployeeOptions = React.useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return allEmployees;
    return allEmployees.filter((emp) => {
      const hay = `${emp.no} ${emp.nama} ${emp.nip} ${emp.jabatan} ${emp.tempatTugas} ${emp.validasiUnitKerja || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [allEmployees, empSearch]);

  const selectedEmployee = React.useMemo(
    () => allEmployees.find((e) => e.id === selectedEmpId) || null,
    [allEmployees, selectedEmpId]
  );

  // Start live camera stream
  const startLiveCamera = async (mode: 'environment' | 'user' = facingMode) => {
    setCameraError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      // Fallback directly to native Android camera file input
      nativeCameraInputRef.current?.click();
      return;
    }

    stopCamera();
    if (gpsStatus !== 'ready') {
      fetchGpsCoordinates();
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        'Kamera langsung tidak dapat diakses di browser ini. Membuka kamera perangkat secara otomatis...'
      );
      nativeCameraInputRef.current?.click();
    }
  };

  const handleToggleCameraFacing = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    if (cameraActive) {
      void startLiveCamera(nextMode);
    }
  };

  const handleCaptureFromLiveVideo = async () => {
    if (!videoRef.current) return;
    setProcessingPhoto(true);
    setCameraError(null);
    try {
      const now = new Date();
      const result = await compressPhotoFromVideo(videoRef.current, {
        reportType: `${reportType} (${getTypeLabel(reportType)})`,
        employeeName: selectedEmployee?.nama || empSearch || '',
        activityName,
        activityLocation,
        latitude,
        longitude,
        gpsAccuracy,
        gpsKelurahan,
        gpsKecamatan,
        gpsAddress,
        capturedAtLabel: formatWibTimestamp(now),
      });
      setPhotoDataUrl(result.dataUrl);
      setPhotoOriginalKb(result.originalKb);
      setPhotoCompressedKb(result.compressedKb);
      setVerificationCode(result.verificationCode);
      setCapturedAt(now.toISOString());
      stopCamera();
    } catch (err) {
      setCameraError(
        err instanceof Error ? err.message : 'Gagal menangkap foto dari kamera.'
      );
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handleFilePhotoSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setProcessingPhoto(true);
    setCameraError(null);
    if (gpsStatus !== 'ready') {
      fetchGpsCoordinates();
    }
    try {
      const now = new Date();
      const result = await compressPhotoFromBlob(file, {
        reportType: `${reportType} (${getTypeLabel(reportType)})`,
        employeeName: selectedEmployee?.nama || empSearch || '',
        activityName,
        activityLocation,
        latitude,
        longitude,
        gpsAccuracy,
        gpsKelurahan,
        gpsKecamatan,
        gpsAddress,
        capturedAtLabel: formatWibTimestamp(now),
      });
      setPhotoDataUrl(result.dataUrl);
      setPhotoOriginalKb(result.originalKb);
      setPhotoCompressedKb(result.compressedKb);
      setVerificationCode(result.verificationCode);
      setCapturedAt(now.toISOString());
      stopCamera();
    } catch (err) {
      setCameraError(
        err instanceof Error ? err.message : 'Gagal memproses foto.'
      );
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handleCopyWaText = async (text: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedWa(true);
        setTimeout(() => setCopiedWa(false), 2500);
      }
    } catch {
      // Ignore clipboard permission denials cleanly
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setLastSubmittedWa(null);
    setCopiedWa(false);

    if (!selectedEmployee) {
      setFormError('Pilih nama pegawai dari daftar database terlebih dahulu.');
      return;
    }
    if (!activityDate) {
      setFormError('Pilih tanggal pelaksanaan kegiatan / sakit.');
      return;
    }
    if (!activityName.trim()) {
      setFormError('Isi Nama Kegiatan atau keterangan sakit terlebih dahulu.');
      return;
    }
    if (!activityLocation.trim()) {
      setFormError('Isi Tempat Kegiatan / lokasi terlebih dahulu.');
      return;
    }
    if (!photoDataUrl) {
      setFormError(
        'Ambil foto langsung dari kamera acara / bukti kegiatan terlebih dahulu.'
      );
      return;
    }

    const trimmedActivityName = activityName.trim();
    const trimmedActivityLocation = activityLocation.trim();
    const resolvedCapturedAt = capturedAt || new Date().toISOString();

    onSubmitReport({
      employeeId: selectedEmployee.id,
      employeeName: selectedEmployee.nama,
      employeeNip: selectedEmployee.nip,
      tempatTugas: selectedEmployee.tempatTugas,
      validasiUnitKerja: selectedEmployee.validasiUnitKerja,
      jadwalJamKerja: selectedEmployee.jadwalJamKerja,
      statusKepegawaian: selectedEmployee.statusKepegawaian,
      reportType,
      activityDate,
      activityName: trimmedActivityName,
      activityLocation: trimmedActivityLocation,
      latitude,
      longitude,
      gpsAccuracy,
      gpsKelurahan: gpsKelurahan || undefined,
      gpsKecamatan: gpsKecamatan || undefined,
      gpsAddress: gpsAddress || undefined,
      verificationCode: verificationCode || undefined,
      capturedAt: resolvedCapturedAt,
      photoDataUrl,
      photoOriginalKb,
      photoCompressedKb,
    });

    const appUrl = getSijagaLaporPortalUrl();
    const waText = buildFieldReportWhatsAppText(
      {
        employeeName: selectedEmployee.nama,
        employeeNip: selectedEmployee.nip,
        tempatTugas: selectedEmployee.tempatTugas,
        reportType,
        activityDate,
        activityName: trimmedActivityName,
        activityLocation: trimmedActivityLocation,
        latitude,
        longitude,
        gpsKelurahan,
        gpsKecamatan,
        gpsAddress,
        verificationCode,
      },
      appUrl
    );
    const waUrl = buildFieldReportWhatsAppUrl(waText, ADMIN_LAPOR_WA_NUMBER);

    setLastSubmittedWa({
      waUrl,
      waText,
      summary: `Laporan ${reportType} (${getTypeLabel(reportType)}) atas nama ${selectedEmployee.nama} untuk tanggal ${formatDateId(activityDate)} berhasil dikirim ke Admin.`,
    });

    // Launch WhatsApp directly to Admin (085781266277) via safe anchor element
    try {
      const anchor = document.createElement('a');
      anchor.href = waUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch {
      // Fallback button in confirmation panel remains clickable
    }

    setActivityName('');
    setActivityLocation('');
    setPhotoDataUrl('');
    setPhotoOriginalKb(undefined);
    setPhotoCompressedKb(undefined);
    setCapturedAt('');
    setVerificationCode('');
  };

  // Filtered reports for Admin Recap & Public recent tracker
  const scopedReports = React.useMemo(() => {
    const q = recapSearch.trim().toLowerCase();
    return fieldReports.filter((r) => {
      if (!scopeAllMonths && r.activityDate && !r.activityDate.startsWith(monthPrefix)) {
        return false;
      }
      if (filterType !== 'all' && r.reportType !== filterType) {
        return false;
      }
      if (filterStatus !== 'all' && r.status !== filterStatus) {
        return false;
      }
      if (q) {
        const hay = `${r.employeeName} ${r.employeeNip} ${r.tempatTugas} ${r.reportType} ${r.activityName} ${r.activityLocation} ${r.gpsKelurahan || ''} ${r.gpsKecamatan || ''} ${r.verificationCode || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    fieldReports,
    scopeAllMonths,
    monthPrefix,
    filterType,
    filterStatus,
    recapSearch,
  ]);

  const monthStats = React.useMemo(() => {
    let total = 0;
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    const byType: Record<FieldReportType, number> = {
      DLAW: 0,
      DLAK: 0,
      DLP: 0,
      SAKIT: 0,
      UPACARA: 0,
    };
    for (const r of fieldReports) {
      if (!scopeAllMonths && r.activityDate && !r.activityDate.startsWith(monthPrefix)) {
        continue;
      }
      total++;
      if (r.status === 'pending') pending++;
      else if (r.status === 'approved') {
        approved++;
        byType[r.reportType] = (byType[r.reportType] || 0) + 1;
      } else if (r.status === 'rejected') rejected++;
    }
    return { total, pending, approved, rejected, byType };
  }, [fieldReports, scopeAllMonths, monthPrefix]);

  const handleExportRecapCsv = () => {
    const csv = exportFieldReportsToCsv(scopedReports, year, month);
    const label = scopeAllMonths ? 'Semua_Periode' : `${monthName}_${year}`;
    triggerCsvDownload(csv, `Rekap_Lapor_Pegawai_${label}.csv`);
  };

  // Bulk checklist selection (exclusive to menu Lapor full validator table)
  const visiblePendingIds = React.useMemo(
    () => scopedReports.filter((r) => r.status === 'pending').map((r) => r.id),
    [scopedReports]
  );

  const selectedPendingIds = React.useMemo(
    () => visiblePendingIds.filter((id) => selectedReportIds.has(id)),
    [visiblePendingIds, selectedReportIds]
  );

  const allPendingSelected =
    visiblePendingIds.length > 0 &&
    selectedPendingIds.length === visiblePendingIds.length;
  const somePendingSelected =
    selectedPendingIds.length > 0 && !allPendingSelected;

  React.useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = somePendingSelected;
    }
  }, [somePendingSelected]);

  const toggleSelectAllPending = () => {
    if (visiblePendingIds.length === 0) return;
    setSelectedReportIds((prev) => {
      const next = new Set(prev);
      if (allPendingSelected) {
        for (const id of visiblePendingIds) next.delete(id);
      } else {
        for (const id of visiblePendingIds) next.add(id);
      }
      return next;
    });
  };

  const toggleSelectOnePending = (reportId: string) => {
    setSelectedReportIds((prev) => {
      const next = new Set(prev);
      if (next.has(reportId)) next.delete(reportId);
      else next.add(reportId);
      return next;
    });
  };

  const clearBulkSelection = () => {
    setSelectedReportIds(new Set());
    setBulkNote('');
  };

  const handleBulkApproveSelected = () => {
    if (selectedPendingIds.length === 0) return;
    const note = bulkNote.trim() || undefined;
    if (onBulkApproveReports) {
      onBulkApproveReports(selectedPendingIds, note);
    } else {
      for (const id of selectedPendingIds) onApproveReport(id, note);
    }
    clearBulkSelection();
  };

  const handleBulkRejectSelected = () => {
    if (selectedPendingIds.length === 0) return;
    const note = bulkNote.trim() || undefined;
    if (onBulkRejectReports) {
      onBulkRejectReports(selectedPendingIds, note);
    } else {
      for (const id of selectedPendingIds) onRejectReport(id, note);
    }
    clearBulkSelection();
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar when Admin/PIC is logged in */}
      {showRecapTab && (
        <div className="bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-2xl p-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setSubTab('recap')}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-2 ${
                subTab === 'recap'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileCheck2 className="w-3.5 h-3.5 text-teal-700" />
              <span>
                {isReadOnlyNameList
                  ? 'Daftar Nama Lapor'
                  : 'Rekapitulasi & Validasi Lapor'}
              </span>
              {canValidateFull && monthStats.pending > 0 && (
                <span className="font-mono tabular-nums text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500 text-slate-950">
                  {monthStats.pending}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('form')}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-2 ${
                subTab === 'form'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="w-3.5 h-3.5 text-teal-700" />
              <span>Input Lapor Pegawai</span>
            </button>
          </div>

          {currentAdmin && (
            <div className="text-xs text-slate-500 px-2">
              {isReadOnlyNameList ? (
                <>
                  Mode PIC Pustu (
                  <strong className="text-slate-800">
                    {currentAdmin.displayName}
                  </strong>
                  ): hanya daftar nama laporan
                </>
              ) : (
                <>
                  Validator aktif:{' '}
                  <strong className="text-slate-800">
                    {currentAdmin.displayName}
                  </strong>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* RESTRICTED PUSTU PIC VIEW: DAFTAR NAMA SAJA (NO FOTO / VALIDASI)  */}
      {/* ================================================================= */}
      {isReadOnlyNameList && subTab === 'recap' && (
        <section
          aria-label="Daftar nama laporan pegawai"
          className="bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-2xl overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Daftar Nama Lapor Pegawai —{' '}
                {scopeAllMonths ? 'Semua Periode' : `${monthName} ${year}`}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tampilan khusus PIC Pustu (Pari, Lancang, Untung Jawa): hanya menampilkan daftar nama pegawai yang melapor tanpa akses validasi maupun bukti foto.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!scopeAllMonths && onChangePeriod && (
                <div className="inline-flex items-center gap-1.5">
                  <select
                    aria-label="Pilih bulan daftar nama lapor"
                    value={month}
                    onChange={(e) => onChangePeriod(year, Number(e.target.value))}
                    className="h-9 px-2.5 text-xs font-medium bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700"
                  >
                    {INDONESIAN_MONTHS.map((mLabel, idx) => (
                      <option key={mLabel} value={idx + 1}>
                        {mLabel}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Pilih tahun daftar nama lapor"
                    value={year}
                    onChange={(e) => onChangePeriod(Number(e.target.value), month)}
                    className="h-9 px-2.5 text-xs font-mono font-medium bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700"
                  >
                    {selectableYears.map((yOpt) => (
                      <option key={yOpt} value={yOpt}>
                        {yOpt}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <button
                type="button"
                onClick={() => setScopeAllMonths((v) => !v)}
                className={`px-3 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap ${
                  scopeAllMonths
                    ? 'bg-teal-50 text-teal-900 border-teal-300'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {scopeAllMonths ? 'Periode: Semua Bulan' : 'Semua Periode'}
              </button>
            </div>
          </div>

          <div className="px-5 py-3 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center gap-2.5 text-xs">
            <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg overflow-x-auto">
              {(['all', 'DLAW', 'DLAK', 'DLP', 'SAKIT', 'UPACARA'] as const).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFilterType(t)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                      filterType === t
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t === 'all' ? 'Semua Jenis' : t}
                  </button>
                )
              )}
            </div>

            <div className="relative flex-1 min-w-[200px] max-w-xs ml-auto">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={recapSearch}
                onChange={(e) => setRecapSearch(e.target.value)}
                placeholder="Cari nama pegawai atau tempat tugas..."
                className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="sheet-scroll overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="px-3.5 py-2.5 text-center w-10">No</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Tanggal</th>
                  <th className="px-4 py-2.5 min-w-[220px]">
                    Nama Pegawai &amp; Tempat Tugas
                  </th>
                  <th className="px-3 py-2.5 whitespace-nowrap">Jenis</th>
                  <th className="px-3.5 py-2.5 min-w-[200px]">
                    Kegiatan &amp; Lokasi
                  </th>
                  <th className="px-3 py-2.5 whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {scopedReports.map((rep, idx) => (
                  <tr key={rep.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-3.5 py-3 text-center font-mono tabular-nums text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="px-3.5 py-3 whitespace-nowrap font-mono tabular-nums font-semibold text-slate-900">
                      {formatDateId(rep.activityDate)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {rep.employeeName}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {getShortFacilityName(rep.tempatTugas)}
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block font-mono text-[11px] font-bold px-2 py-0.5 rounded-md border ${getTypeStyle(
                          rep.reportType
                        )}`}
                      >
                        {rep.reportType}
                      </span>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="font-medium text-slate-800 leading-snug">
                        {rep.activityName}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {rep.activityLocation}
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {rep.status === 'approved' ? (
                        <span className="inline-flex items-center gap-1 text-teal-800 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Disetujui
                        </span>
                      ) : rep.status === 'rejected' ? (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                          <XCircle className="w-3.5 h-3.5" />
                          Ditolak
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                          <Clock className="w-3.5 h-3.5" />
                          Menunggu
                        </span>
                      )}
                    </td>
                  </tr>
                ))}

                {scopedReports.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      Belum ada daftar laporan pegawai ({scopeAllMonths ? 'semua periode' : `${monthName} ${year}`}).
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* ADMIN VIEW: REKAPITULASI & VALIDASI LAPORAN PEGAWAI + LIHAT FOTO  */}
      {/* ================================================================= */}
      {canValidateFull && subTab === 'recap' && (
        <div className="space-y-5">
          {/* KPI Strip */}
          <section
            aria-label="Ringkasan laporan pegawai"
            className="bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80"
          >
            <div className="p-4 lg:p-5">
              <div className="text-xs font-medium text-slate-500">
                Total Laporan ({scopeAllMonths ? 'Semua' : monthName})
              </div>
              <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900">
                {monthStats.total}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                DLAW · DLAK · DLP · SAKIT · UPACARA
              </div>
            </div>

            <div className="p-4 lg:p-5">
              <div className="text-xs font-medium text-slate-500">
                Menunggu Persetujuan
              </div>
              <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-amber-700">
                {monthStats.pending}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Perlu validasi Admin / PIC
              </div>
            </div>

            <div className="p-4 lg:p-5">
              <div className="text-xs font-medium text-slate-500">
                Disetujui (Masuk Jadwal &amp; Kalender)
              </div>
              <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-teal-800">
                {monthStats.approved}
              </div>
              <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500">
                DLAW:{monthStats.byType.DLAW} · DLAK:{monthStats.byType.DLAK} · DLP:{monthStats.byType.DLP} · SKT:{monthStats.byType.SAKIT} · UPC:{monthStats.byType.UPACARA}
              </div>
            </div>

            <div className="p-4 lg:p-5">
              <div className="text-xs font-medium text-slate-500">Ditolak</div>
              <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-rose-700">
                {monthStats.rejected}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Tidak mengubah jadwal kerja
              </div>
            </div>
          </section>

          {/* Admin Recap Table */}
          <section
            aria-label="Tabel rekapitulasi laporan pegawai"
            className="bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900">
                  Rekapitulasi Lapor Pegawai (DLAW · DLAK · DLP · SAKIT · UPACARA)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Saat Admin menyetujui laporan, status jadwal jam kerja pegawai otomatis berubah dan langsung tampil di Kalender.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!scopeAllMonths && onChangePeriod && (
                  <div className="inline-flex items-center gap-1.5">
                    <select
                      aria-label="Pilih bulan rekap lapor"
                      value={month}
                      onChange={(e) => onChangePeriod(year, Number(e.target.value))}
                      className="h-9 px-2.5 text-xs font-medium bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700"
                    >
                      {INDONESIAN_MONTHS.map((mLabel, idx) => (
                        <option key={mLabel} value={idx + 1}>
                          {mLabel}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Pilih tahun rekap lapor"
                      value={year}
                      onChange={(e) => onChangePeriod(Number(e.target.value), month)}
                      className="h-9 px-2.5 text-xs font-mono font-medium bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700"
                    >
                      {selectableYears.map((yOpt) => (
                        <option key={yOpt} value={yOpt}>
                          {yOpt}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setScopeAllMonths((v) => !v)}
                  className={`px-3 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap ${
                    scopeAllMonths
                      ? 'bg-teal-50 text-teal-900 border-teal-300'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {scopeAllMonths
                    ? 'Periode: Semua Bulan'
                    : `Semua Periode`}
                </button>
                {hasGasConnected && onSyncPhotosToDrive && (
                  <button
                    type="button"
                    onClick={onSyncPhotosToDrive}
                    disabled={syncingDrivePhotos}
                    title="Unggah ulang foto laporan yang belum tersimpan di Google Drive"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-900 bg-sky-50 border border-sky-200 rounded-xl hover:bg-sky-100 disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    <FolderSync
                      className={`w-3.5 h-3.5 text-sky-700 ${
                        syncingDrivePhotos ? 'animate-spin' : ''
                      }`}
                    />
                    <span>
                      {syncingDrivePhotos
                        ? 'Menyinkronkan Drive...'
                        : 'Sinkron Foto Drive'}
                    </span>
                    {unsyncedDrivePhotoCount > 0 && !syncingDrivePhotos && (
                      <span className="font-mono tabular-nums text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-700 text-white">
                        {unsyncedDrivePhotoCount}
                      </span>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExportRecapCsv}
                  disabled={scopedReports.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-45 transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-slate-500" />
                  <span>Unduh CSV</span>
                </button>
                {onOpenPdfFieldReports && (
                  <button
                    type="button"
                    onClick={() => {
                      if (filterType === 'UPACARA' && onOpenPdfCeremonyReports) {
                        onOpenPdfCeremonyReports();
                      } else {
                        onOpenPdfFieldReports();
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 rounded-xl hover:bg-teal-800 transition-colors whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>
                      {filterType === 'UPACARA'
                        ? `Cetak PDF Upacara (${monthName.slice(0, 3)})`
                        : `Cetak PDF (${monthName.slice(0, 3)})`}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Filter Strip */}
            <div className="px-5 py-3 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center gap-2.5 text-xs">
              <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg overflow-x-auto">
                {(
                  ['all', 'DLAW', 'DLAK', 'DLP', 'SAKIT', 'UPACARA'] as const
                ).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFilterType(t)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                      filterType === t
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t === 'all' ? 'Semua Jenis' : t}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg overflow-x-auto">
                {(
                  [
                    { id: 'all', label: 'Semua Status' },
                    { id: 'pending', label: 'Menunggu' },
                    { id: 'approved', label: 'Disetujui' },
                    { id: 'rejected', label: 'Ditolak' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setFilterStatus(s.id)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                      filterStatus === s.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="relative flex-1 min-w-[200px] max-w-xs ml-auto">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={recapSearch}
                  onChange={(e) => setRecapSearch(e.target.value)}
                  placeholder="Cari nama, kegiatan, tempat..."
                  className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700"
                />
              </div>

              {visiblePendingIds.length > 0 && selectedPendingIds.length === 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAllPending}
                  className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-xl hover:bg-teal-100 transition-colors whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" />
                  <span>Pilih Semua Menunggu ({visiblePendingIds.length})</span>
                </button>
              )}
            </div>

            {/* Bulk Approval Action Bar (exclusive to menu Lapor) */}
            {selectedPendingIds.length > 0 && (
              <div className="px-5 py-3 bg-teal-50/90 border-b border-teal-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-2 rounded-lg bg-teal-700 text-white font-mono tabular-nums text-xs font-bold">
                    {selectedPendingIds.length}
                  </span>
                  <span className="text-xs font-semibold text-teal-950">
                    laporan menunggu dipilih
                    {visiblePendingIds.length > selectedPendingIds.length && (
                      <button
                        type="button"
                        onClick={toggleSelectAllPending}
                        className="ml-2 underline text-teal-800 hover:text-teal-950 font-medium"
                      >
                        Pilih semua ({visiblePendingIds.length})
                      </button>
                    )}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 flex-1 justify-end min-w-[260px]">
                  <input
                    type="text"
                    value={bulkNote}
                    onChange={(e) => setBulkNote(e.target.value)}
                    placeholder="Catatan validasi massal (opsional)..."
                    className="h-8 px-3 text-xs bg-white border border-teal-200 rounded-lg focus:outline-none focus:border-teal-700 min-w-[200px] flex-1 max-w-xs"
                  />
                  <button
                    type="button"
                    onClick={handleBulkApproveSelected}
                    className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Setujui Terpilih ({selectedPendingIds.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkRejectSelected}
                    className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-semibold text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Tolak Terpilih ({selectedPendingIds.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={clearBulkSelection}
                    className="inline-flex items-center gap-1 h-8 px-2.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Batal</span>
                  </button>
                </div>
              </div>
            )}

            {/* Table */}
            <div className="sheet-scroll overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[1060px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="px-3 py-2.5 text-center w-10">
                      <input
                        ref={selectAllRef}
                        type="checkbox"
                        checked={allPendingSelected}
                        disabled={visiblePendingIds.length === 0}
                        onChange={toggleSelectAllPending}
                        aria-label="Pilih semua laporan menunggu"
                        title={
                          visiblePendingIds.length > 0
                            ? `Pilih semua (${visiblePendingIds.length}) laporan menunggu`
                            : 'Tidak ada laporan menunggu'
                        }
                        className="w-4 h-4 rounded border-slate-300 text-teal-700 accent-teal-700 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      />
                    </th>
                    <th className="px-3.5 py-2.5 text-center w-10">No</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Tanggal</th>
                    <th className="px-4 py-2.5 min-w-[190px]">Pegawai &amp; Tempat Tugas</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Jenis</th>
                    <th className="px-3.5 py-2.5 min-w-[210px]">Kegiatan &amp; Tempat</th>
                    <th className="px-3.5 py-2.5 min-w-[155px]">Koordinat GPS</th>
                    <th className="px-3 py-2.5 text-center whitespace-nowrap">Foto</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Status</th>
                    <th className="px-4 py-2.5 text-right min-w-[235px]">Aksi &amp; Foto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {scopedReports.map((rep, idx) => {
                    const isPending = rep.status === 'pending';
                    const isChecked = isPending && selectedReportIds.has(rep.id);
                    return (
                    <tr
                      key={rep.id}
                      className={`align-top transition-colors ${
                        isChecked
                          ? 'bg-teal-50/50 hover:bg-teal-50/70'
                          : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="px-3 py-3 text-center">
                        {isPending ? (
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectOnePending(rep.id)}
                            aria-label={`Pilih laporan ${rep.employeeName}`}
                            className="w-4 h-4 mt-0.5 rounded border-slate-300 text-teal-700 accent-teal-700 cursor-pointer"
                          />
                        ) : (
                          <span
                            className="inline-block w-4 h-4 mt-0.5 text-slate-300"
                            title="Sudah divalidasi"
                          >
                            —
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-center font-mono tabular-nums text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <div className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatDateId(rep.activityDate)}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                          {rep.photoCompressedKb
                            ? `${rep.photoCompressedKb} KB`
                            : 'Foto terlampir'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {rep.employeeName}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {getShortFacilityName(rep.tempatTugas)} ·{' '}
                          <span className="font-mono tabular-nums">
                            {rep.employeeNip}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-block font-mono text-[11px] font-bold px-2 py-0.5 rounded-md border ${getTypeStyle(
                            rep.reportType
                          )}`}
                        >
                          {rep.reportType}
                        </span>
                        <div className="text-[10.5px] text-slate-500 mt-1">
                          {getTypeLabel(rep.reportType)}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-medium text-slate-900 leading-snug">
                          {rep.activityName}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-start gap-1">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                          <span>{rep.activityLocation}</span>
                        </div>
                        {rep.validatorNote && (
                          <div className="text-[11px] text-slate-500 mt-1 italic">
                            Catatan: {rep.validatorNote}
                          </div>
                        )}
                      </td>
                      <td className="px-3.5 py-3">
                        {(rep.gpsKelurahan || rep.gpsKecamatan || rep.gpsAddress) && (
                          <div className="text-[11px] font-semibold text-teal-900 leading-snug mb-0.5">
                            {[
                              rep.gpsKelurahan ? `Kel. ${rep.gpsKelurahan}` : '',
                              rep.gpsKecamatan ? `Kec. ${rep.gpsKecamatan}` : '',
                            ]
                              .filter(Boolean)
                              .join(', ') || rep.gpsAddress}
                          </div>
                        )}
                        {rep.latitude != null && rep.longitude != null ? (
                          <div className="space-y-0.5">
                            <div className="font-mono tabular-nums text-[10.5px] text-slate-700">
                              {rep.latitude.toFixed(5)}, {rep.longitude.toFixed(5)}
                            </div>
                            {rep.gpsAccuracy != null && (
                              <div className="text-[10px] font-mono tabular-nums text-slate-400">
                                Akurasi ±{Math.round(rep.gpsAccuracy)}m
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            GPS tidak tercatat
                          </span>
                        )}
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {rep.verificationCode && (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded">
                              <QrCode className="w-2.5 h-2.5" />
                              {rep.verificationCode}
                            </span>
                          )}
                          {rep.photoDriveUrl && (
                            <a
                              href={rep.photoDriveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-sky-700 hover:underline"
                            >
                              <ExternalLink className="w-2.5 h-2.5" />
                              Drive
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        {rep.photoDataUrl ? (
                          <button
                            type="button"
                            onClick={() => setViewingReport(rep)}
                            title="Klik untuk memperbesar foto bukti"
                            className="group relative inline-block w-14 h-11 rounded-lg overflow-hidden border border-slate-200 hover:border-teal-600 shadow-2xs transition-all bg-slate-100"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={rep.photoDataUrl}
                              alt={`Foto laporan ${rep.employeeName}`}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          </button>
                        ) : rep.photoDriveUrl ? (
                          <a
                            href={rep.photoDriveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold text-sky-800 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 whitespace-nowrap"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Drive</span>
                          </a>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {rep.status === 'approved' ? (
                          <div>
                            <div className="inline-flex items-center gap-1 text-teal-800 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Disetujui</span>
                            </div>
                            {rep.validatedBy && (
                              <div className="text-[10.5px] text-slate-500 mt-0.5">
                                {rep.validatedBy}
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              {onOpenCalendarAtDate && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const [y, m] = rep.activityDate
                                      .split('-')
                                      .map(Number);
                                    if (y && m) onOpenCalendarAtDate(y, m);
                                  }}
                                  className="text-[10.5px] font-medium text-teal-700 hover:underline"
                                >
                                  Kalender →
                                </button>
                              )}
                              {onOpenScheduleAtDate && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const [y, m] = rep.activityDate
                                      .split('-')
                                      .map(Number);
                                    if (y && m) onOpenScheduleAtDate(y, m);
                                  }}
                                  className="text-[10.5px] font-medium text-slate-600 hover:text-teal-700 hover:underline"
                                >
                                  Sheet Jadwal →
                                </button>
                              )}
                            </div>
                          </div>
                        ) : rep.status === 'rejected' ? (
                          <div>
                            <div className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Ditolak</span>
                            </div>
                            {rep.validatedBy && (
                              <div className="text-[10.5px] text-slate-500 mt-0.5">
                                {rep.validatedBy}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Menunggu</span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-col items-end gap-1.5">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {/* Tombol Lihat Foto */}
                            <button
                              type="button"
                              onClick={() => setViewingReport(rep)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5 text-teal-700" />
                              <span>Lihat Foto</span>
                            </button>

                            {rep.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onApproveReport(
                                      rep.id,
                                      noteDrafts[rep.id]?.trim() || undefined
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Setujui</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onRejectReport(
                                      rep.id,
                                      noteDrafts[rep.id]?.trim() || undefined
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors whitespace-nowrap"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Tolak</span>
                                </button>
                              </>
                            )}

                            {rep.status === 'approved' && (
                              <button
                                type="button"
                                onClick={() => onRevokeApproval(rep.id)}
                                title="Batalkan persetujuan dan kembalikan jadwal sebelumnya"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-rose-700 bg-white border border-slate-200 hover:border-rose-200 hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Batalkan</span>
                              </button>
                            )}
                          </div>

                          {rep.status === 'pending' && (
                            <input
                              type="text"
                              value={noteDrafts[rep.id] || ''}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({
                                  ...prev,
                                  [rep.id]: e.target.value,
                                }))
                              }
                              placeholder="Catatan admin (opsional)..."
                              className="w-full max-w-[230px] h-7 px-2 text-[11px] bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-teal-700"
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })}

                  {scopedReports.length === 0 && (
                    <tr>
                      <td
                        colSpan={10}
                        className="px-5 py-12 text-center text-slate-500"
                      >
                        Belum ada laporan pegawai ({scopeAllMonths ? 'semua periode' : `${monthName} ${year}`}) pada filter yang dipilih.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* FORM LAPOR PEGAWAI (DLAW, DLAK, DLP, SAKIT + KAMERA & GPS)        */}
      {/* ================================================================= */}
      {(!showRecapTab || subTab === 'form') && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left 7 Cols: Form Input Lapor */}
          <section
            aria-label="Formulir Lapor Pegawai"
            className="xl:col-span-7 bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Formulir Lapor Pegawai
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Laporkan DLAW, DLAK, DLP, Sakit, atau Upacara disertai foto langsung dan titik koordinat GPS. Setelah disetujui Admin/PIC, status otomatis masuk ke Sheet Jam Kerja dan Kalender.
              </p>
            </div>

            <form onSubmit={handleSubmitForm} className="p-5 space-y-4 text-xs">
              {lastSubmittedWa && (
                <div
                  role="status"
                  className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-teal-950 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                    <div className="leading-relaxed font-medium">
                      {lastSubmittedWa.summary}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={lastSubmittedWa.waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>
                        Kirim WA ke Admin ({formatWhatsAppDisplay(ADMIN_LAPOR_WA_NUMBER)})
                      </span>
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopyWaText(lastSubmittedWa.waText)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-teal-200 text-teal-900 text-xs font-semibold transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedWa ? 'Tersalin!' : 'Salin Ringkasan WA'}</span>
                    </button>
                  </div>
                  <details className="text-[11px] text-slate-600">
                    <summary className="cursor-pointer font-medium text-teal-800 hover:underline">
                      Lihat isi pesan WhatsApp &amp; link cek SIJAGA
                    </summary>
                    <pre className="mt-2 p-2.5 rounded-lg bg-white border border-teal-200/70 whitespace-pre-wrap font-mono text-[10.5px] text-slate-700 max-h-48 overflow-y-auto">
                      {lastSubmittedWa.waText}
                    </pre>
                  </details>
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5 font-medium"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>{formError}</div>
                </div>
              )}

              {/* Searchable Nama Pegawai (Full Width — tanpa filter tempat tugas) */}
              <div className="relative" ref={empComboRef}>
                <label
                  htmlFor="lapor-emp-search"
                  className="block font-semibold text-slate-700 mb-1.5"
                >
                  Nama Pegawai <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="lapor-emp-search"
                    type="text"
                    value={empSearch}
                    onFocus={() => setEmpDropdownOpen(true)}
                    onChange={(e) => {
                      setEmpSearch(e.target.value);
                      setSelectedEmpId('');
                      setEmpDropdownOpen(true);
                      setEmpHighlightIdx(0);
                    }}
                    onKeyDown={(e) => {
                      if (!empDropdownOpen) {
                        if (e.key === 'ArrowDown' || e.key === 'Enter') {
                          setEmpDropdownOpen(true);
                        }
                        return;
                      }
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setEmpHighlightIdx((i) =>
                          Math.min(filteredEmployeeOptions.length - 1, i + 1)
                        );
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setEmpHighlightIdx((i) => Math.max(0, i - 1));
                      } else if (e.key === 'Enter') {
                        const target = filteredEmployeeOptions[empHighlightIdx];
                        if (target) {
                          e.preventDefault();
                          setSelectedEmpId(target.id);
                          setEmpSearch(target.nama);
                          setEmpDropdownOpen(false);
                        }
                      } else if (e.key === 'Escape') {
                        setEmpDropdownOpen(false);
                      }
                    }}
                    placeholder="Ketik nama pegawai atau NIP untuk mencari..."
                    className="w-full h-11 pl-9 pr-14 text-sm sm:text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700"
                  />
                  {empSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmpSearch('');
                        setSelectedEmpId('');
                        setEmpDropdownOpen(true);
                      }}
                      aria-label="Hapus pencarian nama"
                      className="absolute right-8 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEmpDropdownOpen((v) => !v)}
                    aria-label="Buka daftar pegawai"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>

                {empDropdownOpen && (
                  <div className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-xl max-h-60 overflow-y-auto divide-y divide-slate-100">
                    {filteredEmployeeOptions.slice(0, 60).map((emp, idx) => {
                      const active = emp.id === selectedEmpId;
                      const highlighted = idx === empHighlightIdx;
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => {
                            setSelectedEmpId(emp.id);
                            setEmpSearch(emp.nama);
                            setEmpDropdownOpen(false);
                          }}
                          className={`w-full px-3 py-2.5 text-left transition-colors flex items-center justify-between gap-2 ${
                            active
                              ? 'bg-teal-50 text-teal-900'
                              : highlighted
                                ? 'bg-slate-50'
                                : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">
                              {emp.nama}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {getShortFacilityName(emp.tempatTugas)} ·{' '}
                              <span className="font-mono tabular-nums">
                                {emp.nip}
                              </span>
                            </div>
                          </div>
                          {active && (
                            <Check className="w-4 h-4 text-teal-700 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                    {filteredEmployeeOptions.length === 0 && (
                      <div className="px-3 py-4 text-center text-slate-500">
                        Pegawai tidak ditemukan.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {selectedEmployee && (
                <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-semibold text-slate-900">
                    {selectedEmployee.nama}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    NIP {selectedEmployee.nip}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{getShortFacilityName(selectedEmployee.tempatTugas)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedEmployee.jadwalJamKerja}</span>
                </div>
              )}

              {/* Jenis Laporan (5 pilihan resmi termasuk Upacara) */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Jenis Laporan <span className="text-rose-600">*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {REPORT_TYPE_OPTIONS.map((opt) => {
                    const active = reportType === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => setReportType(opt.code)}
                        className={`min-h-[58px] p-2.5 rounded-xl border text-left transition-all active:scale-[0.98] ${
                          active
                            ? 'bg-teal-700 border-teal-700 text-white shadow-sm'
                            : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <div className="font-mono text-xs font-bold">
                          {opt.code}
                        </div>
                        <div
                          className={`text-[11px] leading-tight mt-0.5 ${
                            active ? 'text-teal-100' : 'text-slate-500'
                          }`}
                        >
                          {opt.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tanggal, Nama Kegiatan, Tempat Kegiatan */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <label
                    htmlFor="lapor-date"
                    className="block font-semibold text-slate-700 mb-1.5"
                  >
                    Tanggal <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="lapor-date"
                    type="date"
                    required
                    value={activityDate}
                    onChange={(e) => setActivityDate(e.target.value)}
                    className="w-full h-11 px-3 text-sm sm:text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700"
                  />
                </div>

                <div className="sm:col-span-8">
                  <label
                    htmlFor="lapor-activity"
                    className="block font-semibold text-slate-700 mb-1.5"
                  >
                    Nama Kegiatan / Keterangan{' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="lapor-activity"
                    type="text"
                    required
                    value={activityName}
                    onChange={(e) => setActivityName(e.target.value)}
                    placeholder={
                      reportType === 'SAKIT'
                        ? 'Contoh: Istirahat sakit (Surat Dokter RSUD)'
                        : reportType === 'UPACARA'
                          ? 'Contoh: Upacara Bendera Hari Besar Nasional / Apel Korpri'
                          : 'Contoh: Rapat Koordinasi Kesehatan Masyarakat'
                    }
                    className="w-full h-11 px-3.5 text-sm sm:text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="lapor-location"
                  className="block font-semibold text-slate-700 mb-1.5"
                >
                  Tempat Kegiatan / Lokasi{' '}
                  <span className="text-rose-600">*</span>
                </label>
                <input
                  id="lapor-location"
                  type="text"
                  required
                  value={activityLocation}
                  onChange={(e) => setActivityLocation(e.target.value)}
                  placeholder={
                    reportType === 'SAKIT'
                      ? 'Contoh: Rumah / RSUD Kepulauan Seribu'
                      : reportType === 'UPACARA'
                        ? 'Contoh: Lapangan Plaza Kabupaten Kepulauan Seribu'
                        : 'Contoh: Dinas Kesehatan Provinsi DKI Jakarta'
                  }
                  className="w-full h-11 px-3.5 text-sm sm:text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700"
                />
              </div>

              {/* GPS Coordinate & Auto Kelurahan/Kecamatan Reader */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-slate-800">
                    <MapPin className="w-4 h-4 text-teal-700 shrink-0" />
                    <span>Titik Koordinat GPS &amp; Wilayah Otomatis</span>
                  </div>
                  <button
                    type="button"
                    onClick={fetchGpsCoordinates}
                    disabled={gpsStatus === 'loading'}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 disabled:opacity-50 transition-colors"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${
                        gpsStatus === 'loading' ? 'animate-spin' : ''
                      }`}
                    />
                    <span>
                      {gpsStatus === 'loading' ? 'Membaca GPS...' : 'Baca Ulang GPS'}
                    </span>
                  </button>
                </div>

                {latitude != null && longitude != null ? (
                  <div className="space-y-1.5">
                    <div className="font-mono tabular-nums text-[11.5px] text-teal-900 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>
                        Lat: <strong>{latitude.toFixed(6)}</strong>
                      </span>
                      <span>
                        Lng: <strong>{longitude.toFixed(6)}</strong>
                      </span>
                      {gpsAccuracy != null && (
                        <span className="text-slate-500">
                          Akurasi ±{Math.round(gpsAccuracy)} m
                        </span>
                      )}
                    </div>

                    <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/90 text-[11px] flex flex-wrap items-center gap-x-3 gap-y-1">
                      {gpsAddressLoading ? (
                        <span className="text-slate-500">
                          Membaca alamat Kelurahan &amp; Kecamatan dari GPS...
                        </span>
                      ) : gpsKelurahan || gpsKecamatan || gpsAddress ? (
                        <>
                          <span className="inline-flex items-center gap-1 font-semibold text-teal-800">
                            <ShieldCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                            <span>Wilayah Terdeteksi:</span>
                          </span>
                          {gpsKelurahan && (
                            <span className="text-slate-800">
                              Kel. <strong>{gpsKelurahan}</strong>
                            </span>
                          )}
                          {gpsKecamatan && (
                            <span className="text-slate-800">
                              Kec. <strong>{gpsKecamatan}</strong>
                            </span>
                          )}
                          {!gpsKelurahan && !gpsKecamatan && gpsAddress && (
                            <span className="text-slate-700">{gpsAddress}</span>
                          )}
                        </>
                      ) : (
                        <span className="text-slate-500">
                          Wilayah administratif belum terbaca — koordinat GPS tetap terkunci pada foto.
                        </span>
                      )}
                    </div>
                  </div>
                ) : gpsStatus === 'loading' ? (
                  <div className="text-[11px] text-slate-500">
                    Sedang membaca titik koordinat lokasi &amp; kelurahan/kecamatan perangkat Anda...
                  </div>
                ) : (
                  <div className="text-[11px] text-amber-800">
                    {gpsError ||
                      'Koordinat belum terbaca. Pastikan GPS/lokasi aktif lalu klik Baca Ulang GPS.'}
                  </div>
                )}
              </div>

              {/* Foto Langsung dari Acara (Kamera Saja + Stempel GPS, Kelurahan/Kecamatan & QR Validasi) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block font-semibold text-slate-700">
                    Foto Kamera Langsung (Stempel GPS, Wilayah &amp; QR Validasi){' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  {photoCompressedKb && (
                    <span className="font-mono tabular-nums text-[11px] font-semibold text-teal-800">
                      {photoOriginalKb ? `${photoOriginalKb} KB → ` : ''}
                      {photoCompressedKb} KB
                    </span>
                  )}
                </div>

                {/* Hidden input ONLY for Native Android Camera (capture="environment") — gallery upload disabled */}
                <input
                  ref={nativeCameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFilePhotoSelected}
                  className="hidden"
                />

                {/* Camera Action Button (Live camera only, no gallery picker) */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void startLiveCamera()}
                    disabled={processingPhoto}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0C1B24] hover:bg-slate-800 rounded-xl transition-colors active:scale-[0.98]"
                  >
                    <Camera className="w-4 h-4 text-teal-300" />
                    <span>Buka Kamera Langsung</span>
                  </button>
                </div>

                <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                  <span>
                    Hanya kamera langsung (tanpa pilih galeri) — foto otomatis diperkecil dan diberi stempel GPS, Kelurahan/Kecamatan &amp; QR Validasi SIJAGA.
                  </span>
                </p>

                {cameraError && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                    {cameraError}
                  </div>
                )}

                {/* Live Camera Viewfinder */}
                {cameraActive && (
                  <div className="rounded-2xl overflow-hidden border border-slate-300 bg-slate-950 relative">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      className="w-full max-h-[340px] object-cover"
                    />
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-start justify-between gap-2">
                      <div className="px-2.5 py-1.5 rounded-lg bg-slate-950/80 text-white font-mono text-[10.5px] tabular-nums space-y-0.5">
                        <div>
                          {latitude != null && longitude != null
                            ? `GPS ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
                            : 'Membaca koordinat GPS...'}
                        </div>
                        {(gpsKelurahan || gpsKecamatan) && (
                          <div className="text-amber-300 font-sans text-[10px]">
                            {[
                              gpsKelurahan ? `Kel. ${gpsKelurahan}` : '',
                              gpsKecamatan ? `Kec. ${gpsKecamatan}` : '',
                            ]
                              .filter(Boolean)
                              .join(', ')}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={handleToggleCameraFacing}
                        aria-label="Ganti kamera depan atau belakang"
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-slate-950/75 text-white hover:bg-slate-900"
                      >
                        <SwitchCamera className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="p-3 bg-slate-950/90 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white rounded-xl"
                      >
                        Tutup Kamera
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCaptureFromLiveVideo()}
                        disabled={processingPhoto}
                        className="min-h-[42px] px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-2 shadow-lg active:scale-[0.97] transition-transform disabled:opacity-50"
                      >
                        <Camera className="w-4 h-4" />
                        <span>
                          {processingPhoto ? 'Memproses QR...' : 'Ambil Foto Sekarang'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Compressed Photo Preview */}
                {photoDataUrl && !cameraActive && (
                  <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-950 relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoDataUrl}
                      alt="Pratinjau foto laporan terkompresi dengan stempel QR validasi"
                      className="w-full max-h-[320px] object-contain mx-auto"
                    />
                    <div className="px-3.5 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono tabular-nums text-teal-300">
                          Foto valid siap kirim ({photoCompressedKb || 0} KB)
                        </span>
                        {verificationCode && (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-teal-600/30 border border-teal-400/50 text-teal-200">
                            <ShieldCheck className="w-3 h-3" />
                            QR {verificationCode}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoDataUrl('');
                          setPhotoOriginalKb(undefined);
                          setPhotoCompressedKb(undefined);
                          setVerificationCode('');
                        }}
                        className="text-rose-300 hover:text-rose-200 font-medium inline-flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Hapus &amp; Ulangi</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="text-[11px] text-slate-500">
                  Otomatis mengirim ringkasan &amp; link cek ke WA Admin (
                  <span className="font-mono font-semibold text-slate-700">
                    {ADMIN_LAPOR_WA_NUMBER}
                  </span>
                  ).
                </div>
                <button
                  type="submit"
                  disabled={processingPhoto}
                  className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl shadow-[0_4px_14px_rgba(15,118,110,0.28)] disabled:opacity-50 transition-all active:scale-[0.98] whitespace-nowrap"
                >
                  <Send className="w-4 h-4" />
                  <span>Kirim Laporan ke Admin &amp; WA</span>
                </button>
              </div>
            </form>
          </section>

          {/* Right 5 Cols: Recent Public Report Status List */}
          <aside
            aria-label="Riwayat laporan pegawai terbaru"
            className="xl:col-span-5 bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Status Laporan Terbaru
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pantau persetujuan laporan DLAW, DLAK, DLP, SAKIT &amp; UPACARA
                </p>
              </div>
              <span className="font-mono tabular-nums text-xs font-semibold text-slate-500">
                {fieldReports.length} total
              </span>
            </div>

            <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
              {fieldReports.slice(0, 20).map((rep) => (
                <div key={rep.id} className="p-4 flex items-start gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-mono text-[10.5px] font-bold px-1.5 py-0.5 rounded border ${getTypeStyle(
                          rep.reportType
                        )}`}
                      >
                        {rep.reportType}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-500">
                        {formatDateId(rep.activityDate)}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          rep.status === 'approved'
                            ? 'text-teal-700'
                            : rep.status === 'rejected'
                              ? 'text-rose-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {rep.status === 'approved'
                          ? 'Disetujui (Masuk Jadwal)'
                          : rep.status === 'rejected'
                            ? 'Ditolak'
                            : 'Menunggu Admin'}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {rep.employeeName}
                    </div>
                    <div className="text-xs text-slate-700 leading-snug">
                      {rep.activityName}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                      <span className="truncate">{rep.activityLocation}</span>
                    </div>
                    {(rep.gpsKelurahan || rep.gpsKecamatan) && (
                      <div className="text-[10.5px] text-teal-800 font-medium truncate">
                        {[
                          rep.gpsKelurahan ? `Kel. ${rep.gpsKelurahan}` : '',
                          rep.gpsKecamatan ? `Kec. ${rep.gpsKecamatan}` : '',
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </div>
                    )}
                  </div>
                  {canViewPhotos && rep.photoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setViewingReport(rep)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5 text-teal-700" />
                      <span>Foto</span>
                    </button>
                  )}
                </div>
              ))}

              {fieldReports.length === 0 && (
                <div className="px-5 py-12 text-center text-xs text-slate-500">
                  Belum ada laporan kegiatan atau sakit yang dikirimkan.
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* ================================================================= */}
      {/* ADMIN PHOTO VIEWER MODAL ("Lihat Foto")                           */}
      {/* ================================================================= */}
      <AnimatePresence>
        {canViewPhotos && viewingReport && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setViewingReport(null)}
              className="fixed inset-0 bg-slate-950/70 backdrop-blur-[2px]"
              aria-hidden="true"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={`Bukti foto laporan ${viewingReport.employeeName}`}
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full sm:max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl pb-safe sm:pb-0"
            >
              {/* Modal Header */}
              <div className="px-5 py-4 bg-[#0C1B24] text-white flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-teal-600 text-white">
                      {viewingReport.reportType}
                    </span>
                    <span className="text-xs text-slate-300 font-mono tabular-nums">
                      {formatDateId(viewingReport.activityDate)}
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-bold text-white truncate mt-1">
                    {viewingReport.employeeName}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingReport(null)}
                  aria-label="Tutup tampilan foto"
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/10"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Photo & Metadata */}
              <div className="p-5 overflow-y-auto space-y-4">
                {viewingReport.photoDataUrl ? (
                  <div className="rounded-xl overflow-hidden bg-slate-950 border border-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={viewingReport.photoDataUrl}
                      alt={`Foto ${viewingReport.reportType} - ${viewingReport.employeeName}`}
                      className="w-full max-h-[440px] object-contain mx-auto"
                    />
                  </div>
                ) : (
                  <div className="p-10 rounded-xl bg-slate-100 text-center text-xs text-slate-500">
                    Foto tidak tersedia pada laporan ini.
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200/80 rounded-xl p-4">
                  <div>
                    <div className="text-[11px] text-slate-500">Nama Kegiatan</div>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {viewingReport.activityName}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Tempat Kegiatan</div>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {viewingReport.activityLocation}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">
                      Tempat Tugas &amp; NIP
                    </div>
                    <div className="text-slate-800 mt-0.5">
                      {getShortFacilityName(viewingReport.tempatTugas)} ·{' '}
                      <span className="font-mono tabular-nums">
                        {viewingReport.employeeNip}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">
                      Titik Koordinat GPS
                    </div>
                    <div className="font-mono tabular-nums text-slate-900 mt-0.5">
                      {viewingReport.latitude != null &&
                      viewingReport.longitude != null ? (
                        <>
                          {viewingReport.latitude.toFixed(6)},{' '}
                          {viewingReport.longitude.toFixed(6)}
                          {viewingReport.gpsAccuracy != null && (
                            <span className="text-slate-500">
                              {' '}
                              (±{Math.round(viewingReport.gpsAccuracy)}m)
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-slate-400">Tidak tercatat</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">
                      Wilayah GPS (Kelurahan / Kecamatan)
                    </div>
                    <div className="font-semibold text-teal-900 mt-0.5">
                      {viewingReport.gpsKelurahan ||
                      viewingReport.gpsKecamatan ||
                      viewingReport.gpsAddress ? (
                        [
                          viewingReport.gpsKelurahan
                            ? `Kel. ${viewingReport.gpsKelurahan}`
                            : '',
                          viewingReport.gpsKecamatan
                            ? `Kec. ${viewingReport.gpsKecamatan}`
                            : '',
                        ]
                          .filter(Boolean)
                          .join(', ') || viewingReport.gpsAddress
                      ) : (
                        <span className="text-slate-400 font-normal">
                          Tidak tercatat
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">
                      Validasi QR Foto
                    </div>
                    <div className="mt-0.5">
                      {viewingReport.verificationCode ? (
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md">
                          <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
                          <span>VALID · {viewingReport.verificationCode}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400">
                          Laporan sebelum versi QR
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer Actions */}
              <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex flex-wrap items-center gap-2">
                  {viewingReport.photoDataUrl && (
                    <a
                      href={viewingReport.photoDataUrl}
                      download={`Lapor_${viewingReport.reportType}_${viewingReport.activityDate}_${viewingReport.employeeName.replace(/\s+/g, '_')}.jpg`}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh Foto</span>
                    </a>
                  )}
                  {viewingReport.photoDriveUrl && (
                    <a
                      href={viewingReport.photoDriveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Buka di Google Drive</span>
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {canValidate && viewingReport.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onRejectReport(
                            viewingReport.id,
                            noteDrafts[viewingReport.id]?.trim() || undefined
                          );
                          setViewingReport(null);
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Tolak</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onApproveReport(
                            viewingReport.id,
                            noteDrafts[viewingReport.id]?.trim() || undefined
                          );
                          setViewingReport(null);
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Setujui &amp; Update Jadwal</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewingReport(null)}
                    className="min-h-[40px] px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
