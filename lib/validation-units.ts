import { AdminAccount, Employee, PicWaContactsMap } from './types';

export const VALIDATION_UNITS = [
  'UKM',
  'UKP',
  'ADMEN',
  'Pustu Pari',
  'Pustu Lancang',
  'Pustu Untung Jawa',
] as const;

export type ValidationUnit = (typeof VALIDATION_UNITS)[number];

export interface DefaultUnitPicDef {
  unit: ValidationUnit;
  picName: string;
  defaultUsername: string;
  roleTitle: string;
  description: string;
}

export const DEFAULT_UNIT_PICS: Record<ValidationUnit, DefaultUnitPicDef> = {
  UKM: {
    unit: 'UKM',
    picName: 'Ns. Budiman, S. Kep',
    defaultUsername: 'pic_ukm',
    roleTitle: 'PIC Validasi UKM',
    description: 'Upaya Kesehatan Masyarakat (PKM Kep. Seribu Selatan)',
  },
  UKP: {
    unit: 'UKP',
    picName: 'dr. Dede Hary Irawan',
    defaultUsername: 'pic_ukp',
    roleTitle: 'PIC Validasi UKP',
    description: 'Upaya Kesehatan Perseorangan (PKM Kep. Seribu Selatan)',
  },
  ADMEN: {
    unit: 'ADMEN',
    picName: 'Pipit Apriyani, A.Md.Kep',
    defaultUsername: 'pic_admen',
    roleTitle: 'PIC Validasi ADMEN',
    description: 'Administrasi & Manajemen / PJLP (PKM Kep. Seribu Selatan)',
  },
  'Pustu Pari': {
    unit: 'Pustu Pari',
    picName: 'dr. Rahmah Erfa Qorina',
    defaultUsername: 'pic_pari',
    roleTitle: 'PIC Pustu Pulau Pari',
    description: 'Puskesmas Pembantu Pulau Pari',
  },
  'Pustu Lancang': {
    unit: 'Pustu Lancang',
    picName: 'dr. Markus Septian',
    defaultUsername: 'pic_lancang',
    roleTitle: 'PIC Pustu Pulau Lancang',
    description: 'Puskesmas Pembantu Pulau Lancang',
  },
  'Pustu Untung Jawa': {
    unit: 'Pustu Untung Jawa',
    picName: 'drg. Ahmad Randi Oknelis',
    defaultUsername: 'pic_untungjawa',
    roleTitle: 'PIC Pustu Pulau Untung Jawa',
    description: 'Puskesmas Pembantu Pulau Untung Jawa',
  },
};

const LEGACY_PIC_NAME_FIXES: Record<string, string> = {
  'dr. dedy hari irawan': 'dr. Dede Hary Irawan',
  'pipit apriyani, a. md, kep': 'Pipit Apriyani, A.Md.Kep',
  'pipit apriyani, a. md. kep': 'Pipit Apriyani, A.Md.Kep',
  'dr. rahma qonita': 'dr. Rahmah Erfa Qorina',
  'dr. markus': 'dr. Markus Septian',
  'drg. randy oknelis': 'drg. Ahmad Randi Oknelis',
};

/**
 * Corrects legacy abbreviated/misspelled Kapustu, Kasatpel UKP, and ADMEN PIC names
 * to match the exact name & academic title in Data Pegawai (lib/initial-employees.json).
 */
export function canonicalizeLegacyPicName(rawName?: string): string {
  const trimmed = String(rawName || '').trim();
  if (!trimmed) return '';
  return LEGACY_PIC_NAME_FIXES[trimmed.toLowerCase()] || trimmed;
}

export function getDefaultPicWaContacts(): PicWaContactsMap {
  const map: PicWaContactsMap = {};
  for (const unit of VALIDATION_UNITS) {
    map[unit] = {
      picName: DEFAULT_UNIT_PICS[unit].picName,
      waNumber: '',
    };
  }
  return map;
}

/**
 * Merges remote/saved PIC WA contacts with the 6 official validation unit defaults,
 * preserving saved PIC names and phone numbers.
 */
