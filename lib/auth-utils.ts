import { AdminAccount } from './types';
import {
  DEFAULT_UNIT_PICS,
  normalizeAdminAccount,
  VALIDATION_UNITS,
} from './validation-units';

/**
 * Computes a salted SHA-256 hex digest in the browser using SubtleCrypto.
 * Falls back cleanly to a deterministic hash if SubtleCrypto is unavailable.
 */
export async function hashPassword(password: string): Promise<string> {
  const salted = `pkm_kss_auth_v1::${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(salted);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16)}`;
}

/**
 * Default Super Admin, Admin, Unit PIC & Schedule Coordinator accounts initialized on first load.
 * Default credentials (all changeable in Pengaturan & Database -> Akses Admin & PIC):
 *  - superadmin      / superadmin2026 (Super Admin — Akses Penuh Semua Transaksi)
 *  - admin           / pkmkss2026     (Admin Utama — Kelola PIC, No. WA & Hak Akses Jadwal)
 *  - pimpinan        / pimpinan2026   (Kepala Puskesmas / Pimpinan)
 *  - pic_ukm         / sijaga2026     (PIC UKM: Ns. Budiman, S. Kep)
 *  - pic_ukp         / sijaga2026     (PIC UKP: dr. Dede Hary Irawan)
 *  - pic_admen       / sijaga2026     (PIC ADMEN: Pipit Apriyani, A.Md.Kep)
 *  - pic_pari        / sijaga2026     (PIC Pustu Pari: dr. Rahmah Erfa Qorina)
 *  - pic_lancang     / sijaga2026     (PIC Pustu Lancang: dr. Markus Septian)
 *  - pic_untungjawa  / sijaga2026     (PIC Pustu Untung Jawa: drg. Ahmad Randi Oknelis)
 *  - pic_tima        / sijaga2026     (PIC Koordinator Group TIM A — Khusus Edit Jadwal)
 *  - pic_timb        / sijaga2026     (PIC Koordinator Group TIM B — Khusus Edit Jadwal)
 */
export async function getDefaultAdminAccounts(): Promise<AdminAccount[]> {
  const [superAdminHash, adminHash, pimpinanHash, picHash] = await Promise.all([
    hashPassword('superadmin2026'),
    hashPassword('pkmkss2026'),
    hashPassword('pimpinan2026'),
    hashPassword('sijaga2026'),
  ]);

  const coreAdmins: AdminAccount[] = [
    {
      id: 'adm-super',
      username: 'superadmin',
      displayName: 'Super Admin SIJAGA',
      roleTitle: 'Super Admin (Akses Penuh Semua Transaksi)',
      passwordHash: superAdminHash,
      role: 'superadmin',
      assignedUnits: [],
      canEditSchedule: true,
      canValidateLeave: true,
      canManageUsers: true,
      waNumber: '',
    },
    {
      id: 'adm-1',
      username: 'admin',
      displayName: 'Saeful Muslimin, SKM',
      roleTitle: 'Admin Utama / Kasubbag TU',
      passwordHash: adminHash,
      role: 'superadmin',
      assignedUnits: [],
      canEditSchedule: true,
      canValidateLeave: true,
      canManageUsers: true,
      waNumber: '',
    },
    {
      id: 'adm-2',
      username: 'pimpinan',
      displayName: 'dr. Ignatius Dendy Purnama',
      roleTitle: 'Kepala Puskesmas / Pimpinan',
      passwordHash: pimpinanHash,
      role: 'superadmin',
      assignedUnits: [],
      canEditSchedule: true,
      canValidateLeave: true,
      canManageUsers: true,
      waNumber: '',
    },
  ];

  const unitPicAccounts: AdminAccount[] = VALIDATION_UNITS.map((unit, idx) => {
    const def = DEFAULT_UNIT_PICS[unit];
    return {
      id: `pic-${idx + 1}`,
      username: def.defaultUsername,
      displayName: def.picName,
      roleTitle: def.roleTitle,
      passwordHash: picHash,
      role: 'pic',
      assignedUnits: [unit],
      canEditSchedule: true,
      canValidateLeave: true,
      canManageUsers: false,
      waNumber: '',
    };
  });

  const coordinatorAccounts: AdminAccount[] = [
    {
      id: 'coord-tima',
      username: 'pic_tima',
      displayName: 'PIC Koordinator Group TIM A',
      roleTitle: 'PIC Koordinator Group TIM A (Edit Jadwal)',
      passwordHash: picHash,
      role: 'coordinator',
      assignedUnits: [],
      canEditSchedule: true,
      canValidateLeave: false,
      canManageUsers: false,
      waNumber: '',
    },
    {
      id: 'coord-timb',
      username: 'pic_timb',
      displayName: 'PIC Koordinator Group TIM B',
      roleTitle: 'PIC Koordinator Group TIM B (Edit Jadwal)',
      passwordHash: picHash,
      role: 'coordinator',
      assignedUnits: [],
      canEditSchedule: true,
      canValidateLeave: false,
      canManageUsers: false,
      waNumber: '',
    },
  ];

  return [...coreAdmins, ...unitPicAccounts, ...coordinatorAccounts];
}

