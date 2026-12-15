'use client';

import React from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { AdminAccount, Employee, PicWaContactsMap } from '@/lib/types';
import {
  inferValidationUnit,
  normalizeValidationUnit,
  resolvePicForValidationUnit,
  VALIDATION_UNITS,
} from '@/lib/validation-units';

interface EmployeeDirectoryViewProps {
  employees: Employee[];
  allFacilities: string[];
  allJadwalGroups: string[];
  allStatuses: string[];
  picWaContacts: PicWaContactsMap;
  adminAccounts: AdminAccount[];
  canEdit: boolean;
  onSaveEmployee: (emp: Employee, isNew: boolean) => void;
  onDeleteEmployee: (empId: string) => void;
}

const EMPTY_FORM: Omit<Employee, 'id' | 'no'> = {
  nama: '',
  tempatTugas: 'Puskesmas Kepulauan Seribu Selatan',
  jabatan: '',
  jadwalJamKerja: 'Manajemen',
  statusKepegawaian: 'PNS',
  nip: '',
  validasiUnitKerja: 'ADMEN',
};

export default function EmployeeDirectoryView({
  employees,
  allFacilities,
  allJadwalGroups,
  allStatuses,
  picWaContacts,
  adminAccounts,
  canEdit,
  onSaveEmployee,
  onDeleteEmployee,
}: EmployeeDirectoryViewProps) {
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editingNo, setEditingNo] = React.useState<number>(0);
  const [form, setForm] = React.useState(EMPTY_FORM);
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(
    null
  );
  const [unitFilter, setUnitFilter] = React.useState<string>('');

  const displayedEmployees = React.useMemo(() => {
    if (!unitFilter) return employees;
    return employees.filter(
      (emp) =>
        normalizeValidationUnit(emp.validasiUnitKerja, emp) === unitFilter
    );
  }, [employees, unitFilter]);

  const unitCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const u of VALIDATION_UNITS) map.set(u, 0);
    for (const emp of employees) {
      const u = normalizeValidationUnit(emp.validasiUnitKerja, emp);
      map.set(u, (map.get(u) || 0) + 1);
    }
    return map;
  }, [employees]);

  const openAdd = () => {
    if (!canEdit) return;
    setEditingId(null);
    setEditingNo(0);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (emp: Employee) => {
    if (!canEdit) return;
    setEditingId(emp.id);
    setEditingNo(emp.no);
    setForm({
      nama: emp.nama,
      tempatTugas: emp.tempatTugas,
      jabatan: emp.jabatan,
      jadwalJamKerja: emp.jadwalJamKerja,
      statusKepegawaian: emp.statusKepegawaian,
      nip: emp.nip,
      validasiUnitKerja: normalizeValidationUnit(emp.validasiUnitKerja, emp),
    });
    setModalOpen(true);
  };

  const handleQuickChangeUnit = (emp: Employee, nextUnit: string) => {
    if (!canEdit) return;
    onSaveEmployee({ ...emp, validasiUnitKerja: nextUnit }, false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !form.nama.trim()) return;
    const isNew = !editingId;
    const emp: Employee = {
      id: editingId || `emp-${Date.now()}`,
      no: editingNo,
      nama: form.nama.trim(),
      tempatTugas: form.tempatTugas.trim(),
      jabatan: form.jabatan.trim() || '-',
      jadwalJamKerja: form.jadwalJamKerja.trim(),
      statusKepegawaian: form.statusKepegawaian.trim(),
      nip: form.nip.trim() || '-',
      validasiUnitKerja: form.validasiUnitKerja || inferValidationUnit(form),
    };
    onSaveEmployee(emp, isNew);
    setModalOpen(false);
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Daftar Master Pegawai (DB Pegawai)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola penempatan tempat tugas, kelompok jadwal, status kepegawaian, dan kolom Validasi Unit Kerja (PIC Cuti).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter Validasi Unit Kerja"
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
          >
            <option value="">Semua Unit Validasi ({employees.length})</option>
            {VALIDATION_UNITS.map((u) => (
              <option key={u} value={u}>
                {u} ({unitCounts.get(u) || 0})
              </option>
            ))}
          </select>

          {canEdit && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Pegawai</span>
            </button>
          )}
        </div>
      </div>

      <div className="sheet-scroll overflow-x-auto max-h-[calc(100vh-280px)]">
        <table className="w-full text-left border-collapse min-w-[1080px]">
          <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
            <tr>
              <th className="px-3 py-2.5 text-center w-12">No</th>
              <th className="px-4 py-2.5">Nama Dengan Gelar</th>
              <th className="px-4 py-2.5">NIP / ID Pegawai</th>
              <th className="px-4 py-2.5">Tempat Tugas</th>
              <th className="px-4 py-2.5">Validasi Unit Kerja (PIC)</th>
              <th className="px-4 py-2.5">Jabatan (KEP MENPAN RB)</th>
              <th className="px-4 py-2.5">Jadwal Jam Kerja</th>
              <th className="px-4 py-2.5">Status</th>
              {canEdit && <th className="px-4 py-2.5 text-right w-24">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {displayedEmployees.map((emp) => {
              const unit = normalizeValidationUnit(emp.validasiUnitKerja, emp);
              const picInfo = resolvePicForValidationUnit(
                unit,
                picWaContacts,
                adminAccounts
              );
              return (
                <tr key={emp.id} className="hover:bg-slate-50/80">
                  <td className="px-3 py-2.5 text-center font-mono tabular-nums text-slate-400">
                    {emp.no}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">
                    {emp.nama}
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">
                    {emp.nip}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">
                    {emp.tempatTugas}
                  </td>
                  <td className="px-4 py-2">
                    {canEdit ? (
                      <div className="space-y-0.5">
                        <select
                          aria-label={`Validasi Unit Kerja ${emp.nama}`}
                          value={unit}
                          onChange={(e) =>
                            handleQuickChangeUnit(emp, e.target.value)
                          }
                          className="h-7 px-2 text-[11px] font-semibold text-teal-900 bg-teal-50/70 border border-teal-200 rounded-md focus:outline-none focus:border-teal-700"
                        >
                          {VALIDATION_UNITS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                        <div className="text-[10px] text-slate-500 truncate max-w-[165px]">
                          PIC: {picInfo.picName}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="font-semibold text-teal-800">{unit}</div>
                        <div className="text-[10.5px] text-slate-500">
                          {picInfo.picName}
                        </div>
                      </div>
                    )}
                  </td>
                  <td
                    className="px-4 py-2.5 text-slate-600 max-w-[200px] truncate"
                    title={emp.jabatan}
                  >
                    {emp.jabatan}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-slate-800 whitespace-nowrap">
                    {emp.jadwalJamKerja}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                    {emp.statusKepegawaian}
                  </td>
                  {canEdit && (
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {confirmDeleteId === emp.id ? (
                        <span className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteEmployee(emp.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 text-[11px] font-medium bg-rose-600 text-white rounded hover:bg-rose-700"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-1 text-[11px] text-slate-500 hover:text-slate-900"
                          >
                            Batal
                          </button>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(emp)}
                            aria-label={`Edit ${emp.nama}`}
                            className="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(emp.id)}
                            aria-label={`Hapus ${emp.nama}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}

            {displayedEmployees.length === 0 && (
              <tr>
                <td
                  colSpan={canEdit ? 9 : 8}
                  className="px-5 py-12 text-center text-slate-500"
                >
                  Tidak ada pegawai yang sesuai dengan filter pencarian.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Employee Modal */}
      {modalOpen && canEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                {editingId ? 'Edit Data Pegawai' : 'Tambah Pegawai Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Nama Dengan Gelar
                </label>
                <input
                  type="text"
                  required
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                  placeholder="Contoh: dr. Nama Lengkap"
                  className="w-full h-9 px-3 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    NIP / ID Pegawai
                  </label>
                  <input
                    type="text"
                    value={form.nip}
                    onChange={(e) => setForm({ ...form, nip: e.target.value })}
                    placeholder="198607192014031004"
                    className="w-full h-9 px-3 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Status Kepegawaian
                  </label>
                  <select
                    value={form.statusKepegawaian}
                    onChange={(e) =>
                      setForm({ ...form, statusKepegawaian: e.target.value })
                    }
                    className="w-full h-9 px-2.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-700"
                  >
                    {allStatuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Tempat Tugas
                  </label>
                  <select
                    value={form.tempatTugas}
                    onChange={(e) => {
                      const nextFac = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        tempatTugas: nextFac,
                        validasiUnitKerja: !editingId
                          ? inferValidationUnit({
                              ...prev,
                              tempatTugas: nextFac,
                            })
                          : prev.validasiUnitKerja,
                      }));
                    }}
                    className="w-full h-9 px-2.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-700"
                  >
                    {allFacilities.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Validasi Unit Kerja (PIC Cuti)
                  </label>
                  <select
                    value={form.validasiUnitKerja}
                    onChange={(e) =>
                      setForm({ ...form, validasiUnitKerja: e.target.value })
                    }
                    className="w-full h-9 px-2.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-700"
                  >
                    {VALIDATION_UNITS.map((u) => {
                      const pic = resolvePicForValidationUnit(
                        u,
                        picWaContacts,
                        adminAccounts
                      );
                      return (
                        <option key={u} value={u}>
                          {u} — {pic.picName}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Kelompok Jadwal Jam Kerja
                  </label>
                  <select
                    value={form.jadwalJamKerja}
                    onChange={(e) =>
                      setForm({ ...form, jadwalJamKerja: e.target.value })
                    }
                    className="w-full h-9 px-2.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-700"
                  >
                    {allJadwalGroups.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Jabatan (KEP MENPAN RB)
                  </label>
                  <input
                    type="text"
                    value={form.jabatan}
                    onChange={(e) =>
                      setForm({ ...form, jabatan: e.target.value })
                    }
                    placeholder="Contoh: Perawat Terampil"
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
