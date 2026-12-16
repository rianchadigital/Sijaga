'use client';

import React from 'react';
import {
  CalendarDays,
  CalendarCheck2,
  ClipboardList,
  BarChart3,
  FileBarChart2,
  FilePenLine,
  ShieldCheck,
  Users,
  SlidersHorizontal,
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
  isAdmin: boolean;
  canAccessAdminMenus: boolean;
  canValidateLeave: boolean;
  canManageUsers: boolean;
  currentAdmin: AdminAccount | null;
  onSecretAdminTrigger: () => void;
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
  isAdmin,
  canAccessAdminMenus,
  canValidateLeave,
  canManageUsers,
  currentAdmin,
  onSecretAdminTrigger,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const secretTapCountRef = React.useRef(0);
  const secretTapLastTimeRef = React.useRef(0);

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

  const handleFooterSecretTap = () => {
    if (isAdmin) return;
    const now = Date.now();
    if (now - secretTapLastTimeRef.current > 900) {
      secretTapCountRef.current = 1;
    } else {
      secretTapCountRef.current += 1;
    }
    secretTapLastTimeRef.current = now;

    if (secretTapCountRef.current >= 3) {
      secretTapCountRef.current = 0;
      onSecretAdminTrigger();
    }
  };

  const content = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Brand Lockup */}
      <div className="flex items-center justify-between min-h-[60px] px-4 py-2.5 border-b border-slate-200 shrink-0 gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-[15px] font-bold tracking-tight text-slate-900 leading-tight truncate">
              SIJAGA
            </div>
            <div
              className="text-[10.5px] text-slate-500 leading-tight truncate mt-0.5"
              title="Sistem Informasi Jam Kerja dan Cuti Pegawai"
            >
              Sistem Jam Kerja &amp; Cuti
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup navigasi"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md focus-visible:outline-2 focus-visible:outline-teal-700 shrink-0"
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
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                isActive
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-white' : 'text-slate-400'
                }`}
              />
              <span className="truncate flex-1 text-left">{displayLabel}</span>
              {item.id === 'leave-calendar' && leaveCountThisMonth > 0 && (
                <span
                  className={`font-mono tabular-nums text-[11px] font-semibold shrink-0 ${
                    isActive ? 'text-teal-100' : 'text-pink-700'
                  }`}
                >
                  {leaveCountThisMonth}
                </span>
              )}
              {item.id === 'leave-request' &&
                canValidateLeave &&
                pendingLeaveCount > 0 && (
                  <span
                    className={`font-mono tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-amber-600 text-white'
                    }`}
                  >
                    {pendingLeaveCount}
                  </span>
                )}
            </button>
          );
        })}
      </nav>

      {/* Facility Quick Filter List */}
      <div className="px-4 py-4 border-t border-slate-200 flex-1 overflow-y-auto">
        <div className="text-xs font-semibold text-slate-500 mb-2.5 px-1">
          Tempat Tugas
        </div>
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => {
              onQuickFilterFacility('');
              onCloseMobile();
            }}
            className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-xs transition-colors ${
              selectedFacility === ''
                ? 'bg-slate-100 text-slate-900 font-semibold'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span className="truncate">Semua Lokasi</span>
            <span className="font-mono tabular-nums text-slate-500 shrink-0">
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
                className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-xs transition-colors ${
                  active
                    ? 'bg-teal-50 text-teal-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="truncate">{getShortFacilityName(facility)}</span>
                <span className="font-mono tabular-nums text-slate-500 shrink-0">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Interactive Group Summary (Status Jam Kerja / Kelompok Jadwal) */}
        <div className="mt-6 pt-4 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-500 mb-2 px-1">
            Ringkasan Kelompok Jadwal
          </div>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onQuickFilterJadwalGroup('');
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-xs transition-colors ${
                selectedJadwalGroup === ''
                  ? 'bg-slate-100 text-slate-900 font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="truncate">Semua Kelompok</span>
              <span className="font-mono tabular-nums text-slate-500 shrink-0">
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
                  className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-xs transition-colors ${
                    active
                      ? 'bg-teal-50 text-teal-900 font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="truncate">{group}</span>
                  <span className="font-mono tabular-nums text-slate-500 shrink-0">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Subtle Institutional Footer (discreet 3-click entry on quiet agency line) */}
      <div className="px-5 py-3.5 border-t border-slate-200 text-xs text-slate-500 shrink-0">
        {isAdmin && currentAdmin && (
          <div className="mb-2.5 pb-2.5 border-b border-slate-100">
            <div className="text-[11px] font-semibold text-teal-700 truncate">
              {currentAdmin.displayName}
            </div>
            <div className="text-[10.5px] text-slate-500 truncate">
              {currentAdmin.roleTitle}
            </div>
            <div className="text-[10px] text-slate-400 truncate mt-0.5">
              {isCoordinatorRole(currentAdmin)
                ? 'Akses: Edit Jadwal Saja'
                : canAccountEditSchedule(currentAdmin)
                  ? 'Akses: Setting Jadwal & Validasi'
                  : 'Akses: Validasi Cuti (Jadwal Lihat Saja)'}
            </div>
          </div>
        )}
        <div className="font-medium text-slate-700 truncate">
          PKM Kepulauan Seribu Selatan
        </div>
        <div
          onClick={handleFooterSecretTap}
          className="mt-0.5 text-[11px] text-slate-400 select-none"
        >
          Dinas Kesehatan Provinsi DKI Jakarta
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 h-screen sticky top-0">
        {content}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[264px] max-w-[85vw] h-full z-10">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
