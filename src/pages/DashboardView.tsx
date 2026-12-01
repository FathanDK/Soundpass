import React, { useState, useEffect } from 'react';
import { DashboardStats } from '../types';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  DollarSign,
  Ticket,
  Music2,
  QrCode,
  Users,
  FileSpreadsheet,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';

interface DashboardViewProps {
  onNavigate: (tab: any) => void;
  onOpenScanner: () => void;
  onOpenCreateConcert: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onOpenScanner,
  onOpenCreateConcert,
}) => {
  const { user, role } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    setLoading(true);
    try {
      const data = await api.getDashboardStats();
      setStats(data);
    } catch (err) {
      console.error('Failed to load dashboard stats:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200 text-slate-100">
      {/* Top Banner Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Ringkasan Penjualan & Gate Konser
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Selamat datang, <strong className="text-white">{user?.name}</strong> ({role})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onOpenScanner}
            className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm shadow-md transition active:scale-95"
          >
            <QrCode className="w-4 h-4" />
            <span>Scan Gate Masuk</span>
          </button>

          {(role === 'ADMIN' || role === 'PROMOTER') && (
            <>
              <button
                onClick={() => onNavigate('concerts_manage')}
                className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-semibold text-xs sm:text-sm shadow-md transition active:scale-95"
              >
                <SlidersHorizontal className="w-4 h-4 text-blue-400" />
                <span>Kelola Konser & CAT</span>
              </button>

              <button
                onClick={onOpenCreateConcert}
                className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm shadow-md transition active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Buat Konser Baru</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPI METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Gross Revenue */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Pendapatan Bruto</span>
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-bold text-white font-mono">
              Rp {stats ? stats.totalRevenue.toLocaleString('id-ID') : '...'}
            </p>
            <span className="text-[11px] text-emerald-400 font-semibold">
              Terverifikasi Lunas
            </span>
          </div>
        </div>

        {/* Tickets Sold */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Tiket Terjual</span>
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Ticket className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-bold text-white font-mono">
              {stats ? stats.totalTicketsSold.toLocaleString('id-ID') : '...'} <span className="text-sm font-normal text-slate-400">tiket</span>
            </p>
            <span className="text-[11px] text-slate-400">
              E-Ticket resmi diterbitkan
            </span>
          </div>
        </div>

        {/* Active Concerts */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Konser Aktif (On-Sale)</span>
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Music2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-bold text-white font-mono">
              {stats ? stats.activeConcertsCount : '...'} <span className="text-sm font-normal text-slate-400">show tour</span>
            </p>
            <span className="text-[11px] text-slate-400">
              Dalam masa penjualan tiket
            </span>
          </div>
        </div>

        {/* Gate Check-ins */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Gate Turnstile Masuk</span>
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <QrCode className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-bold text-white font-mono">
              {stats ? stats.totalCheckInsCount : '...'} <span className="text-sm font-normal text-slate-400">penonton</span>
            </p>
            <span className="text-[11px] text-emerald-400 font-semibold">
              Sudah presensi di lokasi
            </span>
          </div>
        </div>
      </div>

      {/* DETAILED TABLES & CHARTS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales by Concert Table */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-base text-white">
                Penjualan Tiket per Konser
              </h3>
              <p className="text-xs text-slate-400">
                Monitoring kuota tempat duduk dan pendapatan
              </p>
            </div>

            <button
              onClick={() => onNavigate('export')}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700 text-xs font-semibold transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span>Export Excel</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] font-bold">
                  <th className="py-2.5 px-2">Konser & Artis</th>
                  <th className="py-2.5 px-2">Tanggal</th>
                  <th className="py-2.5 px-2">Terjual / Kuota</th>
                  <th className="py-2.5 px-2 text-right">Pendapatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {stats?.salesByConcert?.map((c, idx) => {
                  const percent = c.quota > 0 ? Math.round((c.soldCount / c.quota) * 100) : 0;
                  return (
                    <tr key={idx} className="hover:bg-slate-800/40 transition">
                      <td className="py-3 px-2">
                        <strong className="text-white block font-bold">{c.concertTitle}</strong>
                        <span className="text-[11px] text-slate-400">{c.artist}</span>
                      </td>
                      <td className="py-3 px-2 text-xs text-slate-400 whitespace-nowrap font-mono">
                        {c.date}
                      </td>
                      <td className="py-3 px-2">
                        <div className="space-y-1">
                          <span className="text-xs font-mono font-bold text-slate-200">
                            {c.soldCount} / {c.quota} ({percent}%)
                          </span>
                          <div className="w-24 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-blue-600 rounded-full"
                              style={{ width: `${Math.min(100, percent)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-2 text-right font-mono font-bold text-white whitespace-nowrap">
                        Rp {c.revenue.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Genre Breakdown List */}
        <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg space-y-4">
          <div>
            <h3 className="font-bold text-base text-white">
              Kategori Genre Musik
            </h3>
            <p className="text-xs text-slate-400">
              Distribusi penjualan berdasarkan genre
            </p>
          </div>

          <div className="space-y-3">
            {stats?.genreBreakdown?.map(item => (
              <div
                key={item.genre}
                className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between"
              >
                <div>
                  <span className="font-bold text-xs sm:text-sm text-white block">
                    {item.genre}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {item.count} tiket terjual
                  </span>
                </div>
                <span className="font-mono font-bold text-xs sm:text-sm text-white">
                  Rp {item.revenue.toLocaleString('id-ID')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
