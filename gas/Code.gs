/**
 * ============================================================================
 * SIJAGA — SISTEM INFORMASI JAM KERJA DAN CUTI PEGAWAI (DATABASE GLOBAL)
 * PUSKESMAS KEPULAUAN SERIBU SELATAN — DINAS KESEHATAN PROVINSI DKI JAKARTA
 * ============================================================================
 *
 * FITUR DATABASE GLOBAL & AUTO-REFRESH 2 DETIK:
 * - Seluruh data (Pegawai, Jadwal, Permohonan Cuti, Kode Shift, Libur Nasional,
 *   Pengaturan Cuti, dan Akun Admin/PIC) tersimpan terpusat di Google Sheets.
 * - Menggunakan DB_VERSION ringan di ScriptProperties sehingga polling 2 detik
 *   dari banyak browser berlangsung sangat cepat tanpa membebani Spreadsheet.
 * - Edit langsung di Google Sheets juga otomatis terdeteksi melalui trigger onEdit().
 *
 * CARA INSTALASI / UPDATE (GOOGLE APPS SCRIPT / GAS):
 * 1. Buka Google Spreadsheet master Anda -> Ekstensi (Extensions) > Apps Script.
 * 2. Hapus isi Code.gs lama, lalu tempel (paste) seluruh kode ini dan Simpan (Ctrl+S).
 * 3. Pilih fungsi "setupDatabase" di toolbar atas, lalu klik "Jalankan (Run)".
 *    -> Otomatis membuat/memperbarui 7 sheet database (termasuk DB_ADMIN).
 * 4. Klik "Terapkan (Deploy)" > "Deployment baru (New deployment)"
 *    (atau "Kelola deployment" > ikon pensil > Versi: "Versi baru" agar URL /exec tetap sama):
 *    - Jenis: Aplikasi Web (Web app)
 *    - Jalankan sebagai (Execute as): Saya (Me)
 *    - Yang memiliki akses (Who has access): Siapa saja (Anyone)
 * 5. Salin URL Aplikasi Web (/exec) lalu simpan secara GLOBAL di menu SIJAGA:
 *    Pengaturan & Database > Database Spreadsheet > Simpan Global (Semua Browser).
 */

var SHEET_NAMES = {
  PEGAWAI: 'DB_PEGAWAI',
  JADWAL: 'DB_JADWAL',
  CUTI: 'DB_PERMOHONAN_CUTI',
  LAPORAN: 'DB_LAPORAN_PEGAWAI',
  KODE_SHIFT: 'DB_KODE_SHIFT',
  LIBUR: 'DB_LIBUR_NASIONAL',
  PENGATURAN: 'DB_PENGATURAN',
  ADMIN: 'DB_ADMIN',
};

var HEADER_BG = '#0F766E';
var HEADER_FG = '#FFFFFF';
var DB_VERSION_KEY = 'SIJAGA_DB_VERSION';
var DRIVE_LAPOR_FOLDER_ID = '13W8gUOKqksqWi5nWJA654g2Z4JAlUBDp';

/**
 * Menambahkan menu kustom di Google Sheets agar admin bisa menjalankan
 * setupDatabase() langsung dari toolbar Spreadsheet.
 */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('SIJAGA Database')
      .addItem('1. Setup / Perbarui 8 Sheet Database', 'setupDatabase')
      .addItem('2. Cek Status Database', 'showDatabaseStatusAlert')
      .addItem('3. Paksa Sinkronisasi Semua Browser', 'forceBumpVersionMenu')
      .addItem('4. Otorisasi & Uji Folder Foto Google Drive', 'authorizeDriveFolder')
      .addToUi();
  } catch (err) {
    // Abaikan jika dijalankan di luar konteks UI Spreadsheet
  }
}

/**
 * Deteksi otomatis jika admin mengedit sel langsung di Google Sheets
 * sehingga semua browser SIJAGA langsung menarik pembaruan dalam 2 detik.
 */
function onEdit() {
  try {
    bumpDbVersion_();
  } catch (err) {
    // Abaikan jika gagal memperbarui properti
  }
}

function forceBumpVersionMenu() {
  var v = bumpDbVersion_();
  SpreadsheetApp.getUi().alert(
    'Sinkronisasi Dipicu',
    'Versi database diperbarui ke ' + v + '. Semua browser SIJAGA akan memuat ulang data terbaru dalam 2 detik.',
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

/**
 * FUNGSI UTAMA SETUP DATABASE:
 * Membuat 7 sheet database lengkap dengan kolom header, freeze row,
 * lebar kolom, kode shift bawaan, serta akun default Admin & PIC di DB_ADMIN.
 * Catatan: DB_LIBUR_NASIONAL dibiarkan kosong (hanya header) agar hari libur
 * nasional dikelola murni dari database dan tidak muncul kembali saat dihapus.
 */
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Spreadsheet aktif tidak ditemukan. Pastikan script terikat pada Google Sheets.');
  }

  var schemas = [
    {
      name: SHEET_NAMES.PEGAWAI,
      headers: [
        'id',
        'no',
        'nama',
        'tempatTugas',
        'jabatan',
        'jadwalJamKerja',
        'statusKepegawaian',
        'nip',
        'validasiUnitKerja',
      ],
      widths: [110, 50, 220, 210, 200, 120, 130, 175, 160],
    },
    {
      name: SHEET_NAMES.JADWAL,
      headers: ['monthKey', 'employeeId', 'nama', 'tempatTugas', 'jadwalJamKerja', 'statusKepegawaian']
        .concat(buildDayHeaders_()),
      widths: [95, 110, 200, 190, 110, 115],
    },
    {
      name: SHEET_NAMES.CUTI,
      headers: [
        'id',
        'employeeId',
        'employeeName',
        'employeeNip',
        'tempatTugas',
        'jadwalJamKerja',
        'statusKepegawaian',
        'leaveCode',
        'startDate',
        'endDate',
        'totalDays',
        'datesJson',
        'reason',
        'contactPhone',
        'status',
        'createdAt',
        'validatedBy',
        'validatedRole',
        'validatedAt',
        'validatorNote',
        'validasiUnitKerja',
        'replacementEmployeeId',
        'replacementEmployeeName',
        'replacementEmployeeNip',
        'replacementJabatan',
      ],
      widths: [140, 100, 190, 155, 180, 110, 110, 75, 100, 100, 80, 220, 220, 130, 100, 160, 160, 150, 160, 200, 155, 110, 190, 155, 180],
    },
    {
      name: SHEET_NAMES.LAPORAN,
      headers: [
        'id',
        'employeeId',
        'employeeName',
        'employeeNip',
        'tempatTugas',
        'validasiUnitKerja',
        'jadwalJamKerja',
        'statusKepegawaian',
        'reportType',
        'activityDate',
        'activityName',
        'activityLocation',
        'latitude',
        'longitude',
        'gpsAccuracy',
        'capturedAt',
        'photoDataUrl',
        'photoOriginalKb',
        'photoCompressedKb',
        'previousShiftCode',
        'status',
        'createdAt',
        'validatedBy',
        'validatedRole',
        'validatedAt',
        'validatorNote',
        'gpsKelurahan',
        'gpsKecamatan',
        'gpsAddress',
        'verificationCode',
        'photoDriveUrl',
        'photoDriveFileId',
      ],
      widths: [140, 100, 190, 155, 180, 140, 110, 105, 85, 110, 220, 210, 105, 105, 90, 160, 260, 90, 95, 105, 100, 160, 160, 140, 160, 200, 150, 150, 240, 135, 280, 210],
    },
    {
      name: SHEET_NAMES.KODE_SHIFT,
      headers: [
        'code',
        'label',
        'startTime',
        'endTime',
        'hours',
        'category',
        'isWorkDay',
        'tone',
        'description',
      ],
      widths: [95, 180, 85, 85, 70, 120, 90, 90, 260],
    },
    {
      name: SHEET_NAMES.LIBUR,
      headers: ['date', 'name'],
      widths: [120, 300],
    },
    {
      name: SHEET_NAMES.PENGATURAN,
      headers: ['key', 'valueJson', 'updatedAt'],
      widths: [180, 420, 180],
    },
    {
      name: SHEET_NAMES.ADMIN,
      headers: [
        'id',
        'username',
        'displayName',
        'roleTitle',
        'passwordHash',
        'role',
        'assignedUnitsJson',
        'canEditSchedule',
        'canValidateLeave',
        'canManageUsers',
        'waNumber',
      ],
      widths: [120, 140, 220, 200, 300, 110, 200, 125, 130, 130, 150],
    },
  ];

  var created = [];
  var existing = [];

  for (var i = 0; i < schemas.length; i++) {
    var def = schemas[i];
    var sheet = ss.getSheetByName(def.name);
    var isNew = false;
    if (!sheet) {
      sheet = ss.insertSheet(def.name);
      isNew = true;
      created.push(def.name);
    } else {
      existing.push(def.name);
    }

    var headerRange = sheet.getRange(1, 1, 1, def.headers.length);
    headerRange.setValues([def.headers]);
    headerRange.setBackground(HEADER_BG);
    headerRange.setFontColor(HEADER_FG);
    headerRange.setFontWeight('bold');
    headerRange.setHorizontalAlignment('center');
    headerRange.setVerticalAlignment('middle');
    sheet.setRowHeight(1, 28);
    sheet.setFrozenRows(1);

    if (def.widths) {
      for (var c = 0; c < def.widths.length; c++) {
        sheet.setColumnWidth(c + 1, def.widths[c]);
      }
    }
    if (def.name === SHEET_NAMES.JADWAL) {
      for (var d = 1; d <= 31; d++) {
        sheet.setColumnWidth(6 + d, 52);
      }
      sheet.setFrozenColumns(3);
    }

    if (isNew && def.name === SHEET_NAMES.KODE_SHIFT) {
      seedDefaultShiftCodes_(sheet);
    }
    if (isNew && def.name === SHEET_NAMES.PENGATURAN) {
      sheet.getRange(2, 1, 3, 3).setValues([
        ['leaveSettings', JSON.stringify({ defaultAnnualQuota: 12, maxConcurrentPct: 20 }), new Date().toISOString()],
        ['leaveQuotas', JSON.stringify({}), new Date().toISOString()],
        ['picWaContacts', JSON.stringify({}), new Date().toISOString()],
      ]);
    }
    if (def.name === SHEET_NAMES.ADMIN && sheet.getLastRow() <= 1) {
      seedDefaultAdminAccounts_(sheet);
    } else if (def.name === SHEET_NAMES.ADMIN && sheet.getLastRow() > 1) {
      migrateLegacyPicNamesInAdminSheet_(sheet);
    }
    if (def.name === SHEET_NAMES.PENGATURAN && sheet.getLastRow() > 1) {
      migrateLegacyPicNamesInSettingsSheet_(sheet);
    }
  }

  var driveCheck = checkDriveFolderAccess_(false);
  var version = bumpDbVersion_();

  return {
    ok: true,
    message: 'Setup 8 sheet database selesai.',
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    createdSheets: created,
    existingSheets: existing,
    driveFolderId: DRIVE_LAPOR_FOLDER_ID,
    driveFolderName: driveCheck.folderName || '',
    driveFolderUrl: driveCheck.folderUrl || '',
    driveError: driveCheck.error || '',
    version: version,
    serverTime: new Date().toISOString(),
  };
}

