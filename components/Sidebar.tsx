'use client';

import React from 'react';
import {
  BarChart3,
  CalendarCheck2,
  CalendarDays,
  Camera,
  ClipboardList,
  FileBarChart2,
  FilePenLine,
  LogIn,
  LogOut,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { ActiveTab, AdminAccount, Employee } from '@/lib/types';
import {
  DEFAULT_JADWAL_GROUPS,
  getShortFacilityName,
  sortJadwalGroups,
} from '@/lib/schedule-defaults';
import {
  canAccountEditSchedule,
  isCoordinatorRole,
  normalizeJadwalGroup,
} from '@/lib/validation-units';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  employees: Employee[];
  selectedFacility: string;
  onQuickFilterFacility: (facility: string) => void;
  selectedJadwalGroup: string;
  onQuickFilterJadwalGroup: (group: string) => void;
  leaveCountThisMonth: number;
  pendingLeaveCount: number;
  pendingFieldReportCount?: number;
  isAdmin: boolean;
  canAccessAdminMenus: boolean;
  canValidateLeave: boolean;
  canManageUsers: boolean;
  currentAdmin: AdminAccount | null;
  onOpenAdminLogin: () => void;
  onLogoutAdmin: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItemDef {
  id: ActiveTab;
  label: string;
  adminLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
  managerOnly?: boolean;
}

const NAV_ITEMS: NavItemDef[] = [
  { id: 'sheet', label: 'Sheet Jam Kerja', icon: CalendarDays },
  { id: 'leave-calendar', label: 'Kalender Cuti', icon: CalendarCheck2 },
  {
    id: 'leave-request',
    label: 'Permohonan Cuti',
    adminLabel: 'Permohonan & Validasi Cuti',
    icon: FilePenLine,
  },
  {
    id: 'field-report',
    label: 'Lapor',
    icon: Camera,
  },
  {
    id: 'leave-recap',
    label: 'Rekap & Kekuatan Cuti',
    icon: ClipboardList,
    adminOnly: true,
  },
  {
    id: 'reports',
    label: 'Laporan Bulanan & Tahunan',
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
    label: 'Pengaturan & Database',
    icon: SlidersHorizontal,
    adminOnly: true,
    managerOnly: true,
  },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  employees,
  selectedFacility,
  onQuickFilterFacility,
  selectedJadwalGroup,
  onQuickFilterJadwalGroup,
  leaveCountThisMonth,
  pendingLeaveCount,
  pendingFieldReportCount = 0,
  isAdmin,
  canAccessAdminMenus,
  canValidateLeave,
  canManageUsers,
  currentAdmin,
  onOpenAdminLogin,
  onLogoutAdmin,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const visibleNavItems = React.useMemo(
    () =>
      NAV_ITEMS.filter((item) => {
        if (item.managerOnly && !canManageUsers) return false;
        if (item.adminOnly && !canAccessAdminMenus) return false;
        return true;
      }),
    [canAccessAdminMenus, canManageUsers]
  );

  const facilityCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const emp of employees) {
      map.set(emp.tempatTugas, (map.get(emp.tempatTugas) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [employees]);

  const groupCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const g of DEFAULT_JADWAL_GROUPS) {
      map.set(g, 0);
    }
    for (const emp of employees) {
      const grp = normalizeJadwalGroup(emp.jadwalJamKerja, emp);
      if (!grp) continue;
      map.set(grp, (map.get(grp) || 0) + 1);
    }
    const orderedKeys = sortJadwalGroups(map.keys());
    return orderedKeys.map((g) => [g, map.get(g) || 0] as [string, number]);
  }, [employees]);

  const content = (
    <div className="flex h-full flex-col bg-[#0C1B24] text-slate-200 border-r border-slate-800/80">
      {/* Brand Lockup */}
      <div className="flex items-center justify-between min-h-[64px] px-5 py-3 border-b border-white/10 shrink-0 gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-teal-700 text-white flex items-center justify-center shrink-0 shadow-[0_4px_14px_rgba(13,148,136,0.35)]">
            <ShieldCheck className="w-[18px] h-[18px]" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-[16px] font-bold tracking-tight text-white leading-tight truncate">
              SIJAGA
            </div>
            <div
              className="text-[11px] text-slate-400 leading-tight truncate mt-0.5 tracking-[0.01em]"
              title="Sistem Informasi Jam Kerja dan Cuti Pegawai"
            >
              Jam Kerja &amp; Cuti Pegawai
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup navigasi"
          className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-teal-400 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Workspace Navigation */}
      <nav aria-label="Menu utama" className="px-3 py-4 space-y-1">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const displayLabel =
            canValidateLeave && item.adminLabel ? item.adminLabel : item.label;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-400 ${
                isActive
                  ? 'bg-teal-600 text-white shadow-[0_6px_18px_-6px_rgba(13,148,136,0.65)]'
                  : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-white' : 'text-slate-400'
                }`}
              />
              <span className="truncate flex-1 text-left tracking-[0.005em]">
                {displayLabel}
              </span>
              {item.id === 'leave-calendar' && leaveCountThisMonth > 0 && (
                <span
                  className={`font-mono tabular-nums text-[11px] font-semibold shrink-0 ${
                    isActive ? 'text-teal-100' : 'text-rose-300'
                  }`}
                >
                  {leaveCountThisMonth}
                </span>
              )}
              {item.id === 'leave-request' &&
                canValidateLeave &&
                pendingLeaveCount > 0 && (
                  <span
                    className={`font-mono tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-amber-500 text-slate-950'
                    }`}
                  >
                    {pendingLeaveCount}
                  </span>
                )}
              {item.id === 'field-report' &&
                canValidateLeave &&
                pendingFieldReportCount > 0 && (
                  <span
                    className={`font-mono tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-amber-500 text-slate-950'
                    }`}
                  >
                    {pendingFieldReportCount}
                  </span>
                )}
            </button>
          );
        })}
      </nav>

      {/* Facility Quick Filter List */}
      <div className="px-4 py-4 border-t border-white/10 flex-1 overflow-y-auto dark-scroll">
        <div className="text-[11px] font-semibold text-slate-400 mb-2 px-1.5 tracking-[0.02em]">
          Tempat Tugas
        </div>
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => {
              onQuickFilterFacility('');
              onCloseMobile();
            }}
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
              selectedFacility === ''
                ? 'bg-white/10 text-white font-semibold'
                : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <span className="truncate">Semua Lokasi</span>
            <span className="font-mono tabular-nums text-slate-400 shrink-0">
              {employees.length}
            </span>
          </button>

          {facilityCounts.map(([facility, count]) => {
            const active = selectedFacility === facility;
            return (
              <button
                key={facility}
                type="button"
                onClick={() => {
                  onQuickFilterFacility(active ? '' : facility);
                  onCloseMobile();
                }}
                title={facility}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                  active
                    ? 'bg-teal-500/20 text-teal-200 font-semibold'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <span className="truncate">{getShortFacilityName(facility)}</span>
                <span className="font-mono tabular-nums text-slate-400 shrink-0">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Interactive Group Summary (Status Jam Kerja / Kelompok Jadwal) */}
        <div className="mt-5 pt-4 border-t border-white/10">
          <div className="text-[11px] font-semibold text-slate-400 mb-2 px-1.5 tracking-[0.02em]">
            Kelompok Jadwal
          </div>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onQuickFilterJadwalGroup('');
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                selectedJadwalGroup === ''
                  ? 'bg-white/10 text-white font-semibold'
                  : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <span className="truncate">Semua Kelompok</span>
              <span className="font-mono tabular-nums text-slate-400 shrink-0">
                {employees.length}
              </span>
            </button>

            {groupCounts.map(([group, count]) => {
              const active = selectedJadwalGroup === group;
              return (
                <button
                  key={group}
                  type="button"
                  onClick={() => {
                    onQuickFilterJadwalGroup(active ? '' : group);
                    onCloseMobile();
                  }}
                  title={`Filter Status Jam Kerja: ${group}`}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                    active
                      ? 'bg-teal-500/20 text-teal-200 font-semibold'
                      : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <span className="truncate">{group}</span>
                  <span className="font-mono tabular-nums text-slate-400 shrink-0">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Account Action & Institutional Footer */}
      <div className="px-4 py-3.5 border-t border-white/10 text-xs shrink-0 space-y-3 bg-[#09151D]">
        {isAdmin && currentAdmin ? (
          <div className="space-y-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-teal-300 truncate">
                {currentAdmin.displayName}
              </div>
              <div className="text-[11px] text-slate-300 truncate">
                {currentAdmin.roleTitle}
              </div>
              <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                {isCoordinatorRole(currentAdmin)
                  ? 'Akses: Edit Jadwal Saja'
                  : canAccountEditSchedule(currentAdmin)
                    ? 'Akses: Setting Jadwal & Validasi'
                    : 'Akses: Validasi Cuti (Jadwal Lihat Saja)'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onLogoutAdmin();
                onCloseMobile();
              }}
              className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-200 bg-rose-500/15 border border-rose-400/25 hover:bg-rose-500/25 hover:text-white transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Akun</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenAdminLogin();
            }}
            className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-500 transition-colors shadow-[0_4px_14px_rgba(13,148,136,0.3)] whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Login Admin / PIC</span>
          </button>
        )}

        <div className="pt-2.5 border-t border-white/10">
          <div className="font-medium text-slate-200 truncate text-[11.5px]">
            PKM Kepulauan Seribu Selatan
          </div>
          <div className="mt-0.5 text-[10.5px] text-slate-400 truncate">
            Dinas Kesehatan Provinsi DKI Jakarta
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[256px] shrink-0 h-screen sticky top-0">
        {content}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[276px] max-w-[85vw] h-full z-10 shadow-2xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
