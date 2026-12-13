import {
  Employee,
  LeaveQuotaMap,
  LeaveSettings,
  MonthSchedule,
  ScheduleStore,
} from './types';
import { getDaysInMonth, getMonthKey } from './schedule-defaults';

export const DEFAULT_LEAVE_SETTINGS: LeaveSettings = {
  defaultAnnualQuota: 12,
  maxConcurrentPct: 10,
};

/**
 * Checks if a shift code represents official leave (Cuti).
 */
export function isLeaveCode(code: string | undefined): boolean {
  if (!code) return false;
  const normalized = code.trim().toUpperCase();
  return normalized === 'CT' || normalized.startsWith('CUTI');
}

export function getEmployeeQuota(
  empId: string,
  quotas: LeaveQuotaMap,
  defaultQuota: number
): number {
  const custom = quotas[empId];
  return typeof custom === 'number' && Number.isFinite(custom) && custom >= 0
    ? custom
    : defaultQuota;
}

export interface EmployeeLeaveSummary {
  emp: Employee;
  monthLeaveDays: number[];
  monthLeaveCount: number;
  monthIzinCount: number;
  annualLeaveCount: number;
  annualQuota: number;
  remainingQuota: number;
  quotaStatus: 'Aman' | 'Menipis' | 'Habis' | 'Melebihi';
}

export interface FacilityLeaveStrength {
  tempatTugas: string;
  totalEmployees: number;
  maxConcurrentAllowed: number;
  peakConcurrentCount: number;
  peakConcurrentDay: number | null;
  minReadinessPct: number;
  isOverCapacity: boolean;
  monthLeaveDaysTotal: number;
  employeesTakingLeaveThisMonth: number;
  annualLeaveDaysTotal: number;
  totalAnnualQuota: number;
  totalRemainingQuota: number;
}

export function getEmployeeMonthLeaveDays(
  monthSchedule: MonthSchedule,
  empId: string,
  daysInMonth: number
): { leaveDays: number[]; izinCount: number } {
  const row = monthSchedule[empId];
  if (!row) return { leaveDays: [], izinCount: 0 };

  const leaveDays: number[] = [];
  let izinCount = 0;

  for (let d = 1; d <= daysInMonth; d++) {
    const code = row[d];
    if (!code) continue;
    if (isLeaveCode(code)) {
      leaveDays.push(d);
    } else if (code.trim().toUpperCase() === 'IZIN') {
      izinCount++;
    }
  }

  return { leaveDays, izinCount };
}

/**
 * Computes total leave days (CT) across all 12 months of the selected year
 * by scanning stored monthly schedules in ScheduleStore.
 */
export function getEmployeeAnnualLeaveCount(
  schedules: ScheduleStore,
  currentMonthKey: string,
  currentMonthSchedule: MonthSchedule,
  empId: string,
  year: number
): number {
  let total = 0;

  for (let m = 1; m <= 12; m++) {
    const key = getMonthKey(year, m);
    const monthSched = key === currentMonthKey ? currentMonthSchedule : schedules[key];
    if (!monthSched) continue;
    const row = monthSched[empId];
    if (!row) continue;
    const days = getDaysInMonth(year, m);
    for (let d = 1; d <= days; d++) {
      if (isLeaveCode(row[d])) {
        total++;
      }
    }
  }

  return total;
}

export function computeEmployeeLeaveSummaries(
  employees: Employee[],
  schedules: ScheduleStore,
  currentMonthSchedule: MonthSchedule,
  year: number,
  month: number,
  quotas: LeaveQuotaMap,
  settings: LeaveSettings
): EmployeeLeaveSummary[] {
  const daysInMonth = getDaysInMonth(year, month);
  const currentKey = getMonthKey(year, month);

  return employees.map((emp) => {
    const { leaveDays, izinCount } = getEmployeeMonthLeaveDays(
      currentMonthSchedule,
      emp.id,
      daysInMonth
    );
    const annualLeaveCount = getEmployeeAnnualLeaveCount(
      schedules,
      currentKey,
      currentMonthSchedule,
      emp.id,
      year
    );
    const annualQuota = getEmployeeQuota(
      emp.id,
      quotas,
      settings.defaultAnnualQuota
    );
    const remainingQuota = annualQuota - annualLeaveCount;

    let quotaStatus: EmployeeLeaveSummary['quotaStatus'] = 'Aman';
    if (remainingQuota < 0) {
      quotaStatus = 'Melebihi';
    } else if (remainingQuota === 0) {
      quotaStatus = 'Habis';
    } else if (remainingQuota <= 3) {
      quotaStatus = 'Menipis';
    }

    return {
      emp,
      monthLeaveDays: leaveDays,
      monthLeaveCount: leaveDays.length,
      monthIzinCount: izinCount,
      annualLeaveCount,
      annualQuota,
      remainingQuota,
      quotaStatus,
    };
  });
}