/**
 * Jalankan fungsi ini sekali di Apps Script (atau dari menu SIJAGA Database)
 * untuk memicu persetujuan izin Google Drive (https://www.googleapis.com/auth/drive)
 * dan menguji akses tulis ke folder Google Drive foto Lapor.
 *
 * PENTING:
 * 1. Jika muncul dialog "Otorisasi diperlukan", klik "Tinjau izin" -> pilih akun Google
 *    -> "Lanjutan" -> "Buka ... (tidak aman)" -> "Izinkan".
 * 2. Setelah selesai tanpa error, klik "Terapkan" -> "Kelola deployment" -> ikon pensil
 *    -> Versi: "Versi baru" -> "Terapkan" agar Web App ikut memakai izin Drive terbaru.
 */
function authorizeDriveFolder() {
  // Sengaja dipanggil langsung tanpa try/catch agar Google Apps Script selalu
  // mendeteksi & meminta izin OAuth Google Drive (https://www.googleapis.com/auth/drive).
  var folder = DriveApp.getFolderById(DRIVE_LAPOR_FOLDER_ID);
  var folderName = folder.getName();
  var folderUrl = folder.getUrl();

  var probeBlob = Utilities.newBlob('SIJAGA_DRIVE_OK', 'text/plain', '_sijaga_drive_probe.txt');
  var probeFile = folder.createFile(probeBlob);
  try {
    probeFile.setTrashed(true);
  } catch (_trashErr) {
    // Abaikan jika trash gagal
  }

  var msg =
    'Folder tujuan berhasil diverifikasi & uji tulis sukses:\n' +
    'Nama: ' + folderName + '\n' +
    'ID: ' + DRIVE_LAPOR_FOLDER_ID + '\n' +
    'URL: ' + folderUrl + '\n\n' +
    'Langkah berikutnya: Terapkan -> Kelola deployment -> Edit (ikon pensil) -> Versi: Versi baru -> Terapkan.';
  Logger.log(msg);
  try {
    SpreadsheetApp.getUi().alert(
      'Google Drive SIJAGA Siap Digunakan',
      msg,
      SpreadsheetApp.getUi().ButtonSet.OK
    );
  } catch (_uiErr) {
    // Normal jika dijalankan langsung dari editor Apps Script
  }
  return {
    ok: true,
    folderId: DRIVE_LAPOR_FOLDER_ID,
    folderName: folderName,
    folderUrl: folderUrl,
    error: '',
  };
}

function checkDriveFolderAccess_(runWriteProbe) {
  try {
    var folder = DriveApp.getFolderById(DRIVE_LAPOR_FOLDER_ID);
    var folderName = folder.getName();
    var folderUrl = folder.getUrl();
    if (runWriteProbe) {
      var probeBlob = Utilities.newBlob('SIJAGA_DRIVE_OK', 'text/plain', '_sijaga_drive_probe.txt');
      var probeFile = folder.createFile(probeBlob);
      try {
        probeFile.setTrashed(true);
      } catch (_trashErr) {
        // Abaikan jika trash gagal
      }
    }
    return {
      ok: true,
      folderId: DRIVE_LAPOR_FOLDER_ID,
      folderName: folderName,
      folderUrl: folderUrl,
      error: '',
    };
  } catch (err) {
    return {
      ok: false,
      folderId: DRIVE_LAPOR_FOLDER_ID,
      folderName: '',
      folderUrl: '',
      error: String(err),
    };
  }
}

