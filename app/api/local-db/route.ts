import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';

const DB_PATH = path.join(process.cwd(), 'data', 'sijaga-db.json');
const MAX_BODY_BYTES = 12 * 1024 * 1024;

interface LocalServerDbRecord {
  version: string;
  updatedAt: string;
  data: {
    employees?: unknown[];
    schedules?: Record<string, Record<string, Record<string, string>>>;
    leaveRequests?: unknown[];
    fieldReports?: unknown[];
    shiftCodes?: unknown[];
    holidays?: unknown[];
    leaveQuotas?: Record<string, number>;
    leaveSettings?: Record<string, unknown>;
    picWaContacts?: Record<string, unknown>;
    adminAccounts?: unknown[];
  };
}

let writeQueue: Promise<unknown> = Promise.resolve();

function enqueueWrite<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function readLocalDb(): Promise<LocalServerDbRecord | null> {
  try {
    const raw = await fs.readFile(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalServerDbRecord>;
    if (!parsed || typeof parsed !== 'object' || !parsed.data) {
      return null;
    }
    return {
      version: typeof parsed.version === 'string' && parsed.version ? parsed.version : '1',
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
      data: parsed.data,
    };
  } catch {
    return null;
  }
}

async function writeLocalDb(record: LocalServerDbRecord): Promise<void> {
  await fs.mkdir(path.dirname(DB_PATH), { recursive: true });
  const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(record, null, 2), 'utf8');
  await fs.rename(tmpPath, DB_PATH);
}

function checkSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function sanitizeMonthKey(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const m = raw.trim().match(/^(\d{4})-(\d{1,2})$/);
  if (!m) return '';
  const monthNum = Number(m[2]);
  if (monthNum < 1 || monthNum > 12) return '';
  return `${m[1]}-${String(monthNum).padStart(2, '0')}`;
}

