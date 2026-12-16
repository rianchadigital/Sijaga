export type JadwalGroup = 'Manajemen' | 'Rajal' | 'TIM A' | 'TIM B' | 'PJLP' | string;

export type StatusKepegawaian =
  | 'PNS'
  | 'PPPK'
  | 'PPPK PW'
  | 'NON PNS'
  | 'PJLP'
  | string;

export interface Employee {
  id: string;
  no: number;
  nama: string;
  tempatTugas: string;
  jabatan: string;
  jadwalJamKerja: JadwalGroup;
  statusKepegawaian: StatusKepegawaian;
  nip: string;
  validasiUnitKerja: string;
}

export type ShiftCategory =
  | 'Shift'
  | 'Rawat Jalan'
  | 'Manajemen'
  | 'PJLP'
  | 'Libur & Cuti';

export type ShiftColorTone =
  | 'red'
  | 'teal'
  | 'sky'
  | 'blue'
  | 'indigo'
  | 'violet'
  | 'amber'
  | 'slate'
  | 'rose'
  | 'orange'
  | 'emerald'
  | 'green'
  | 'lime'
  | 'cyan'
  | 'fuchsia'
  | 'yellow'
  | 'zinc';

export interface ShiftCodeConfig {
  code: string;
  label: string;
  startTime: string;
  endTime: string;
  hours: number;
  category: ShiftCategory;
  isWorkDay: boolean;
  tone: ShiftColorTone;
  description: string;
}

/**
 * Schedule map keyed by:
 *   monthKey ("YYYY-MM") -> employeeId -> day (1..31) -> shiftCode
 */
export type MonthSchedule = Record<string, Record<number, string>>;
export type ScheduleStore = Record<string, MonthSchedule>;

export interface HolidayItem {
  date: string; // YYYY-MM-DD
  name: string;
}

export type ActiveTab =
  | 'sheet'
  | 'leave-calendar'
  | 'leave-request'
  | 'field-report'
  | 'leave-recap'
  | 'reports'
  | 'recap'
  | 'employees'
  | 'settings';

export type ReportPeriodMode = 'monthly' | 'annual';

export type LeaveQuotaMap = Record<string, number>;

export interface LeaveSettings {
  defaultAnnualQuota: number;
  maxConcurrentPct: number;
}

export type LeaveRequestStatus = 'pending' | 'approved' | 'rejected';

export interface LeaveRequestDateEntry {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  iso: string; // YYYY-MM-DD
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeNip: string;
  tempatTugas: string;
  validasiUnitKerja?: string;
  jadwalJamKerja: string;
  statusKepegawaian: string;
  leaveCode: 'CT' | 'IZIN';
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  dates: LeaveRequestDateEntry[];
  totalDays: number;
  reason: string;
  contactPhone: string;
  replacementEmployeeId?: string;
  replacementEmployeeName?: string;
  replacementEmployeeNip?: string;
  replacementJabatan?: string;
  status: LeaveRequestStatus;
  createdAt: string; // ISO timestamp
  validatedBy?: string;
  validatorRole?: string;
  validatedRole?: string;
  validatedAt?: string;
  validatorNote?: string;
}

export type FieldReportType = 'DLAW' | 'DLAK' | 'DLP' | 'SAKIT' | 'UPACARA';

export type FieldReportStatus = 'pending' | 'approved' | 'rejected';

export interface FieldReport {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeNip: string;
  tempatTugas: string;
  validasiUnitKerja?: string;
  jadwalJamKerja: string;
  statusKepegawaian: string;
  reportType: FieldReportType;
  activityDate: string; // YYYY-MM-DD
  activityName: string;
  activityLocation: string;
  latitude?: number | null;
  longitude?: number | null;
  gpsAccuracy?: number | null;
  gpsKelurahan?: string;
  gpsKecamatan?: string;
  gpsAddress?: string;
  verificationCode?: string;
  capturedAt: string; // ISO timestamp
  photoDataUrl: string; // Compressed JPEG Data URL
  photoDriveUrl?: string; // Google Drive asset view URL
  photoDriveFileId?: string; // Google Drive file ID
  photoOriginalKb?: number;
  photoCompressedKb?: number;
  previousShiftCode?: string;
  status: FieldReportStatus;
  createdAt: string;
  validatedBy?: string;
  validatedRole?: string;
  validatedAt?: string;
  validatorNote?: string;
}

export type AdminRole = 'superadmin' | 'pic' | 'coordinator';

export interface AdminAccount {
  id: string;
  username: string;
  displayName: string;
  roleTitle: string;
  passwordHash: string;
  role?: AdminRole;
  assignedUnits?: string[]; // Validation units this PIC validates (empty/all for superadmin)
  canEditSchedule?: boolean;
  canValidateLeave?: boolean;
  canManageUsers?: boolean;
  waNumber?: string;
}

export interface SpreadsheetDbConfig {
  sheetUrl: string;
  sheetName: string;
  lastSyncedAt?: string;
  lastSyncSummary?: string;
  gasWebAppUrl?: string;
  gasApiToken?: string;
  gasAutoSyncLeave?: boolean;
  gasLastSyncedAt?: string;
  gasLastSyncSummary?: string;
  gasSpreadsheetName?: string;
}

export interface PicWaContact {
  picName: string;
  waNumber: string;
}

export type PicWaContactsMap = Record<string, PicWaContact>;

export interface FilterState {
  year: number;
  month: number; // 1..12
  tempatTugas: string;
  jadwalJamKerja: string;
  statusKepegawaian: string;
  jabatan: string;
  shiftCodeFilter: string; // '' | '__EMPTY__' | shift code
  shiftCodeDay: number | 'all'; // 'all' or specific day 1..31
  search: string;
}