/**
 * Merges remote DB_ADMIN rows with default accounts:
 * - If remote DB_ADMIN is empty, falls back to all defaults (superadmin, admin, pimpinan, 6 PICs, TIM A & TIM B coordinators).
 * - If remote DB_ADMIN is from a legacy 5-column sheet (no `role` field yet), appends missing defaults.
 * - Guarantees the dedicated `superadmin` account and coordinator accounts remain available on upgraded databases.
 */
export function mergeAdminAccountsWithDefaults(
  remote: AdminAccount[],
  defaults: AdminAccount[]
): AdminAccount[] {
  if (!Array.isArray(remote) || remote.length === 0) {
    return defaults;
  }
  const hasExplicitRoleSchema = remote.some((a) => {
    const r = String(a.role || '').trim().toLowerCase();
    return r === 'superadmin' || r === 'pic' || r === 'coordinator';
  });
  let merged = remote.map(normalizeAdminAccount);

  if (!hasExplicitRoleSchema) {
    const existingUsers = new Set(
      merged.map((a) => a.username.trim().toLowerCase())
    );
    const missingDefaults = defaults.filter(
      (d) => !existingUsers.has(d.username.trim().toLowerCase())
    );
    return [...merged, ...missingDefaults];
  }

  // Always ensure dedicated `superadmin` account exists
  const defaultSuperAdmin = defaults.find(
    (d) => d.username.trim().toLowerCase() === 'superadmin'
  );
  if (
    defaultSuperAdmin &&
    !merged.some((a) => a.username.trim().toLowerCase() === 'superadmin')
  ) {
    merged = [defaultSuperAdmin, ...merged];
  }

  const hasCoordinator = merged.some((a) => a.role === 'coordinator');
  if (!hasCoordinator) {
    const existingUsers = new Set(
      merged.map((a) => a.username.trim().toLowerCase())
    );
    const defaultCoordinators = defaults.filter(
      (d) =>
        d.role === 'coordinator' &&
        !existingUsers.has(d.username.trim().toLowerCase())
    );
    if (defaultCoordinators.length > 0) {
      merged = [...merged, ...defaultCoordinators];
    }
  }

  const hasSuperAdmin = merged.some(
    (a) => a.role === 'superadmin' || a.canManageUsers
  );
  if (!hasSuperAdmin && defaults.length > 0) {
    const defaultAdmin = defaults[0];
    if (
      !merged.some(
        (a) =>
          a.username.trim().toLowerCase() ===
          defaultAdmin.username.trim().toLowerCase()
      )
    ) {
      return [defaultAdmin, ...merged];
    }
  }

  return merged;
}