function showDatabaseStatusAlert() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var names = Object.keys(SHEET_NAMES).map(function (k) {
    var name = SHEET_NAMES[k];
    var sh = ss.getSheetByName(name);
    return name + ': ' + (sh ? Math.max(0, sh.getLastRow() - 1) + ' baris' : 'BELUM ADA');
  });
  names.push('DB_VERSION: ' + getDbVersion_());
  SpreadsheetApp.getUi().alert(
    'Status Database SIJAGA',
    names.join('\
'),
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

/**
 * ENDPOINT HTTP GET:
 * - ?action=ping                         -> cek koneksi & daftar sheet
 * - ?action=pullAll                      -> tarik seluruh data database ke aplikasi web
 * - ?action=pullIfChanged&lastVersion=.. -> cek versi ringan untuk auto-refresh 2 detik
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    var tokenCheck = verifyToken_(params.token || '');
    if (!tokenCheck.ok) {
      return jsonResponse_(tokenCheck);
    }

    var action = params.action || 'ping';
    if (action === 'ping') {
      return jsonResponse_(getStatusPayload_());
    }
    if (action === 'pullAll') {
      return jsonResponse_(pullAllDatabase_());
    }
    if (action === 'pullIfChanged') {
      return jsonResponse_(pullIfChanged_(params.lastVersion || ''));
    }
    return jsonResponse_({ ok: false, error: 'Action GET tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

/**
 * ENDPOINT HTTP POST:
 * Body JSON:
 *   { action: 'ping'|'setup'|'pullAll'|'pullIfChanged'|'pushAll'|'submitLeaveRequest', token?: string, payload?: object }
 *
 * Read actions ('ping', 'pullAll', 'pullIfChanged') berjalan tanpa LockService
 * agar polling auto-refresh 2 detik dari banyak browser tetap cepat dan bebas antrean.
 */
function doPost(e) {
  var lock = null;
  try {
    var bodyText = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(bodyText);

    var tokenCheck = verifyToken_(body.token || '');
    if (!tokenCheck.ok) {
      return jsonResponse_(tokenCheck);
    }

    var action = body.action || 'ping';

    // Read-only actions (lock-free & fast)
    if (action === 'pullIfChanged') {
      var lastVer = body.payload && body.payload.lastVersion ? String(body.payload.lastVersion) : '';
      return jsonResponse_(pullIfChanged_(lastVer));
    }
    if (action === 'ping') {
      return jsonResponse_(getStatusPayload_());
    }
    if (action === 'pullAll') {
      return jsonResponse_(pullAllDatabase_());
    }

    // Write actions (serialized safely via ScriptLock)
    lock = LockService.getScriptLock();
    lock.waitLock(15000);

    if (action === 'setup') {
      return jsonResponse_(setupDatabase());
    }
    if (action === 'pushAll') {
      return jsonResponse_(pushAllDatabase_(body.payload || {}));
    }
    if (action === 'saveMonthSchedule') {
      return jsonResponse_(saveMonthSchedule_(body.payload || {}));
    }
    if (action === 'submitLeaveRequest') {
      return jsonResponse_(appendLeaveRequest_(body.payload || {}));
    }
    if (action === 'submitFieldReport') {
      return jsonResponse_(appendFieldReport_(body.payload || {}));
    }
    if (action === 'syncPhotosToDrive') {
      return jsonResponse_(syncFieldReportPhotosToDrive_(body.payload || {}));
    }
    if (action === 'testDrive') {
      return jsonResponse_(checkDriveFolderAccess_(true));
    }

    return jsonResponse_({ ok: false, error: 'Action POST tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  } finally {
    if (lock) {
      try {
        lock.releaseLock();
      } catch (e2) {
        // Abaikan jika lock tidak aktif
      }
    }
  }
}

// ============================================================================
// VERSI DATABASE & POLLING CEPAT 2 DETIK
// ============================================================================

function getDbVersion_() {
  var props = PropertiesService.getScriptProperties();
  var ver = props.getProperty(DB_VERSION_KEY);
  if (!ver) {
    ver = String(Date.now());
    props.setProperty(DB_VERSION_KEY, ver);
  }
  return ver;
}

function bumpDbVersion_() {
  var ver = String(Date.now());
  PropertiesService.getScriptProperties().setProperty(DB_VERSION_KEY, ver);
  return ver;
}

function pullIfChanged_(lastVersion) {
  var currentVersion = getDbVersion_();
  if (lastVersion && String(lastVersion) === String(currentVersion)) {
    return {
      ok: true,
      changed: false,
      version: currentVersion,
      serverTime: new Date().toISOString(),
    };
  }
  var full = pullAllDatabase_();
  full.changed = true;
  full.version = currentVersion;
  return full;
}

// ============================================================================
// FUNGSI INTERNAL READ / WRITE DATABASE
// ============================================================================

function verifyToken_(incomingToken) {
  var expected = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
  if (!expected) {
    return { ok: true };
  }
  if (String(incomingToken || '') !== String(expected)) {
    return { ok: false, error: 'API Token tidak valid. Periksa pengaturan token di aplikasi dan Script Properties.' };
  }
  return { ok: true };
}

function getStatusPayload_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheetInfo = {};
  var keys = Object.keys(SHEET_NAMES);
  for (var i = 0; i < keys.length; i++) {
    var name = SHEET_NAMES[keys[i]];
    var sh = ss.getSheetByName(name);
    sheetInfo[name] = sh ? Math.max(0, sh.getLastRow() - 1) : -1;
  }
  return {
    ok: true,
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    spreadsheetUrl: ss.getUrl(),
    sheets: sheetInfo,
    version: getDbVersion_(),
    serverTime: new Date().toISOString(),
  };
}

function pullAllDatabase_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var employees = readTableObjects_(ss.getSheetByName(SHEET_NAMES.PEGAWAI)).map(function (r) {
    var jab = String(r.jabatan || '');
    var statusPeg = String(r.statusKepegawaian || 'PNS');
    var rawJadwal = String(r.jadwalJamKerja || '').trim();
    var upperJadwal = rawJadwal.toUpperCase();
    var isPjlp =
      statusPeg.toUpperCase() === 'PJLP' ||
      jab.toUpperCase().indexOf('PJLP') !== -1;
    var resolvedJadwal = rawJadwal;
    if (upperJadwal === 'PJLP') {
      resolvedJadwal = 'PJLP';
    } else if (isPjlp && (!rawJadwal || upperJadwal === 'MANAJEMEN' || upperJadwal === 'NORMAL')) {
      resolvedJadwal = 'PJLP';
    } else if (!resolvedJadwal) {
      resolvedJadwal = 'Manajemen';
    }
    return {
      id: String(r.id || ''),
      no: Number(r.no) || 0,
      nama: String(r.nama || ''),
      tempatTugas: String(r.tempatTugas || ''),
      jabatan: jab,
      jadwalJamKerja: resolvedJadwal,
      statusKepegawaian: statusPeg,
      nip: String(r.nip || ''),
      validasiUnitKerja: String(r.validasiUnitKerja || '').trim(),
    };
  }).filter(function (e) { return e.id && e.nama; });

  // Baca jadwal per monthKey -> employeeId -> { 1: code, ... }
  var schedules = {};
  var jadwalRows = readTableObjects_(ss.getSheetByName(SHEET_NAMES.JADWAL));
  for (var i = 0; i < jadwalRows.length; i++) {
    var jr = jadwalRows[i];
    var mKey = formatMonthKeyCell_(jr.monthKey);
    var empId = String(jr.employeeId || '').trim();
    if (!mKey || !empId) continue;
    if (!schedules[mKey]) schedules[mKey] = {};
    var dayMap = {};
    for (var d = 1; d <= 31; d++) {
      var val = String(jr['d' + d] || '').trim();
      if (val) dayMap[d] = val;
    }
    schedules[mKey][empId] = dayMap;
  }

  // Baca permohonan cuti
  var leaveRequests = readTableObjects_(ss.getSheetByName(SHEET_NAMES.CUTI)).map(function (r) {
    var parsedDates = [];
    try {
      parsedDates = JSON.parse(String(r.datesJson || '[]'));
    } catch (e) {
      parsedDates = [];
    }
    return {
      id: String(r.id || ''),
      employeeId: String(r.employeeId || ''),
      employeeName: String(r.employeeName || ''),
      employeeNip: String(r.employeeNip || ''),
      tempatTugas: String(r.tempatTugas || ''),
      validasiUnitKerja: r.validasiUnitKerja ? String(r.validasiUnitKerja).trim() : undefined,
      jadwalJamKerja: String(r.jadwalJamKerja || ''),
      statusKepegawaian: String(r.statusKepegawaian || ''),
      leaveCode: String(r.leaveCode || 'CT') === 'IZIN' ? 'IZIN' : 'CT',
      startDate: formatIsoCell_(r.startDate),
      endDate: formatIsoCell_(r.endDate),
      totalDays: Number(r.totalDays) || parsedDates.length,
      dates: Array.isArray(parsedDates) ? parsedDates : [],
      reason: String(r.reason || ''),
      contactPhone: String(r.contactPhone || ''),
      status: String(r.status || 'pending').trim().toLowerCase(),
      createdAt: String(r.createdAt || ''),
      validatedBy: r.validatedBy ? String(r.validatedBy) : undefined,
      validatedRole: r.validatedRole ? String(r.validatedRole) : undefined,
      validatedAt: r.validatedAt ? String(r.validatedAt) : undefined,
      validatorNote: r.validatorNote ? String(r.validatorNote) : undefined,
      replacementEmployeeId: r.replacementEmployeeId ? String(r.replacementEmployeeId).trim() : undefined,
      replacementEmployeeName: r.replacementEmployeeName ? String(r.replacementEmployeeName).trim() : undefined,
      replacementEmployeeNip: r.replacementEmployeeNip ? String(r.replacementEmployeeNip).replace(/^'/, '').trim() : undefined,
      replacementJabatan: r.replacementJabatan ? String(r.replacementJabatan).trim() : undefined,
    };
  }).filter(function (lr) { return lr.id && lr.employeeId; });

  // Baca laporan kegiatan / dinas luar / sakit (DB_LAPORAN_PEGAWAI)
  var fieldReports = readTableObjects_(ss.getSheetByName(SHEET_NAMES.LAPORAN)).map(function (r) {
    var rType = String(r.reportType || 'DLP').trim().toUpperCase();
    if (rType !== 'DLAW' && rType !== 'DLAK' && rType !== 'DLP' && rType !== 'SAKIT' && rType !== 'UPACARA') {
      rType = 'DLP';
    }
    var rStatus = String(r.status || 'pending').trim().toLowerCase();
    if (rStatus !== 'approved' && rStatus !== 'rejected') {
      rStatus = 'pending';
    }
    var latVal = r.latitude !== '' && r.latitude !== undefined && r.latitude !== null ? Number(r.latitude) : null;
    var lngVal = r.longitude !== '' && r.longitude !== undefined && r.longitude !== null ? Number(r.longitude) : null;
    var accVal = r.gpsAccuracy !== '' && r.gpsAccuracy !== undefined && r.gpsAccuracy !== null ? Number(r.gpsAccuracy) : null;
    return {
      id: String(r.id || ''),
      employeeId: String(r.employeeId || ''),
      employeeName: String(r.employeeName || ''),
      employeeNip: String(r.employeeNip || '').replace(/^'/, ''),
      tempatTugas: String(r.tempatTugas || ''),
      validasiUnitKerja: r.validasiUnitKerja ? String(r.validasiUnitKerja).trim() : '',
      jadwalJamKerja: String(r.jadwalJamKerja || ''),
      statusKepegawaian: String(r.statusKepegawaian || ''),
      reportType: rType,
      activityDate: formatIsoCell_(r.activityDate),
      activityName: String(r.activityName || ''),
      activityLocation: String(r.activityLocation || ''),
      latitude: isNaN(latVal) ? null : latVal,
      longitude: isNaN(lngVal) ? null : lngVal,
      gpsAccuracy: isNaN(accVal) ? null : accVal,
      gpsKelurahan: r.gpsKelurahan ? String(r.gpsKelurahan).trim() : undefined,
      gpsKecamatan: r.gpsKecamatan ? String(r.gpsKecamatan).trim() : undefined,
      gpsAddress: r.gpsAddress ? String(r.gpsAddress).trim() : undefined,
      verificationCode: r.verificationCode ? String(r.verificationCode).trim() : undefined,
      capturedAt: String(r.capturedAt || ''),
      photoDataUrl: String(r.photoDataUrl || ''),
      photoDriveUrl: r.photoDriveUrl ? String(r.photoDriveUrl).trim() : undefined,
      photoDriveFileId: r.photoDriveFileId ? String(r.photoDriveFileId).trim() : undefined,
      photoOriginalKb: r.photoOriginalKb ? Number(r.photoOriginalKb) : undefined,
      photoCompressedKb: r.photoCompressedKb ? Number(r.photoCompressedKb) : undefined,
      previousShiftCode: r.previousShiftCode ? String(r.previousShiftCode) : undefined,
      status: rStatus,
      createdAt: String(r.createdAt || ''),
      validatedBy: r.validatedBy ? String(r.validatedBy) : undefined,
      validatedRole: r.validatedRole ? String(r.validatedRole) : undefined,
      validatedAt: r.validatedAt ? String(r.validatedAt) : undefined,
      validatorNote: r.validatorNote ? String(r.validatorNote) : undefined,
    };
  }).filter(function (fr) { return fr.id && fr.employeeId; });

  // Baca kode shift
  var shiftCodes = readTableObjects_(ss.getSheetByName(SHEET_NAMES.KODE_SHIFT)).map(function (r) {
    return {
      code: String(r.code || ''),
      label: String(r.label || ''),
      startTime: String(r.startTime || '-'),
      endTime: String(r.endTime || '-'),
      hours: Number(r.hours) || 0,
      category: String(r.category || 'Shift'),
      isWorkDay: r.isWorkDay === true || String(r.isWorkDay).toLowerCase() === 'true',
      tone: String(r.tone || 'teal'),
      description: String(r.description || ''),
    };
  }).filter(function (s) { return s.code; });

  // Baca libur nasional
  var holidays = readTableObjects_(ss.getSheetByName(SHEET_NAMES.LIBUR)).map(function (r) {
    return {
      date: formatIsoCell_(r.date),
      name: String(r.name || ''),
    };
  }).filter(function (h) { return h.date && h.name; });

  // Baca pengaturan JSON
  var settingsRows = readTableObjects_(ss.getSheetByName(SHEET_NAMES.PENGATURAN));
  var leaveQuotas = {};
  var leaveSettings = null;
  var picWaContacts = {};
  for (var s = 0; s < settingsRows.length; s++) {
    var k = String(settingsRows[s].key || '');
    var raw = String(settingsRows[s].valueJson || '');
    try {
      if (k === 'leaveQuotas' && raw) leaveQuotas = JSON.parse(raw);
      if (k === 'leaveSettings' && raw) leaveSettings = JSON.parse(raw);
      if (k === 'picWaContacts' && raw) picWaContacts = JSON.parse(raw);
    } catch (e) {
      // Abaikan JSON rusak
    }
  }

  // Baca akun Admin/PIC global (DB_ADMIN)
  var adminAccounts = readTableObjects_(ss.getSheetByName(SHEET_NAMES.ADMIN)).map(function (r) {
    var parsedUnits = [];
    try {
      if (r.assignedUnitsJson) {
        parsedUnits = JSON.parse(String(r.assignedUnitsJson));
      }
    } catch (e) {
      parsedUnits = [];
    }
    var hasEditCol = r.canEditSchedule !== '' && r.canEditSchedule !== undefined && r.canEditSchedule !== null;
    var hasValCol = r.canValidateLeave !== '' && r.canValidateLeave !== undefined && r.canValidateLeave !== null;
    var hasManageCol = r.canManageUsers !== '' && r.canManageUsers !== undefined && r.canManageUsers !== null;
    return {
      id: String(r.id || ''),
      username: String(r.username || ''),
      displayName: String(r.displayName || ''),
      roleTitle: String(r.roleTitle || 'PIC Kepegawaian'),
      passwordHash: String(r.passwordHash || ''),
      role: r.role ? String(r.role) : undefined,
      assignedUnits: Array.isArray(parsedUnits) ? parsedUnits : [],
      canEditSchedule: hasEditCol ? (r.canEditSchedule === true || String(r.canEditSchedule).toLowerCase() === 'true') : undefined,
      canValidateLeave: hasValCol ? (r.canValidateLeave === true || String(r.canValidateLeave).toLowerCase() === 'true') : undefined,
      canManageUsers: hasManageCol ? (r.canManageUsers === true || String(r.canManageUsers).toLowerCase() === 'true') : undefined,
      waNumber: r.waNumber ? String(r.waNumber).replace(/^'/, '').trim() : '',
    };
  }).filter(function (a) { return a.id && a.username && a.passwordHash; });

  return {
    ok: true,
    spreadsheetName: ss.getName(),
    version: getDbVersion_(),
    serverTime: new Date().toISOString(),
    data: {
      employees: employees,
      schedules: schedules,
      leaveRequests: leaveRequests,
      fieldReports: fieldReports,
      shiftCodes: shiftCodes,
      holidays: holidays,
      leaveQuotas: leaveQuotas,
      leaveSettings: leaveSettings,
      picWaContacts: picWaContacts,
      adminAccounts: adminAccounts,
    },
  };
}

function pushAllDatabase_(payload) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (
    !ss.getSheetByName(SHEET_NAMES.PEGAWAI) ||
    !ss.getSheetByName(SHEET_NAMES.JADWAL) ||
    !ss.getSheetByName(SHEET_NAMES.ADMIN)
  ) {
    setupDatabase();
  }

  var employees = Array.isArray(payload.employees) ? payload.employees : [];
  var schedules = payload.schedules && typeof payload.schedules === 'object' ? payload.schedules : {};
  var leaveRequests = Array.isArray(payload.leaveRequests) ? payload.leaveRequests : [];
  var fieldReports = Array.isArray(payload.fieldReports) ? payload.fieldReports : [];
  var shiftCodes = Array.isArray(payload.shiftCodes) ? payload.shiftCodes : [];
  var holidays = Array.isArray(payload.holidays) ? payload.holidays : [];
  var adminAccounts = Array.isArray(payload.adminAccounts) ? payload.adminAccounts : [];

  // 1. Tulis DB_PEGAWAI (pastikan header kolom ke-9 validasiUnitKerja tersedia)
  if (employees.length > 0) {
    var empSheet = ss.getSheetByName(SHEET_NAMES.PEGAWAI);
    if (empSheet && empSheet.getLastColumn() < 9) {
      empSheet.getRange(1, 9).setValue('validasiUnitKerja').setBackground(HEADER_BG).setFontColor(HEADER_FG).setFontWeight('bold');
    }
    var empRows = employees.map(function (e) {
      return [
        e.id || '',
        Number(e.no) || 0,
        e.nama || '',
        e.tempatTugas || '',
        e.jabatan || '',
        e.jadwalJamKerja || '',
        e.statusKepegawaian || '',
        "'" + String(e.nip || ''),
        e.validasiUnitKerja || '',
      ];
    });
    overwriteSheetRows_(empSheet, empRows);
  }

  // Index pegawai untuk memperkaya kolom nama & unit di DB_JADWAL
  var empById = {};
  for (var i = 0; i < employees.length; i++) {
    empById[employees[i].id] = employees[i];
  }

  // 2. Tulis DB_JADWAL
  var jadwalRows = [];
  var monthKeys = Object.keys(schedules).sort();
  for (var m = 0; m < monthKeys.length; m++) {
    var mKey = monthKeys[m];
    var monthObj = schedules[mKey] || {};
    var empIds = Object.keys(monthObj);
    for (var j = 0; j < empIds.length; j++) {
      var empId = empIds[j];
      var dayMap = monthObj[empId] || {};
      var empInfo = empById[empId] || {};
      var row = [
        "'" + String(mKey || ''),
        empId,
        empInfo.nama || '',
        empInfo.tempatTugas || '',
        empInfo.jadwalJamKerja || '',
        empInfo.statusKepegawaian || '',
      ];
      for (var d = 1; d <= 31; d++) {
        row.push(dayMap[d] || dayMap[String(d)] || '');
      }
      jadwalRows.push(row);
    }
  }
  overwriteSheetRows_(ss.getSheetByName(SHEET_NAMES.JADWAL), jadwalRows);

  // 3. Tulis DB_PERMOHONAN_CUTI (pastikan kolom ke-21..25 validasiUnitKerja & pengganti cuti tersedia)
  var cutiSheet = ss.getSheetByName(SHEET_NAMES.CUTI);
  if (cutiSheet && cutiSheet.getLastColumn() < 25) {
    var extraHeaders = [
      'validasiUnitKerja',
      'replacementEmployeeId',
      'replacementEmployeeName',
      'replacementEmployeeNip',
      'replacementJabatan',
    ];
    cutiSheet
      .getRange(1, 21, 1, extraHeaders.length)
      .setValues([extraHeaders])
      .setBackground(HEADER_BG)
      .setFontColor(HEADER_FG)
      .setFontWeight('bold');
  }
  var cutiRows = leaveRequests.map(function (r) {
    return [
      r.id || '',
      r.employeeId || '',
      r.employeeName || '',
      "'" + String(r.employeeNip || ''),
      r.tempatTugas || '',
      r.jadwalJamKerja || '',
      r.statusKepegawaian || '',
      r.leaveCode || 'CT',
      r.startDate || '',
      r.endDate || '',
      Number(r.totalDays) || 0,
      JSON.stringify(r.dates || []),
      r.reason || '',
      "'" + String(r.contactPhone || ''),
      r.status || 'pending',
      r.createdAt || '',
      r.validatedBy || '',
      r.validatedRole || '',
      r.validatedAt || '',
      r.validatorNote || '',
      r.validasiUnitKerja || '',
      r.replacementEmployeeId || '',
      r.replacementEmployeeName || '',
      "'" + String(r.replacementEmployeeNip || ''),
      r.replacementJabatan || '',
    ];
  });
  overwriteSheetRows_(cutiSheet, cutiRows);

  // 4. Tulis DB_KODE_SHIFT
  if (shiftCodes.length > 0) {
    var shiftRows = shiftCodes.map(function (sc) {
      return [
        sc.code || '',
        sc.label || '',
        sc.startTime || '-',
        sc.endTime || '-',
        Number(sc.hours) || 0,
        sc.category || 'Shift',
        Boolean(sc.isWorkDay),
        sc.tone || 'teal',
        sc.description || '',
      ];
    });
    overwriteSheetRows_(ss.getSheetByName(SHEET_NAMES.KODE_SHIFT), shiftRows);
  }

  // 5. Tulis DB_LIBUR_NASIONAL
  var holidayRows = holidays.map(function (h) {
    return [h.date || '', h.name || ''];
  });
  overwriteSheetRows_(ss.getSheetByName(SHEET_NAMES.LIBUR), holidayRows);

  // 6. Tulis DB_PENGATURAN
  var nowIso = new Date().toISOString();
  var settingRows = [
    ['leaveSettings', JSON.stringify(payload.leaveSettings || { defaultAnnualQuota: 12, maxConcurrentPct: 20 }), nowIso],
    ['leaveQuotas', JSON.stringify(payload.leaveQuotas || {}), nowIso],
    ['picWaContacts', JSON.stringify(payload.picWaContacts || {}), nowIso],
  ];
  overwriteSheetRows_(ss.getSheetByName(SHEET_NAMES.PENGATURAN), settingRows);

  // 7. Tulis DB_ADMIN (global admin/PIC accounts + hak akses & nomor WA)
  if (adminAccounts.length > 0) {
    var adminSheet = ss.getSheetByName(SHEET_NAMES.ADMIN);
    if (adminSheet && adminSheet.getLastColumn() < 11) {
      var adminHeaders = [
        'id',
        'username',
        'displayName',
        'roleTitle',
        'passwordHash',
        'role',
        'assignedUnitsJson',
        'canEditSchedule',
        'canValidateLeave',
        'canManageUsers',
        'waNumber',
      ];
      adminSheet.getRange(1, 1, 1, adminHeaders.length).setValues([adminHeaders]).setBackground(HEADER_BG).setFontColor(HEADER_FG).setFontWeight('bold');
    }
    var adminRows = adminAccounts.map(function (a) {
      return [
        a.id || '',
        a.username || '',
        a.displayName || '',
        a.roleTitle || 'PIC Kepegawaian',
        a.passwordHash || '',
        a.role || 'pic',
        JSON.stringify(Array.isArray(a.assignedUnits) ? a.assignedUnits : []),
        a.canEditSchedule !== false,
        a.canValidateLeave !== false,
        Boolean(a.canManageUsers),
        "'" + String(a.waNumber || ''),
      ];
    });
    overwriteSheetRows_(adminSheet, adminRows);
  }

  // 8. Tulis DB_LAPORAN_PEGAWAI (laporan DLAW/DLAK/DLP/SAKIT/UPACARA + foto Drive & koordinat GPS)
  var driveUploadedCount = 0;
  var firstDriveError = '';
  var reportSheet = ss.getSheetByName(SHEET_NAMES.LAPORAN);
  if (!reportSheet) {
    setupDatabase();
    reportSheet = ss.getSheetByName(SHEET_NAMES.LAPORAN);
  }
  if (reportSheet) {
    ensureLaporanExtraHeaders_(reportSheet);
    var reportRows = fieldReports.map(function (fr) {
      var hadDriveBefore = Boolean(fr.photoDriveUrl && fr.photoDriveFileId);
      var driveAsset = saveFieldReportPhotoToDrive_(fr);
      if (!hadDriveBefore && driveAsset.url) {
        driveUploadedCount++;
      }
      if (!firstDriveError && driveAsset.error) {
        firstDriveError = driveAsset.error;
      }
      return [
        fr.id || '',
        fr.employeeId || '',
        fr.employeeName || '',
        "'" + String(fr.employeeNip || ''),
        fr.tempatTugas || '',
        fr.validasiUnitKerja || '',
        fr.jadwalJamKerja || '',
        fr.statusKepegawaian || '',
        fr.reportType || 'DLP',
        fr.activityDate || '',
        fr.activityName || '',
        fr.activityLocation || '',
        fr.latitude !== null && fr.latitude !== undefined ? fr.latitude : '',
        fr.longitude !== null && fr.longitude !== undefined ? fr.longitude : '',
        fr.gpsAccuracy !== null && fr.gpsAccuracy !== undefined ? fr.gpsAccuracy : '',
        fr.capturedAt || '',
        String(fr.photoDataUrl || '').slice(0, 49000),
        fr.photoOriginalKb || '',
        fr.photoCompressedKb || '',
        fr.previousShiftCode || '',
        fr.status || 'pending',
        fr.createdAt || '',
        fr.validatedBy || '',
        fr.validatedRole || '',
        fr.validatedAt || '',
        fr.validatorNote || '',
        fr.gpsKelurahan || '',
        fr.gpsKecamatan || '',
        fr.gpsAddress || '',
        fr.verificationCode || '',
        driveAsset.url || fr.photoDriveUrl || '',
        driveAsset.fileId || fr.photoDriveFileId || '',
      ];
    });
    overwriteSheetRows_(reportSheet, reportRows);
  }

  var newVersion = bumpDbVersion_();

  return {
    ok: true,
    spreadsheetName: ss.getName(),
    version: newVersion,
    serverTime: nowIso,
    driveUploadedCount: driveUploadedCount,
    driveError: firstDriveError,
    summary: {
      employees: employees.length,
      scheduleRows: jadwalRows.length,
      months: monthKeys.length,
      leaveRequests: leaveRequests.length,
      fieldReports: fieldReports.length,
      shiftCodes: shiftCodes.length,
      holidays: holidays.length,
      adminAccounts: adminAccounts.length,
    },
  };
}

/**
 * Menyimpan jadwal HANYA untuk 1 bulan spesifik (monthKey: "YYYY-MM") di DB_JADWAL
 * tanpa menghapus atau menimpa jadwal bulan lain yang sudah tersimpan di database.
 */
function saveMonthSchedule_(payload) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss.getSheetByName(SHEET_NAMES.JADWAL)) {
    setupDatabase();
  }
  var sheet = ss.getSheetByName(SHEET_NAMES.JADWAL);
  var targetMonthKey = formatMonthKeyCell_(payload.monthKey || '');
  if (!targetMonthKey) {
    return { ok: false, error: 'Parameter monthKey tidak valid.' };
  }

  var monthSchedule =
    payload.monthSchedule && typeof payload.monthSchedule === 'object'
      ? payload.monthSchedule
      : {};
  var employees = Array.isArray(payload.employees) ? payload.employees : [];

  var empById = {};
  for (var i = 0; i < employees.length; i++) {
    empById[employees[i].id] = employees[i];
  }

  // Pertahankan baris bulan lain di DB_JADWAL
  var preservedRows = [];
  var savedMonthsMap = {};
  var existingValues = sheet.getDataRange().getValues();
  for (var r = 1; r < existingValues.length; r++) {
    var row = existingValues[r];
    var rowMonthKey = formatMonthKeyCell_(row[0]);
    var rowEmpId = String(row[1] || '').trim();
    if (!rowMonthKey || !rowEmpId) continue;
    if (rowMonthKey === targetMonthKey) continue;
    var normalizedRow = [
      "'" + rowMonthKey,
      rowEmpId,
      String(row[2] || ''),
      String(row[3] || ''),
      String(row[4] || ''),
      String(row[5] || ''),
    ];
    for (var d = 1; d <= 31; d++) {
      normalizedRow.push(String(row[5 + d] || '').trim());
    }
    preservedRows.push(normalizedRow);
    savedMonthsMap[rowMonthKey] = true;
  }

  // Susun baris baru untuk targetMonthKey
  var newMonthRows = [];
  var empIds = Object.keys(monthSchedule);
  for (var j = 0; j < empIds.length; j++) {
    var empId = empIds[j];
    var dayMap = monthSchedule[empId] || {};
    var empInfo = empById[empId] || {};
    var outRow = [
      "'" + targetMonthKey,
      empId,
      empInfo.nama || '',
      empInfo.tempatTugas || '',
      empInfo.jadwalJamKerja || '',
      empInfo.statusKepegawaian || '',
    ];
    for (var d2 = 1; d2 <= 31; d2++) {
      outRow.push(dayMap[d2] || dayMap[String(d2)] || '');
    }
    newMonthRows.push(outRow);
  }
  if (newMonthRows.length > 0) {
    savedMonthsMap[targetMonthKey] = true;
  }

  var allRows = preservedRows.concat(newMonthRows);
  allRows.sort(function (a, b) {
    var ka = String(a[0] || '');
    var kb = String(b[0] || '');
    if (ka < kb) return -1;
    if (ka > kb) return 1;
    return String(a[1] || '').localeCompare(String(b[1] || ''));
  });

  overwriteSheetRows_(sheet, allRows);
  var newVersion = bumpDbVersion_();

  return {
    ok: true,
    spreadsheetName: ss.getName(),
    monthKey: targetMonthKey,
    savedRows: newMonthRows.length,
    savedMonths: Object.keys(savedMonthsMap).sort(),
    version: newVersion,
    serverTime: new Date().toISOString(),
  };
}

function appendLeaveRequest_(req) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAMES.CUTI);
  if (!sheet) {
    setupDatabase();
    sheet = ss.getSheetByName(SHEET_NAMES.CUTI);
  }

  var reqId = String(req.id || ('lr-' + Date.now()));

  // Hindari duplikasi ID jika permintaan dikirim ulang
  var existingRows = readTableObjects_(sheet);
  for (var i = 0; i < existingRows.length; i++) {
    if (String(existingRows[i].id || '') === reqId) {
      return {
        ok: true,
        duplicate: true,
        spreadsheetName: ss.getName(),
        version: getDbVersion_(),
        serverTime: new Date().toISOString(),
      };
    }
  }

  if (sheet.getLastColumn() < 25) {
    var extraHeadersAppend = [
      'validasiUnitKerja',
      'replacementEmployeeId',
      'replacementEmployeeName',
      'replacementEmployeeNip',
      'replacementJabatan',
    ];
    sheet
      .getRange(1, 21, 1, extraHeadersAppend.length)
      .setValues([extraHeadersAppend])
      .setBackground(HEADER_BG)
      .setFontColor(HEADER_FG)
      .setFontWeight('bold');
  }

  sheet.appendRow([
    reqId,
    req.employeeId || '',
    req.employeeName || '',
    "'" + String(req.employeeNip || ''),
    req.tempatTugas || '',
    req.jadwalJamKerja || '',
    req.statusKepegawaian || '',
    req.leaveCode || 'CT',
    req.startDate || '',
    req.endDate || '',
    Number(req.totalDays) || 0,
    JSON.stringify(req.dates || []),
    req.reason || '',
    "'" + String(req.contactPhone || ''),
    req.status || 'pending',
    req.createdAt || new Date().toISOString(),
    req.validatedBy || '',
    req.validatedRole || '',
    req.validatedAt || '',
    req.validatorNote || '',
    req.validasiUnitKerja || '',
    req.replacementEmployeeId || '',
    req.replacementEmployeeName || '',
    "'" + String(req.replacementEmployeeNip || ''),
    req.replacementJabatan || '',
  ]);

  var newVersion = bumpDbVersion_();

  return {
    ok: true,
    spreadsheetName: ss.getName(),
    version: newVersion,
    serverTime: new Date().toISOString(),
  };
}