export function mergePicWaContactsWithDefaults(
  saved?: PicWaContactsMap | null
): PicWaContactsMap {
  const base = getDefaultPicWaContacts();
  if (!saved || typeof saved !== 'object') return base;
  const merged: PicWaContactsMap = { ...base };
  for (const [key, val] of Object.entries(saved)) {
    if (!val || typeof val !== 'object') continue;
    const matchedUnit = matchValidationUnitName(key);
    const targetKey = matchedUnit || key;
    const fallbackName = matchedUnit ? DEFAULT_UNIT_PICS[matchedUnit].picName : '';
    const normalizedPicName =
      canonicalizeLegacyPicName(val.picName) || fallbackName;
    merged[targetKey] = {
      picName: normalizedPicName,
      waNumber: String(val.waNumber || '').trim(),
    };
  }
  return merged;
}

export function matchValidationUnitName(raw?: string): ValidationUnit | null {
  const clean = (raw || '').trim().toLowerCase();
  if (!clean) return null;
  if (clean === 'ukm') return 'UKM';
  if (clean === 'ukp') return 'UKP';
  if (clean === 'admen' || clean === 'admin' || clean === 'manajemen') {
    return 'ADMEN';
  }
  if (clean.includes('pari')) return 'Pustu Pari';
  if (clean.includes('lancang')) return 'Pustu Lancang';
  if (clean.includes('untung jawa') || clean.includes('untung')) {
    return 'Pustu Untung Jawa';
  }
  return null;
}

/**
 * Normalizes an employee's jadwalJamKerja group so PJLP personnel are never
 * lost during Google Sheets / GAS / CSV synchronization.
 */
export function normalizeJadwalGroup(
  rawJadwal: string | undefined,
  emp: Pick<Employee, 'jabatan' | 'statusKepegawaian'>
): string {
  const clean = (rawJadwal || '').trim();
  const upper = clean.toUpperCase();
  const statusUpper = (emp.statusKepegawaian || '').trim().toUpperCase();
  const jabUpper = (emp.jabatan || '').trim().toUpperCase();

  const isPjlpEmployee =
    statusUpper === 'PJLP' ||
    jabUpper.includes('PJLP') ||
    (statusUpper === 'PPPK PW' &&
      (jabUpper.includes('KEAMANAN') || jabUpper.includes('KEBERSIHAN')));

  if (upper === 'PJLP') return 'PJLP';
  if (
    isPjlpEmployee &&
    (!clean || upper === 'MANAJEMEN' || upper === 'NORMAL')
  ) {
    return 'PJLP';
  }

  if (upper === 'MANAJEMEN') return 'Manajemen';
  if (upper === 'RAJAL') return 'Rajal';
  if (upper === 'TIM A') return 'TIM A';
  if (upper === 'TIM B') return 'TIM B';

  return clean || (isPjlpEmployee ? 'PJLP' : 'Manajemen');
}

/**
 * Infers the default Validasi Unit Kerja for an employee based on
 * Tempat Tugas, Jabatan, and Jadwal Jam Kerja.
 */
export function inferValidationUnit(
  emp: Pick<
    Employee,
    'tempatTugas' | 'jabatan' | 'jadwalJamKerja' | 'statusKepegawaian'
  >
): ValidationUnit {
  const fac = (emp.tempatTugas || '').toLowerCase();
  if (fac.includes('pari')) return 'Pustu Pari';
  if (fac.includes('lancang')) return 'Pustu Lancang';
  if (fac.includes('untung jawa')) return 'Pustu Untung Jawa';

  const jab = (emp.jabatan || '').toLowerCase();
  const grp = (emp.jadwalJamKerja || '').trim().toUpperCase();

  // UKM roles (Kesmas, Promkes, Gizi, Epidemiologi, Kesling/Sanitarian)
  if (
    jab.includes('epidemiolog') ||
    jab.includes('nutrisionis') ||
    jab.includes('promosi kesehatan') ||
    jab.includes('sanitarian') ||
    jab.includes('kesehatan lingkungan') ||
    jab.includes('kesehatan masyarakat') ||
    jab.includes('gizi') ||
    jab.includes('surveilans')
  ) {
    return 'UKM';
  }

  // ADMEN roles (Manajemen, TU, PJLP Kebersihan/Keamanan, Administrasi)
  if (
    grp === 'MANAJEMEN' ||
    grp === 'PJLP' ||
    jab.includes('tata usaha') ||
    jab.includes('pengadministrasi') ||
    jab.includes('pengolah data') ||
    jab.includes('penelaah teknis') ||
    jab.includes('penata kelola') ||
    jab.includes('pjlp') ||
    jab.includes('keamanan') ||
    jab.includes('kebersihan')
  ) {
    return 'ADMEN';
  }

  // Default clinical / service personnel at PKM -> UKP
  return 'UKP';
}

