'use client';

import React from 'react';
import {
  Download,
  LogIn,
  LogOut,
  Menu,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { ActiveTab, AdminAccount } from '@/lib/types';
import { INDONESIAN_MONTHS } from '@/lib/schedule-defaults';

interface TopHeaderProps {
  activeTab: ActiveTab;
  year: number;
  month: number;
  isAdmin: boolean;
  currentAdmin?: AdminAccount | null;
  canExportCsv?: boolean;
  canValidateLeave?: boolean;
  isCoordinator?: boolean;
  onOpenAdminLogin: () => void;
  onLogoutAdmin: () => void;
  onOpenMobileMenu: () => void;
  onOpenPdfExport: () => void;
  onExportCsv: () => void;
}

function getTabTitle(activeTab: ActiveTab, canValidateLeave: boolean): string {
  switch (activeTab) {
    case 'sheet':
      return 'Sheet Jam Kerja';
    case 'leave-calendar':
      return 'Kalender Cuti';
    case 'leave-request':
      return canValidateLeave ? 'Permohonan & Validasi Cuti' : 'Permohonan Cuti';
    case 'field-report':
      return 'Lapor';
    case 'leave-recap':
      return 'Rekap & Kekuatan Cuti';
    case 'reports':
      return 'Laporan Bulanan & Tahunan';
    case 'recap':
      return 'Rekap Jam Kerja';
    case 'employees':
      return 'Data Pegawai';
    case 'settings':
      return 'Pengaturan & Database';
  }
}

export default function TopHeader({
  activeTab,
  year,
  month,
  isAdmin,
  currentAdmin = null,
  canExportCsv = false,
  canValidateLeave = false,
  isCoordinator = false,
  onOpenAdminLogin,
  onLogoutAdmin,
  onOpenMobileMenu,
  onOpenPdfExport,
  onExportCsv,
}: TopHeaderProps) {
  const monthLabel = `${INDONESIAN_MONTHS[month - 1]} ${year}`;
  const tabTitle = getTabTitle(activeTab, canValidateLeave);

  return (
    <header className="h-[54px] lg:h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
      {/* Left: Mobile trigger + Breadcrumb trail */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="lg:hidden min-w-[40px] min-h-[40px] -ml-1 flex items-center justify-center text-slate-700 hover:text-slate-950 hover:bg-slate-100 rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-sm min-w-0"
        >
          <span className="inline-flex items-center gap-1.5 lg:hidden font-display font-bold text-slate-900 whitespace-nowrap shrink-0">
            <span className="w-6 h-6 rounded-lg bg-teal-700 text-white inline-flex items-center justify-center shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" />
            </span>
            <span className="hidden xs:inline">SIJAGA</span>
          </span>
          <span className="hidden lg:inline font-display font-bold text-teal-800 whitespace-nowrap shrink-0">
            SIJAGA
          </span>
          <span
            className="hidden xl:inline text-slate-300 shrink-0"
            aria-hidden="true"
          >
            ·
          </span>
          <span className="hidden xl:inline text-slate-500 text-xs whitespace-nowrap shrink-0">
            PKM Kep. Seribu Selatan
          </span>
          <span
            className="text-slate-300 shrink-0"
            aria-hidden="true"
          >
            /
          </span>
          <span className="font-display font-semibold text-slate-900 truncate text-[13.5px] sm:text-sm">
            {tabTitle}
          </span>
          {(activeTab === 'sheet' ||
            activeTab === 'recap' ||
            activeTab === 'reports' ||
            activeTab === 'leave-calendar' ||
            activeTab === 'leave-recap' ||
            activeTab === 'field-report') && (
            <>
              <span
                className="hidden sm:inline text-slate-300 shrink-0"
                aria-hidden="true"
              >
                ·
              </span>
              <span className="hidden sm:inline text-slate-500 text-xs font-mono tabular-nums whitespace-nowrap shrink-0">
                {monthLabel}
              </span>
            </>
          )}
        </nav>
      </div>

      {/* Right: Concise primary actions + Explicit Admin / PIC Login */}
      <div className="flex items-center gap-2 shrink-0">
        {canExportCsv && (
          <button
            type="button"
            onClick={onExportCsv}
            className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden md:inline">Ekspor CSV</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenPdfExport}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-3 sm:px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
          title="Cetak Laporan PDF"
        >
          <Printer className="w-3.5 h-3.5 text-teal-700" />
          <span className="hidden sm:inline">Cetak PDF</span>
        </button>

        {isAdmin ? (
          <div className="flex items-center gap-2 shrink-0">
            {currentAdmin && (
              <span className="hidden md:inline text-xs text-slate-600 max-w-[160px] truncate">
                {currentAdmin.displayName}
              </span>
            )}
            <button
              type="button"
              onClick={onLogoutAdmin}
              title={
                isCoordinator
                  ? 'Keluar dari mode PIC Koordinator'
                  : 'Keluar dari mode Admin/PIC'
              }
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl hover:bg-rose-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-rose-600"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {isCoordinator ? 'Keluar PIC' : 'Keluar'}
              </span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAdminLogin}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-teal-700 rounded-xl hover:bg-teal-800 shadow-[0_2px_8px_rgba(15,118,110,0.28)] transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Login Admin / PIC</span>
          </button>
        )}
      </div>
    </header>
  );
}
