'use client';

import React from 'react';
import { Download, LogOut, Menu, Printer } from 'lucide-react';
import { ActiveTab } from '@/lib/types';
import { INDONESIAN_MONTHS } from '@/lib/schedule-defaults';

interface TopHeaderProps {
  activeTab: ActiveTab;
  year: number;
  month: number;
  isAdmin: boolean;
  canExportCsv?: boolean;
  canValidateLeave?: boolean;
  isCoordinator?: boolean;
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
  canExportCsv = false,
  canValidateLeave = false,
  isCoordinator = false,
  onLogoutAdmin,
  onOpenMobileMenu,
  onOpenPdfExport,
  onExportCsv,
}: TopHeaderProps) {
  const monthLabel = `${INDONESIAN_MONTHS[month - 1]} ${year}`;
  const tabTitle = getTabTitle(activeTab, canValidateLeave);

  return (
    <header className="h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
      {/* Left: Mobile trigger + Breadcrumb trail */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md focus-visible:outline-2 focus-visible:outline-teal-700"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-sm min-w-0"
        >
          <span className="hidden sm:inline font-display font-semibold text-teal-800 whitespace-nowrap shrink-0">
            SIJAGA
          </span>
          <span
            className="hidden md:inline text-slate-300 shrink-0"
            aria-hidden="true"
          >
            ·
          </span>
          <span className="hidden md:inline text-slate-400 whitespace-nowrap shrink-0">
            PKM Kep. Seribu Selatan
          </span>
          <span
            className="hidden sm:inline text-slate-300 shrink-0"
            aria-hidden="true"
          >
            /
          </span>
          <span className="font-display font-semibold text-slate-900 truncate">
            {tabTitle}
          </span>
          {(activeTab === 'sheet' ||
            activeTab === 'recap' ||
            activeTab === 'reports' ||
            activeTab === 'leave-calendar' ||
            activeTab === 'leave-recap') && (
            <>
              <span className="text-slate-300 shrink-0" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-500 text-xs font-mono tabular-nums whitespace-nowrap shrink-0">
                {monthLabel}
              </span>
            </>
          )}
        </nav>
      </div>

      {/* Right: Concise actions (no login button ever shown in public view) */}
      <div className="flex items-center gap-2 shrink-0">
        {canExportCsv && (
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">Ekspor CSV</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenPdfExport}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Cetak PDF</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={onLogoutAdmin}
            title={
              isCoordinator
                ? 'Keluar dari mode PIC Koordinator'
                : 'Keluar dari mode Admin/PIC'
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden md:inline">
              {isCoordinator ? 'Keluar PIC' : 'Keluar Admin'}
            </span>
          </button>
        )}
      </div>
    </header>
  );
}
