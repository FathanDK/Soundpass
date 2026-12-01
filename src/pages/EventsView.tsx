import React, { useState, useEffect } from 'react';
import { Concert } from '../types';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { getLocalCustomConcerts, getLocalDeletedIds } from '../services/storage';
import {
  Calendar,
  MapPin,
  Ticket,
  ChevronLeft,
  ChevronRight,
  Plus,
  Edit2,
  Trash2,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';

interface ConcertsViewProps {
  onSelectConcert: (concert: Concert) => void;
  onOpenBooking: (concert: Concert) => void;
  onOpenCreateModal: () => void;
  onOpenEditModal: (concert: Concert) => void;
  onConfirmDelete: (concert: Concert) => void;
  refreshKey?: number;
}

export const EventsView: React.FC<ConcertsViewProps> = ({
  onSelectConcert,
  onOpenBooking,
  onOpenCreateModal,
  onOpenEditModal,
  onConfirmDelete,
  refreshKey = 0,
}) => {
  const { role } = useAuth();
  const [concerts, setConcerts] = useState<Concert[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    loadConcerts();
  }, [refreshKey]);

  const loadConcerts = async () => {
    setLoading(true);
    try {
      const res = await api.getConcerts();
      let allConcerts: Concert[] = res.concerts || res.events || [];
      const localCustom = getLocalCustomConcerts();
      for (const custom of localCustom) {
        if (!allConcerts.some(c => c.id === custom.id)) {
          allConcerts.push(custom);
        }
      }
      const deletedIds = getLocalDeletedIds();
      // Filter out deleted concerts
      const activeConcerts = allConcerts.filter(c => !deletedIds.includes(c.id));
      
      // Check if there is a new concert added
      setConcerts(prevConcerts => {
        if (activeConcerts.length > prevConcerts.length && prevConcerts.length > 0) {
          // Point activeIndex to the newly added concert (at the end)
          setActiveIndex(activeConcerts.length - 1);
        } else if (activeIndex >= activeConcerts.length && activeConcerts.length > 0) {
          setActiveIndex(0);
        }
        return activeConcerts;
      });
    } catch (err) {
      console.error('Failed to load concerts:', err);
    } finally {
      setLoading(false);
    }
  };

  const isManager = role === 'ADMIN' || role === 'PROMOTER';

  // Format currency
  const formatRupiah = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  interface CardItem {
    id: string;
    type: 'concert' | 'category' | 'teaser';
    concert: Concert;
    title: string;
    subtitle: string;
    priceLabel: string;
    quotaLabel: string;
    image: string;
    badgeColor: string;
    cardBg: string;
    color?: string;
  }

  // Dynamic card generation: EVERY concert added by the user becomes its own card!
  const preparedCards = React.useMemo<CardItem[]>(() => {
    if (concerts.length === 0) return [];

    const STAGE_GRADIENTS = [
      'from-blue-900/60 via-slate-900 to-slate-950',
      'from-indigo-950/70 via-slate-900 to-slate-950',
      'from-purple-950/70 via-slate-900 to-slate-950',
      'from-rose-950/70 via-slate-900 to-slate-950',
      'from-emerald-950/70 via-slate-900 to-slate-950',
      'from-cyan-950/70 via-slate-900 to-slate-950',
    ];

    // Map each real concert to a card
    const realConcertCards: CardItem[] = concerts.map((c, idx) => {
      const startPrice = c.categories?.length
        ? Math.min(...c.categories.map(cat => cat.price))
        : 1500000;
      const totalAvailable = c.categories?.reduce((acc, cat) => acc + (cat.availableSeats ?? cat.quota ?? 0), 0) ?? c.totalQuota ?? 0;

      return {
        id: c.id,
        type: 'concert' as const,
        concert: c,
        title: c.title,
        subtitle: c.artist || c.tourName || 'Live Concert Tour',
        priceLabel: `Mulai ${formatRupiah(startPrice)}`,
        quotaLabel: `${totalAvailable.toLocaleString('id-ID')} Tiket Tersisa`,
        image: c.posterUrl || c.bannerUrl || '/src/assets/images/hero_concert_stage_1790730946580.jpg',
        badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
        cardBg: STAGE_GRADIENTS[idx % STAGE_GRADIENTS.length],
      };
    });

    // If there is only 1 concert, pad with category spotlights to keep 5 cards fanned out
    if (concerts.length === 1) {
      const primaryConcert = concerts[0];
      return [
        {
          id: `${primaryConcert.id}-cat-vvip`,
          type: 'category' as const,
          concert: primaryConcert,
          title: 'VVIP Experience',
          subtitle: 'Soundcheck & Lanyard Pass',
          priceLabel: 'Rp 7.200.000',
          quotaLabel: '500 Kuota VVIP',
          color: primaryConcert.categories?.[0]?.color || '#ad1100',
          image: primaryConcert.posterUrl || '/src/assets/images/hero_concert_stage_1790730946580.jpg',
          badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
          cardBg: 'from-red-950/70 via-slate-900 to-slate-950',
        },
        {
          id: `${primaryConcert.id}-cat-festival`,
          type: 'category' as const,
          concert: primaryConcert,
          title: 'CAT 1 & 2 Festival',
          subtitle: 'Central Stage Floor Area',
          priceLabel: 'Mulai Rp 3.200.000',
          quotaLabel: '2.200 Kuota Standing',
          color: primaryConcert.categories?.[1]?.color || '#0a00cc',
          image: primaryConcert.bannerUrl || primaryConcert.posterUrl || '/src/assets/images/hero_concert_stage_1790730946580.jpg',
          badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
          cardBg: 'from-indigo-950/70 via-slate-900 to-slate-950',
        },
        realConcertCards[0],
        {
          id: `${primaryConcert.id}-cat-tribune`,
          type: 'category' as const,
          concert: primaryConcert,
          title: 'CAT 3 & 4 Tribune',
          subtitle: 'Upper Arena Seated View',
          priceLabel: 'Mulai Rp 1.500.000',
          quotaLabel: '3.500 Kuota Tribune',
          color: primaryConcert.categories?.[3]?.color || '#01b216',
          image: primaryConcert.seatingPlanUrl || primaryConcert.posterUrl || '/src/assets/images/concert_seating_layout_1790731004508.jpg',
          badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
          cardBg: 'from-emerald-950/70 via-slate-900 to-slate-950',
        },
        {
          id: 'upcoming-tour-teaser',
          type: 'teaser' as const,
          concert: primaryConcert,
          title: isManager ? 'Buat Konser Baru' : 'Tour 2026 Segera Hadir',
          subtitle: isManager ? 'Tambah jadwal konser' : 'Nantikan pengumuman artis',
          priceLabel: isManager ? 'Panel Promotor' : 'Lineup Dunia',
          quotaLabel: 'SoundPass Official',
          color: '#8b5cf6',
          image: '/src/assets/images/hero_concert_stage_1790730946580.jpg',
          badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
          cardBg: 'from-purple-950/70 via-slate-900 to-slate-950',
        },
      ];
    }

    // For 2 or more concerts: every single concert is its own distinct dynamic card!
    const cards = [...realConcertCards];
    if (cards.length < 5) {
      cards.push({
        id: 'upcoming-tour-teaser',
        type: 'teaser' as const,
        concert: realConcertCards[0].concert,
        title: isManager ? 'Buat Konser Baru' : 'Tour 2026 Segera Hadir',
        subtitle: isManager ? 'Tambah jadwal konser' : 'Nantikan pengumuman artis',
        priceLabel: isManager ? 'Panel Promotor' : 'Lineup Dunia',
        quotaLabel: 'SoundPass Official',
        color: '#8b5cf6',
        image: '/src/assets/images/hero_concert_stage_1790730946580.jpg',
        badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
        cardBg: 'from-purple-950/70 via-slate-900 to-slate-950',
      });
    }
    return cards;
  }, [concerts, isManager]);

  const totalCards = preparedCards.length;

  const handleNext = () => {
    if (totalCards > 0) {
      setActiveIndex(prev => (prev + 1) % totalCards);
    }
  };

  const handlePrev = () => {
    if (totalCards > 0) {
      setActiveIndex(prev => (prev - 1 + totalCards) % totalCards);
    }
  };

  const activeCard = preparedCards[activeIndex] || preparedCards[2] || preparedCards[0];
  const activeConcert = activeCard?.concert || concerts[0];

  return (
    <div className="relative w-full h-[calc(100vh-4rem)] min-h-[660px] flex flex-col justify-between overflow-hidden bg-[#080a10] text-white select-none">
      {/* Background Ambience: Subtle Radial Stage Glows & Star Dust */}
      <div className="absolute inset-0 pointer-events-none z-0">
        {/* Soft Blue Center Stage Wash */}
        <div className="absolute top-[20%] left-1/2 -translate-x-1/2 w-[700px] sm:w-[900px] h-[450px] bg-blue-600/12 rounded-full blur-[120px]" />
        {/* Violet Right Accent Wash */}
        <div className="absolute top-[45%] right-[10%] w-[450px] h-[350px] bg-purple-600/10 rounded-full blur-[100px]" />
        {/* Deep Stage Floor Gradient */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#080a10] via-transparent to-[#040608]" />

        {/* Ambient Subtle Star Particles matching reference */}
        <div className="absolute inset-0 opacity-25">
          <div className="absolute top-[18%] left-[22%] w-1 h-1 bg-white rounded-full animate-ping" />
          <div className="absolute top-[28%] right-[18%] w-1.5 h-1.5 bg-blue-300 rounded-full opacity-60" />
          <div className="absolute top-[40%] left-[12%] w-1 h-1 bg-white rounded-full opacity-40" />
          <div className="absolute top-[35%] right-[30%] w-1 h-1 bg-purple-200 rounded-full opacity-50" />
          <div className="absolute top-[15%] right-[42%] w-1.5 h-1.5 bg-amber-200 rounded-full opacity-40" />
        </div>
      </div>

      {/* Floating User Cursor Badges (faithful to reference image "Robert" & "Clarissa") */}
      <div className="relative z-20 max-w-7xl mx-auto w-full">
        {/* Left Cursor: Robert */}
        <div className="absolute left-4 sm:left-12 lg:left-24 top-16 sm:top-20 hidden md:flex items-center space-x-1.5 pointer-events-none animate-pulse">
          <svg
            className="w-4 h-4 text-[#2dd4bf] fill-[#2dd4bf] -rotate-45 drop-shadow-md"
            viewBox="0 0 24 24"
          >
            <path d="M3 3l7 18 3-7 7-3L3 3z" />
          </svg>
          <div className="px-2.5 py-0.5 rounded-full bg-[#2dd4bf] text-slate-950 font-bold text-[11px] shadow-lg tracking-tight">
            Robert
          </div>
        </div>

        {/* Right Cursor: Clarissa */}
        <div className="absolute right-4 sm:right-12 lg:right-24 top-24 sm:top-28 hidden md:flex items-center space-x-1.5 pointer-events-none animate-pulse">
          <svg
            className="w-4 h-4 text-[#fb7185] fill-[#fb7185] -rotate-12 drop-shadow-md"
            viewBox="0 0 24 24"
          >
            <path d="M3 3l7 18 3-7 7-3L3 3z" />
          </svg>
          <div className="px-2.5 py-0.5 rounded-full bg-[#fb7185] text-slate-950 font-bold text-[11px] shadow-lg tracking-tight">
            Clarissa
          </div>
        </div>
      </div>

      {/* CENTER HERO SECTION: Badge + Headline + Description */}
      <div className="relative z-10 pt-4 sm:pt-6 px-4 text-center max-w-4xl mx-auto flex flex-col items-center space-y-3 sm:space-y-4">
        {/* Pill Badge Tag (Matching reference: Early Access - Build Your Identity) */}
        <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/10 text-[11px] sm:text-xs text-slate-300 backdrop-blur-md shadow-xs">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span className="font-medium text-slate-200">
            Official E-Ticket & Interactive Seating — Live Concert 2026
          </span>
        </div>

        {/* Hero Headline (Matching reference: Build Your Identity / Connect Your World) */}
        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
          Rasakan Euforia Panggung
          <span className="block font-serif italic font-normal text-blue-400/95 tracking-normal mt-1 sm:mt-1.5">
            Connect Your World
          </span>
        </h1>

        {/* Hero Subtitle */}
        <p className="max-w-xl mx-auto text-xs sm:text-sm text-slate-400 font-normal leading-relaxed px-2">
          Jelajahi konser artis musik favoritmu, pilih kategori tribun pada denah panggung interaktif real-time, dan terbitkan E-Ticket resmi ber-QR Code langsung ke smartphonemu.
        </p>
      </div>

      {/* BOTTOM CONCERT CARDS DECK ("card yang dibawah itu adalah konser konser yang ada") */}
      <div className="relative z-20 w-full pb-0 flex flex-col items-center">
        {/* Navigation Chevrons & Card Count Pill */}
        <div className="w-full max-w-4xl px-4 flex items-center justify-between mb-2 sm:mb-3">
          <div className="flex items-center space-x-2">
            <button
              onClick={handlePrev}
              className="p-1.5 sm:p-2 rounded-full bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700/60 transition active:scale-95 shadow-md"
              title="Konser Sebelumnya"
              aria-label="Konser Sebelumnya"
            >
              <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <button
              onClick={handleNext}
              className="p-1.5 sm:p-2 rounded-full bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700/60 transition active:scale-95 shadow-md"
              title="Konser Berikutnya"
              aria-label="Konser Berikutnya"
            >
              <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-300 bg-slate-900/90 border border-slate-700/60 px-3 py-1 rounded-full backdrop-blur-md">
              {activeConcert ? `${activeConcert.title}` : 'Memuat Konser...'}
            </span>
          </div>

          {/* Manager Action: Buat Konser */}
          {isManager && (
            <button
              onClick={onOpenCreateModal}
              className="flex items-center space-x-1.5 px-3 py-1 sm:py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Konser</span>
            </button>
          )}
        </div>

        {/* Fanned-out 5-Card Container Rising from Bottom */}
        <div className="relative w-full max-w-6xl h-[280px] sm:h-[340px] md:h-[380px] flex items-end justify-center overflow-visible">
          {preparedCards.map((card, idx) => {
            // Calculate relative offset from activeIndex
            const count = totalCards;
            let offset = idx - activeIndex;
            // Wrap offset for circular browsing
            if (offset > count / 2) offset -= count;
            if (offset < -count / 2) offset += count;

            const isCenter = offset === 0;
            const isLeft1 = offset === -1 || (offset === count - 1 && count > 2);
            const isRight1 = offset === 1 || (offset === -(count - 1) && count > 2);
            const isLeft2 = offset === -2 || offset === count - 2;
            const isRight2 = offset === 2 || offset === -(count - 2);

            // Hide cards beyond 5-card fan
            if (!isCenter && !isLeft1 && !isRight1 && !isLeft2 && !isRight2) {
              return null;
            }

            // CSS transformation classes for the 5-card fan layout
            let transformClass = '';
            let zIndexClass = 'z-10';
            let opacityClass = 'opacity-60 hover:opacity-90';

            if (isCenter) {
              transformClass = 'translate-x-0 translate-y-0 rotate-0 scale-100 sm:scale-105';
              zIndexClass = 'z-30';
              opacityClass = 'opacity-100';
            } else if (isLeft1) {
              transformClass = '-translate-x-28 sm:-translate-x-44 md:-translate-x-60 translate-y-4 sm:translate-y-6 -rotate-6 scale-90 sm:scale-95';
              zIndexClass = 'z-20';
              opacityClass = 'opacity-85 hover:opacity-100';
            } else if (isRight1) {
              transformClass = 'translate-x-28 sm:translate-x-44 md:translate-x-60 translate-y-4 sm:translate-y-6 rotate-6 scale-90 sm:scale-95';
              zIndexClass = 'z-20';
              opacityClass = 'opacity-85 hover:opacity-100';
            } else if (isLeft2) {
              transformClass = '-translate-x-48 sm:-translate-x-72 md:-translate-x-[22rem] translate-y-8 sm:translate-y-12 -rotate-12 scale-80 sm:scale-85 hidden sm:block';
              zIndexClass = 'z-10';
              opacityClass = 'opacity-60 hover:opacity-90';
            } else if (isRight2) {
              transformClass = 'translate-x-48 sm:translate-x-72 md:translate-x-[22rem] translate-y-8 sm:translate-y-12 rotate-12 scale-80 sm:scale-85 hidden sm:block';
              zIndexClass = 'z-10';
              opacityClass = 'opacity-60 hover:opacity-90';
            }

            return (
              <div
                key={card.id}
                onClick={() => {
                  if (!isCenter) {
                    setActiveIndex(idx);
                  }
                }}
                className={`absolute bottom-0 w-[260px] sm:w-[320px] md:w-[360px] h-[270px] sm:h-[330px] md:h-[365px] rounded-t-3xl border border-white/15 bg-gradient-to-b ${card.cardBg} transition-all duration-300 ease-out cursor-pointer shadow-2xl ${transformClass} ${zIndexClass} ${opacityClass} flex flex-col justify-between overflow-hidden group`}
                style={{
                  boxShadow: isCenter
                    ? '0 -15px 40px -10px rgba(37, 99, 235, 0.35), 0 25px 50px -12px rgba(0, 0, 0, 0.7)'
                    : undefined,
                }}
              >
                {/* Background Poster Image with measured scrim */}
                <div className="absolute inset-0 z-0">
                  <img
                    src={card.image}
                    alt={card.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-40 group-hover:opacity-55 transition-opacity duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-transparent" />
                </div>

                {/* Card Top: Title & CTA Pill Button (Matching "Get Started ↗" in reference) */}
                <div className="relative z-10 p-4 sm:p-5 flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base sm:text-lg font-bold text-white tracking-tight truncate leading-snug">
                      {card.title}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                      {card.subtitle}
                    </p>
                  </div>

                  {/* Prominent CTA Pill on Center Card */}
                  {isCenter ? (
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        if (card.type === 'teaser' && isManager) {
                          onOpenCreateModal();
                        } else if (card.concert) {
                          onOpenBooking(card.concert);
                        }
                      }}
                      className="flex items-center space-x-1.5 px-3 sm:px-3.5 py-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-600/30 transition transform active:scale-95 flex-shrink-0"
                    >
                      <span>Pilih Kursi</span>
                      <div className="w-4 h-4 rounded-full bg-white/20 text-white flex items-center justify-center">
                        <ArrowUpRight className="w-3 h-3" />
                      </div>
                    </button>
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-slate-900/80 border border-slate-700/60 flex items-center justify-center text-white/80 group-hover:bg-slate-800 transition">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>

                {/* Card Center/Bottom: Details & Pricing & Quota */}
                <div className="relative z-10 p-4 sm:p-5 pt-0 space-y-2.5">
                  {/* Category / Tier indicator */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-900/90 text-slate-200 text-[11px] font-semibold border border-slate-700/60">
                      {card.quotaLabel || (card.concert ? `${card.concert.categories?.length || 5} Kategori` : 'Tiket Resmi')}
                    </span>
                    <span className="font-mono font-bold text-amber-300 text-xs sm:text-sm tabular-nums">
                      {card.priceLabel || 'Tiket Resmi'}
                    </span>
                  </div>

                  {/* Venue and Date */}
                  {card.concert && (
                    <div className="space-y-1 text-[11px] text-slate-300">
                      <div className="flex items-center space-x-1.5 truncate">
                        <Calendar className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                        <span className="truncate">{card.concert.date} · {card.concert.doorsOpenTime || '18:00'} WIB</span>
                      </div>
                      <div className="flex items-center space-x-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />
                        <span className="truncate">{card.concert.venue}, {card.concert.city}</span>
                      </div>
                    </div>
                  )}

                  {/* Interactive Button Strip for Center Card */}
                  {isCenter && card.concert && (
                    <div className="pt-2 flex items-center gap-2 border-t border-slate-800/80">
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          onSelectConcert(card.concert);
                        }}
                        className="flex-1 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition text-center border border-slate-700/60"
                      >
                        Detail Konser
                      </button>

                      <button
                        onClick={e => {
                          e.stopPropagation();
                          onOpenBooking(card.concert);
                        }}
                        className="flex-1 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition text-center shadow-md shadow-blue-600/30"
                      >
                        Beli Tiket
                      </button>

                      {/* Promoter / Admin Quick Actions */}
                      {isManager && (
                        <div className="flex items-center space-x-1">
                          <button
                            onClick={e => {
                              e.stopPropagation();
                              onOpenEditModal(card.concert);
                            }}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition border border-slate-700/60"
                            title="Edit Konser"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={e => {
                              e.stopPropagation();
                              onConfirmDelete(card.concert);
                            }}
                            className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 transition border border-rose-500/30"
                            title="Hapus Konser"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
