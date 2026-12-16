'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  CalendarCheck2,
  CalendarDays,
  Camera,
  ClipboardList,
  Download,
  FileBarChart2,
  FilePenLine,
  LayoutGrid,
  LogIn,
  LogOut,
  Printer,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { ActiveTab, AdminAccount } from '@/lib/types';
import { getShortFacilityName } from '@/lib/schedule-defaults';

interface MobileFloatingNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  leaveCountThisMonth: number;
  pendingLeaveCount: number;
  pendingFieldReportCount?: number;
  isAdmin: boolean;
  canAccessAdminMenus: boolean;
  canValidateLeave: boolean;
  canManageUsers: boolean;
  currentAdmin: AdminAccount | null;
  facilities: string[];
  selectedFacility: string;
  onQuickFilterFacility: (facility: string) => void;
  onOpenAdminLogin: () => void;
  onLogoutAdmin: () => void;
  onOpenPdfExport: () => void;
  onExportCsv: () => void;
}

interface SheetNavItem {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
  managerOnly?: boolean;
}

const SHEET_NAV_ITEMS: SheetNavItem[] = [
  { id: 'sheet', label: 'Sheet Jam Kerja', icon: CalendarDays },
  { id: 'leave-calendar', label: 'Kalender Cuti', icon: CalendarCheck2 },
  { id: 'leave-request', label: 'Permohonan Cuti', icon: FilePenLine },
  { id: 'field-report', label: 'Lapor', icon: Camera },
  {
    id: 'leave-recap',
    label: 'Rekap Cuti',
    icon: ClipboardList,
    adminOnly: true,
  },
  {
    id: 'reports',
    label: 'Laporan',
    icon: FileBarChart2,
    adminOnly: true,
  },
  {
    id: 'recap',
    label: 'Rekap Jam Kerja',
    icon: BarChart3,
    adminOnly: true,
  },
  {
    id: 'employees',
    label: 'Data Pegawai',
    icon: Users,
    adminOnly: true,
  },
  {
    id: 'settings',
    label: 'Pengaturan & DB',
    icon: SlidersHorizontal,
    adminOnly: true,
    managerOnly: true,
  },
];

