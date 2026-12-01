import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Concert, ConcertCategory, TicketOrder } from '../types';
import { SeatingMap } from '../components/SeatingMap';
import { ETicketCard } from '../components/ETicketCard';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  X,
  CreditCard,
  QrCode,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  User,
} from 'lucide-react';

interface ConcertBookingModalProps {
  isOpen: boolean;
  concert: Concert | null;
  onClose: () => void;
  onSuccessOrder: (order: TicketOrder, updatedConcert?: Concert) => void;
}

export const ConcertBookingModal: React.FC<ConcertBookingModalProps> = ({
  isOpen,
  concert,
  onClose,
  onSuccessOrder,
}) => {
  const { user } = useAuth();

  // Multi-step: 1 = Seat / CAT, 2 = Buyer Info, 3 = Payment, 4 = Success
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Selections
  const [selectedCat, setSelectedCat] = useState<ConcertCategory | null>(null);
  const [selectedSeat, setSelectedSeat] = useState<{ row: string; number: number } | null>(null);
  const [ticketQty, setTicketQty] = useState<number>(1);

  // Buyer details
  const [buyerName, setBuyerName] = useState(user?.name || '');
  const [buyerEmail, setBuyerEmail] = useState(user?.email || '');
  const [buyerPhone, setBuyerPhone] = useState(user?.phone || '081234567890');
  const [buyerNik, setBuyerNik] = useState(user?.nik || '3174092801990001');

  // Payment method
  const [paymentMethod, setPaymentMethod] = useState<'QRIS' | 'BCA_VA' | 'MANDIRI_VA' | 'CREDIT_CARD' | 'GOPAY'>('QRIS');
  const [qrisTimeLeft, setQrisTimeLeft] = useState(900); // 15 mins
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<TicketOrder | null>(null);
  const [emailDelivery, setEmailDelivery] = useState<{
    sent: boolean;
    configured: boolean;
    recipient?: string;
    reason?: string;
  } | null>(null);

  // Reset when modal opens
  useEffect(() => {
    if (isOpen && concert) {
      setStep(1);
      setSelectedCat(concert.categories[0] || null);
      setSelectedSeat(null);
      setErrorMsg(null);
      setCreatedOrder(null);
      setEmailDelivery(null);
      setQrisTimeLeft(900);
      if (user) {
        setBuyerName(user.name || '');
        setBuyerEmail(user.email || '');
        setBuyerPhone(user.phone || '081234567890');
        setBuyerNik(user.nik || '3174092801990001');
      }
    }
  }, [isOpen, concert, user]);

  // QRIS Timer countdown
  useEffect(() => {
    if (step === 3 && qrisTimeLeft > 0) {
      const interval = setInterval(() => {
        setQrisTimeLeft(prev => prev - 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [step, qrisTimeLeft]);

  if (!isOpen || !concert) return null;

  // Pricing calculations
  const basePrice = selectedCat ? selectedCat.price * ticketQty : 0;
  const taxAmount = Math.round(basePrice * 0.10);
  const adminFee = 15000;
  const totalAmount = basePrice + taxAmount + adminFee;

  const handleNextToIdentity = () => {
    if (!selectedCat) {
      setErrorMsg('Harap pilih salah satu kategori tiket (CAT).');
      return;
    }
    if (selectedCat.type === 'SEATED' && !selectedSeat) {
      // Auto-assign best available seat
      setSelectedSeat({ row: 'A', number: 1 });
    }
    setErrorMsg(null);
    setStep(2);
  };

  const handleNextToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyerName.trim() || !buyerEmail.trim() || !buyerPhone.trim() || !buyerNik.trim()) {
      setErrorMsg('Semua data identitas pemesan wajib diisi lengkap.');
      return;
    }
    setErrorMsg(null);
    setStep(3);
  };

  const handleProcessPayment = async () => {
    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const res = await api.createTicketOrder({
        concertId: concert.id,
        catId: selectedCat!.id,
        seatRow: selectedSeat?.row,
        seatNumber: selectedSeat?.number,
        buyerName,
        buyerEmail,
        buyerPhone,
        buyerNik,
        paymentMethod,
      });

      const order: TicketOrder = res.order || res.registration;
      const updatedConcert: Concert | undefined = (res as any).concert;
      setCreatedOrder(order);
      setEmailDelivery((res as any).emailDelivery || null);
      setStep(4);

      // Trigger celebration confetti
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {}

      onSuccessOrder(order, updatedConcert);
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal memproses pemesanan tiket. Silakan coba kembali.');
    } finally {
      setIsProcessing(false);
    }
  };

  const minutes = Math.floor(qrisTimeLeft / 60);
  const seconds = qrisTimeLeft % 60;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-150">
      <div className="relative w-full max-w-5xl lg:max-w-6xl bg-[#0d1017] rounded-2xl border border-slate-800 shadow-2xl overflow-hidden my-6 text-slate-100 max-h-[92vh] flex flex-col">
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 bg-[#0d1017] flex items-center justify-between flex-shrink-0">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-400 block">
              {concert.artist}
            </span>
            <h2 className="text-base sm:text-lg font-bold text-white line-clamp-1">
              {concert.title}
            </h2>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator */}
        {step < 4 && (
          <div className="px-4 sm:px-6 py-3 bg-slate-900/60 border-b border-slate-800 flex items-center justify-between text-xs font-semibold text-slate-400 flex-shrink-0">
            <div className={`flex items-center space-x-2 ${step >= 1 ? 'text-blue-400 font-bold' : ''}`}>
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step >= 1 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 border border-slate-700'}`}>1</span>
              <span>Kategori & Kursi</span>
            </div>
            <div className="w-6 h-px bg-slate-800 hidden sm:block" />
            <div className={`flex items-center space-x-2 ${step >= 2 ? 'text-blue-400 font-bold' : ''}`}>
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step >= 2 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 border border-slate-700'}`}>2</span>
              <span>Identitas Pemesan</span>
            </div>
            <div className="w-6 h-px bg-slate-800 hidden sm:block" />
            <div className={`flex items-center space-x-2 ${step >= 3 ? 'text-blue-400 font-bold' : ''}`}>
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step >= 3 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 border border-slate-700'}`}>3</span>
              <span>Pembayaran</span>
            </div>
          </div>
        )}

        {/* Error notification */}
        {errorMsg && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs flex items-center space-x-2 flex-shrink-0">
            <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Body content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* STEP 1: Seat & CAT Selection */}
          {step === 1 && (
            <div className="space-y-6">
              <SeatingMap
                concert={concert}
                selectedCategory={selectedCat}
                selectedSeat={selectedSeat}
                onSelectCategory={setSelectedCat}
                onSelectSeat={setSelectedSeat}
                ticketQuantity={ticketQty}
                onQuantityChange={setTicketQty}
              />
            </div>
          )}

          {/* STEP 2: Buyer Identity Form */}
          {step === 2 && (
            <form onSubmit={handleNextToPayment} className="space-y-5 max-w-xl mx-auto">
              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Kategori Tiket:</span>
                  <span className="font-bold text-white">{selectedCat?.name}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Nomor Kursi / Posisi:</span>
                  <span className="font-mono font-bold text-blue-400">
                    {selectedSeat ? `Baris ${selectedSeat.row} - Kursi ${String(selectedSeat.number).padStart(2, '0')}` : 'Queue Standing'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Gate Masuk:</span>
                  <span className="font-semibold text-slate-200">{selectedCat?.gate}</span>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-bold text-sm text-white">
                  Data Identitas Pemegang Tiket (Sesuai KTP / Paspor)
                </h3>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    value={buyerName}
                    onChange={e => setBuyerName(e.target.value)}
                    placeholder="Contoh: Ananda Pratama"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Nomor Induk Kependudukan (NIK KTP / SIM / Paspor)
                  </label>
                  <input
                    type="text"
                    required
                    value={buyerNik}
                    onChange={e => setBuyerNik(e.target.value)}
                    placeholder="3174092801990001"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 font-mono text-xs sm:text-sm"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Wajib sesuai kartu identitas asli untuk verifikasi di gate masuk venue.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Email (Untuk Pengiriman E-Ticket)
                    </label>
                    <input
                      type="email"
                      required
                      value={buyerEmail}
                      onChange={e => setBuyerEmail(e.target.value)}
                      placeholder="ananda@gmail.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      No. WhatsApp / HP
                    </label>
                    <input
                      type="tel"
                      required
                      value={buyerPhone}
                      onChange={e => setBuyerPhone(e.target.value)}
                      placeholder="081299887766"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-xs sm:text-sm"
                    />
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* STEP 3: Payment Method Selection */}
          {step === 3 && (
            <div className="space-y-6 max-w-2xl mx-auto">
              {/* Order Summary Receipt */}
              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2.5">
                <div className="flex items-center space-x-2 text-xs font-bold text-white">
                  <Receipt className="w-4 h-4 text-blue-400" />
                  <span>Rincian Pembayaran Resmi</span>
                </div>

                <div className="divide-y divide-slate-800 text-xs">
                  <div className="py-2 flex items-center justify-between text-slate-300">
                    <span>1x Tiket ({selectedCat?.name})</span>
                    <span className="font-mono font-semibold text-white">
                      Rp {basePrice.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between text-slate-300">
                    <span>Pajak Hiburan Daerah (10%)</span>
                    <span className="font-mono text-slate-300">
                      Rp {taxAmount.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between text-slate-300">
                    <span>Biaya Layanan Platform</span>
                    <span className="font-mono text-slate-300">
                      Rp {adminFee.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between font-bold text-sm text-white">
                    <span>Total Pembayaran</span>
                    <span className="font-mono text-blue-400 text-base font-extrabold">
                      Rp {totalAmount.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Payment Methods */}
              <div className="space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  Pilih Saluran Pembayaran
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('QRIS')}
                    className={`p-3.5 rounded-xl border text-left flex items-center space-x-3 transition ${
                      paymentMethod === 'QRIS'
                        ? 'bg-blue-950/60 border-blue-500 ring-2 ring-blue-500/30 text-white'
                        : 'bg-slate-900/80 border-slate-800 hover:bg-slate-850 hover:border-slate-700 text-slate-200'
                    }`}
                  >
                    <div className="p-2 rounded-lg bg-blue-600 text-white font-mono font-bold text-xs">
                      QRIS
                    </div>
                    <div>
                      <span className="font-bold text-xs sm:text-sm text-white block">
                        QRIS (Instant QR)
                      </span>
                      <span className="text-[11px] text-slate-400">
                        BCA, GoPay, OVO, Dana, ShopeePay
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('BCA_VA')}
                    className={`p-3.5 rounded-xl border text-left flex items-center space-x-3 transition ${
                      paymentMethod === 'BCA_VA'
                        ? 'bg-blue-950/60 border-blue-500 ring-2 ring-blue-500/30 text-white'
                        : 'bg-slate-900/80 border-slate-800 hover:bg-slate-850 hover:border-slate-700 text-slate-200'
                    }`}
                  >
                    <div className="p-2 rounded-lg bg-blue-700 text-white font-mono font-bold text-xs">
                      BCA
                    </div>
                    <div>
                      <span className="font-bold text-xs sm:text-sm text-white block">
                        BCA Virtual Account
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Transfer otomatis verifikasi 24 jam
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('MANDIRI_VA')}
                    className={`p-3.5 rounded-xl border text-left flex items-center space-x-3 transition ${
                      paymentMethod === 'MANDIRI_VA'
                        ? 'bg-blue-950/60 border-blue-500 ring-2 ring-blue-500/30 text-white'
                        : 'bg-slate-900/80 border-slate-800 hover:bg-slate-850 hover:border-slate-700 text-slate-200'
                    }`}
                  >
                    <div className="p-2 rounded-lg bg-amber-600 text-white font-mono font-bold text-xs">
                      MANDIRI
                    </div>
                    <div>
                      <span className="font-bold text-xs sm:text-sm text-white block">
                        Mandiri Virtual Account
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Livin' by Mandiri & ATM
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('CREDIT_CARD')}
                    className={`p-3.5 rounded-xl border text-left flex items-center space-x-3 transition ${
                      paymentMethod === 'CREDIT_CARD'
                        ? 'bg-blue-950/60 border-blue-500 ring-2 ring-blue-500/30 text-white'
                        : 'bg-slate-900/80 border-slate-800 hover:bg-slate-850 hover:border-slate-700 text-slate-200'
                    }`}
                  >
                    <div className="p-2 rounded-lg bg-slate-800 text-white">
                      <CreditCard className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="font-bold text-xs sm:text-sm text-white block">
                        Kartu Debit / Kredit
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Visa, Mastercard, JCB
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              {/* QRIS Display Sandbox */}
              {paymentMethod === 'QRIS' && (
                <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 text-center space-y-3">
                  <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-950 border border-slate-700 text-amber-300 text-xs font-mono">
                    <span>Sisa Waktu Pembayaran: {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}</span>
                  </div>

                  <div className="w-44 h-44 mx-auto bg-white p-3 rounded-xl border border-slate-700 shadow-md flex items-center justify-center">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=SOUNDPASS-QRIS-${concert.id}-${totalAmount}`}
                      alt="QRIS Payment"
                      className="w-full h-full object-contain"
                    />
                  </div>

                  <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                    Buka aplikasi m-Banking atau e-Wallet (BCA, GoPay, OVO, Dana) dan scan QR Code resmi di atas.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: SUCCESS & ISSUED E-TICKET */}
          {step === 4 && createdOrder && (
            <div className="space-y-6 animate-in zoom-in-95 duration-200">
              <div className="text-center space-y-1">
                <div className="w-12 h-12 mx-auto rounded-full bg-emerald-950/50 text-emerald-400 flex items-center justify-center border border-emerald-800/60 mb-2">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-white">
                  Pembayaran Berhasil & E-Ticket Terbit!
                </h3>
                <p className="text-xs text-slate-400">
                  Nomor Pesanan: <strong className="text-blue-400 font-mono">{createdOrder.orderNumber}</strong> • Simpan tiket digital Anda di bawah.
                </p>
                {emailDelivery?.sent && (
                  <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-emerald-950/50 border border-emerald-800/60 text-emerald-300 text-xs mt-2">
                    <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>
                      E-Ticket otomatis terkirim ke <strong>{emailDelivery.recipient}</strong> (cek Inbox, Promosi, atau Spam).
                    </span>
                  </div>
                )}
                {emailDelivery && !emailDelivery.sent && (
                  <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-amber-950/40 border border-amber-800/60 text-amber-300 text-xs mt-2">
                    <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{emailDelivery.reason || 'Pengiriman otomatis ke Gmail belum aktif.'}</span>
                  </div>
                )}
              </div>

              {/* Real Official E-Ticket Card */}
              <ETicketCard order={createdOrder} />
            </div>
          )}
        </div>

        {/* Bottom Action Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-800 bg-[#0d1017] flex items-center justify-between gap-4 flex-shrink-0">
          {step === 1 && (
            <>
              <div>
                <span className="text-[10px] uppercase font-semibold text-slate-400 block">Total Estimasi</span>
                <p className="text-base sm:text-lg font-mono font-bold text-blue-400">
                  Rp {totalAmount.toLocaleString('id-ID')}
                </p>
              </div>
              <button
                onClick={handleNextToIdentity}
                className="flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-600/30 transition active:scale-95"
              >
                <span>Lanjut Isi Identitas</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <button
                onClick={() => setStep(1)}
                className="flex items-center space-x-1.5 px-4 py-2 rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 text-xs sm:text-sm font-semibold transition"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Kembali</span>
              </button>
              <button
                onClick={handleNextToPayment}
                className="flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-600/30 transition active:scale-95"
              >
                <span>Lanjut ke Pembayaran</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}

          {step === 3 && (
            <>
              <button
                onClick={() => setStep(2)}
                disabled={isProcessing}
                className="flex items-center space-x-1.5 px-4 py-2 rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 text-xs sm:text-sm font-semibold transition"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Kembali</span>
              </button>
              <button
                onClick={handleProcessPayment}
                disabled={isProcessing}
                className="flex items-center space-x-2 px-7 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-emerald-600/30 transition active:scale-95"
              >
                {isProcessing ? (
                  <div className="flex items-center space-x-2">
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    <span>Memverifikasi Pembayaran...</span>
                  </div>
                ) : (
                  <span>Konfirmasi & Bayar Sekarang</span>
                )}
              </button>
            </>
          )}

          {step === 4 && (
            <div className="w-full flex items-center justify-end space-x-3">
              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm shadow-md transition active:scale-95"
              >
                Selesai & Tutup
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