export function normalizeValidationUnit(
  raw: string | undefined,
  emp: Pick<
    Employee,
    'tempatTugas' | 'jabatan' | 'jadwalJamKerja' | 'statusKepegawaian'
  >
): ValidationUnit {
  const matched = matchValidationUnitName(raw);
  if (matched) return matched;
  return inferValidationUnit(emp);
}

/**
 * Normalizes a full Employee record (from JSON, CSV, or GAS DB_PEGAWAI)
 * guaranteeing consistent PJLP grouping and Validasi Unit Kerja.
 */
export function normalizeEmployeeRecord(
  emp: Partial<Employee> & { id: string; nama: string }
): Employee {
  const jabatan = (emp.jabatan || '').trim() || '-';
  const statusKepegawaian = (emp.statusKepegawaian || '').trim() || 'PNS';
  const tempatTugas =
    (emp.tempatTugas || '').trim() || 'Puskesmas Kepulauan Seribu Selatan';
  const jadwalJamKerja = normalizeJadwalGroup(emp.jadwalJamKerja, {
    jabatan,
    statusKepegawaian,
  });
  const validasiUnitKerja = normalizeValidationUnit(emp.validasiUnitKerja, {
    tempatTugas,
    jabatan,
    jadwalJamKerja,
    statusKepegawaian,
  });

  return {
    id: emp.id,
    no: Number(emp.no) || 0,
    nama: emp.nama.trim(),
    tempatTugas,
    jabatan,
    jadwalJamKerja,
    statusKepegawaian,
    nip: (emp.nip || '').trim() || '-',
    validasiUnitKerja,
  };
}

/**
 * Resolves the authoritative PIC name & WhatsApp number for a given Validasi Unit Kerja.
 */
export function resolvePicForValidationUnit(
  rawUnit: string | undefined,
  picWaContacts: PicWaContactsMap,
  adminAccounts?: AdminAccount[]
): { unit: ValidationUnit; picName: string; waNumber: string } {
  const unit: ValidationUnit = matchValidationUnitName(rawUnit) || 'ADMEN';
  const defaultDef = DEFAULT_UNIT_PICS[unit];

  const fromMap = picWaContacts?.[unit];
  const matchedAdmin = adminAccounts?.find(
    (a) =>
      a.role === 'pic' &&
      Array.isArray(a.assignedUnits) &&
      a.assignedUnits.includes(unit)
  );

  const picName =
    canonicalizeLegacyPicName(fromMap?.picName) ||
    canonicalizeLegacyPicName(matchedAdmin?.displayName) ||
    defaultDef.picName;

  const waNumber =
    fromMap?.waNumber?.trim() || matchedAdmin?.waNumber?.trim() || '';

  return { unit, picName, waNumber };
}

/**
 * Normalizes a LeaveRequest status loaded from Google Sheets or JSON so
 * uppercase/localized values never hide validation controls.
 */
export function normalizeLeaveRequestStatus(
  raw: unknown
): 'pending' | 'approved' | 'rejected' {
  const clean = String(raw || '').trim().toLowerCase();
  if (
    clean === 'approved' ||
    clean === 'disetujui' ||
    clean === 'setuju' ||
    clean === 'acc'
  ) {
    return 'approved';
  }
  if (clean === 'rejected' || clean === 'ditolak' || clean === 'tolak') {
    return 'rejected';
  }
  return 'pending';
}