function ensureLaporanExtraHeaders_(sheet) {
  if (!sheet) return;
  if (sheet.getLastColumn() < 32) {
    var extraHeaders = [
      'gpsKelurahan',
      'gpsKecamatan',
      'gpsAddress',
      'verificationCode',
      'photoDriveUrl',
      'photoDriveFileId',
    ];
    sheet
      .getRange(1, 27, 1, extraHeaders.length)
      .setValues([extraHeaders])
      .setBackground(HEADER_BG)
      .setFontColor(HEADER_FG)
      .setFontWeight('bold');
  }
}

/**
 * Menyimpan foto bukti laporan pegawai ke folder Google Drive aset SIJAGA
 * (Folder ID: 13W8gUOKqksqWi5nWJA654g2Z4JAlUBDp).
 */
function saveFieldReportPhotoToDrive_(fr) {
  if (!fr) return { fileId: '', url: '', error: '' };
  if (fr.photoDriveUrl && fr.photoDriveFileId) {
    return {
      fileId: String(fr.photoDriveFileId),
      url: String(fr.photoDriveUrl),
      error: '',
    };
  }
  var dataUrl = String(fr.photoDataUrl || '').trim();
  var match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/);
  if (!match) {
    return {
      fileId: String(fr.photoDriveFileId || ''),
      url: String(fr.photoDriveUrl || ''),
      error: dataUrl ? 'Format foto bukan base64 image yang valid.' : '',
    };
  }
  try {
    var mimeType = match[1] || 'image/jpeg';
    var cleanBase64 = String(match[2] || '').replace(/\s+/g, '');
    var bytes = Utilities.base64Decode(cleanBase64);
    var safeName = String(fr.employeeName || 'pegawai')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32);
    var ext = mimeType.indexOf('png') >= 0 ? 'png' : 'jpg';
    var fileName = [
      'LAPOR',
      String(fr.reportType || 'DLP').toUpperCase(),
      String(fr.activityDate || 'tanggal'),
      safeName || 'pegawai',
      String(fr.verificationCode || fr.id || Date.now()),
    ].join('_') + '.' + ext;

    var folder = DriveApp.getFolderById(DRIVE_LAPOR_FOLDER_ID);
    var blob = Utilities.newBlob(bytes, mimeType, fileName);
    var file = folder.createFile(blob);
    try {
      var descParts = [
        'SIJAGA Lapor PKM Kep. Seribu Selatan',
        'Pegawai: ' + String(fr.employeeName || '-'),
        'Jenis: ' + String(fr.reportType || '-'),
        'Tanggal: ' + String(fr.activityDate || '-'),
        'Kegiatan: ' + String(fr.activityName || '-'),
        'Tempat: ' + String(fr.activityLocation || '-'),
      ];
      if (fr.gpsKelurahan || fr.gpsKecamatan) {
        descParts.push('Wilayah: Kel. ' + String(fr.gpsKelurahan || '-') + ', Kec. ' + String(fr.gpsKecamatan || '-'));
      }
      if (fr.verificationCode) {
        descParts.push('QR Valid: ' + String(fr.verificationCode));
      }
      file.setDescription(descParts.join(' | '));
    } catch (_descErr) {
      // Abaikan jika gagal menulis deskripsi file
    }
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (_shareErr) {
      // Tetap lanjut jika kebijakan domain membatasi sharing publik
    }
    return {
      fileId: file.getId(),
      url: file.getUrl(),
      error: '',
    };
  } catch (err) {
    return {
      fileId: String(fr.photoDriveFileId || ''),
      url: String(fr.photoDriveUrl || ''),
      error: String(err),
    };
  }
}

