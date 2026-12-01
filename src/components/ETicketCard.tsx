import React, { useState } from 'react';
import { TicketOrder } from '../types';
import { api } from '../services/api';
import {
  Calendar,
  Clock,
  MapPin,
  ShieldCheck,
  Download,
  QrCode,
  CheckCircle2,
  Share2,
  Mail,
} from 'lucide-react';

interface ETicketCardProps {
  order: TicketOrder;
  onOpenGateScanner?: () => void;
}

export const ETicketCard: React.FC<ETicketCardProps> = ({ order }) => {
  const [showFullscreenQr, setShowFullscreenQr] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [targetEmail, setTargetEmail] = useState(order.buyerEmail || '');
  const [showEmailInput, setShowEmailInput] = useState(false);
  const [emailStatus, setEmailStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSendEmail = async (overrideEmail?: string) => {
    setSendingEmail(true);
    setEmailStatus(null);
    try {
      const emailToUse = (overrideEmail ?? targetEmail)?.trim() || order.buyerEmail;
      const res = await api.sendTicketEmail(order.id, emailToUse);
      setEmailStatus({
        type: 'success',
        text: `${res.message} (Cek Inbox, Promosi, atau folder Spam bila belum terlihat.)`,
      });
      setShowEmailInput(false);
    } catch (err: any) {
      setEmailStatus({
        type: 'error',
        text: err.message || 'Gagal mengirim E-Ticket ke email.',
      });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleDownloadTicket = () => {
    setDownloadMsg(true);
    setTimeout(() => setDownloadMsg(false), 3000);

    if (order.qrCodeDataUrl) {
      const a = document.createElement('a');
      a.href = order.qrCodeDataUrl;
      a.download = `SoundPass_ETicket_${order.ticketCode}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  };

  const formattedDate = new Date(order.concertDate).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <>
      <div className="relative max-w-xl mx-auto rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl overflow-hidden text-white transition-all duration-200">
        {/* Top Concert Header */}
        <div className="relative h-36 sm:h-40 overflow-hidden bg-slate-950 text-white">
          <img
            src={order.posterUrl}
            alt={order.concertTitle}
            className="w-full h-full object-cover opacity-40 filter brightness-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/60 to-transparent" />

          {/* Top Badge */}
          <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between">
            <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-slate-900/90 text-white border border-slate-700 text-[10px] font-bold uppercase tracking-wider shadow-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
              <span>OFFICIAL E-TICKET</span>
            </div>

            <div className="px-2.5 py-0.5 rounded bg-black/60 text-slate-300 font-mono text-[10px] font-semibold border border-white/10">
              {order.orderNumber}
            </div>
          </div>

          {/* Title & Artist */}
          <div className="absolute bottom-3 left-4 right-4 space-y-0.5">
            <span className="text-[11px] font-bold text-blue-400 tracking-wider uppercase block">
              {order.artist}
            </span>
            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight leading-tight line-clamp-1">
              {order.concertTitle}
            </h3>
          </div>
        </div>

        {/* Main Ticket Details Body */}
        <div className="p-5 sm:p-6 space-y-5 text-slate-200">
          {/* Key Schedule Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs">
            <div className="space-y-0.5">
              <span className="text-[10px] uppercase font-semibold text-slate-400 flex items-center space-x-1">
                <Calendar className="w-3 h-3 text-slate-400" />
                <span>Tanggal Show</span>
              </span>
              <p className="font-bold text-white text-[11px] sm:text-xs">{formattedDate}</p>
            </div>

            <div className="space-y-0.5">
              <span className="text-[10px] uppercase font-semibold text-slate-400 flex items-center space-x-1">
                <Clock className="w-3 h-3 text-slate-400" />
                <span>Waktu Show</span>
              </span>
              <p className="font-bold text-white text-[11px] sm:text-xs">
                {order.showTime} WIB (Open: {order.doorsOpenTime})
              </p>
            </div>

            <div className="col-span-2 sm:col-span-1 space-y-0.5">
              <span className="text-[10px] uppercase font-semibold text-slate-400 flex items-center space-x-1">
                <MapPin className="w-3 h-3 text-slate-400" />
                <span>Venue</span>
              </span>
              <p className="font-bold text-white text-[11px] sm:text-xs truncate">{order.venue}</p>
            </div>
          </div>

          {/* Seat & Category Highlight Badge */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: order.catColor || '#2563eb' }}
                />
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  {order.catName}
                </span>
              </div>
              <p className="text-base sm:text-lg font-mono font-bold text-white">
                {order.seatInfo}
              </p>
            </div>

            <div className="text-right">
              <span className="text-[10px] uppercase font-semibold text-slate-400 block">Pintu Masuk</span>
              <span className="text-xs sm:text-sm font-bold text-blue-300 px-2.5 py-1 rounded-md bg-blue-950/80 border border-blue-800/80 inline-block mt-0.5">
                {order.gate}
              </span>
            </div>
          </div>

          {/* Attendee Details */}
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-400 block">Nama Pemegang Tiket</span>
              <p className="font-bold text-white">{order.buyerName}</p>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-400 block">Nomor Identitas (NIK)</span>
              <p className="font-mono text-slate-300">{order.buyerNik || '-'}</p>
            </div>
          </div>

          {/* PERFORATED DIVIDER LINE */}
          <div className="relative my-4 flex items-center justify-between">
            <div className="w-4 h-8 bg-[#080a10] border-r border-slate-800 rounded-r-full -ml-6" />
            <div className="flex-1 border-t-2 border-dashed border-slate-800 mx-2" />
            <div className="w-4 h-8 bg-[#080a10] border-l border-slate-800 rounded-l-full -mr-6" />
          </div>

          {/* QR Code & Barcode Security Section */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-5 pt-1">
            {/* QR Code */}
            <div className="flex flex-col items-center space-y-2">
              <div
                onClick={() => setShowFullscreenQr(true)}
                className="w-32 h-32 p-2 rounded-xl bg-white border border-slate-700 shadow-lg cursor-pointer hover:border-blue-500 transition flex items-center justify-center group"
                title="Klik untuk memperbesar QR Code"
              >
                {order.qrCodeDataUrl ? (
                  <img
                    src={order.qrCodeDataUrl}
                    alt="Ticket QR Code"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <QrCode className="w-20 h-20 text-slate-900" />
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowFullscreenQr(true)}
                className="text-[10px] text-blue-400 hover:underline font-semibold"
              >
                Perbesar QR Gate
              </button>
            </div>

            {/* Barcode & Security Meta */}
            <div className="flex-1 text-center sm:text-right space-y-2">
              <div>
                <span className="text-[10px] uppercase font-semibold text-slate-400 block">Kode Unik Tiket</span>
                <span className="font-mono font-bold text-xs sm:text-sm text-white tracking-wider">
                  {order.ticketCode}
                </span>
              </div>

              {/* Barcode Graphics representation */}
              <div className="flex justify-center sm:justify-end items-center space-x-0.5 py-1">
                {Array.from({ length: 32 }).map((_, i) => (
                  <div
                    key={i}
                    className={`h-8 ${
                      i % 3 === 0 ? 'w-1 bg-slate-200' : i % 2 === 0 ? 'w-0.5 bg-slate-400' : 'w-1.5 bg-slate-300'
                    }`}
                  />
                ))}
              </div>

              <div className="text-[10px] text-slate-500 font-mono">
                Barcode No: {order.barcodeNumber || '899128394012'}
              </div>

              {/* Status Badge */}
              <div className="pt-1">
                {order.isCheckedIn ? (
                  <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700 text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
                    <span>SUDAH CHECK-IN DI GATE</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-emerald-950/60 text-emerald-300 border border-emerald-800/60 text-xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse mr-1" />
                    <span>TIKET AKTIF (SIAP SCAN)</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Download & Actions Bar */}
          <div className="pt-3 border-t border-slate-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <button
                onClick={handleDownloadTicket}
                className="flex-1 min-w-[160px] flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm shadow-md transition active:scale-95"
              >
                <Download className="w-4 h-4" />
                <span>Unduh E-Ticket (PNG)</span>
              </button>

              <button
                type="button"
                onClick={() => handleSendEmail()}
                disabled={sendingEmail}
                className="flex items-center justify-center space-x-1.5 py-2.5 px-4 rounded-xl border border-emerald-700/60 bg-emerald-950/50 hover:bg-emerald-900/60 text-emerald-300 font-semibold text-xs sm:text-sm transition active:scale-95 disabled:opacity-60"
                title={`Kirim ke ${targetEmail || order.buyerEmail}`}
              >
                <Mail className="w-4 h-4" />
                <span>{sendingEmail ? 'Mengirim...' : 'Kirim ke Email'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowEmailInput(prev => !prev)}
                className="px-2.5 py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 text-xs font-semibold transition"
                title="Ubah Alamat Email Tujuan"
              >
                Ubah Email
              </button>

              <button
                onClick={() => {
                  if (navigator.share) {
                    navigator.share({
                      title: `Tiket Konser ${order.concertTitle}`,
                      text: `E-Ticket resmi ${order.artist} - ${order.seatInfo} (${order.ticketCode})`,
                      url: window.location.href,
                    }).catch(() => {});
                  } else {
                    handleDownloadTicket();
                  }
                }}
                className="p-2.5 rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition"
                title="Bagikan Tiket"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>

            {showEmailInput && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <input
                  type="email"
                  value={targetEmail}
                  onChange={e => setTargetEmail(e.target.value)}
                  placeholder="nama@gmail.com"
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-white text-xs focus:outline-hidden focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => handleSendEmail(targetEmail)}
                  disabled={sendingEmail || !targetEmail.trim()}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition disabled:opacity-60"
                >
                  {sendingEmail ? 'Mengirim...' : 'Kirim'}
                </button>
              </div>
            )}
          </div>

          {downloadMsg && (
            <p className="text-center text-xs text-emerald-400 font-semibold animate-in fade-in">
              ✓ Berkas E-Ticket berhasil diunduh ke perangkat Anda.
            </p>
          )}

          {emailStatus && (
            <p
              className={`text-center text-xs font-semibold animate-in fade-in ${
                emailStatus.type === 'success' ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {emailStatus.type === 'success' ? '✓ ' : '⚠ '}
              {emailStatus.text}
            </p>
          )}
        </div>
      </div>

      {/* FULLSCREEN QR CODE MODAL FOR EASY TURNSTILE SCAN */}
      {showFullscreenQr && (
        <div
          onClick={() => setShowFullscreenQr(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-150"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#0d1017] p-6 text-center space-y-4 shadow-2xl border border-slate-800 text-white"
          >
            <div className="space-y-1">
              <span className="text-[11px] font-bold text-blue-400 uppercase tracking-wider block">
                {order.artist}
              </span>
              <h3 className="font-bold text-base text-white">
                Pindai di Gate Turnstile
              </h3>
              <p className="text-xs text-slate-400 font-mono">
                {order.seatInfo} • {order.gate}
              </p>
            </div>

            <div className="w-64 h-64 mx-auto p-4 bg-white rounded-2xl border border-slate-300 shadow-sm flex items-center justify-center">
              {order.qrCodeDataUrl ? (
                <img
                  src={order.qrCodeDataUrl}
                  alt="QR Code Gate"
                  className="w-full h-full object-contain"
                />
              ) : (
                <QrCode className="w-48 h-48 text-slate-900" />
              )}
            </div>

            <div className="space-y-1">
              <span className="font-mono text-xs font-bold text-white block">
                {order.ticketCode}
              </span>
              <p className="text-[11px] text-slate-400">
                Tingkatkan kecerahan layar ponsel Anda saat memindai di pintu gate masuk konser.
              </p>
            </div>

            <button
              onClick={() => setShowFullscreenQr(false)}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition"
            >
              Tutup Layar Penuh
            </button>
          </div>
        </div>
      )}
    </>
  );
};