/**
 * Normalizes an AdminAccount loaded from older 5-column DB_ADMIN sheets
 * or manually edited Google Sheets rows so permissions always resolve safely.
 */
export function normalizeAdminAccount(acc: AdminAccount): AdminAccount {
  const usernameLower = (acc.username || '').trim().toLowerCase();
  const rawRoleLower = String(acc.role || '').trim().toLowerCase();

  const isSuper =
    rawRoleLower === 'superadmin' ||
    rawRoleLower === 'super_admin' ||
    rawRoleLower === 'super admin' ||
    usernameLower === 'superadmin' ||
    acc.id === 'adm-super' ||
    (!rawRoleLower &&
      (usernameLower === 'admin' ||
        usernameLower === 'pimpinan' ||
        acc.id === 'adm-1' ||
        acc.id === 'adm-2'));

  const isCoordinator =
    !isSuper &&
    (rawRoleLower === 'coordinator' ||
      rawRoleLower === 'koordinator' ||
      (!rawRoleLower &&
        (usernameLower === 'pic_tima' ||
          usernameLower === 'pic_timb' ||
          acc.id === 'coord-tima' ||
          acc.id === 'coord-timb')));

  const role: AdminAccount['role'] = isSuper
    ? 'superadmin'
    : isCoordinator
      ? 'coordinator'
      : 'pic';

  // Infer assigned unit from username if missing on legacy PIC
  let assignedUnits = Array.isArray(acc.assignedUnits)
    ? acc.assignedUnits
        .map((u) => matchValidationUnitName(String(u)) || String(u).trim())
        .filter(Boolean)
    : [];

  if (role === 'pic' && assignedUnits.length === 0) {
    for (const unit of VALIDATION_UNITS) {
      if (DEFAULT_UNIT_PICS[unit].defaultUsername === usernameLower) {
        assignedUnits = [unit];
        break;
      }
    }
  }

  const displayName = canonicalizeLegacyPicName(acc.displayName);

  if (role === 'superadmin') {
    return {
      ...acc,
      displayName,
      role: 'superadmin',
      assignedUnits: [],
      canEditSchedule: true,
      canValidateLeave: true,
      canManageUsers: true,
      waNumber: (acc.waNumber || '').trim(),
    };
  }

  if (role === 'coordinator') {
    return {
      ...acc,
      displayName,
      role: 'coordinator',
      assignedUnits: [],
      canEditSchedule:
        typeof acc.canEditSchedule === 'boolean' ? acc.canEditSchedule : true,
      canValidateLeave: false,
      canManageUsers: false,
      waNumber: (acc.waNumber || '').trim(),
    };
  }

  return {
    ...acc,
    displayName,
    role: 'pic',
    assignedUnits,
    canEditSchedule:
      typeof acc.canEditSchedule === 'boolean' ? acc.canEditSchedule : true,
    canValidateLeave:
      typeof acc.canValidateLeave === 'boolean' ? acc.canValidateLeave : true,
    canManageUsers:
      typeof acc.canManageUsers === 'boolean' ? acc.canManageUsers : false,
    waNumber: (acc.waNumber || '').trim(),
  };
}

export function isCoordinatorRole(acc: AdminAccount | null): boolean {
  if (!acc) return false;
  return normalizeAdminAccount(acc).role === 'coordinator';
}

/**
 * Returns default schedule group filter ('TIM A' or 'TIM B') for coordinator accounts
 * when logging in, if clearly scoped to TIM A or TIM B.
 */
export function getCoordinatorDefaultJadwalGroup(
  acc: AdminAccount | null
): string {
  if (!acc) return '';
  const norm = normalizeAdminAccount(acc);
  if (norm.role !== 'coordinator') return '';
  const u = (norm.username || '').trim().toLowerCase();
  const text = `${norm.displayName || ''} ${norm.roleTitle || ''}`.toUpperCase();
  const mentionsA = u === 'pic_tima' || /\bTIM\s*A\b/.test(text);
  const mentionsB = u === 'pic_timb' || /\bTIM\s*B\b/.test(text);
  if (mentionsA && !mentionsB) return 'TIM A';
  if (mentionsB && !mentionsA) return 'TIM B';
  return '';
}