/**
 * Mengunggah semua foto laporan yang belum tersimpan di Google Drive
 * (baik yang sudah ada di DB_LAPORAN_PEGAWAI maupun dari payload aplikasi).
 */
function syncFieldReportPhotosToDrive_(payload) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAMES.LAPORAN);
  if (!sheet) {
    setupDatabase();
    sheet = ss.getSheetByName(SHEET_NAMES.LAPORAN);
  }
  ensureLaporanExtraHeaders_(sheet);

  var folderCheck = checkDriveFolderAccess_(false);
  if (!folderCheck.ok) {
    return {
      ok: false,
      error:
        'Akses folder Google Drive (' + DRIVE_LAPOR_FOLDER_ID + ') gagal: ' +
        folderCheck.error +
        '. Buka Apps Script -> jalankan fungsi authorizeDriveFolder() -> Deploy Versi Baru.',
      folderId: DRIVE_LAPOR_FOLDER_ID,
    };
  }

  var incomingReports = Array.isArray(payload.fieldReports) ? payload.fieldReports : [];
  var uploadedCount = 0;
  var alreadySyncedCount = 0;
  var failedCount = 0;
  var firstError = '';
  var updatedMap = {};

  var values = sheet.getDataRange().getValues();
  var headers = values.length > 0 ? values[0] : [];
  var colIdx = {};
  for (var c = 0; c < headers.length; c++) {
    colIdx[String(headers[c] || '').trim()] = c;
  }

  var existingIds = {};
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var id = String(row[colIdx.id] || '').trim();
    if (!id) continue;
    existingIds[id] = true;

    var existingUrl = String(row[colIdx.photoDriveUrl] || '').trim();
    var existingFileId = String(row[colIdx.photoDriveFileId] || '').trim();
    if (existingUrl && existingFileId) {
      alreadySyncedCount++;
      updatedMap[id] = { id: id, photoDriveUrl: existingUrl, photoDriveFileId: existingFileId };
      continue;
    }

    var photoDataUrl = String(row[colIdx.photoDataUrl] || '').trim();
    if (!photoDataUrl) continue;

    var asset = saveFieldReportPhotoToDrive_({
      id: id,
      employeeName: String(row[colIdx.employeeName] || ''),
      reportType: String(row[colIdx.reportType] || 'DLP'),
      activityDate: formatIsoCell_(row[colIdx.activityDate]),
      activityName: String(row[colIdx.activityName] || ''),
      activityLocation: String(row[colIdx.activityLocation] || ''),
      gpsKelurahan: String(row[colIdx.gpsKelurahan] || ''),
      gpsKecamatan: String(row[colIdx.gpsKecamatan] || ''),
      verificationCode: String(row[colIdx.verificationCode] || ''),
      photoDataUrl: photoDataUrl,
    });

    if (asset.url && asset.fileId) {
      sheet.getRange(r + 1, 31, 1, 2).setValues([[asset.url, asset.fileId]]);
      uploadedCount++;
      updatedMap[id] = { id: id, photoDriveUrl: asset.url, photoDriveFileId: asset.fileId };
    } else if (asset.error) {
      failedCount++;
      if (!firstError) firstError = asset.error;
    }
  }

  // Juga proses laporan dari payload yang belum masuk DB_LAPORAN_PEGAWAI
  for (var k = 0; k < incomingReports.length; k++) {
    var fr = incomingReports[k];
    if (!fr || !fr.id || existingIds[fr.id]) continue;
    var resApp = appendFieldReport_(fr);
    if (resApp.photoDriveUrl) {
      uploadedCount++;
      updatedMap[fr.id] = {
        id: fr.id,
        photoDriveUrl: resApp.photoDriveUrl,
        photoDriveFileId: resApp.photoDriveFileId || '',
      };
    } else if (resApp.driveError) {
      failedCount++;
      if (!firstError) firstError = resApp.driveError;
    }
  }

  var newVersion = uploadedCount > 0 ? bumpDbVersion_() : getDbVersion_();
  var updatedReports = Object.keys(updatedMap).map(function (key) {
    return updatedMap[key];
  });

  return {
    ok: true,
    folderId: DRIVE_LAPOR_FOLDER_ID,
    folderName: folderCheck.folderName,
    folderUrl: folderCheck.folderUrl,
    uploadedCount: uploadedCount,
    alreadySyncedCount: alreadySyncedCount,
    failedCount: failedCount,
    driveError: firstError,
    updatedReports: updatedReports,
    version: newVersion,
    serverTime: new Date().toISOString(),
  };
}

