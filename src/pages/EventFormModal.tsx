import React, { useState, useEffect, useRef } from 'react';
import { Concert, ConcertCategory, ConcertGenre, ConcertStatus } from '../types';
import { api } from '../services/api';
import {
  X,
  Plus,
  Trash2,
  Image as ImageIcon,
  Link as LinkIcon,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

interface ConcertFormModalProps {
  isOpen: boolean;
  eventToEdit: Concert | null;
  initialFocus?: 'info' | 'categories';
  onClose: () => void;
  onSaveSuccess: () => void;
}

const GENRE_OPTIONS: ConcertGenre[] = [
  'K-Pop',
  'Rock & Metal',
  'Pop & R&B',
  'Indie & Alternative',
  'EDM & Festival',
  'Jazz & Classic',
];

// Preset links for quick inspiration
const PRESET_POSTERS = [
  {
    name: 'K-Pop Tour',
    url: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Stadium Rock',
    url: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'EDM Rave',
    url: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Indie Fest',
    url: 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Jazz Club',
    url: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=800&q=80',
  },
];

const PRESET_BANNERS = [
  {
    name: 'Arena Stage',
    url: 'https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=1200&q=80',
  },
  {
    name: 'Laser Lights',
    url: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1200&q=80',
  },
  {
    name: 'Outdoor Stadium',
    url: 'https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=1200&q=80',
  },
];

export const EventFormModal: React.FC<ConcertFormModalProps> = ({
  isOpen,
  eventToEdit,
  initialFocus = 'info',
  onClose,
  onSaveSuccess,
}) => {
  const categoriesSectionRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [tourName, setTourName] = useState('');
  const [genre, setGenre] = useState<ConcertGenre>('Pop & R&B');
  const [venue, setVenue] = useState('Gelora Bung Karno Stadium');
  const [city, setCity] = useState('Jakarta Pusat');
  const [date, setDate] = useState('2026-11-20');
  const [doorsOpenTime, setDoorsOpenTime] = useState('16:00');
  const [showTime, setShowTime] = useState('19:30');
  const [posterUrl, setPosterUrl] = useState('https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=800&q=80');
  const [bannerUrl, setBannerUrl] = useState('https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=1200&q=80');
  const [status, setStatus] = useState<ConcertStatus>('ON_SALE');
  const [ageLimit, setAgeLimit] = useState('Semua Umur');
  const [description, setDescription] = useState('');
  const [terms, setTerms] = useState('');

  // Image load error trackers for preview
  const [posterError, setPosterError] = useState(false);
  const [bannerError, setBannerError] = useState(false);

  const createDefaultCategories = (): ConcertCategory[] => {
    const uid = `${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
    return [
      {
        id: `cat-${uid}-vvip`,
        name: 'VVIP Soundcheck Experience',
        tier: 'VVIP',
        price: 3500000,
        color: '#2563EB',
        type: 'SEATED',
        quota: 100,
        availableSeats: 100,
        gate: 'Gate 1 VIP',
        benefits: ['Akses Soundcheck', 'Holographic Lanyard Pass', 'Kursi Terdepan'],
        rowPrefix: 'A,B',
        seatsPerRow: 16,
      },
      {
        id: `cat-${uid}-1`,
        name: 'CAT 1 VIP Numbered Seating',
        tier: 'VIP',
        price: 2400000,
        color: '#4F46E5',
        type: 'SEATED',
        quota: 250,
        availableSeats: 250,
        gate: 'Gate 2 VIP',
        benefits: ['Kursi Bernomor Central Floor', 'Souvenir Pass'],
        rowPrefix: 'C,D,E',
        seatsPerRow: 16,
      },
      {
        id: `cat-${uid}-2`,
        name: 'CAT 2 Festival Standing Pit',
        tier: 'FESTIVAL',
        price: 1650000,
        color: '#059669',
        type: 'STANDING',
        quota: 600,
        availableSeats: 600,
        gate: 'Gate 3 Festival',
        benefits: ['Akses Festival Standing', 'Nomor Antrean Queue'],
      },
    ];
  };

  // Categories list
  const [categories, setCategories] = useState<ConcertCategory[]>(() => createDefaultCategories());

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (eventToEdit) {
      setTitle(eventToEdit.title);
      setArtist(eventToEdit.artist);
      setTourName(eventToEdit.tourName || '');
      setGenre(eventToEdit.genre || 'Pop & R&B');
      setVenue(eventToEdit.venue);
      setCity(eventToEdit.city);
      setDate(eventToEdit.date);
      setDoorsOpenTime(eventToEdit.doorsOpenTime || '16:00');
      setShowTime(eventToEdit.showTime || '19:30');
      setPosterUrl(eventToEdit.posterUrl || 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=800&q=80');
      setBannerUrl(eventToEdit.bannerUrl || 'https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=1200&q=80');
      setStatus(eventToEdit.status || 'ON_SALE');
      setAgeLimit(eventToEdit.ageLimit || 'Semua Umur');
      setDescription(eventToEdit.description || '');
      setTerms(eventToEdit.terms || '');
      setCategories(eventToEdit.categories || []);
      setPosterError(false);
      setBannerError(false);
    } else {
      setTitle('');
      setArtist('');
      setTourName('');
      setGenre('Pop & R&B');
      setVenue('Gelora Bung Karno Stadium');
      setCity('Jakarta Pusat');
      setDate('2026-11-20');
      setDoorsOpenTime('16:00');
      setShowTime('19:30');
      setPosterUrl('https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=800&q=80');
      setBannerUrl('https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=1200&q=80');
      setStatus('ON_SALE');
      setAgeLimit('Semua Umur');
      setDescription('Pengalaman konser musik spektakuler dengan tata visual dan audio panggung kelas dunia.');
      setTerms('1. Tiket tidak dapat di-refund kecuali konser dibatalkan promotor.\n2. Wajib membawa identitas asli (KTP/Paspor) saat memasuki gate venue.');
      setCategories(createDefaultCategories());
      setPosterError(false);
      setBannerError(false);
    }
  }, [eventToEdit, isOpen]);

  useEffect(() => {
    if (isOpen && initialFocus === 'categories') {
      const timer = setTimeout(() => {
        categoriesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [isOpen, initialFocus]);

  if (!isOpen) return null;

  const handleAddCategory = () => {
    const newCat: ConcertCategory = {
      id: `cat-${Date.now()}`,
      name: 'Tribune Regular Seating',
      tier: 'TRIBUNE',
      price: 950000,
      color: '#0284C7',
      type: 'SEATED',
      quota: 400,
      availableSeats: 400,
      gate: 'Gate 4 Tribune',
      benefits: ['Tempat Duduk Tribune Atas'],
      rowPrefix: 'F,G,H',
      seatsPerRow: 20,
    };
    setCategories([...categories, newCat]);
  };

  const handleRemoveCategory = (index: number) => {
    setCategories(categories.filter((_, i) => i !== index));
  };

  const handleCategoryChange = (index: number, field: keyof ConcertCategory, val: any) => {
    const updated = [...categories];
    updated[index] = { ...updated[index], [field]: val };
    setCategories(updated);
  };

  const handleCategoryPriceChange = (index: number, rawVal: string) => {
    const updated = [...categories];
    // Allow empty string while typing so no sticky 0
    if (rawVal === '') {
      updated[index] = { ...updated[index], price: '' as any };
    } else {
      const num = Math.max(0, parseInt(rawVal, 10) || 0);
      updated[index] = { ...updated[index], price: num };
    }
    setCategories(updated);
  };

  const handleCategoryQuotaChange = (index: number, rawVal: string) => {
    const updated = [...categories];
    if (rawVal === '') {
      updated[index] = { ...updated[index], quota: '' as any, availableSeats: '' as any };
    } else {
      const num = Math.max(0, parseInt(rawVal, 10) || 0);
      const prevQuota = Number(updated[index].quota) || 0;
      const prevAvailable = updated[index].availableSeats !== undefined ? Number(updated[index].availableSeats) : prevQuota;
      const soldCount = Math.max(0, prevQuota - prevAvailable);
      updated[index] = {
        ...updated[index],
        quota: num,
        availableSeats: Math.max(0, num - soldCount),
      };
    }
    setCategories(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!posterUrl.trim()) {
      setErrorMsg('Link URL poster konser wajib diisi.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    try {
      const sanitizedCategories = categories.map(cat => ({
        ...cat,
        price: Number(cat.price) || 0,
        quota: Number(cat.quota) || 0,
        availableSeats: Number(cat.availableSeats ?? cat.quota) || 0,
      }));

      const payload = {
        title,
        artist,
        tourName,
        genre,
        venue,
        city,
        date,
        doorsOpenTime,
        showTime,
        posterUrl: posterUrl.trim(),
        bannerUrl: (bannerUrl.trim() || posterUrl.trim()),
        status,
        ageLimit,
        description,
        terms,
        categories: sanitizedCategories,
      };

      if (eventToEdit) {
        await api.updateConcert(eventToEdit.id, payload);
      } else {
        await api.createConcert(payload);
      }

      // Explicitly flush to database disk immediately
      try {
        await api.saveDatabaseNow();
      } catch (saveErr) {
        console.warn('Database save-now notice:', saveErr);
      }

      onSaveSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menyimpan konser.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-150">
      <div className="relative w-full max-w-3xl bg-[#0d1017] rounded-2xl border border-slate-800 shadow-2xl overflow-hidden my-6 text-slate-100 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 bg-[#0d1017] flex items-center justify-between flex-shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">
              {eventToEdit ? 'Edit Informasi Konser' : 'Publikasikan Konser Baru'}
            </h2>
            <p className="text-xs text-slate-400">
              Konfigurasi jadwal show, artis, gambar poster melalui link, dan kategori tiket
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex-shrink-0 flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex-1 space-y-6 text-xs sm:text-sm">
          {/* 1. Main Info */}
          <div className="space-y-4">
            <h3 className="font-bold text-sm text-white uppercase tracking-wider">
              1. Informasi Utama Konser
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-300 mb-1 text-xs">Judul Acara Konser</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="Contoh: THE WORLD TOUR 2026"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1 text-xs">Nama Artis / Lineup</label>
                <input
                  type="text"
                  required
                  value={artist}
                  onChange={e => setArtist(e.target.value)}
                  placeholder="Contoh: LUNAR with Guests"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1 text-xs">Nama Tur / Sub-Judul</label>
                <input
                  type="text"
                  value={tourName}
                  onChange={e => setTourName(e.target.value)}
                  placeholder="Contoh: Asia Stadium Tour 2026"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1 text-xs">Batas Usia Penonton</label>
                <input
                  type="text"
                  value={ageLimit}
                  onChange={e => setAgeLimit(e.target.value)}
                  placeholder="Contoh: Semua Umur / 17+"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1 text-xs">Genre Musik</label>
                <select
                  value={genre}
                  onChange={e => setGenre(e.target.value as ConcertGenre)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-950 text-white font-semibold focus:outline-hidden focus:border-blue-500 text-xs"
                >
                  {GENRE_OPTIONS.map(g => (
                    <option key={g} value={g} className="bg-slate-900 text-white">{g}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1 text-xs">Status Penjualan</label>
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value as ConcertStatus)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-950 text-white font-semibold focus:outline-hidden focus:border-blue-500 text-xs"
                >
                  <option value="ON_SALE" className="bg-slate-900 text-white">ON_SALE (Tiket Dibuka)</option>
                  <option value="PRESALE" className="bg-slate-900 text-white">PRESALE (Early Bird)</option>
                  <option value="SOLD_OUT" className="bg-slate-900 text-white">SOLD_OUT (Habis Terjual)</option>
                  <option value="UPCOMING" className="bg-slate-900 text-white">UPCOMING (Segera Hadir)</option>
                  <option value="COMPLETED" className="bg-slate-900 text-white">COMPLETED (Selesai)</option>
                </select>
              </div>
            </div>
          </div>

          {/* 2. Custom Images via Link (Poster & Banner) */}
          <div className="space-y-4 p-4 rounded-xl bg-slate-900/60 border border-slate-800">
            <div className="flex items-center space-x-2">
              <div className="p-1.5 rounded-lg bg-blue-500/20 text-blue-400">
                <ImageIcon className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-white">
                  2. Gambar Poster & Banner Konser (Link / URL)
                </h3>
                <p className="text-xs text-slate-400">
                  Masukkan link URL gambar sendiri dari web (Unsplash, Imgur, CDN, dsb.)
                </p>
              </div>
            </div>

            {/* Poster URL */}
            <div className="space-y-2">
              <label className="block font-semibold text-slate-300 text-xs">
                Link URL Poster Konser (Format Vertikal / Potret) *
              </label>
              <div className="relative">
                <LinkIcon className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="url"
                  required
                  value={posterUrl}
                  onChange={e => {
                    setPosterUrl(e.target.value);
                    setPosterError(false);
                  }}
                  placeholder="https://contoh-link-gambar.com/poster.jpg"
                  className="w-full pl-9 pr-3.5 py-2 text-xs rounded-lg border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 focus:outline-hidden focus:border-blue-500 font-mono"
                />
              </div>

              {/* Quick preset links for poster */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-slate-400">Pilihan cepat:</span>
                {PRESET_POSTERS.map(p => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      setPosterUrl(p.url);
                      setPosterError(false);
                    }}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                      posterUrl === p.url
                        ? 'bg-blue-600 text-white font-semibold'
                        : 'bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>

              {/* Poster Live Preview */}
              <div className="flex items-start space-x-3 pt-2">
                <div className="w-24 h-32 rounded-xl bg-slate-950 overflow-hidden border border-slate-800 flex-shrink-0 relative">
                  {posterUrl ? (
                    <img
                      src={posterUrl}
                      alt="Preview Poster"
                      onError={() => setPosterError(true)}
                      onLoad={() => setPosterError(false)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-500 text-[10px]">
                      Belum ada link
                    </div>
                  )}
                  {posterError && (
                    <div className="absolute inset-0 bg-rose-900/80 text-rose-200 text-[10px] p-1 flex items-center justify-center text-center font-semibold">
                      Link gambar tidak dapat dimuat
                    </div>
                  )}
                </div>

                <div className="text-xs space-y-1">
                  <span className="font-semibold text-slate-200 block">Preview Tampilan Poster:</span>
                  <p className="text-[11px] text-slate-400">
                    Poster ini akan tampil pada katalog konser, tiket pesanan penonton, dan kartu rincian acara.
                  </p>
                  {!posterError && posterUrl && (
                    <span className="inline-flex items-center space-x-1 text-[11px] text-emerald-400 font-semibold">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Link gambar berhasil diverifikasi</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Banner URL */}
            <div className="space-y-2 pt-3 border-t border-slate-800">
              <label className="block font-semibold text-slate-300 text-xs">
                Link URL Banner Panggung / Venue (Format Horizontal / Lanskap)
              </label>
              <div className="relative">
                <LinkIcon className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="url"
                  value={bannerUrl}
                  onChange={e => {
                    setBannerUrl(e.target.value);
                    setBannerError(false);
                  }}
                  placeholder="https://contoh-link-gambar.com/banner-venue.jpg"
                  className="w-full pl-9 pr-3.5 py-2 text-xs rounded-lg border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 focus:outline-hidden focus:border-blue-500 font-mono"
                />
              </div>

              {/* Quick preset links for banner */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-slate-400">Pilihan cepat:</span>
                {PRESET_BANNERS.map(b => (
                  <button
                    key={b.name}
                    type="button"
                    onClick={() => {
                      setBannerUrl(b.url);
                      setBannerError(false);
                    }}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                      bannerUrl === b.url
                        ? 'bg-blue-600 text-white font-semibold'
                        : 'bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {b.name}
                  </button>
                ))}
              </div>

              {/* Banner Live Preview */}
              <div className="pt-1">
                <div className="w-full h-24 rounded-xl bg-slate-950 overflow-hidden border border-slate-800 relative">
                  {bannerUrl ? (
                    <img
                      src={bannerUrl}
                      alt="Preview Banner"
                      onError={() => setBannerError(true)}
                      onLoad={() => setBannerError(false)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-500 text-xs">
                      Banner menggunakan gambar poster jika dikosongkan
                    </div>
                  )}
                  {bannerError && (
                    <div className="absolute inset-0 bg-rose-900/80 text-rose-200 text-xs p-2 flex items-center justify-center text-center font-semibold">
                      Link banner tidak dapat dimuat
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 3. Schedule & Location */}
          <div className="space-y-4">
            <h3 className="font-bold text-sm text-white uppercase tracking-wider">
              3. Jadwal & Lokasi Venue
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-semibold text-slate-300 mb-1 text-xs">Tanggal Show</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-950 text-white focus:outline-hidden focus:border-blue-500 font-mono text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1 text-xs">Doors Open (Pintu Dibuka)</label>
                <input
                  type="time"
                  value={doorsOpenTime}
                  onChange={e => setDoorsOpenTime(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-950 text-white focus:outline-hidden focus:border-blue-500 font-mono text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1 text-xs">Waktu Show Dimulai</label>
                <input
                  type="time"
                  value={showTime}
                  onChange={e => setShowTime(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-950 text-white focus:outline-hidden focus:border-blue-500 font-mono text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-300 mb-1 text-xs">Lokasi Venue / Stadion</label>
                <input
                  type="text"
                  required
                  value={venue}
                  onChange={e => setVenue(e.target.value)}
                  placeholder="Stadion Utama Gelora Bung Karno"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1 text-xs">Kota</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={e => setCity(e.target.value)}
                  placeholder="Jakarta Pusat"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 focus:outline-hidden focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* 4. Ticket Categories Configuration */}
          <div ref={categoriesSectionRef} className="space-y-4 scroll-mt-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm text-white uppercase tracking-wider">
                  4. Kategori Tiket & Harga (CAT Tiers)
                </h3>
                <span className="text-xs text-blue-400 font-semibold font-mono">
                  Total Kapasitas: {categories.reduce((acc, c) => acc + (Number(c.quota) || 0), 0).toLocaleString('id-ID')} Penonton
                </span>
              </div>
              <button
                type="button"
                onClick={handleAddCategory}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/30 text-xs text-blue-300 hover:bg-blue-600/30 font-semibold w-fit transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Kategori (CAT)</span>
              </button>
            </div>

            <div className="space-y-3">
              {categories.map((cat, idx) => (
                <div
                  key={cat.id || idx}
                  className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3 relative"
                >
                  {categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveCategory(idx)}
                      className="absolute top-3 right-3 p-1 text-rose-400 hover:bg-rose-500/20 rounded-lg transition"
                      title="Hapus Kategori"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 pr-7">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Nama Kategori (CAT)</label>
                      <input
                        type="text"
                        value={cat.name}
                        onChange={e => handleCategoryChange(idx, 'name', e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-slate-950/80 text-white focus:outline-hidden focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Tier</label>
                      <select
                        value={cat.tier || 'TRIBUNE'}
                        onChange={e => handleCategoryChange(idx, 'tier', e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-700 bg-slate-950 text-white font-semibold focus:outline-hidden focus:border-blue-500"
                      >
                        <option value="VVIP" className="bg-slate-900 text-white">VVIP</option>
                        <option value="VIP" className="bg-slate-900 text-white">VIP</option>
                        <option value="FESTIVAL" className="bg-slate-900 text-white">FESTIVAL</option>
                        <option value="TRIBUNE" className="bg-slate-900 text-white">TRIBUNE</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Tipe</label>
                      <select
                        value={cat.type}
                        onChange={e => handleCategoryChange(idx, 'type', e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-700 bg-slate-950 text-white font-semibold focus:outline-hidden focus:border-blue-500"
                      >
                        <option value="SEATED" className="bg-slate-900 text-white">SEATED (Kursi)</option>
                        <option value="STANDING" className="bg-slate-900 text-white">STANDING (Festival)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Harga Tiket (Rp)
                      </label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1.5 text-xs text-slate-500 font-semibold select-none">
                          Rp
                        </span>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          placeholder="0"
                          value={!cat.price ? '' : cat.price}
                          onChange={e => handleCategoryPriceChange(idx, e.target.value)}
                          className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-slate-950 text-white font-mono focus:outline-hidden focus:border-blue-500"
                        />
                      </div>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        {cat.price ? `Rp ${Number(cat.price).toLocaleString('id-ID')}` : 'Gratis / Belum diatur'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Total Kuota Penonton
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        placeholder="0"
                        value={!cat.quota ? '' : cat.quota}
                        onChange={e => handleCategoryQuotaChange(idx, e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-slate-950 text-white font-mono focus:outline-hidden focus:border-blue-500"
                      />
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        {cat.quota ? `Kuota: ${Number(cat.quota).toLocaleString('id-ID')} tiket` : '0 tiket'}
                      </span>
                      {cat.availableSeats !== undefined && Number(cat.availableSeats) !== Number(cat.quota) && (
                        <span className="text-[10px] font-semibold text-emerald-400 block mt-0.5">
                          Sisa: {Number(cat.availableSeats).toLocaleString('id-ID')} tiket
                        </span>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Pintu Masuk (Gate)</label>
                      <input
                        type="text"
                        value={cat.gate}
                        onChange={e => handleCategoryChange(idx, 'gate', e.target.value)}
                        placeholder="Gate 1 VIP"
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-slate-950/80 text-white focus:outline-hidden focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Warna CAT / Tribune
                      </label>
                      <div className="flex items-center space-x-2">
                        <input
                          type="color"
                          value={cat.color || '#2563eb'}
                          onChange={e => handleCategoryChange(idx, 'color', e.target.value)}
                          className="w-10 h-8 p-0.5 rounded-lg border border-slate-700 bg-slate-950 cursor-pointer flex-shrink-0"
                        />
                        <span className="font-mono text-xs text-slate-300 uppercase font-semibold">
                          {cat.color}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    {cat.type === 'SEATED' && (
                      <>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                            Baris Kursi (pisahkan koma)
                          </label>
                          <input
                            type="text"
                            value={cat.rowPrefix || ''}
                            onChange={e => handleCategoryChange(idx, 'rowPrefix', e.target.value)}
                            placeholder="A,B,C"
                            className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-slate-950/80 text-white font-mono focus:outline-hidden focus:border-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                            Kursi per Baris
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={60}
                            value={cat.seatsPerRow || 16}
                            onChange={e => handleCategoryChange(idx, 'seatsPerRow', Math.max(1, Number(e.target.value) || 16))}
                            className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-slate-950 text-white font-mono focus:outline-hidden focus:border-blue-500"
                          />
                        </div>
                      </>
                    )}
                    <div className={cat.type === 'SEATED' ? 'sm:col-span-1' : 'sm:col-span-3'}>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Benefit / Fasilitas (pisahkan koma)
                      </label>
                      <input
                        type="text"
                        value={Array.isArray(cat.benefits) ? cat.benefits.join(', ') : ''}
                        onChange={e =>
                          handleCategoryChange(
                            idx,
                            'benefits',
                            e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                          )
                        }
                        placeholder="Akses Soundcheck, Souvenir Pass"
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-slate-950/80 text-white focus:outline-hidden focus:border-blue-500"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 5. Description & Terms */}
          <div className="space-y-4">
            <h3 className="font-bold text-sm text-white uppercase tracking-wider">
              5. Deskripsi & Regulasi
            </h3>

            <div>
              <label className="block font-semibold text-slate-300 mb-1 text-xs">Deskripsi Acara</label>
              <textarea
                rows={3}
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full p-3 rounded-lg border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 focus:outline-hidden focus:border-blue-500 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-300 mb-1 text-xs">Ketentuan & Syarat Tiket</label>
              <textarea
                rows={3}
                value={terms}
                onChange={e => setTerms(e.target.value)}
                className="w-full p-3 rounded-lg border border-slate-700 bg-slate-950/80 text-white placeholder-slate-500 focus:outline-hidden focus:border-blue-500 text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 font-semibold text-xs transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md shadow-blue-600/30 transition active:scale-95"
            >
              {saving ? 'Menyimpan...' : 'Simpan & Publikasikan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
