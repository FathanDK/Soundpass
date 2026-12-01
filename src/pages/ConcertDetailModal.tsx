import React from 'react';
import { Concert } from '../types';
import {
  X,
  Calendar,
  Clock,
  MapPin,
  Ticket,
  AlertCircle,
} from 'lucide-react';

interface ConcertDetailModalProps {
  concert: Concert | null;
  onClose: () => void;
  onOpenBooking: (concert: Concert) => void;
}

export const ConcertDetailModal: React.FC<ConcertDetailModalProps> = ({
  concert,
  onClose,
  onOpenBooking,
}) => {
  if (!concert) return null;

  const minPrice = concert.categories?.length
    ? Math.min(...concert.categories.map(c => c.price))
    : 0;

  const formattedDate = new Date(concert.date).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-150">
      <div className="relative w-full max-w-3xl bg-[#0d1017] rounded-2xl border border-slate-800 shadow-2xl overflow-hidden my-6 text-slate-100 max-h-[92vh] flex flex-col">
        {/* Visual Header */}
        <div className="relative h-60 sm:h-72 overflow-hidden bg-slate-950 flex-shrink-0">
          <img
            src={concert.bannerUrl || concert.posterUrl}
            alt={concert.title}
            onError={e => {
              (e.target as HTMLImageElement).src =
                'https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=1200&q=80';
            }}
            className="w-full h-full object-cover filter brightness-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0d1017] via-slate-950/60 to-transparent" />

          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-black/70 text-white hover:bg-black transition z-10 border border-white/10"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Genre Tag */}
          <div className="absolute top-4 left-4">
            <span className="px-3 py-1 rounded-full bg-slate-900/90 text-blue-400 border border-slate-700/80 text-xs font-bold uppercase tracking-wider shadow-sm">
              {concert.genre}
            </span>
          </div>

          {/* Title & Artist on Banner */}
          <div className="absolute bottom-4 left-4 right-4 space-y-1">
            <span className="text-xs font-bold text-blue-400 uppercase tracking-wider block">
              {concert.artist}
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-tight">
              {concert.title}
            </h2>
          </div>
        </div>

        {/* Scrollable Information Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* Schedule Badges */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-xs">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 rounded-lg bg-blue-500/20 text-blue-400 border border-blue-500/30">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-slate-400 block">Tanggal Show</span>
                <p className="font-bold text-white">{formattedDate}</p>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <div className="p-2.5 rounded-lg bg-blue-500/20 text-blue-400 border border-blue-500/30">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-slate-400 block">Waktu Acara</span>
                <p className="font-bold text-white">{concert.showTime} WIB (Open {concert.doorsOpenTime})</p>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <div className="p-2.5 rounded-lg bg-blue-500/20 text-blue-400 border border-blue-500/30">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-slate-400 block">Lokasi Venue</span>
                <p className="font-bold text-white truncate">{concert.venue}</p>
              </div>
            </div>
          </div>

          {/* About Concert */}
          <div className="space-y-2">
            <h3 className="font-bold text-sm text-white uppercase tracking-wider">
              Deskripsi Acara
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-line">
              {concert.description}
            </p>
          </div>

          {/* Ticket Categories Pricing */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-white uppercase tracking-wider">
                Kategori Tiket & Fasilitas
              </h3>
              <button
                type="button"
                onClick={() => onOpenBooking(concert)}
                className="text-xs text-blue-400 font-semibold hover:underline flex items-center space-x-1"
              >
                <span>Buka Denah Panggung Interaktif →</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {concert.categories.map(cat => (
                <div
                  key={cat.id}
                  onClick={() => onOpenBooking(concert)}
                  className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 hover:bg-slate-900 hover:border-blue-500/60 transition-all cursor-pointer flex flex-col justify-between space-y-2 group"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span
                          className="w-3 h-3 rounded-full flex-shrink-0 border border-white/20"
                          style={{ backgroundColor: cat.color }}
                        />
                        <h4 className="font-bold text-sm text-white group-hover:text-blue-400 transition">
                          {cat.name}
                        </h4>
                      </div>
                      <span className="text-[11px] text-slate-400 block mt-0.5">
                        {cat.type === 'SEATED' ? 'Numbered Seating (Kursi Bernomor)' : 'Festival Standing (Antrean Queue)'}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-bold text-sm text-amber-300 block">
                        Rp {cat.price.toLocaleString('id-ID')}
                      </span>
                      <span className="text-[10px] text-slate-400">/ tiket</span>
                    </div>
                  </div>

                  {/* Quota & Benefits */}
                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs bg-slate-950/80 px-2.5 py-1.5 rounded-lg border border-slate-800">
                      <span className="text-slate-400 text-[11px]">Sisa Kuota Tiket:</span>
                      <span className="font-semibold text-xs font-mono">
                        {(cat.availableSeats ?? cat.quota) <= 0 ? (
                          <span className="text-rose-400 font-bold">Habis (Sold Out)</span>
                        ) : (
                          <span className="text-emerald-400">
                            <strong>{Number(cat.availableSeats ?? cat.quota).toLocaleString('id-ID')}</strong>
                            <span className="text-slate-500 font-normal"> / {Number(cat.quota).toLocaleString('id-ID')}</span>
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <ul className="text-[11px] text-slate-400 space-y-0.5">
                        {cat.benefits.slice(0, 2).map((b, i) => (
                          <li key={i} className="flex items-center space-x-1.5">
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: cat.color }} />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                      <span className="text-[11px] font-semibold text-blue-400 group-hover:translate-x-0.5 transition-transform flex-shrink-0 ml-2">
                        Pilih Kursi →
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Terms */}
          {concert.terms && (
            <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 text-xs text-slate-400 space-y-1">
              <div className="flex items-center space-x-1.5 font-bold text-slate-200">
                <AlertCircle className="w-3.5 h-3.5 text-blue-400" />
                <span>Ketentuan & Regulasi Penonton</span>
              </div>
              <p className="whitespace-pre-line text-[11px] leading-relaxed text-slate-400">
                {concert.terms}
              </p>
            </div>
          )}
        </div>

        {/* Bottom CTA Bar */}
        <div className="p-4 sm:p-5 border-t border-slate-800 bg-[#0d1017] flex items-center justify-between gap-4 flex-shrink-0">
          <div>
            <span className="text-[10px] uppercase font-semibold text-slate-400 block">Harga Tiket Mulai Dari</span>
            <p className="text-lg sm:text-xl font-mono font-bold text-amber-300">
              Rp {minPrice.toLocaleString('id-ID')}
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 font-semibold text-xs sm:text-sm transition"
            >
              Tutup
            </button>
            <button
              onClick={() => onOpenBooking(concert)}
              className="flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-600/30 transition active:scale-95"
            >
              <Ticket className="w-4 h-4" />
              <span>Pilih Kategori & Kursi</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