function appendFieldReport_(fr) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAMES.LAPORAN);
  if (!sheet) {
    setupDatabase();
    sheet = ss.getSheetByName(SHEET_NAMES.LAPORAN);
  }
  ensureLaporanExtraHeaders_(sheet);

  var reportId = String(fr.id || ('fr-' + Date.now()));
  var existingRows = readTableObjects_(sheet);
  for (var i = 0; i < existingRows.length; i++) {
    if (String(existingRows[i].id || '') === reportId) {
      var existUrl = String(existingRows[i].photoDriveUrl || '').trim();
      var existFileId = String(existingRows[i].photoDriveFileId || '').trim();
      var retryErr = '';
      // Jika baris sudah ada tetapi foto belum masuk Drive, unggah sekarang
      if (!existUrl && (fr.photoDataUrl || existingRows[i].photoDataUrl)) {
        var retryAsset = saveFieldReportPhotoToDrive_({
          id: reportId,
          employeeName: fr.employeeName || existingRows[i].employeeName,
          reportType: fr.reportType || existingRows[i].reportType,
          activityDate: fr.activityDate || formatIsoCell_(existingRows[i].activityDate),
          activityName: fr.activityName || existingRows[i].activityName,
          activityLocation: fr.activityLocation || existingRows[i].activityLocation,
          gpsKelurahan: fr.gpsKelurahan || existingRows[i].gpsKelurahan,
          gpsKecamatan: fr.gpsKecamatan || existingRows[i].gpsKecamatan,
          verificationCode: fr.verificationCode || existingRows[i].verificationCode,
          photoDataUrl: fr.photoDataUrl || existingRows[i].photoDataUrl,
        });
        if (retryAsset.url && retryAsset.fileId) {
          sheet.getRange(i + 2, 31, 1, 2).setValues([[retryAsset.url, retryAsset.fileId]]);
          existUrl = retryAsset.url;
          existFileId = retryAsset.fileId;
          bumpDbVersion_();
        } else if (retryAsset.error) {
          retryErr = retryAsset.error;
        }
      }
      return {
        ok: true,
        duplicate: true,
        spreadsheetName: ss.getName(),
        version: getDbVersion_(),
        photoDriveUrl: existUrl,
        photoDriveFileId: existFileId,
        driveError: retryErr,
        serverTime: new Date().toISOString(),
      };
    }
  }

  var driveAsset = saveFieldReportPhotoToDrive_(fr);

  sheet.appendRow([
    reportId,
    fr.employeeId || '',
    fr.employeeName || '',
    "'" + String(fr.employeeNip || ''),
    fr.tempatTugas || '',
    fr.validasiUnitKerja || '',
    fr.jadwalJamKerja || '',
    fr.statusKepegawaian || '',
    fr.reportType || 'DLP',
    fr.activityDate || '',
    fr.activityName || '',
    fr.activityLocation || '',
    fr.latitude !== null && fr.latitude !== undefined ? fr.latitude : '',
    fr.longitude !== null && fr.longitude !== undefined ? fr.longitude : '',
    fr.gpsAccuracy !== null && fr.gpsAccuracy !== undefined ? fr.gpsAccuracy : '',
    fr.capturedAt || new Date().toISOString(),
    String(fr.photoDataUrl || '').slice(0, 49000),
    fr.photoOriginalKb || '',
    fr.photoCompressedKb || '',
    fr.previousShiftCode || '',
    fr.status || 'pending',
    fr.createdAt || new Date().toISOString(),
    fr.validatedBy || '',
    fr.validatedRole || '',
    fr.validatedAt || '',
    fr.validatorNote || '',
    fr.gpsKelurahan || '',
    fr.gpsKecamatan || '',
    fr.gpsAddress || '',
    fr.verificationCode || '',
    driveAsset.url || fr.photoDriveUrl || '',
    driveAsset.fileId || fr.photoDriveFileId || '',
  ]);

  var newVersion = bumpDbVersion_();
  return {
    ok: true,
    spreadsheetName: ss.getName(),
    version: newVersion,
    photoDriveUrl: driveAsset.url || '',
    photoDriveFileId: driveAsset.fileId || '',
    driveError: driveAsset.error || '',
    serverTime: new Date().toISOString(),
  };
}

