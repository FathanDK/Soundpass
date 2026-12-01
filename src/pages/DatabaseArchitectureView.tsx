import React, { useState, useEffect, useRef } from 'react';
import {
  Database,
  Server,
  Copy,
  Check,
  CheckCircle2,
  Table,
  Layers,
  Terminal,
  Download,
  Upload,
  RefreshCw,
  HardDrive,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../services/api';
import { ConfirmationModal } from '../components/ConfirmationModal';

export const DatabaseArchitectureView: React.FC = () => {
  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  const [dbStatus, setDbStatus] = useState<any>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modals
  const [isSeedModalOpen, setIsSeedModalOpen] = useState(false);
  const [pendingRestoreData, setPendingRestoreData] = useState<{ fileName: string; payload: any } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchStatus = async () => {
    setIsLoadingStatus(true);
    try {
      const data = await api.getDatabaseStatus();
      setDbStatus(data);
    } catch (err: any) {
      console.error('Failed to load DB status:', err);
    } finally {
      setIsLoadingStatus(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(id);
    setTimeout(() => setCopiedSection(null), 2500);
  };

  const handleDownloadBackup = async () => {
    try {
      await api.downloadDatabaseBackup();
      setActionMessage({
        type: 'success',
        text: 'Berkas cadangan data (JSON) berhasil diunduh ke komputer Anda.',
      });
    } catch (err: any) {
      setActionMessage({
        type: 'error',
        text: `Gagal mengunduh cadangan: ${err.message}`,
      });
    }
  };

  const handleForceSave = async () => {
    setIsSaving(true);
    try {
      const res = await api.saveDatabaseNow();
      setActionMessage({
        type: 'success',
        text: res.message || 'Data berhasil disimpan dan disinkronkan ke media penyimpanan permanen.',
      });
      fetchStatus();
    } catch (err: any) {
      setActionMessage({
        type: 'error',
        text: `Gagal menyimpan data: ${err.message}`,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const executeSeedSamples = async () => {
    setIsSeeding(true);
    try {
      const res = await api.seedSampleConcerts();
      setActionMessage({
        type: 'success',
        text: res.message || 'Contoh jadwal konser tour dunia berhasil ditambahkan.',
      });
      setIsSeedModalOpen(false);
      fetchStatus();
    } catch (err: any) {
      setActionMessage({
        type: 'error',
        text: `Gagal menambahkan contoh konser: ${err.message}`,
      });
      setIsSeedModalOpen(false);
    } finally {
      setIsSeeding(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = event => {
      try {
        const json = JSON.parse(event.target?.result as string);
        setPendingRestoreData({ fileName: file.name, payload: json });
      } catch (err: any) {
        setActionMessage({
          type: 'error',
          text: `Format berkas tidak valid: ${err.message}`,
        });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const executeRestore = async () => {
    if (!pendingRestoreData) return;
    setIsRestoring(true);
    try {
      const res = await api.restoreDatabaseBackup(pendingRestoreData.payload);
      setActionMessage({
        type: 'success',
        text: res.message || 'Database berhasil dipulihkan dari cadangan!',
      });
      setPendingRestoreData(null);
      fetchStatus();
    } catch (err: any) {
      setActionMessage({
        type: 'error',
        text: `Gagal memulihkan database: ${err.message}`,
      });
      setPendingRestoreData(null);
    } finally {
      setIsRestoring(false);
    }
  };

  const tablesInfo = [
    {
      name: 'concerts',
      purpose: 'Data master jadwal konser, artis, tour name, genre, venue stadion, poster visual, dan kuota',
      columns: ['id (PK)', 'title', 'artist', 'tour_name', 'genre', 'venue', 'city', 'date', 'show_time', 'doors_open', 'poster_url', 'banner_url', 'status', 'promoter_id (FK)', 'total_quota', 'total_sold'],
      indexes: ['idx_concerts_genre', 'idx_concerts_date', 'idx_concerts_status', 'idx_concerts_artist'],
    },
    {
      name: 'concert_categories (CAT)',
      purpose: 'Master kategori tiket konser (VVIP Soundcheck, CAT 1 Seated, CAT 2 Festival), harga, tipe kursi, benefit, & gate',
      columns: ['id (PK)', 'concert_id (FK)', 'name', 'tier (ENUM)', 'price (NUMERIC)', 'type (SEATED/STANDING)', 'quota', 'available_seats', 'gate', 'benefits (JSON)', 'row_prefix', 'seats_per_row'],
      indexes: ['idx_cat_concert_id', 'idx_cat_tier', 'idx_cat_price'],
    },
    {
      name: 'ticket_orders (E-Tickets)',
      purpose: 'Data transaksi pesanan tiket, data identitas pembeli NIK, kode tiket unik, barcode QR payload, & status pembayaran',
      columns: ['id (PK)', 'order_number (UNIQUE)', 'concert_id (FK)', 'cat_id (FK)', 'user_id (FK)', 'buyer_name', 'buyer_nik', 'buyer_email', 'buyer_phone', 'seat_info', 'ticket_code (UNIQUE)', 'qr_payload', 'barcode_number', 'total_amount', 'payment_method', 'payment_status', 'is_checked_in', 'checked_in_at', 'gate'],
      indexes: ['uq_order_ticket_code', 'idx_orders_user', 'idx_orders_concert', 'idx_orders_payment_status'],
    },
    {
      name: 'gate_check_ins',
      purpose: 'Audit log dan catatan verifikasi presensi saat pemindaian QR code di turnstile pintu gate venue',
      columns: ['id (PK)', 'order_id (FK, UNIQUE)', 'concert_id (FK)', 'ticket_code', 'buyer_name', 'seat_info', 'gate', 'validation_method', 'device_info', 'checked_in_by_user_id (FK)', 'checked_in_at', 'status'],
      indexes: ['uq_single_checkin_per_ticket (Anti-duplicate)', 'idx_checkins_concert', 'idx_checkins_time'],
    },
    {
      name: 'users',
      purpose: 'Menyimpan kredensial otentikasi akun, role akses (ADMIN, PROMOTER, BUYER), NIK, dan nomor kontak',
      columns: ['id (PK)', 'name', 'email (UNIQUE)', 'nik (UNIQUE)', 'phone', 'role (FK)', 'password_hash', 'is_active', 'created_at'],
      indexes: ['idx_users_email', 'idx_users_role', 'idx_users_nik'],
    },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-200 text-slate-100">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          Database Sistem
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
          Struktur data relasional PostgreSQL, indeks pencarian cepat, anti-duplicate barcode gate check-in, dan auto-save ke disk permanen.
        </p>
      </div>

      {/* Action Notification Alert */}
      {actionMessage && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between border ${
            actionMessage.type === 'success'
              ? 'bg-emerald-950/60 border-emerald-800/60 text-emerald-300'
              : 'bg-rose-950/60 border-rose-800/60 text-rose-300'
          }`}
        >
          <div className="flex items-center space-x-2 text-xs sm:text-sm font-semibold">
            {actionMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            )}
            <span>{actionMessage.text}</span>
          </div>
          <button
            onClick={() => setActionMessage(null)}
            className="text-xs font-bold underline ml-4 hover:opacity-80"
          >
            Tutup
          </button>
        </div>
      )}

      {/* HIGHLIGHT: Persistence Guarantee Card */}
      <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800 text-white shadow-lg space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center space-x-2 px-2.5 py-0.5 rounded-full bg-emerald-950/70 text-emerald-300 border border-emerald-800/60 text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>
                {dbStatus?.supabaseEnabled
                  ? 'Terhubung ke Supabase PostgreSQL'
                  : 'Penyimpanan Permanen Otomatis Aktif'}
              </span>
            </div>
            <h2 className="text-xl font-bold text-white">Data Tiket & Konser Dijamin Aman</h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-2xl leading-relaxed">
              {dbStatus?.supabaseEnabled
                ? 'Setiap kali Anda membuat konser baru, memesan tiket, atau melakukan scan gate masuk, seluruh data langsung tersimpan ke database Supabase Anda.'
                : 'Setiap kali Anda membuat konser baru, memesan tiket, atau melakukan scan gate masuk, seluruh data langsung tersimpan secara permanen di disk file.'}
            </p>
            {dbStatus?.supabaseError && (
              <p className="text-xs text-amber-300 bg-amber-950/50 border border-amber-800/60 rounded-lg px-3 py-2">
                Info Supabase: {dbStatus.supabaseError}
              </p>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleForceSave}
              disabled={isSaving}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-semibold text-xs shadow-xs transition active:scale-95"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSaving ? 'animate-spin' : ''}`} />
              <span>{isSaving ? 'Menyimpan...' : 'Simpan Sekarang'}</span>
            </button>

            <button
              onClick={handleDownloadBackup}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-xs transition active:scale-95"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Cadangan (.JSON)</span>
            </button>
          </div>
        </div>

        {/* Status Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-800 text-xs">
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <span className="text-[10px] uppercase font-semibold text-slate-500 block">Status Engine</span>
            <strong className="text-emerald-400 font-semibold block mt-0.5">
              {dbStatus?.supabaseEnabled ? 'Supabase Connected' : 'Local Persistent'}
            </strong>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <span className="text-[10px] uppercase font-semibold text-slate-500 block">Total Jadwal Konser</span>
            <strong className="text-white font-mono text-sm block mt-0.5">{dbStatus?.counts?.concerts ?? 0} Show</strong>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <span className="text-[10px] uppercase font-semibold text-slate-500 block">Tiket Terjual</span>
            <strong className="text-blue-400 font-mono text-sm block mt-0.5">{dbStatus?.counts?.orders ?? 0} Tiket</strong>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <span className="text-[10px] uppercase font-semibold text-slate-500 block">Gate Check-Ins</span>
            <strong className="text-white font-mono text-sm block mt-0.5">{dbStatus?.counts?.checkIns ?? 0} Masuk</strong>
          </div>
        </div>
      </div>

      {/* Backup & Restore Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Restore from File */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg space-y-3">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">Pulihkan / Import Cadangan</h3>
              <p className="text-xs text-slate-400">Unggah berkas database .json yang pernah diunduh</p>
            </div>
          </div>

          <input
            type="file"
            ref={fileInputRef}
            accept=".json"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-700 bg-slate-950/60 text-slate-200 hover:bg-slate-800 font-semibold text-xs transition flex items-center justify-center space-x-2"
          >
            <Upload className="w-4 h-4 text-slate-400" />
            <span>Pilih Berkas JSON Cadangan</span>
          </button>
        </div>

        {/* Sample Generator */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg space-y-3">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <HardDrive className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">Muat Jadwal Konser Contoh</h3>
              <p className="text-xs text-slate-400">Isi data sample tur konser K-Pop, Rock, & Festival</p>
            </div>
          </div>

          <button
            onClick={() => setIsSeedModalOpen(true)}
            disabled={isSeeding}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition flex items-center justify-center space-x-2 active:scale-95"
          >
            <span>{isSeeding ? 'Memuat Data...' : 'Tambahkan Contoh Jadwal Konser'}</span>
          </button>
        </div>
      </div>

      {/* Table Relational Schema */}
      <div className="space-y-4">
        <h2 className="text-base font-bold text-slate-300 uppercase tracking-wider">
          Struktur Tabel Relasional Database
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tablesInfo.map(tbl => (
            <div
              key={tbl.name}
              className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-sm text-blue-400">
                  {tbl.name}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  {tbl.columns.length} Kolom
                </span>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                {tbl.purpose}
              </p>

              <div className="pt-2 border-t border-slate-800">
                <span className="text-[10px] font-bold uppercase text-slate-500 block mb-1">
                  Kolom Data:
                </span>
                <div className="flex flex-wrap gap-1">
                  {tbl.columns.map((c, i) => (
                    <span
                      key={i}
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Confirmation Modals */}
      <ConfirmationModal
        isOpen={isSeedModalOpen}
        title="Muat Data Contoh Konser?"
        message="Ini akan menambahkan jadwal konser sample tur dunia (K-Pop, Rock Stadium, Indie Fest) ke database tanpa menghapus data yang telah Anda buat."
        confirmText="Tambahkan Contoh"
        cancelText="Batal"
        isLoading={isSeeding}
        onConfirm={executeSeedSamples}
        onClose={() => setIsSeedModalOpen(false)}
      />

      <ConfirmationModal
        isOpen={Boolean(pendingRestoreData)}
        title="Konfirmasi Pemulihan Database"
        message={`Apakah Anda yakin ingin memulihkan database dari berkas "${pendingRestoreData?.fileName}"? Data yang saat ini aktif akan digantikan dengan data dari berkas cadangan tersebut.`}
        confirmText="Pulihkan Database"
        cancelText="Batal"
        isDestructive={true}
        isLoading={isRestoring}
        onConfirm={executeRestore}
        onClose={() => setPendingRestoreData(null)}
      />
    </div>
  );
};