export async function GET() {
  const db = await readLocalDb();
  return NextResponse.json(
    {
      ok: true,
      version: db?.version || '',
      hasData: Boolean(db),
      data: db?.data || null,
      serverTime: new Date().toISOString(),
    },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    }
  );
}

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) {
      return NextResponse.json(
        { ok: false, error: 'Permintaan lintas domain tidak diizinkan.' },
        { status: 403 }
      );
    }

    const contentLength = Number(req.headers.get('content-length') || 0);
    if (contentLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        { ok: false, error: 'Ukuran data melebihi batas 12 MB.' },
        { status: 413 }
      );
    }

    const body = (await req.json().catch(() => null)) as {
      action?: unknown;
      payload?: Record<string, unknown>;
    } | null;

    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { ok: false, error: 'Format payload tidak valid.' },
        { status: 400 }
      );
    }

    const action = typeof body.action === 'string' ? body.action : 'pullAll';
    const payload =
      body.payload && typeof body.payload === 'object' ? body.payload : {};

    if (action === 'pullAll') {
      const db = await readLocalDb();
      return NextResponse.json(
        {
          ok: true,
          version: db?.version || '',
          hasData: Boolean(db),
          data: db?.data || null,
          serverTime: new Date().toISOString(),
        },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    if (action === 'pullIfChanged') {
      const lastVersion =
        typeof payload.lastVersion === 'string' ? payload.lastVersion : '';
      const db = await readLocalDb();
      if (!db) {
        return NextResponse.json(
          {
            ok: true,
            changed: false,
            version: '',
            serverTime: new Date().toISOString(),
          },
          { headers: { 'Cache-Control': 'no-store, max-age=0' } }
        );
      }
      if (lastVersion && lastVersion === db.version) {
        return NextResponse.json(
          {
            ok: true,
            changed: false,
            version: db.version,
            serverTime: new Date().toISOString(),
          },
          { headers: { 'Cache-Control': 'no-store, max-age=0' } }
        );
      }
      return NextResponse.json(
        {
          ok: true,
          changed: true,
          version: db.version,
          data: db.data,
          serverTime: new Date().toISOString(),
        },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    if (action === 'saveMonthSchedule') {
      const mKey = sanitizeMonthKey(payload.monthKey);
      const monthSchedule =
        payload.monthSchedule && typeof payload.monthSchedule === 'object'
          ? (payload.monthSchedule as Record<string, Record<string, string>>)
          : null;

      if (!mKey || !monthSchedule) {
        return NextResponse.json(
          { ok: false, error: 'Parameter monthKey atau monthSchedule tidak valid.' },
          { status: 400 }
        );
      }

      const result = await enqueueWrite(async () => {
        const existing = await readLocalDb();
        const nextVersion = String(Date.now());
        const nowIso = new Date().toISOString();
        const prevData = existing?.data || {};
        const prevSchedules =
          prevData.schedules && typeof prevData.schedules === 'object'
            ? prevData.schedules
            : {};

        const nextRecord: LocalServerDbRecord = {
          version: nextVersion,
          updatedAt: nowIso,
          data: {
            ...prevData,
            ...(Array.isArray(payload.employees) && payload.employees.length > 0
              ? { employees: payload.employees }
              : {}),
            schedules: {
              ...prevSchedules,
              [mKey]: monthSchedule,
            },
          },
        };
        await writeLocalDb(nextRecord);
        return {
          version: nextVersion,
          savedMonths: Object.keys(nextRecord.data.schedules || {}).sort(),
          serverTime: nowIso,
        };
      });

      return NextResponse.json(
        {
          ok: true,
          monthKey: mKey,
          ...result,
        },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    if (action === 'submitLeaveRequest') {
      const reqId = typeof payload.id === 'string' ? payload.id.trim() : '';
      if (!reqId) {
        return NextResponse.json(
          { ok: false, error: 'ID permohonan cuti tidak valid.' },
          { status: 400 }
        );
      }

      const result = await enqueueWrite(async () => {
        const existing = await readLocalDb();
        const prevData = existing?.data || {};
        const prevList = Array.isArray(prevData.leaveRequests)
          ? prevData.leaveRequests
          : [];
        const alreadyExists = prevList.some(
          (item) =>
            item &&
            typeof item === 'object' &&
            (item as { id?: unknown }).id === reqId
        );
        if (alreadyExists) {
          return {
            duplicate: true,
            version: existing?.version || String(Date.now()),
            serverTime: new Date().toISOString(),
          };
        }

        const nextVersion = String(Date.now());
        const nowIso = new Date().toISOString();
        const nextRecord: LocalServerDbRecord = {
          version: nextVersion,
          updatedAt: nowIso,
          data: {
            ...prevData,
            leaveRequests: [payload, ...prevList],
          },
        };
        await writeLocalDb(nextRecord);
        return {
          duplicate: false,
          version: nextVersion,
          serverTime: nowIso,
        };
      });

      return NextResponse.json(
        { ok: true, ...result },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    if (action === 'submitFieldReport') {
      const reportId = typeof payload.id === 'string' ? payload.id.trim() : '';
      if (!reportId) {
        return NextResponse.json(
          { ok: false, error: 'ID laporan kegiatan tidak valid.' },
          { status: 400 }
        );
      }

      const result = await enqueueWrite(async () => {
        const existing = await readLocalDb();
        const prevData = existing?.data || {};
        const prevList = Array.isArray(prevData.fieldReports)
          ? prevData.fieldReports
          : [];
        const alreadyExists = prevList.some(
          (item) =>
            item &&
            typeof item === 'object' &&
            (item as { id?: unknown }).id === reportId
        );
        if (alreadyExists) {
          return {
            duplicate: true,
            version: existing?.version || String(Date.now()),
            serverTime: new Date().toISOString(),
          };
        }

        const nextVersion = String(Date.now());
        const nowIso = new Date().toISOString();
        const nextRecord: LocalServerDbRecord = {
          version: nextVersion,
          updatedAt: nowIso,
          data: {
            ...prevData,
            fieldReports: [payload, ...prevList],
          },
        };
        await writeLocalDb(nextRecord);
        return {
          duplicate: false,
          version: nextVersion,
          serverTime: nowIso,
        };
      });

      return NextResponse.json(
        { ok: true, ...result },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    if (action === 'pushAll') {
      const result = await enqueueWrite(async () => {
        const existing = await readLocalDb();
        const prevData = existing?.data || {};
        const prevSchedules =
          prevData.schedules && typeof prevData.schedules === 'object'
            ? prevData.schedules
            : {};
        const incomingSchedules =
          payload.schedules && typeof payload.schedules === 'object'
            ? (payload.schedules as Record<
                string,
                Record<string, Record<string, string>>
              >)
            : {};

        const nextVersion = String(Date.now());
        const nowIso = new Date().toISOString();
        const nextRecord: LocalServerDbRecord = {
          version: nextVersion,
          updatedAt: nowIso,
          data: {
            employees: Array.isArray(payload.employees)
              ? payload.employees
              : prevData.employees,
            schedules: {
              ...prevSchedules,
              ...incomingSchedules,
            },
            leaveRequests: Array.isArray(payload.leaveRequests)
              ? payload.leaveRequests
              : prevData.leaveRequests,
            fieldReports: Array.isArray(payload.fieldReports)
              ? payload.fieldReports
              : prevData.fieldReports,
            shiftCodes: Array.isArray(payload.shiftCodes)
              ? payload.shiftCodes
              : prevData.shiftCodes,
            holidays: Array.isArray(payload.holidays)
              ? payload.holidays
              : prevData.holidays,
            leaveQuotas:
              payload.leaveQuotas && typeof payload.leaveQuotas === 'object'
                ? (payload.leaveQuotas as Record<string, number>)
                : prevData.leaveQuotas,
            leaveSettings:
              payload.leaveSettings && typeof payload.leaveSettings === 'object'
                ? (payload.leaveSettings as Record<string, unknown>)
                : prevData.leaveSettings,
            picWaContacts:
              payload.picWaContacts && typeof payload.picWaContacts === 'object'
                ? (payload.picWaContacts as Record<string, unknown>)
                : prevData.picWaContacts,
            adminAccounts: Array.isArray(payload.adminAccounts)
              ? payload.adminAccounts
              : prevData.adminAccounts,
          },
        };
        await writeLocalDb(nextRecord);
        return {
          version: nextVersion,
          serverTime: nowIso,
        };
      });

      return NextResponse.json(
        { ok: true, ...result },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    return NextResponse.json(
      { ok: false, error: `Action tidak dikenal: ${action}` },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Gagal memproses database server SIJAGA.',
      },
      { status: 500 }
    );
  }
}