// ============================================================================
// HELPER UTILITAS
// ============================================================================

function buildDayHeaders_() {
  var arr = [];
  for (var d = 1; d <= 31; d++) arr.push('d' + d);
  return arr;
}

function overwriteSheetRows_(sheet, rows) {
  if (!sheet) return;
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow > 1 && lastCol > 0) {
    sheet.getRange(2, 1, lastRow - 1, lastCol).clearContent();
  }
  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  }
}

function readTableObjects_(sheet) {
  if (!sheet) return [];
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0];
  var list = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var hasAny = false;
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      var key = String(headers[c] || '').trim();
      if (!key) continue;
      var val = row[c];
      if (val !== '' && val !== null && val !== undefined) hasAny = true;
      obj[key] = val;
    }
    if (hasAny) list.push(obj);
  }
  return list;
}

function formatIsoCell_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(val).replace(/^'/, '').trim();
}

function formatMonthKeyCell_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM');
  }
  var s = String(val).replace(/^'/, '').trim();
  var m = s.match(/^(\d{4})-(\d{1,2})/);
  if (m) {
    return m[1] + '-' + (m[2].length === 1 ? '0' + m[2] : m[2]);
  }
  var parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, Session.getScriptTimeZone(), 'yyyy-MM');
  }
  return s;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function seedDefaultShiftCodes_(sheet) {
  var defaults = [
    ['P1', 'Pagi 1 (Shift)', '07:30', '14:30', 7, 'Shift', true, 'teal', 'Dinas shift pagi IGD / Rawat Inap / Pelayanan 24 Jam'],
    ['PR', 'Pagi Reguler / Khusus', '07:30', '14:00', 6.5, 'Shift', true, 'sky', 'Dinas shift pagi penyesuaian / reguler / Ramadhan'],
    ['M1', 'Malam 1 (Shift)', '20:00', '08:00', 12, 'Shift', true, 'indigo', 'Dinas shift malam penuh pelayanan 24 jam'],
    ['MR', 'Malam Reguler / Khusus', '20:00', '07:30', 11.5, 'Shift', true, 'violet', 'Dinas shift malam penyesuaian / reguler / Ramadhan'],
    ['SR', 'Sore Reguler (Shift)', '14:00', '20:30', 6.5, 'Shift', true, 'amber', 'Dinas shift sore pelayanan 24 jam'],
    ['OFF', 'Libur / Lepas Piket', '-', '-', 0, 'Libur & Cuti', false, 'red', 'Hari libur nasional, akhir pekan, atau lepas piket'],
    ['CT', 'Cuti Tahunan', '-', '-', 0, 'Libur & Cuti', false, 'rose', 'Cuti tahunan / cuti resmi pegawai yang disetujui'],
    ['IZIN', 'Izin Resmi', '-', '-', 0, 'Libur & Cuti', false, 'orange', 'Izin tidak masuk kerja / sakit / dinas luar khusus'],
    ['Rajal N', 'Rawat Jalan Normal (Sel–Kam)', '07:30', '16:00', 8.5, 'Rawat Jalan', true, 'emerald', 'Pelayanan Rawat Jalan hari Selasa s.d. Kamis'],
    ['Rajal J', 'Rawat Jalan Jumat', '07:30', '16:30', 9, 'Rawat Jalan', true, 'green', 'Pelayanan Rawat Jalan khusus hari Jumat'],
    ['Rajal S', 'Rawat Jalan Senin', '07:30', '16:00', 8.5, 'Rawat Jalan', true, 'lime', 'Pelayanan Rawat Jalan khusus hari Senin'],
    ['Normal', 'Jam Kerja Normal', '07:30', '16:00', 8.5, 'Manajemen', true, 'blue', 'Jam kerja manajemen & tata usaha Senin s.d. Kamis'],
    ['Normal J', 'Jam Kerja Normal Jumat', '07:30', '16:30', 9, 'Manajemen', true, 'slate', 'Jam kerja manajemen & tata usaha hari Jumat'],
    ['CS Pagi', 'CS Pagi (Kebersihan)', '07:00', '17:00', 10, 'PJLP', true, 'cyan', 'Jadwal kerja PJLP Cleaning Service shift pagi (07.00–17.00)'],
    ['CS Malam', 'CS Malam (Kebersihan)', '17:00', '07:00', 14, 'PJLP', true, 'fuchsia', 'Jadwal kerja PJLP Cleaning Service shift malam (17.00–07.00)'],
    ['Scrty Pagi', 'Security Pagi (Keamanan)', '07:00', '17:00', 10, 'PJLP', true, 'yellow', 'Jadwal kerja PJLP Security / Keamanan shift pagi (07.00–17.00)'],
    ['Scrty Malam', 'Security Malam (Keamanan)', '17:00', '07:00', 14, 'PJLP', true, 'zinc', 'Jadwal kerja PJLP Security / Keamanan shift malam (17.00–07.00)'],
  ];
  sheet.getRange(2, 1, defaults.length, defaults[0].length).setValues(defaults);
}

