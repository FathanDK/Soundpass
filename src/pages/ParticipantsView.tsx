import React, { useState, useEffect } from 'react';
import { TicketOrder, Concert } from '../types';
import { api } from '../services/api';
import { ConfirmationModal } from '../components/ConfirmationModal';
import {
  Search,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  QrCode,
  Users,
  AlertTriangle,
  X,
} from 'lucide-react';

interface ParticipantsViewProps {
  onOpenScanner: () => void;
}

export const ParticipantsView: React.FC<ParticipantsViewProps> = ({
  onOpenScanner,
}) => {
  const [orders, setOrders] = useState<TicketOrder[]>([]);
  const [concerts, setConcerts] = useState<Concert[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedConcertId, setSelectedConcertId] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // Manual Check-in Modal
  const [orderForManualCheckIn, setOrderForManualCheckIn] = useState<TicketOrder | null>(null);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    loadConcerts();
  }, []);

  useEffect(() => {
    loadOrders();
  }, [search, selectedConcertId, selectedStatus]);

  const loadConcerts = async () => {
    try {
      const res = await api.getConcerts();
      setConcerts(res.concerts || res.events || []);
    } catch {}
  };

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await api.getTicketOrders({
        concertId: selectedConcertId !== 'all' ? selectedConcertId : undefined,
        status: selectedStatus !== 'all' ? selectedStatus : undefined,
        search: search.trim() ? search : undefined,
      });
      setOrders(res.orders || res.registrations || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const executeManualCheckIn = async () => {
    if (!orderForManualCheckIn) return;
    setIsCheckingIn(true);
    try {
      await api.manualGateCheckIn({ orderId: orderForManualCheckIn.id });
      setNotification({
        type: 'success',
        text: `Check-in gate berhasil diverifikasi untuk ${orderForManualCheckIn.buyerName} (${orderForManualCheckIn.ticketCode}).`,
      });
      setOrderForManualCheckIn(null);
      await loadOrders();
    } catch (err: any) {
      setNotification({
        type: 'error',
        text: err.message || 'Gagal verifikasi check-in gate.',
      });
      setOrderForManualCheckIn(null);
    } finally {
      setIsCheckingIn(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      await api.exportAttendees(selectedConcertId !== 'all' ? selectedConcertId : undefined);
      setNotification({
        type: 'success',
        text: 'Data penonton konser (.xlsx) berhasil diunduh.',
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        text: err.message || 'Gagal mengekspor laporan penonton.',
      });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200 text-slate-100">
      {/* Action Notification */}
      {notification && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-950/60 border border-emerald-800/60 text-emerald-300'
              : 'bg-rose-950/60 border border-rose-800/60 text-rose-300'
          }`}
        >
          <div className="flex items-center space-x-2 text-xs sm:text-sm">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            )}
            <span className="font-semibold">{notification.text}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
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
            Daftar Penonton & Tiket
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Daftar seluruh pembeli tiket resmi, nomor identitas (NIK), kategori CAT, nomor kursi, dan status gate entry.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={handleExportExcel}
            className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-semibold text-xs sm:text-sm shadow-md transition"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <span>Unduh Excel</span>
          </button>

          <button
            onClick={onOpenScanner}
            className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm shadow-md transition active:scale-95"
          >
            <QrCode className="w-4 h-4" />
            <span>Scan Gate QR</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 shadow-lg flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Cari nama penonton, kode tiket, NIK, atau nomor pesanan..."
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-lg border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500"
          />
        </div>

        <select
          value={selectedConcertId}
          onChange={e => setSelectedConcertId(e.target.value)}
          className="px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-700 bg-slate-950/70 text-white font-semibold focus:outline-hidden focus:border-blue-500"
        >
          <option value="all">Semua Konser</option>
          {concerts.map(c => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>

      {/* Table Container */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Penonton / NIK</th>
                <th className="py-3 px-4">Konser & Kategori</th>
                <th className="py-3 px-4">Kursi / Posisi</th>
                <th className="py-3 px-4">Kode Tiket</th>
                <th className="py-3 px-4">Gate Check-in</th>
                <th className="py-3 px-4 text-right">Aksi Gate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 mx-auto border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-2" />
                    Memuat daftar penonton...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Tidak ada data penonton yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                orders.map(order => (
                  <tr key={order.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4">
                      <div>
                        <strong className="text-white block font-bold">{order.buyerName}</strong>
                        <span className="text-[11px] text-slate-400 font-mono">NIK: {order.buyerNik || '-'}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div>
                        <span className="font-semibold text-slate-200 line-clamp-1">{order.concertTitle}</span>
                        <span className="text-[11px] text-blue-400 font-medium block">{order.catName}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono font-bold text-slate-200 text-xs">
                      {order.seatInfo}
                    </td>

                    <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                      {order.ticketCode}
                    </td>

                    <td className="py-3.5 px-4">
                      {order.isCheckedIn ? (
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                          <CheckCircle2 className="w-3 h-3 text-slate-400" />
                          <span>Sudah Masuk</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950/60 text-emerald-300 border border-emerald-800/60">
                          <Clock className="w-3 h-3 text-emerald-400" />
                          <span>Belum Scan</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      {!order.isCheckedIn ? (
                        <button
                          onClick={() => setOrderForManualCheckIn(order)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-xs transition active:scale-95"
                        >
                          Manual Masuk
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400 font-mono">
                          {order.checkedInAt ? new Date(order.checkedInAt).toLocaleTimeString('id-ID') : 'Checked'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Modal for Manual Check-In */}
      <ConfirmationModal
        isOpen={Boolean(orderForManualCheckIn)}
        title="Konfirmasi Check-In Manual Gate"
        message={`Apakah Anda ingin memverifikasi check-in manual untuk penonton "${orderForManualCheckIn?.buyerName}" (${orderForManualCheckIn?.ticketCode}) pada pintu ${orderForManualCheckIn?.gate}?`}
        confirmText="Verifikasi Masuk"
        cancelText="Batal"
        isLoading={isCheckingIn}
        onConfirm={executeManualCheckIn}
        onClose={() => setOrderForManualCheckIn(null)}
      />
    </div>
  );
};
