import React, { useState, useEffect } from 'react';
import { TicketOrder } from '../types';
import { api } from '../services/api';
import { ETicketCard } from '../components/ETicketCard';
import { Ticket, Search, Music2, Plus } from 'lucide-react';

interface MyTicketsViewProps {
  onNavigateToCatalog: () => void;
}

export const StudentTicketsView: React.FC<MyTicketsViewProps> = ({
  onNavigateToCatalog,
}) => {
  const [orders, setOrders] = useState<TicketOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    loadTickets();
  }, [search]);

  const loadTickets = async () => {
    setLoading(true);
    try {
      const res = await api.getTicketOrders({
        search: search.trim() ? search : undefined,
      });
      setOrders(res.orders || res.registrations || []);
    } catch (err) {
      console.error('Failed to load tickets:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200 text-slate-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Tiket Konser Saya
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Daftar tiket konser resmi yang telah Anda beli. Tunjukkan QR Code di gate masuk pada hari konser.
          </p>
        </div>

        <button
          onClick={onNavigateToCatalog}
          className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm shadow-md transition active:scale-95 w-fit"
        >
          <Plus className="w-4 h-4" />
          <span>Beli Tiket Konser</span>
        </button>
      </div>

      {/* Search Filter */}
      <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 shadow-lg">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Cari kode tiket, artis, atau nama konser..."
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-lg border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500"
          />
        </div>
      </div>

      {/* Tickets List */}
      {loading ? (
        <div className="p-16 text-center text-sm text-slate-400 space-y-2 bg-slate-900/80 rounded-2xl border border-slate-800 shadow-lg">
          <div className="w-7 h-7 mx-auto border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p>Memuat tiket konser digital Anda...</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="p-16 text-center rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4 max-w-lg mx-auto shadow-lg">
          <div className="w-14 h-14 mx-auto rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center border border-blue-500/20">
            <Music2 className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white">Belum Ada Tiket Konser</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Anda belum memiliki tiket konser aktif. Jelajahi katalog konser musik dan pilih nomor tempat duduk favorit Anda!
            </p>
          </div>
          <button
            onClick={onNavigateToCatalog}
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm shadow-md transition active:scale-95"
          >
            Lihat Jadwal Konser
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {orders.map(order => (
            <ETicketCard key={order.id} order={order} />
          ))}
        </div>
      )}
    </div>
  );
};
