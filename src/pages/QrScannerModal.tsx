import React, { useState, useEffect, useRef } from 'react';
import jsQR from 'jsqr';
import { Concert, TicketOrder, CheckInLog } from '../types';
import { api } from '../services/api';
import {
  X,
  Camera,
  CheckCircle2,
  AlertTriangle,
  QrCode,
  ShieldCheck,
  RefreshCw,
  Search,
} from 'lucide-react';

interface GateScannerModalProps {
  isOpen: boolean;
  initialConcert?: Concert | null;
  onClose: () => void;
  onSuccessCheckIn?: () => void;
}

export const QrScannerModal: React.FC<GateScannerModalProps> = ({
  isOpen,
  initialConcert,
  onClose,
  onSuccessCheckIn,
}) => {
  const [concerts, setConcerts] = useState<Concert[]>([]);
  const [selectedConcertId, setSelectedConcertId] = useState<string>(initialConcert?.id || 'all');
  const [manualCode, setManualCode] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  // Scan Result Feedback
  const [scanResult, setScanResult] = useState<{
    status: 'SUCCESS' | 'DUPLICATE' | 'INVALID';
    message: string;
    order?: TicketOrder;
    log?: CheckInLog;
  } | null>(null);

  // Camera stream refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadConcerts();
      startCamera();
      setScanResult(null);
      setManualCode('');
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const loadConcerts = async () => {
    try {
      const res = await api.getConcerts();
      setConcerts(res.concerts || res.events || []);
    } catch {}
  };

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        videoRef.current.play();
        setCameraActive(true);
        requestAnimationFrame(tick);
      }
    } catch (err: any) {
      console.warn('Camera access error:', err);
      setCameraError('Kamera tidak dapat diakses atau izin ditolak. Anda dapat menggunakan input kode manual di bawah.');
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    setCameraActive(false);
  };

  const tick = () => {
    if (videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.height = videoRef.current.videoHeight;
        canvas.width = videoRef.current.videoWidth;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert',
          });

          if (code && code.data) {
            handleScanCode(code.data);
            return;
          }
        }
      }
    }
    animationFrameRef.current = requestAnimationFrame(tick);
  };

  const handleScanCode = async (rawCode: string) => {
    if (isProcessing) return;
    setIsProcessing(true);

    try {
      const res = await api.scanQrCode({
        ticketCode: rawCode.trim(),
        concertId: selectedConcertId !== 'all' ? selectedConcertId : undefined,
      });

      setScanResult({
        status: 'SUCCESS',
        message: res.message || 'Tiket valid! Pintu gate terbuka.',
        order: res.order,
        log: res.log,
      });

      if (onSuccessCheckIn) onSuccessCheckIn();
    } catch (err: any) {
      const msg = err.message || 'Kode tiket tidak valid.';
      if (msg.includes('sudah digunakan') || msg.includes('pernah')) {
        setScanResult({
          status: 'DUPLICATE',
          message: msg,
        });
      } else {
        setScanResult({
          status: 'INVALID',
          message: msg,
        });
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleScanCode(manualCode.trim());
  };

  const handleResetScan = () => {
    setScanResult(null);
    setManualCode('');
    if (cameraActive) {
      requestAnimationFrame(tick);
    } else {
      startCamera();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg bg-[#0d1017] rounded-2xl border border-slate-800 shadow-2xl overflow-hidden my-6 text-white max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 bg-[#0d1017] flex items-center justify-between flex-shrink-0">
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Gate Turnstile QR Scanner
              </h2>
              <p className="text-[11px] text-slate-400">
                Verifikasi tiket penonton di pintu gate venue
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Concert Selector */}
        <div className="px-5 py-3 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between gap-2 flex-shrink-0">
          <label className="text-xs font-semibold text-slate-400 whitespace-nowrap">
            Filter Gate Konser:
          </label>
          <select
            value={selectedConcertId}
            onChange={e => setSelectedConcertId(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-slate-900 text-white font-semibold focus:outline-hidden focus:border-blue-500 flex-1 max-w-xs"
          >
            <option value="all">Semua Konser (Auto Match)</option>
            {concerts.map(c => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>

        {/* Scanner Area */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {/* Result Alert or Viewfinder */}
          {scanResult ? (
            <div className="space-y-4 animate-in zoom-in-95 duration-150 text-center py-3">
              {scanResult.status === 'SUCCESS' && (
                <div className="p-5 rounded-2xl bg-emerald-950/40 border border-emerald-800/60 space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-full bg-emerald-900/50 text-emerald-400 flex items-center justify-center border border-emerald-700/60">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 block">
                      TIKET RESMI TERVERIFIKASI
                    </span>
                    <h3 className="text-lg font-bold text-white mt-1">
                      {scanResult.message}
                    </h3>
                  </div>

                  {scanResult.order && (
                    <div className="p-3.5 rounded-xl bg-slate-950/70 border border-emerald-900/60 text-left text-xs space-y-1.5 text-slate-300">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Pemegang Tiket:</span>
                        <strong className="text-white">{scanResult.order.buyerName}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Kategori & Posisi:</span>
                        <strong className="text-blue-400 font-mono">{scanResult.order.catName} ({scanResult.order.seatInfo})</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Pintu Gate Masuk:</span>
                        <strong className="text-emerald-400">{scanResult.order.gate}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">NIK Identitas:</span>
                        <span className="font-mono text-slate-300">{scanResult.order.buyerNik || '-'}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {scanResult.status === 'DUPLICATE' && (
                <div className="p-5 rounded-2xl bg-amber-950/40 border border-amber-800/60 space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-full bg-amber-900/50 text-amber-400 flex items-center justify-center border border-amber-700/60">
                    <AlertTriangle className="w-8 h-8" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 block">
                      PERINGATAN DUPLIKASI TIKET
                    </span>
                    <h3 className="text-base font-bold text-white mt-1">
                      {scanResult.message}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Tiket ini telah dipindai sebelumnya dan tidak dapat digunakan lagi.
                    </p>
                  </div>
                </div>
              )}

              {scanResult.status === 'INVALID' && (
                <div className="p-5 rounded-2xl bg-rose-950/40 border border-rose-800/60 space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-full bg-rose-900/50 text-rose-400 flex items-center justify-center border border-rose-700/60">
                    <X className="w-8 h-8" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-rose-400 block">
                      TIKET TIDAK VALID
                    </span>
                    <h3 className="text-base font-bold text-white mt-1">
                      {scanResult.message}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Barcode atau QR Code tidak terdaftar dalam database SoundPass.
                    </p>
                  </div>
                </div>
              )}

              <button
                onClick={handleResetScan}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm transition flex items-center justify-center space-x-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Pindai Tiket Berikutnya</span>
              </button>
            </div>
          ) : (
            <>
              {/* Camera Frame */}
              <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center shadow-inner border border-slate-800">
                <video
                  ref={videoRef}
                  className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
                />
                <canvas ref={canvasRef} className="hidden" />

                {/* Laser scanline overlay */}
                {cameraActive && (
                  <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
                    <div className="w-48 h-48 sm:w-56 sm:h-56 border-2 border-emerald-400/80 rounded-2xl relative">
                      <div className="w-full h-0.5 bg-emerald-400 shadow-md animate-bounce absolute top-1/2 -translate-y-1/2" />
                    </div>
                    <span className="text-[11px] text-emerald-300 font-semibold mt-3 px-3 py-1 rounded-full bg-black/60">
                      Arahkan kamera ke QR Code Tiket
                    </span>
                  </div>
                )}

                {/* Camera fallback message */}
                {cameraError && (
                  <div className="p-6 text-center text-xs text-slate-300 space-y-2">
                    <Camera className="w-8 h-8 mx-auto text-slate-500" />
                    <p className="text-slate-200 font-semibold">{cameraError}</p>
                    <button
                      onClick={startCamera}
                      className="text-xs text-blue-400 font-semibold hover:underline"
                    >
                      Coba Buka Kamera Lagi
                    </button>
                  </div>
                )}
              </div>

              {/* Manual Input Form */}
              <div className="pt-2">
                <form onSubmit={handleManualSubmit} className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-300">
                    Atau Input Kode Tiket / Barcode Manual:
                  </label>
                  <div className="flex items-center space-x-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={manualCode}
                        onChange={e => setManualCode(e.target.value)}
                        placeholder="Contoh: TKT-SP-GBK-B08-8421"
                        className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 font-mono"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isProcessing || !manualCode.trim()}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-md transition active:scale-95 disabled:opacity-50"
                    >
                      Verifikasi
                    </button>
                  </div>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