/**
 * Only Superadmin and Unit PICs see extended admin menus (Rekap Cuti, Laporan, Rekapitulasi, Data Pegawai).
 * Coordinator accounts only see Sheet Jam Kerja, Kalender Cuti, and Permohonan Cuti.
 */
export function canAccountAccessAdminMenus(acc: AdminAccount | null): boolean {
  if (!acc) return false;
  const norm = normalizeAdminAccount(acc);
  return norm.role === 'superadmin' || norm.role === 'pic';
}

export function canAccountEditSchedule(acc: AdminAccount | null): boolean {
  if (!acc) return false;
  const norm = normalizeAdminAccount(acc);
  if (norm.role === 'superadmin') return true;
  return Boolean(norm.canEditSchedule);
}

export function canAccountManageUsers(acc: AdminAccount | null): boolean {
  if (!acc) return false;
  const norm = normalizeAdminAccount(acc);
  if (norm.role === 'superadmin') return true;
  if (norm.role === 'coordinator') return false;
  return Boolean(norm.canManageUsers);
}

export function canAccountValidateAnyLeave(acc: AdminAccount | null): boolean {
  if (!acc) return false;
  const norm = normalizeAdminAccount(acc);
  if (norm.role === 'coordinator') return false;
  if (norm.role === 'superadmin') return true;
  return Boolean(norm.canValidateLeave);
}

export function canAccountValidateUnit(
  acc: AdminAccount | null,
  rawUnit: string | undefined
): boolean {
  if (!acc) return false;
  const norm = normalizeAdminAccount(acc);
  if (norm.role === 'coordinator') return false;
  if (norm.role === 'superadmin') return true;
  if (!norm.canValidateLeave) return false;
  if (!norm.assignedUnits || norm.assignedUnits.length === 0) return true;
  const target = matchValidationUnitName(rawUnit);
  const rawLower = (rawUnit || '').trim().toLowerCase();
  if (!target && !rawLower) return true;
  return norm.assignedUnits.some((u) => {
    const normU = matchValidationUnitName(u);
    if (target && normU) return normU === target;
    return u.trim().toLowerCase() === rawLower;
  });
}

const RESTRICTED_PUSTU_PIC_USERNAMES = new Set([
  'pic_pari',
  'pic_lancang',
  'pic_untungjawa',
]);

const RESTRICTED_PUSTU_UNITS = new Set<ValidationUnit>([
  'Pustu Pari',
  'Pustu Lancang',
  'Pustu Untung Jawa',
]);

/**
 * Identifies PIC accounts for Pustu Pulau Pari, Pustu Pulau Lancang, and Pustu Pulau Untung Jawa.
 * These accounts may validate leave requests for their own Pustu, but in the Lapor menu
 * they are restricted to viewing the read-only name list only (no approval actions and no photo access).
 */
export function isRestrictedPustuPic(acc: AdminAccount | null): boolean {
  if (!acc) return false;
  const norm = normalizeAdminAccount(acc);
  if (norm.role === 'superadmin' || norm.canManageUsers) return false;
  const u = (norm.username || '').trim().toLowerCase();
  if (RESTRICTED_PUSTU_PIC_USERNAMES.has(u)) return true;
  if (
    norm.role === 'pic' &&
    Array.isArray(norm.assignedUnits) &&
    norm.assignedUnits.length > 0 &&
    norm.assignedUnits.every((unit) => {
      const matched = matchValidationUnitName(unit);
      return matched !== null && RESTRICTED_PUSTU_UNITS.has(matched);
    })
  ) {
    return true;
  }
  return false;
}

export function canAccountValidateFieldReports(
  acc: AdminAccount | null
): boolean {
  if (!acc) return false;
  if (isRestrictedPustuPic(acc)) return false;
  return canAccountValidateAnyLeave(acc);
}

export function canAccountViewFieldReportPhotos(
  acc: AdminAccount | null
): boolean {
  return canAccountValidateFieldReports(acc);
}
