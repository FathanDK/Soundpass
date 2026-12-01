import React, { useState, useEffect } from 'react';
import { Concert, ConcertCategory, ConcertStatus } from '../types';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  SlidersHorizontal,
  Save,
  X,
  Calendar,
  MapPin,
  Ticket,
  AlertCircle,
} from 'lucide-react';

interface ConcertManageViewProps {
  refreshKey?: number;
  onOpenCreateModal: () => void;
  onOpenEditModal: (concert: Concert, initialFocus?: 'info' | 'categories') => void;
  onConfirmDelete: (concert: Concert) => void;
  onUpdated?: (title: string, message: string) => void;
}

const STATUS_LABELS: Record<ConcertStatus, { label: string; badgeClass: string }> = {
  ON_SALE: {
    label: 'ON SALE',
    badgeClass: 'bg-emerald-950/70 text-emerald-300 border-emerald-800/70',
  },
  PRESALE: {
    label: 'PRESALE',
    badgeClass: 'bg-blue-950/70 text-blue-300 border-blue-800/70',
  },
  SOLD_OUT: {
    label: 'SOLD OUT',
    badgeClass: 'bg-rose-950/70 text-rose-300 border-rose-800/70',
  },
  UPCOMING: {
    label: 'UPCOMING',
    badgeClass: 'bg-amber-950/70 text-amber-300 border-amber-800/70',
  },
  COMPLETED: {
    label: 'COMPLETED',
    badgeClass: 'bg-slate-800 text-slate-300 border-slate-700',
  },
};

