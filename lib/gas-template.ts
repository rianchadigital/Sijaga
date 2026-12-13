/**
 * Google Apps Script (GAS) Code.gs generator & template for
 * PKM Kepulauan Seribu Selatan — Database Spreadsheet Jadwal Jam Kerja & Cuti
 */

export const GAS_CODE_GS = `/**
 * ============================================================================
 * SIJAGA — SISTEM INFORMASI JAM KERJA DAN CUTI PEGAWAI (DATABASE SPREADSHEET)
 * PUSKESMAS KEPULAUAN SERIBU SELATAN — DINAS KESEHATAN PROVINSI DKI JAKARTA
 * ============================================================================
 *
 * CARA INSTALASI (GOOGLE APPS SCRIPT / GAS):
 * 1. Buka Google Spreadsheet baru atau spreadsheet master Anda.
 * 2. Klik menu: Ekstensi (Extensions) > Apps Script.
 * 3. Hapus isi default Code.gs, lalu tempel (paste) seluruh kode ini.
 * 4. Simpan (Ctrl+S), pilih fungsi "setupDatabase" di toolbar atas, lalu klik "Jalankan (Run)".
 *    -> Ini akan otomatis membuat 6 sheet database terstruktur beserta format header-nya.
 * 5. (Opsional Keamanan) Untuk mengaktifkan API Token, jalankan fungsi "setApiTokenDemo"
 *    atau tambahkan properti "API_TOKEN" di Project Settings > Script Properties.
 * 6. Klik "Terapkan (Deploy)" > "Deployment baru (New deployment)":
 *    - Jenis: Aplikasi Web (Web app)
 *    - Jalankan sebagai (Execute as): Saya (Me)
 *    - Yang memiliki akses (Who has access): Siapa saja (Anyone)
 * 7. Salin URL Aplikasi Web (berakhiran /exec) lalu tempel ke aplikasi
 *    di menu: Pengaturan & Database > Database Spreadsheet (Google Apps Script).
 */

var SHEET_NAMES = {
  PEGAWAI: 'DB_PEGAWAI',
  JADWAL: 'DB_JADWAL',
  CUTI: 'DB_PERMOHONAN_CUTI',
  KODE_SHIFT: 'DB_KODE_SHIFT',
  LIBUR: 'DB_LIBUR_NASIONAL',
  PENGATURAN: 'DB_PENGATURAN',
};

var HEADER_BG = '#0F766E';
var HEADER_FG = '#FFFFFF';

/**
 * Menambahkan menu kustom di Google Sheets agar admin bisa menjalankan
 * setupDatabase() langsung dari toolbar Spreadsheet.
 */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('SIJAGA Database')
      .addItem('1. Setup / Buat Struktur Database', 'setupDatabase')
      .addItem('2. Cek Status Database', 'showDatabaseStatusAlert')
      .addToUi();
  } catch (err) {
    // Abaikan jika dijalankan di luar konteks UI Spreadsheet
  }
}

/**
 * FUNGSI UTAMA SETUP DATABASE:
 * Membuat 6 sheet database lengkap dengan kolom header, freeze row,
 * lebar kolom, serta data bawaan Kode Shift & Libur Nasional jika masih kosong.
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
      ],
      widths: [110, 50, 220, 210, 200, 120, 130, 175],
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
      ],
      widths: [140, 100, 190, 155, 180, 110, 110, 75, 100, 100, 80, 220, 220, 130, 100, 160, 160, 150, 160, 200],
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

    // Pastikan baris header selalu sesuai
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
    if (isNew && def.name === SHEET_NAMES.LIBUR) {
      seedDefaultHolidays_(sheet);
    }
    if (isNew && def.name === SHEET_NAMES.PENGATURAN) {
      sheet.getRange(2, 1, 2, 3).setValues([
        ['leaveSettings', JSON.stringify({ defaultAnnualQuota: 12, maxConcurrentPct: 20 }), new Date().toISOString()],
        ['leaveQuotas', JSON.stringify({}), new Date().toISOString()],
      ]);
    }
  }

  return {
    ok: true,
    message: 'Setup database selesai.',
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    createdSheets: created,
    existingSheets: existing,
    serverTime: new Date().toISOString(),
  };
}

function showDatabaseStatusAlert() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var names = Object.keys(SHEET_NAMES).map(function (k) {
    var name = SHEET_NAMES[k];
    var sh = ss.getSheetByName(name);
    return name + ': ' + (sh ? Math.max(0, sh.getLastRow() - 1) + ' baris' : 'BELUM ADA');
  });
  SpreadsheetApp.getUi().alert(
    'Status Database SIJAGA',
    names.join('\\n'),
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

/**
 * ENDPOINT HTTP GET:
 * - ?action=ping     -> cek koneksi & daftar sheet
 * - ?action=pullAll  -> tarik seluruh data database ke aplikasi web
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
    return jsonResponse_({ ok: false, error: 'Action GET tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

/**
 * ENDPOINT HTTP POST:
 * Body JSON: { action: 'ping'|'setup'|'pullAll'|'pushAll'|'submitLeaveRequest', token?: string, payload?: object }
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var bodyText = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(bodyText);

    var tokenCheck = verifyToken_(body.token || '');
    if (!tokenCheck.ok) {
      return jsonResponse_(tokenCheck);
    }

    var action = body.action || 'ping';

    if (action === 'ping') {
      return jsonResponse_(getStatusPayload_());
    }
    if (action === 'setup') {
      return jsonResponse_(setupDatabase());
    }
    if (action === 'pullAll') {
      return jsonResponse_(pullAllDatabase_());
    }
    if (action === 'pushAll') {
      return jsonResponse_(pushAllDatabase_(body.payload || {}));
    }
    if (action === 'submitLeaveRequest') {
      return jsonResponse_(appendLeaveRequest_(body.payload || {}));
    }

    return jsonResponse_({ ok: false, error: 'Action POST tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (e2) {
      // Abaikan jika lock tidak aktif
    }
  }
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
    serverTime: new Date().toISOString(),
  };
}

function pullAllDatabase_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var employees = readTableObjects_(ss.getSheetByName(SHEET_NAMES.PEGAWAI)).map(function (r) {
    return {
      id: String(r.id || ''),
      no: Number(r.no) || 0,
      nama: String(r.nama || ''),
      tempatTugas: String(r.tempatTugas || ''),
      jabatan: String(r.jabatan || ''),
      jadwalJamKerja: String(r.jadwalJamKerja || 'Manajemen'),
      statusKepegawaian: String(r.statusKepegawaian || 'PNS'),
      nip: String(r.nip || ''),
    };
  }).filter(function (e) { return e.id && e.nama; });

  // Baca jadwal per monthKey -> employeeId -> { 1: code, ... }
  var schedules = {};
  var jadwalRows = readTableObjects_(ss.getSheetByName(SHEET_NAMES.JADWAL));
  for (var i = 0; i < jadwalRows.length; i++) {
    var jr = jadwalRows[i];
    var mKey = String(jr.monthKey || '').trim();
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
      jadwalJamKerja: String(r.jadwalJamKerja || ''),
      statusKepegawaian: String(r.statusKepegawaian || ''),
      leaveCode: String(r.leaveCode || 'CT') === 'IZIN' ? 'IZIN' : 'CT',
      startDate: formatIsoCell_(r.startDate),
      endDate: formatIsoCell_(r.endDate),
      totalDays: Number(r.totalDays) || parsedDates.length,
      dates: Array.isArray(parsedDates) ? parsedDates : [],
      reason: String(r.reason || ''),
      contactPhone: String(r.contactPhone || ''),
      status: String(r.status || 'pending'),
      createdAt: String(r.createdAt || ''),
      validatedBy: r.validatedBy ? String(r.validatedBy) : undefined,
      validatedRole: r.validatedRole ? String(r.validatedRole) : undefined,
      validatedAt: r.validatedAt ? String(r.validatedAt) : undefined,
      validatorNote: r.validatorNote ? String(r.validatorNote) : undefined,
    };
  }).filter(function (lr) { return lr.id && lr.employeeId; });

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
  for (var s = 0; s < settingsRows.length; s++) {
    var k = String(settingsRows[s].key || '');
    var raw = String(settingsRows[s].valueJson || '');
    try {
      if (k === 'leaveQuotas' && raw) leaveQuotas = JSON.parse(raw);
      if (k === 'leaveSettings' && raw) leaveSettings = JSON.parse(raw);
    } catch (e) {
      // Abaikan JSON rusak
    }
  }

  return {
    ok: true,
    spreadsheetName: ss.getName(),
    serverTime: new Date().toISOString(),
    data: {
      employees: employees,
      schedules: schedules,
      leaveRequests: leaveRequests,
      shiftCodes: shiftCodes,
      holidays: holidays,
      leaveQuotas: leaveQuotas,
      leaveSettings: leaveSettings,
    },
  };
}

function pushAllDatabase_(payload) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  // Pastikan semua sheet sudah dibuat
  if (!ss.getSheetByName(SHEET_NAMES.PEGAWAI) || !ss.getSheetByName(SHEET_NAMES.JADWAL)) {
    setupDatabase();
  }

  var employees = Array.isArray(payload.employees) ? payload.employees : [];
  var schedules = payload.schedules && typeof payload.schedules === 'object' ? payload.schedules : {};
  var leaveRequests = Array.isArray(payload.leaveRequests) ? payload.leaveRequests : [];
  var shiftCodes = Array.isArray(payload.shiftCodes) ? payload.shiftCodes : [];
  var holidays = Array.isArray(payload.holidays) ? payload.holidays : [];

  // 1. Tulis DB_PEGAWAI
  if (employees.length > 0) {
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
      ];
    });
    overwriteSheetRows_(ss.getSheetByName(SHEET_NAMES.PEGAWAI), empRows);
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
        mKey,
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

  // 3. Tulis DB_PERMOHONAN_CUTI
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
    ];
  });
  overwriteSheetRows_(ss.getSheetByName(SHEET_NAMES.CUTI), cutiRows);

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
  ];
  overwriteSheetRows_(ss.getSheetByName(SHEET_NAMES.PENGATURAN), settingRows);

  return {
    ok: true,
    spreadsheetName: ss.getName(),
    serverTime: nowIso,
    summary: {
      employees: employees.length,
      scheduleRows: jadwalRows.length,
      months: monthKeys.length,
      leaveRequests: leaveRequests.length,
      shiftCodes: shiftCodes.length,
      holidays: holidays.length,
    },
  };
}

function appendLeaveRequest_(req) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAMES.CUTI);
  if (!sheet) {
    setupDatabase();
    sheet = ss.getSheetByName(SHEET_NAMES.CUTI);
  }
  sheet.appendRow([
    req.id || ('lr-' + Date.now()),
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
  ]);
  return {
    ok: true,
    spreadsheetName: ss.getName(),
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
  return String(val).trim();
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function seedDefaultShiftCodes_(sheet) {
  var defaults = [
    ['P1', 'Pagi 1', '07:00', '14:00', 7, 'Shift', true, 'cyan', 'Dinas Pagi 1 (Shift / Layanan 24 Jam)'],
    ['PR', 'Pagi Reguler', '07:30', '14:30', 7, 'Shift', true, 'teal', 'Dinas Pagi Reguler'],
    ['SR', 'Siang / Sore', '14:00', '21:00', 7, 'Shift', true, 'amber', 'Dinas Siang / Sore'],
    ['M1', 'Malam 1', '21:00', '07:00', 10, 'Shift', true, 'indigo', 'Dinas Malam 1 (Layanan 24 Jam)'],
    ['MR', 'Malam Reguler', '21:00', '07:00', 10, 'Shift', true, 'violet', 'Dinas Malam Reguler'],
    ['Rajal S', 'Rajal Senin', '07:30', '16:00', 8, 'Rawat Jalan', true, 'sky', 'Rawat Jalan hari Senin'],
    ['Rajal N', 'Rajal Normal (Sel-Kam)', '07:30', '16:00', 8, 'Rawat Jalan', true, 'blue', 'Rawat Jalan Selasa–Kamis'],
    ['Rajal J', 'Rajal Jumat', '07:30', '16:30', 8, 'Rawat Jalan', true, 'orange', 'Rawat Jalan hari Jumat'],
    ['Normal', 'Manajemen Normal (Sen-Kam)', '07:30', '16:00', 8, 'Manajemen', true, 'emerald', 'Jam kerja Manajemen Senin–Kamis'],
    ['Normal J', 'Manajemen Jumat', '07:30', '16:30', 8, 'Manajemen', true, 'green', 'Jam kerja Manajemen hari Jumat'],
    ['OFF', 'Libur / Hari Besar', '-', '-', 0, 'Libur & Cuti', false, 'red', 'Hari libur mingguan / libur nasional'],
    ['CT', 'Cuti Tahunan', '-', '-', 0, 'Libur & Cuti', false, 'rose', 'Cuti Tahunan pegawai'],
    ['IZIN', 'Izin / Sakit / Dinas', '-', '-', 0, 'Libur & Cuti', false, 'slate', 'Izin resmi, sakit, atau dinas luar'],
  ];
  sheet.getRange(2, 1, defaults.length, defaults[0].length).setValues(defaults);
}

function seedDefaultHolidays_(sheet) {
  var defaults = [
    ['2026-01-01', 'Tahun Baru 2026 Masehi'],
    ['2026-01-16', 'Isra Mikraj Nabi Muhammad SAW'],
    ['2026-02-17', 'Tahun Baru Imlek 2577 Kongzili'],
    ['2026-03-19', 'Hari Suci Nyepi'],
    ['2026-03-21', 'Hari Raya Idul Fitri 1447 H'],
    ['2026-03-22', 'Hari Raya Idul Fitri 1447 H (Hari ke-2)'],
    ['2026-04-03', 'Wafat Yesus Kristus'],
    ['2026-05-01', 'Hari Buruh Internasional'],
    ['2026-05-14', 'Kenaikan Yesus Kristus'],
    ['2026-05-27', 'Hari Raya Idul Adha 1447 H'],
    ['2026-05-31', 'Hari Raya Waisak 2570 BE'],
    ['2026-06-01', 'Hari Lahir Pancasila'],
    ['2026-06-16', 'Tahun Baru Islam 1448 H'],
    ['2026-08-17', 'Hari Kemerdekaan Republik Indonesia'],
    ['2026-08-25', 'Maulid Nabi Muhammad SAW'],
    ['2026-12-25', 'Hari Raya Natal'],
  ];
  sheet.getRange(2, 1, defaults.length, 2).setValues(defaults);
}
`;