function hashPasswordGas_(password) {
  var salted = 'pkm_kss_auth_v1::' + String(password || '');
  var raw = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    salted,
    Utilities.Charset.UTF_8
  );
  var hex = '';
  for (var i = 0; i < raw.length; i++) {
    var b = raw[i];
    if (b < 0) b += 256;
    var h = b.toString(16);
    hex += (h.length === 1 ? '0' : '') + h;
  }
  return hex;
}

var LEGACY_PIC_NAME_FIXES_ = {
  'dr. dedy hari irawan': 'dr. Dede Hary Irawan',
  'pipit apriyani, a. md, kep': 'Pipit Apriyani, A.Md.Kep',
  'pipit apriyani, a. md. kep': 'Pipit Apriyani, A.Md.Kep',
  'dr. rahma qonita': 'dr. Rahmah Erfa Qorina',
  'dr. markus': 'dr. Markus Septian',
  'drg. randy oknelis': 'drg. Ahmad Randi Oknelis',
};

function canonicalizeLegacyPicName_(rawName) {
  var trimmed = String(rawName || '').trim();
  if (!trimmed) return '';
  return LEGACY_PIC_NAME_FIXES_[trimmed.toLowerCase()] || trimmed;
}

function migrateLegacyPicNamesInAdminSheet_(sheet) {
  if (!sheet || sheet.getLastRow() <= 1) return;
  var range = sheet.getRange(2, 3, sheet.getLastRow() - 1, 1);
  var values = range.getValues();
  var changed = false;
  for (var i = 0; i < values.length; i++) {
    var orig = String(values[i][0] || '').trim();
    var fixed = canonicalizeLegacyPicName_(orig);
    if (fixed && fixed !== orig) {
      values[i][0] = fixed;
      changed = true;
    }
  }
  if (changed) {
    range.setValues(values);
  }
}

function migrateLegacyPicNamesInSettingsSheet_(sheet) {
  if (!sheet || sheet.getLastRow() <= 1) return;
  var range = sheet.getRange(2, 1, sheet.getLastRow() - 1, 3);
  var values = range.getValues();
  var changed = false;
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0] || '').trim() !== 'picWaContacts') continue;
    try {
      var parsed = JSON.parse(String(values[i][1] || '{}'));
      var updatedRow = false;
      Object.keys(parsed).forEach(function (unitKey) {
        var entry = parsed[unitKey];
        if (!entry || typeof entry !== 'object') return;
        var origName = String(entry.picName || '').trim();
        var fixedName = canonicalizeLegacyPicName_(origName);
        if (fixedName && fixedName !== origName) {
          entry.picName = fixedName;
          updatedRow = true;
        }
      });
      if (updatedRow) {
        values[i][1] = JSON.stringify(parsed);
        values[i][2] = new Date().toISOString();
        changed = true;
      }
    } catch (_err) {
      // Abaikan JSON rusak
    }
  }
  if (changed) {
    range.setValues(values);
  }
}

/**
 * Mengisi user default Super Admin, Admin Utama, Pimpinan, 6 PIC Validasi Unit Kerja,
 * dan 2 PIC Koordinator Group TIM A & TIM B ke sheet DB_ADMIN saat pertama kali setup
 * (hanya jika DB_ADMIN masih kosong).
 * Kredensial bawaan:
 *  - superadmin     / superadmin2026 (Super Admin — Akses Penuh Semua Transaksi)
 *  - admin          / pkmkss2026     (Admin Utama)
 *  - pimpinan       / pimpinan2026   (Kepala Puskesmas / Pimpinan)
 *  - pic_ukm        / sijaga2026     (PIC UKM: Ns. Budiman, S. Kep)
 *  - pic_ukp        / sijaga2026     (PIC UKP: dr. Dede Hary Irawan)
 *  - pic_admen      / sijaga2026     (PIC ADMEN: Pipit Apriyani, A.Md.Kep)
 *  - pic_pari       / sijaga2026     (PIC Pustu Pari: dr. Rahmah Erfa Qorina)
 *  - pic_lancang    / sijaga2026     (PIC Pustu Lancang: dr. Markus Septian)
 *  - pic_untungjawa / sijaga2026     (PIC Pustu Untung Jawa: drg. Ahmad Randi Oknelis)
 *  - pic_tima       / sijaga2026     (PIC Koordinator Group TIM A — Khusus Edit Jadwal)
 *  - pic_timb       / sijaga2026     (PIC Koordinator Group TIM B — Khusus Edit Jadwal)
 */
function seedDefaultAdminAccounts_(sheet) {
  var superAdminHash = hashPasswordGas_('superadmin2026');
  var adminHash = hashPasswordGas_('pkmkss2026');
  var pimpinanHash = hashPasswordGas_('pimpinan2026');
  var picHash = hashPasswordGas_('sijaga2026');
  var defaults = [
    ['adm-super', 'superadmin', 'Super Admin SIJAGA', 'Super Admin (Akses Penuh Semua Transaksi)', superAdminHash, 'superadmin', '[]', true, true, true, "'"],
    ['adm-1', 'admin', 'Saeful Muslimin, SKM', 'Admin Utama / Kasubbag TU', adminHash, 'superadmin', '[]', true, true, true, "'"],
    ['adm-2', 'pimpinan', 'dr. Ignatius Dendy Purnama', 'Kepala Puskesmas / Pimpinan', pimpinanHash, 'superadmin', '[]', true, true, true, "'"],
    ['pic-1', 'pic_ukm', 'Ns. Budiman, S. Kep', 'PIC Validasi UKM', picHash, 'pic', '["UKM"]', true, true, false, "'"],
    ['pic-2', 'pic_ukp', 'dr. Dede Hary Irawan', 'PIC Validasi UKP', picHash, 'pic', '["UKP"]', true, true, false, "'"],
    ['pic-3', 'pic_admen', 'Pipit Apriyani, A.Md.Kep', 'PIC Validasi ADMEN', picHash, 'pic', '["ADMEN"]', true, true, false, "'"],
    ['pic-4', 'pic_pari', 'dr. Rahmah Erfa Qorina', 'PIC Pustu Pulau Pari', picHash, 'pic', '["Pustu Pari"]', true, true, false, "'"],
    ['pic-5', 'pic_lancang', 'dr. Markus Septian', 'PIC Pustu Pulau Lancang', picHash, 'pic', '["Pustu Lancang"]', true, true, false, "'"],
    ['pic-6', 'pic_untungjawa', 'drg. Ahmad Randi Oknelis', 'PIC Pustu Pulau Untung Jawa', picHash, 'pic', '["Pustu Untung Jawa"]', true, true, false, "'"],
    ['coord-tima', 'pic_tima', 'PIC Koordinator Group TIM A', 'PIC Koordinator Group TIM A (Edit Jadwal)', picHash, 'coordinator', '[]', true, false, false, "'"],
    ['coord-timb', 'pic_timb', 'PIC Koordinator Group TIM B', 'PIC Koordinator Group TIM B (Edit Jadwal)', picHash, 'coordinator', '[]', true, false, false, "'"],
  ];
  sheet.getRange(2, 1, defaults.length, defaults[0].length).setValues(defaults);
}