export const ConcertManageView: React.FC<ConcertManageViewProps> = ({
  refreshKey = 0,
  onOpenCreateModal,
  onOpenEditModal,
  onConfirmDelete,
  onUpdated,
}) => {
  const { user, role } = useAuth();
  const [concerts, setConcerts] = useState<Concert[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Inline CAT editing state per concert
  const [editingConcertId, setEditingConcertId] = useState<string | null>(null);
  const [draftCategories, setDraftCategories] = useState<ConcertCategory[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);

  useEffect(() => {
    loadConcerts();
  }, [refreshKey]);

  const loadConcerts = async () => {
    setLoading(true);
    try {
      const data = await api.getConcerts();
      let list: Concert[] = data.concerts || data.events || [];
      if (role === 'PROMOTER' && user) {
        list = list.filter(c => c.promoterId === user.id);
      }
      setConcerts(list);
    } catch (err) {
      console.error('Failed to load concerts:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickStatusChange = async (concert: Concert, nextStatus: ConcertStatus) => {
    setSavingId(concert.id);
    try {
      await api.updateConcert(concert.id, { status: nextStatus });
      setConcerts(prev =>
        prev.map(c => (c.id === concert.id ? { ...c, status: nextStatus } : c))
      );
      onUpdated?.('Status Konser Diperbarui', `"${concert.title}" sekarang berstatus ${nextStatus}.`);
    } catch (err: any) {
      setInlineError(err.message || 'Gagal mengubah status konser.');
    } finally {
      setSavingId(null);
    }
  };

  const startInlineEditCats = (concert: Concert) => {
    setInlineError(null);
    setEditingConcertId(concert.id);
    setDraftCategories((concert.categories || []).map(cat => ({ ...cat })));
  };

  const cancelInlineEditCats = () => {
    setEditingConcertId(null);
    setDraftCategories([]);
    setInlineError(null);
  };

  const updateDraftCat = (index: number, field: keyof ConcertCategory, value: any) => {
    setDraftCategories(prev => {
      const copy = [...prev];
      if (field === 'quota') {
        const nextQuota = Math.max(0, Number(value) || 0);
        const prevQuota = Number(copy[index].quota) || 0;
        const prevAvail = copy[index].availableSeats !== undefined ? Number(copy[index].availableSeats) : prevQuota;
        const sold = Math.max(0, prevQuota - prevAvail);
        copy[index] = {
          ...copy[index],
          quota: nextQuota,
          availableSeats: Math.max(0, nextQuota - sold),
        };
      } else {
        copy[index] = { ...copy[index], [field]: value };
      }
      return copy;
    });
  };

  const addDraftCat = (concertId: string) => {
    const newCat: ConcertCategory = {
      id: `${concertId}-cat-${Date.now()}`,
      name: `CAT ${draftCategories.length + 1}`,
      tier: 'TRIBUNE',
      price: 1000000,
      color: '#2563EB',
      type: 'SEATED',
      quota: 300,
      availableSeats: 300,
      gate: `Gate ${draftCategories.length + 1}`,
      benefits: ['Tiket Resmi Konser'],
      rowPrefix: 'F,G,H',
      seatsPerRow: 20,
    };
    setDraftCategories(prev => [...prev, newCat]);
  };

  const removeDraftCat = (index: number) => {
    if (draftCategories.length <= 1) return;
    setDraftCategories(prev => prev.filter((_, i) => i !== index));
  };

  const saveInlineCats = async (concert: Concert) => {
    if (draftCategories.some(c => !c.name.trim())) {
      setInlineError('Nama setiap kategori (CAT) tidak boleh kosong.');
      return;
    }

    setSavingId(concert.id);
    setInlineError(null);
    try {
      const sanitized = draftCategories.map(cat => ({
        ...cat,
        name: cat.name.trim(),
        price: Math.max(0, Number(cat.price) || 0),
        quota: Math.max(0, Number(cat.quota) || 0),
        availableSeats: Math.max(0, Number(cat.availableSeats ?? cat.quota) || 0),
      }));

      const res = await api.updateConcert(concert.id, { categories: sanitized });
      const updatedConcert: Concert = res.concert || {
        ...concert,
        categories: sanitized,
        totalQuota: sanitized.reduce((acc, c) => acc + c.quota, 0),
      };

      setConcerts(prev => prev.map(c => (c.id === concert.id ? updatedConcert : c)));
      setEditingConcertId(null);
      setDraftCategories([]);
      onUpdated?.(
        'CAT & Harga Disimpan',
        `Kategori dan harga tiket "${concert.title}" telah diperbarui ke Supabase.`
      );
    } catch (err: any) {
      setInlineError(err.message || 'Gagal menyimpan perubahan CAT dan harga.');
    } finally {
      setSavingId(null);
    }
  };

  const filteredConcerts = concerts.filter(c => {
    const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.artist.toLowerCase().includes(q) ||
      c.venue.toLowerCase().includes(q) ||
      c.city.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-200 text-slate-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Kelola Konser, CAT & Harga
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Ubah kategori tiket (CAT), harga, kuota, gate, jadwal, poster, dan status penjualan konser secara langsung.
          </p>
        </div>

        <button
          onClick={onOpenCreateModal}
          className="flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-600/30 transition active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Konser Baru</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Cari judul konser, artis, venue, atau kota..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-700 bg-slate-950 text-white placeholder-slate-500 text-xs sm:text-sm focus:outline-hidden focus:border-blue-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-700 bg-slate-950 text-white text-xs sm:text-sm font-semibold focus:outline-hidden focus:border-blue-500"
        >
          <option value="ALL" className="bg-slate-900 text-white">Semua Status</option>
          <option value="ON_SALE" className="bg-slate-900 text-white">ON_SALE</option>
          <option value="PRESALE" className="bg-slate-900 text-white">PRESALE</option>
          <option value="SOLD_OUT" className="bg-slate-900 text-white">SOLD_OUT</option>
          <option value="UPCOMING" className="bg-slate-900 text-white">UPCOMING</option>
          <option value="COMPLETED" className="bg-slate-900 text-white">COMPLETED</option>
        </select>
      </div>

      {inlineError && (
        <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-800/60 text-rose-300 text-xs flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
          <span>{inlineError}</span>
        </div>
      )}

      {/* Concert List */}
      {loading ? (
        <div className="p-12 rounded-2xl bg-slate-900/70 border border-slate-800 text-center space-y-3">
          <div className="w-7 h-7 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-400 font-mono">Memuat daftar konser...</p>
        </div>
      ) : filteredConcerts.length === 0 ? (
        <div className="p-12 rounded-2xl bg-slate-900/70 border border-slate-800 text-center space-y-3">
          <Ticket className="w-10 h-10 text-slate-500 mx-auto" />
          <p className="text-sm font-bold text-white">Belum ada konser yang sesuai</p>
          <p className="text-xs text-slate-400">
            Klik tombol "Buat Konser Baru" untuk menambahkan jadwal konser dan daftar kategori tiket.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredConcerts.map(concert => {
            const isInlineEditing = editingConcertId === concert.id;
            const statusInfo = STATUS_LABELS[concert.status] || STATUS_LABELS.ON_SALE;
            const totalQuota = (concert.categories || []).reduce((acc, c) => acc + (Number(c.quota) || 0), 0);

            return (
              <div
                key={concert.id}
                className="rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg overflow-hidden"
              >
                {/* Concert Top Summary Bar */}
                <div className="p-4 sm:p-5 border-b border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start space-x-4 min-w-0">
                    <img
                      src={concert.posterUrl}
                      alt={concert.title}
                      referrerPolicy="no-referrer"
                      className="w-16 h-20 sm:w-20 sm:h-24 rounded-xl object-cover border border-slate-700 flex-shrink-0 bg-slate-950"
                    />
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
                          {concert.artist}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${statusInfo.badgeClass}`}>
                          {statusInfo.label}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[10px] font-semibold text-slate-300">
                          {concert.genre}
                        </span>
                      </div>

                      <h2 className="text-base sm:text-lg font-bold text-white truncate">
                        {concert.title}
                      </h2>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                        <span className="inline-flex items-center space-x-1">
                          <Calendar className="w-3.5 h-3.5 text-blue-400" />
                          <span>{concert.date} ({concert.showTime} WIB)</span>
                        </span>
                        <span className="inline-flex items-center space-x-1">
                          <MapPin className="w-3.5 h-3.5 text-rose-400" />
                          <span>{concert.venue}, {concert.city}</span>
                        </span>
                        <span className="inline-flex items-center space-x-1 font-mono text-slate-300">
                          <Ticket className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Terjual {concert.totalSold || 0} / {totalQuota.toLocaleString('id-ID')} tiket</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                    <select
                      value={concert.status}
                      disabled={savingId === concert.id}
                      onChange={e => handleQuickStatusChange(concert, e.target.value as ConcertStatus)}
                      className="px-2.5 py-2 rounded-xl border border-slate-700 bg-slate-950 text-white text-xs font-semibold focus:outline-hidden focus:border-blue-500"
                      title="Ubah Status Penjualan"
                    >
                      <option value="ON_SALE" className="bg-slate-900 text-white">ON_SALE</option>
                      <option value="PRESALE" className="bg-slate-900 text-white">PRESALE</option>
                      <option value="SOLD_OUT" className="bg-slate-900 text-white">SOLD_OUT</option>
                      <option value="UPCOMING" className="bg-slate-900 text-white">UPCOMING</option>
                      <option value="COMPLETED" className="bg-slate-900 text-white">COMPLETED</option>
                    </select>

                    {!isInlineEditing && (
                      <button
                        type="button"
                        onClick={() => startInlineEditCats(concert)}
                        className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-300 text-xs font-semibold transition"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>Ubah CAT & Harga</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenEditModal(concert, 'info')}
                      className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit Lengkap</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onConfirmDelete(concert)}
                      className="p-2 rounded-xl bg-rose-950/50 hover:bg-rose-900/60 border border-rose-800/60 text-rose-300 transition"
                      title="Hapus Konser"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Categories & Pricing Table / Inline Editor */}
                <div className="p-4 sm:p-5 bg-slate-950/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Daftar Kategori Tiket & Harga ({isInlineEditing ? draftCategories.length : (concert.categories || []).length} CAT)
                    </span>

                    {isInlineEditing ? (
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => addDraftCat(concert.id)}
                          className="flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold transition"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Tambah CAT</span>
                        </button>
                        <button
                          type="button"
                          onClick={cancelInlineEditCats}
                          disabled={savingId === concert.id}
                          className="flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold transition"
                        >
                          <X className="w-3 h-3" />
                          <span>Batal</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => saveInlineCats(concert)}
                          disabled={savingId === concert.id}
                          className="flex items-center space-x-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition shadow-sm"
                        >
                          <Save className="w-3 h-3" />
                          <span>{savingId === concert.id ? 'Menyimpan...' : 'Simpan Perubahan CAT'}</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenEditModal(concert, 'categories')}
                        className="text-[11px] text-blue-400 hover:text-blue-300 font-semibold"
                      >
                        Edit Kursi & Benefit di Form →
                      </button>
                    )}
                  </div>

                  {isInlineEditing ? (
                    <div className="space-y-2.5">
                      {draftCategories.map((cat, idx) => (
                        <div
                          key={cat.id || idx}
                          className="p-3 rounded-xl bg-slate-900 border border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                        >
                          <div className="sm:col-span-3">
                            <label className="block text-[10px] font-semibold text-slate-400 mb-1">Nama CAT</label>
                            <input
                              type="text"
                              value={cat.name}
                              onChange={e => updateDraftCat(idx, 'name', e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-white text-xs focus:outline-hidden focus:border-blue-500"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-400 mb-1">Tier</label>
                            <select
                              value={cat.tier || 'TRIBUNE'}
                              onChange={e => updateDraftCat(idx, 'tier', e.target.value)}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-white text-xs font-semibold focus:outline-hidden focus:border-blue-500"
                            >
                              <option value="VVIP" className="bg-slate-900 text-white">VVIP</option>
                              <option value="VIP" className="bg-slate-900 text-white">VIP</option>
                              <option value="FESTIVAL" className="bg-slate-900 text-white">FESTIVAL</option>
                              <option value="TRIBUNE" className="bg-slate-900 text-white">TRIBUNE</option>
                            </select>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-400 mb-1">Harga (Rp)</label>
                            <input
                              type="number"
                              min={0}
                              value={cat.price}
                              onChange={e => updateDraftCat(idx, 'price', Number(e.target.value))}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-white font-mono text-xs focus:outline-hidden focus:border-blue-500"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-400 mb-1">Kuota</label>
                            <input
                              type="number"
                              min={0}
                              value={cat.quota}
                              onChange={e => updateDraftCat(idx, 'quota', Number(e.target.value))}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-white font-mono text-xs focus:outline-hidden focus:border-blue-500"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-400 mb-1">Gate</label>
                            <input
                              type="text"
                              value={cat.gate}
                              onChange={e => updateDraftCat(idx, 'gate', e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-white text-xs focus:outline-hidden focus:border-blue-500"
                            />
                          </div>

                          <div className="sm:col-span-1 flex items-center justify-between gap-1.5">
                            <input
                              type="color"
                              value={cat.color || '#2563EB'}
                              onChange={e => updateDraftCat(idx, 'color', e.target.value)}
                              className="w-8 h-8 p-0.5 rounded-lg border border-slate-700 bg-slate-950 cursor-pointer"
                              title="Warna Kategori"
                            />
                            {draftCategories.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeDraftCat(idx)}
                                className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/20 transition"
                                title="Hapus CAT"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] font-bold">
                            <th className="py-2 pr-3">Kategori (CAT)</th>
                            <th className="py-2 px-3">Tier & Tipe</th>
                            <th className="py-2 px-3">Gate</th>
                            <th className="py-2 px-3">Kuota / Sisa</th>
                            <th className="py-2 pl-3 text-right">Harga Tiket</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {(concert.categories || []).map(cat => (
                            <tr key={cat.id} className="hover:bg-slate-900/50 transition">
                              <td className="py-2.5 pr-3">
                                <div className="flex items-center space-x-2">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                                    style={{ backgroundColor: cat.color || '#2563EB' }}
                                  />
                                  <span className="font-semibold text-white">{cat.name}</span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-slate-300">
                                <span className="font-mono font-bold text-[11px] text-blue-300">{cat.tier}</span>
                                <span className="text-slate-500 mx-1">·</span>
                                <span className="text-[11px]">{cat.type}</span>
                              </td>
                              <td className="py-2.5 px-3 text-slate-300">{cat.gate}</td>
                              <td className="py-2.5 px-3 font-mono text-slate-300">
                                {Number(cat.availableSeats ?? cat.quota).toLocaleString('id-ID')} / {Number(cat.quota).toLocaleString('id-ID')}
                              </td>
                              <td className="py-2.5 pl-3 text-right font-mono font-bold text-amber-300 whitespace-nowrap">
                                Rp {Number(cat.price || 0).toLocaleString('id-ID')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
