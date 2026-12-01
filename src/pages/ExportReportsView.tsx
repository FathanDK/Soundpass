import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  Download,
  Users,
  CheckCircle2,
  Check,
  Music2,
} from 'lucide-react';
import { api } from '../services/api';
import { Concert } from '../types';

export const ExportReportsView: React.FC = () => {
  const [concerts, setConcerts] = useState<Concert[]>([]);
  const [selectedConcertId, setSelectedConcertId] = useState<string>('all');
  const [downloading, setDownloading] = useState<string | null>(null);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  useEffect(() => {
    api.getConcerts().then(res => setConcerts(res.concerts || res.events || [])).catch(console.error);
  }, []);

  const handleDownload = async (type: string, fn: () => Promise<void>) => {
    setDownloading(type);
    setDownloadSuccess(null);
    try {
      await fn();
      setDownloadSuccess(type);
      setTimeout(() => setDownloadSuccess(null), 3000);
    } catch (err: any) {
      console.error(err);
    } finally {
      setDownloading(null);
    }
  };

  const reports = [
    {
      id: 'concerts',
      title: 'Laporan Jadwal Konser & Pendapatan Promotor',
      desc: 'Mencakup seluruh daftar konser tour, artis, tanggal show, venue stadion, kuota tiket, tiket terjual, dan total gross revenue dalam Rupiah.',
      icon: Music2,
      action: () => api.exportConcerts(),
    },
    {
      id: 'attendees',
      title: 'Laporan Master Data Penonton & Tiket',
      desc: 'Daftar lengkap pembeli tiket konser resmi, nomor pesanan, NIK, kategori CAT, nomor kursi/queue, status pembayaran, dan kontak.',
      icon: Users,
      action: () => api.exportAttendees(selectedConcertId !== 'all' ? selectedConcertId : undefined),
    },
    {
      id: 'checkins',
      title: 'Audit Log Presensi Gate Masuk Venue',
      desc: 'Riwayat audit pemindaian QR Code di turnstile gate detik per detik, status validitas tiket, nama petugas gate, dan anti-fraud log.',
      icon: CheckCircle2,
      action: () => api.exportGateLogs(selectedConcertId !== 'all' ? selectedConcertId : undefined),
    },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-200 text-slate-100">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          Export Laporan & Rekapitulasi Tiket
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
          Unduh laporan resmi format Microsoft Excel spreadsheet untuk keperluan audit promotor, pajak hiburan daerah, dan gate crew.
        </p>
      </div>

      {/* Filter event target */}
      <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="font-bold text-sm text-white">Filter Show Konser Spesifik</h3>
          <p className="text-xs text-slate-400">
            Pilih konser tertentu jika hanya ingin mengunduh daftar penonton atau log gate untuk satu konser.
          </p>
        </div>

        <select
          value={selectedConcertId}
          onChange={e => setSelectedConcertId(e.target.value)}
          className="px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-slate-700 bg-slate-950/70 text-white font-semibold max-w-xs focus:outline-hidden focus:border-blue-500"
        >
          <option value="all">Semua Show Konser (Komprehensif)</option>
          {concerts.map(c => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>

      {/* Grid of Export Options */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {reports.map(rep => {
          const Icon = rep.icon;
          const isThisDownloading = downloading === rep.id;
          const isThisSuccess = downloadSuccess === rep.id;

          return (
            <div
              key={rep.id}
              className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg flex flex-col justify-between space-y-4 hover:border-slate-700 transition"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                    .XLSX FORMAT
                  </span>
                </div>

                <div>
                  <h3 className="font-bold text-base text-white">
                    {rep.title}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {rep.desc}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800">
                <button
                  onClick={() => handleDownload(rep.id, rep.action)}
                  disabled={isThisDownloading}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold shadow-md transition flex items-center justify-center space-x-2 active:scale-95 ${
                    isThisSuccess
                      ? 'bg-emerald-600 text-white'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {isThisDownloading ? (
                    <div className="flex items-center space-x-2">
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      <span>Menyiapkan Berkas Excel...</span>
                    </div>
                  ) : isThisSuccess ? (
                    <div className="flex items-center space-x-2">
                      <Check className="w-4 h-4" />
                      <span>Berhasil Diunduh!</span>
                    </div>
                  ) : (
                    <div className="flex items-center space-x-2">
                      <Download className="w-4 h-4" />
                      <span>Unduh Laporan (.xlsx)</span>
                    </div>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
