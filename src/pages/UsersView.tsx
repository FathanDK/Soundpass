import React, { useState, useEffect } from 'react';
import {
  UserPlus,
  Shield,
  Users,
  Ticket,
  Search,
  Edit2,
  Trash2,
  X,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../services/api';
import { User, UserRole } from '../types';
import { useAuth } from '../context/AuthContext';
import { ConfirmationModal } from '../components/ConfirmationModal';

export const UsersView: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  // Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'BUYER' as UserRole,
    nik: '',
    phone: '',
    isActive: true,
  });
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Delete Confirmation Modal
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Feedback Notification Banner
  const [actionAlert, setActionAlert] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    loadUsers();
  }, [search, roleFilter]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await api.getUsers({
        role: roleFilter !== 'all' ? roleFilter : undefined,
        search: search.trim() ? search : undefined,
      });
      setUsers(res.users);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingUser(null);
    setFormData({
      name: '',
      email: '',
      password: 'password123',
      role: 'BUYER',
      nik: '',
      phone: '',
      isActive: true,
    });
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user: User) => {
    setEditingUser(user);
    setFormData({
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
      nik: user.nik || '',
      phone: user.phone || '',
      isActive: user.isActive,
    });
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleConfirmDelete = (u: User) => {
    if (currentUser?.id === u.id) {
      setActionAlert({
        type: 'error',
        text: 'Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif digunakan.',
      });
      return;
    }
    setUserToDelete(u);
  };

  const executeDeleteUser = async () => {
    if (!userToDelete) return;
    setIsDeleting(true);
    try {
      const res = await api.deleteUser(userToDelete.id);
      setActionAlert({
        type: 'success',
        text: res.message || `Pengguna "${userToDelete.name}" berhasil dihapus.`,
      });
      setUserToDelete(null);
      await loadUsers();
    } catch (err: any) {
      setActionAlert({
        type: 'error',
        text: err.message || 'Gagal menghapus pengguna.',
      });
      setUserToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalLoading(true);
    setModalError(null);

    try {
      if (editingUser) {
        await api.updateUser(editingUser.id, formData);
        setActionAlert({
          type: 'success',
          text: `Data pengguna "${formData.name}" berhasil diperbarui.`,
        });
      } else {
        await api.createUser(formData);
        setActionAlert({
          type: 'success',
          text: `Pengguna baru "${formData.name}" berhasil ditambahkan.`,
        });
      }
      setIsModalOpen(false);
      await loadUsers();
    } catch (err: any) {
      setModalError(err.message || 'Gagal menyimpan pengguna.');
    } finally {
      setModalLoading(false);
    }
  };

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'ADMIN':
        return (
          <span className="inline-flex items-center space-x-1 text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
            <Shield className="w-3 h-3" />
            <span>ADMIN</span>
          </span>
        );
      case 'PROMOTER':
        return (
          <span className="inline-flex items-center space-x-1 text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-950/70 text-indigo-300 border border-indigo-800/60">
            <Users className="w-3 h-3" />
            <span>PROMOTOR</span>
          </span>
        );
      case 'BUYER':
      default:
        return (
          <span className="inline-flex items-center space-x-1 text-[10px] font-bold px-2 py-0.5 rounded bg-blue-950/70 text-blue-300 border border-blue-800/60">
            <Ticket className="w-3 h-3" />
            <span>PEMBELI</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200 text-slate-100">
      {/* Action Notification */}
      {actionAlert && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between transition-all ${
            actionAlert.type === 'success'
              ? 'bg-emerald-950/60 border border-emerald-800/60 text-emerald-300'
              : 'bg-rose-950/60 border border-rose-800/60 text-rose-300'
          }`}
        >
          <div className="flex items-center space-x-2 text-xs sm:text-sm">
            {actionAlert.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            )}
            <span className="font-semibold">{actionAlert.text}</span>
          </div>
          <button
            onClick={() => setActionAlert(null)}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Kelola Pengguna Platform
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Manajemen akun pembeli tiket, promotor konser, dan administrator SoundPass.
          </p>
        </div>

        <button
          onClick={handleOpenCreate}
          className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm shadow-md transition active:scale-95 w-fit"
        >
          <UserPlus className="w-4 h-4" />
          <span>Tambah Pengguna</span>
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 shadow-lg flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Cari nama, email, NIK, atau nomor telepon..."
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-lg border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500"
          />
        </div>

        <select
          value={roleFilter}
          onChange={e => setRoleFilter(e.target.value)}
          className="px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-700 bg-slate-950/70 text-white font-semibold focus:outline-hidden focus:border-blue-500"
        >
          <option value="all">Semua Role</option>
          <option value="BUYER">Pembeli (BUYER)</option>
          <option value="PROMOTER">Promotor (PROMOTER)</option>
          <option value="ADMIN">Master Admin (ADMIN)</option>
        </select>
      </div>

      {/* Table Container */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Pengguna</th>
                <th className="py-3 px-4">Role Akun</th>
                <th className="py-3 px-4">NIK / Kontak</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 mx-auto border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-2" />
                    Memuat data pengguna...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    Tidak ada pengguna yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                users.map(u => {
                  const isCurrent = currentUser?.id === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-3">
                          <img
                            src={u.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(u.name)}`}
                            alt={u.name}
                            className="w-8 h-8 rounded-full object-cover border border-slate-700"
                          />
                          <div>
                            <div className="flex items-center space-x-1.5">
                              <span className="font-bold text-white">{u.name}</span>
                              {isCurrent && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-blue-900/50 text-blue-300 border border-blue-700/60">
                                  Anda
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400">{u.email}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">{getRoleBadge(u.role)}</td>

                      <td className="py-3.5 px-4 text-xs font-mono text-slate-300">
                        <div>NIK: {u.nik || '-'}</div>
                        <div className="text-[11px] text-slate-400 font-sans">{u.phone || '-'}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            u.isActive
                              ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/60'
                              : 'bg-rose-950/60 text-rose-300 border border-rose-800/60'
                          }`}
                        >
                          {u.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => handleOpenEdit(u)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                            title="Edit Pengguna"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => handleConfirmDelete(u)}
                            disabled={isCurrent}
                            className={`p-1.5 rounded-lg transition ${
                              isCurrent
                                ? 'text-slate-600 cursor-not-allowed'
                                : 'text-rose-400 hover:bg-rose-950/40'
                            }`}
                            title={isCurrent ? 'Tidak dapat menghapus akun sendiri' : 'Hapus Pengguna'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit User Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-in fade-in duration-150">
          <div className="relative w-full max-w-md bg-[#0d1017] rounded-2xl border border-slate-800 shadow-2xl p-6 text-white max-h-[92vh] overflow-y-auto">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 p-2 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-lg font-bold text-white mb-1">
              {editingUser ? 'Edit Pengguna' : 'Tambah Pengguna Baru'}
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Konfigurasi hak akses dan data identitas pengguna.
            </p>

            {modalError && (
              <div className="p-3 mb-4 rounded-xl bg-rose-950/60 border border-rose-800/60 text-rose-300 text-xs">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSubmitModal} className="space-y-3.5 text-xs sm:text-sm">
              <div>
                <label className="block font-semibold text-slate-300 mb-1 text-xs">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1 text-xs">Email</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={e => setFormData({ ...formData, email: e.target.value })}
                  placeholder="budi@example.com"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1 text-xs">
                  Kata Sandi {editingUser && '(Kosongkan jika tidak ingin diubah)'}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  value={formData.password}
                  onChange={e => setFormData({ ...formData, password: e.target.value })}
                  placeholder={editingUser ? '••••••••' : 'Minimal 6 karakter'}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1 text-xs">Role Hak Akses</label>
                  <select
                    value={formData.role}
                    onChange={e => setFormData({ ...formData, role: e.target.value as UserRole })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-950/70 text-white font-semibold focus:outline-hidden focus:border-blue-500 text-xs"
                  >
                    <option value="BUYER">Pembeli (BUYER)</option>
                    <option value="PROMOTER">Promotor (PROMOTER)</option>
                    <option value="ADMIN">Master Admin (ADMIN)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1 text-xs">Nomor NIK KTP</label>
                  <input
                    type="text"
                    value={formData.nik}
                    onChange={e => setFormData({ ...formData, nik: e.target.value })}
                    placeholder="3174..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1 text-xs">Nomor HP / WhatsApp</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={e => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="081234567890"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 text-xs"
                />
              </div>

              <div className="pt-1 flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="isActiveToggle"
                  checked={formData.isActive}
                  onChange={e => setFormData({ ...formData, isActive: e.target.checked })}
                  className="rounded border-slate-700 bg-slate-950 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="isActiveToggle" className="text-xs font-semibold text-slate-300 cursor-pointer">
                  Akun Aktif (Dapat Login)
                </label>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs font-semibold transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition active:scale-95"
                >
                  {modalLoading ? 'Menyimpan...' : 'Simpan Pengguna'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(userToDelete)}
        title="Konfirmasi Hapus Pengguna"
        message={`Apakah Anda yakin ingin menghapus akun "${userToDelete?.name}" (${userToDelete?.email})? Seluruh riwayat tiket dan log terkait akan ikut dibersihkan.`}
        confirmText="Hapus Pengguna"
        cancelText="Batal"
        isDestructive={true}
        isLoading={isDeleting}
        onConfirm={executeDeleteUser}
        onClose={() => setUserToDelete(null)}
      />
    </div>
  );
};