export function computeFacilityLeaveStrength(
  employees: Employee[],
  summaries: EmployeeLeaveSummary[],
  currentMonthSchedule: MonthSchedule,
  year: number,
  month: number,
  settings: LeaveSettings
): FacilityLeaveStrength[] {
  const daysInMonth = getDaysInMonth(year, month);
  const byFacility = new Map<string, EmployeeLeaveSummary[]>();

  for (const s of summaries) {
    const list = byFacility.get(s.emp.tempatTugas) || [];
    list.push(s);
    byFacility.set(s.emp.tempatTugas, list);
  }

  // Ensure facilities with 0 matches in summaries aren't lost if passed via employees
  for (const emp of employees) {
    if (!byFacility.has(emp.tempatTugas)) {
      byFacility.set(emp.tempatTugas, []);
    }
  }

  const results: FacilityLeaveStrength[] = [];

  for (const [tempatTugas, list] of byFacility.entries()) {
    const totalEmployees = list.length;
    const maxConcurrentAllowed = Math.max(
      1,
      Math.floor((totalEmployees * settings.maxConcurrentPct) / 100)
    );

    let peakConcurrentCount = 0;
    let peakConcurrentDay: number | null = null;

    for (let d = 1; d <= daysInMonth; d++) {
      let countOnDay = 0;
      for (const item of list) {
        if (isLeaveCode(currentMonthSchedule[item.emp.id]?.[d])) {
          countOnDay++;
        }
      }
      if (countOnDay > peakConcurrentCount) {
        peakConcurrentCount = countOnDay;
        peakConcurrentDay = d;
      }
    }

    const minReadinessPct =
      totalEmployees > 0
        ? Math.max(0, ((totalEmployees - peakConcurrentCount) / totalEmployees) * 100)
        : 100;

    let monthLeaveDaysTotal = 0;
    let employeesTakingLeaveThisMonth = 0;
    let annualLeaveDaysTotal = 0;
    let totalAnnualQuota = 0;
    let totalRemainingQuota = 0;

    for (const item of list) {
      monthLeaveDaysTotal += item.monthLeaveCount;
      if (item.monthLeaveCount > 0) employeesTakingLeaveThisMonth++;
      annualLeaveDaysTotal += item.annualLeaveCount;
      totalAnnualQuota += item.annualQuota;
      totalRemainingQuota += item.remainingQuota;
    }

    results.push({
      tempatTugas,
      totalEmployees,
      maxConcurrentAllowed,
      peakConcurrentCount,
      peakConcurrentDay,
      minReadinessPct,
      isOverCapacity: peakConcurrentCount > maxConcurrentAllowed,
      monthLeaveDaysTotal,
      employeesTakingLeaveThisMonth,
      annualLeaveDaysTotal,
      totalAnnualQuota,
      totalRemainingQuota,
    });
  }

  return results.sort((a, b) => b.totalEmployees - a.totalEmployees);
}

/**
 * Resolves all dates between startDate and endDate (inclusive, YYYY-MM-DD).
 * By default skips Saturdays, Sundays, and national holidays so official off-days
 * are not consumed as leave (CT) days.
 */
export function computeRequestedLeaveDates(
  startDate: string,
  endDate: string,
  holidays: { date: string; name: string }[],
  skipWeekendsAndHolidays = true
): {
  dates: { year: number; month: number; day: number; iso: string }[];
  skippedOffDays: number;
} {
  if (!startDate || !endDate) return { dates: [], skippedOffDays: 0 };
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) {
    return { dates: [], skippedOffDays: 0 };
  }

  const start = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  if (start > end) return { dates: [], skippedOffDays: 0 };

  const holidaySet = new Set(holidays.map((h) => h.date));
  const dates: { year: number; month: number; day: number; iso: string }[] = [];
  let skippedOffDays = 0;

  // Hard cap at 60 calendar days per single request to prevent accidental abuse
  const cursor = new Date(start.getTime());
  let guard = 0;
  while (cursor <= end && guard < 60) {
    guard++;
    const y = cursor.getFullYear();
    const m = cursor.getMonth() + 1;
    const d = cursor.getDate();
    const dow = cursor.getDay();
    const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isOff = dow === 0 || dow === 6 || holidaySet.has(iso);

    if (skipWeekendsAndHolidays && isOff) {
      skippedOffDays++;
    } else {
      dates.push({ year: y, month: m, day: d, iso });
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return { dates, skippedOffDays };
}