export default function MobileFloatingNav({
  activeTab,
  onSelectTab,
  leaveCountThisMonth,
  pendingLeaveCount,
  pendingFieldReportCount = 0,
  isAdmin,
  canAccessAdminMenus,
  canValidateLeave,
  canManageUsers,
  currentAdmin,
  facilities,
  selectedFacility,
  onQuickFilterFacility,
  onOpenAdminLogin,
  onLogoutAdmin,
  onOpenPdfExport,
  onExportCsv,
}: MobileFloatingNavProps) {
  const [sheetOpen, setSheetOpen] = React.useState(false);

  const visibleSheetItems = React.useMemo(
    () =>
      SHEET_NAV_ITEMS.filter((item) => {
        if (item.managerOnly && !canManageUsers) return false;
        if (item.adminOnly && !canAccessAdminMenus) return false;
        return true;
      }),
    [canAccessAdminMenus, canManageUsers]
  );

  const isMenuTabActive =
    activeTab !== 'sheet' &&
    activeTab !== 'leave-calendar' &&
    activeTab !== 'leave-request' &&
    activeTab !== 'field-report';

  const handleSelectAndClose = (tab: ActiveTab) => {
    onSelectTab(tab);
    setSheetOpen(false);
  };

  return (
    <>
      {/* Expandable Smart Android Bottom Sheet */}
      <AnimatePresence>
        {sheetOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setSheetOpen(false)}
              className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px]"
              aria-hidden="true"
            />

            <motion.section
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi cepat SIJAGA"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 bg-white rounded-t-3xl shadow-2xl border-t border-slate-200 max-h-[82vh] flex flex-col overflow-hidden pb-safe"
            >
              {/* Drag Handle */}
              <div className="pt-3 pb-1 flex justify-center shrink-0">
                <div className="w-10 h-1.5 rounded-full bg-slate-300" />
              </div>

              {/* Sheet Header */}
              <div className="px-5 py-2.5 flex items-center justify-between border-b border-slate-100 shrink-0">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900">
                    Menu Cepat SIJAGA
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    PKM Kepulauan Seribu Selatan
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  aria-label="Tutup menu cepat"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Sheet Body */}
              <div className="px-5 py-4 space-y-5 overflow-y-auto">
                {/* Account / Login Strip */}
                {isAdmin && currentAdmin ? (
                  <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#0C1B24] text-white">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-teal-600/30 border border-teal-400/30 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5 text-teal-300" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {currentAdmin.displayName}
                        </div>
                        <div className="text-[11px] text-slate-300 truncate">
                          {currentAdmin.roleTitle}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSheetOpen(false);
                        onLogoutAdmin();
                      }}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-rose-500/20 text-rose-200 border border-rose-400/30 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 active:scale-[0.97] transition-transform"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Keluar</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSheetOpen(false);
                      onOpenAdminLogin();
                    }}
                    className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-gradient-to-r from-[#0C1B24] to-teal-900 text-white flex items-center justify-between gap-3 shadow-md active:scale-[0.99] transition-transform"
                  >
                    <div className="flex items-center gap-3 min-w-0 text-left">
                      <div className="w-9 h-9 rounded-xl bg-teal-500/25 flex items-center justify-center shrink-0">
                        <LogIn className="w-4 h-4 text-teal-200" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">
                          Login Admin / PIC
                        </div>
                        <div className="text-[11px] text-slate-300 truncate">
                          Kelola jadwal, validasi cuti &amp; laporan
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-teal-200 shrink-0">
                      Masuk
                    </span>
                  </button>
                )}

                {/* Navigation Grid */}
                <div>
                  <div className="text-xs font-semibold text-slate-500 mb-2.5">
                    Halaman Aplikasi
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {visibleSheetItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectAndClose(item.id)}
                          className={`min-h-[52px] px-3.5 py-2.5 rounded-2xl border text-left flex items-center gap-2.5 transition-all active:scale-[0.98] ${
                            isActive
                              ? 'bg-teal-700 border-teal-700 text-white shadow-sm'
                              : 'bg-slate-50 border-slate-200/80 text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-white' : 'text-teal-700'
                            }`}
                          />
                          <span className="text-xs font-semibold leading-tight truncate flex-1">
                            {item.id === 'leave-request' && canValidateLeave
                              ? 'Validasi Cuti'
                              : item.label}
                          </span>
                          {item.id === 'leave-request' &&
                            canValidateLeave &&
                            pendingLeaveCount > 0 && (
                              <span
                                className={`font-mono tabular-nums text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                                  isActive
                                    ? 'bg-white/20 text-white'
                                    : 'bg-amber-500 text-slate-950'
                                }`}
                              >
                                {pendingLeaveCount}
                              </span>
                            )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Facility Filter */}
                {facilities.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-slate-500 mb-2">
                      Filter Cepat Tempat Tugas
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sheet-scroll">
                      <button
                        type="button"
                        onClick={() => {
                          onQuickFilterFacility('');
                          setSheetOpen(false);
                        }}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                          selectedFacility === ''
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        Semua Lokasi
                      </button>
                      {facilities.map((fac) => {
                        const active = selectedFacility === fac;
                        return (
                          <button
                            key={fac}
                            type="button"
                            onClick={() => {
                              onQuickFilterFacility(active ? '' : fac);
                              setSheetOpen(false);
                            }}
                            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                              active
                                ? 'bg-teal-700 text-white border-teal-700'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {getShortFacilityName(fac)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Quick Export Actions */}
                <div className="pt-2 border-t border-slate-100 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSheetOpen(false);
                      onOpenPdfExport();
                    }}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-teal-50 text-teal-900 border border-teal-200 text-xs font-semibold active:scale-[0.98] transition-transform"
                  >
                    <Printer className="w-4 h-4 text-teal-700" />
                    <span>Cetak PDF</span>
                  </button>
                  {canAccessAdminMenus && (
                    <button
                      type="button"
                      onClick={() => {
                        setSheetOpen(false);
                        onExportCsv();
                      }}
                      className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-100 text-slate-800 border border-slate-200 text-xs font-semibold active:scale-[0.98] transition-transform"
                    >
                      <Download className="w-4 h-4 text-slate-600" />
                      <span>Ekspor CSV</span>
                    </button>
                  )}
                </div>
              </div>
            </motion.section>
          </div>
        )}
      </AnimatePresence>

      {/* Smart Android Floating Bottom Navigation Dock */}
      <nav
        aria-label="Navigasi melayang mobile"
        className="lg:hidden fixed bottom-3 inset-x-3 z-40 pointer-events-none"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="pointer-events-auto max-w-md mx-auto bg-[#0C1B24]/92 backdrop-blur-xl border border-white/15 rounded-2xl shadow-[0_14px_34px_-8px_rgba(12,27,36,0.58)] px-1.5 py-1.5 grid grid-cols-5 gap-1 items-center">
          {/* 1. Sheet Jam Kerja */}
          <button
            type="button"
            onClick={() => {
              setSheetOpen(false);
              onSelectTab('sheet');
            }}
            className={`relative min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-teal-400 ${
              activeTab === 'sheet' && !sheetOpen
                ? 'bg-teal-600 text-white shadow-[0_4px_12px_rgba(13,148,136,0.45)]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <CalendarDays className="w-[18px] h-[18px] shrink-0" />
            <span className="text-[10px] font-medium leading-none tracking-tight whitespace-nowrap">
              Jadwal
            </span>
          </button>

          {/* 2. Kalender Cuti */}
          <button
            type="button"
            onClick={() => {
              setSheetOpen(false);
              onSelectTab('leave-calendar');
            }}
            className={`relative min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-teal-400 ${
              activeTab === 'leave-calendar' && !sheetOpen
                ? 'bg-teal-600 text-white shadow-[0_4px_12px_rgba(13,148,136,0.45)]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <CalendarCheck2 className="w-[18px] h-[18px] shrink-0" />
            <span className="text-[10px] font-medium leading-none tracking-tight whitespace-nowrap">
              Kalender
            </span>
            {leaveCountThisMonth > 0 && (
              <span className="absolute top-1 right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white font-mono tabular-nums text-[9px] font-bold flex items-center justify-center leading-none">
                {leaveCountThisMonth > 99 ? '99+' : leaveCountThisMonth}
              </span>
            )}
          </button>

          {/* 3. Permohonan / Validasi Cuti */}
          <button
            type="button"
            onClick={() => {
              setSheetOpen(false);
              onSelectTab('leave-request');
            }}
            className={`relative min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-teal-400 ${
              activeTab === 'leave-request' && !sheetOpen
                ? 'bg-teal-600 text-white shadow-[0_4px_12px_rgba(13,148,136,0.45)]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <FilePenLine className="w-[18px] h-[18px] shrink-0" />
            <span className="text-[10px] font-medium leading-none tracking-tight whitespace-nowrap">
              Cuti
            </span>
            {canValidateLeave && pendingLeaveCount > 0 && (
              <span className="absolute top-1 right-2 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-slate-950 font-mono tabular-nums text-[9px] font-bold flex items-center justify-center leading-none">
                {pendingLeaveCount > 99 ? '99+' : pendingLeaveCount}
              </span>
            )}
          </button>

          {/* 4. Lapor (DLAW/DLAK/DLP/SAKIT) */}
          <button
            type="button"
            onClick={() => {
              setSheetOpen(false);
              onSelectTab('field-report');
            }}
            className={`relative min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-teal-400 ${
              activeTab === 'field-report' && !sheetOpen
                ? 'bg-teal-600 text-white shadow-[0_4px_12px_rgba(13,148,136,0.45)]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Camera className="w-[18px] h-[18px] shrink-0" />
            <span className="text-[10px] font-medium leading-none tracking-tight whitespace-nowrap">
              Lapor
            </span>
            {canValidateLeave && pendingFieldReportCount > 0 && (
              <span className="absolute top-1 right-2 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-slate-950 font-mono tabular-nums text-[9px] font-bold flex items-center justify-center leading-none">
                {pendingFieldReportCount > 99 ? '99+' : pendingFieldReportCount}
              </span>
            )}
          </button>

          {/* 5. Floating Menu & Account Sheet */}
          <button
            type="button"
            onClick={() => setSheetOpen((v) => !v)}
            aria-expanded={sheetOpen}
            className={`relative min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-teal-400 ${
              sheetOpen || isMenuTabActive
                ? 'bg-white/15 text-white'
                : isAdmin
                  ? 'bg-teal-500/20 text-teal-200 border border-teal-400/25'
                  : 'text-slate-300 hover:text-white'
            }`}
          >
            <LayoutGrid className="w-[18px] h-[18px] shrink-0" />
            <span className="text-[10px] font-semibold leading-none tracking-tight whitespace-nowrap">
              Menu
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}
