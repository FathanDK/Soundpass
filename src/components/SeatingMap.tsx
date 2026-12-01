import React, { useState, useMemo } from 'react';
import { Concert, ConcertCategory } from '../types';
import {
  Lock,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronDown,
  Flame,
  ShieldCheck,
  Eye,
} from 'lucide-react';

interface SeatingMapProps {
  concert: Concert;
  selectedCategory: ConcertCategory | null;
  selectedSeat: { row: string; number: number } | null;
  onSelectCategory: (cat: ConcertCategory) => void;
  onSelectSeat: (seat: { row: string; number: number } | null) => void;
  ticketQuantity?: number;
  onQuantityChange?: (qty: number) => void;
}

interface StadiumZone {
  cat: ConcertCategory;
  index: number;
  label: string;
  badgeX: string; // CSS left %
  badgeY: string; // CSS top %
  rating: string;
  renderSvg: (props: {
    isSelected: boolean;
    isHovered: boolean;
    fillColor: string;
    strokeColor: string;
    onClick: () => void;
    onMouseEnter: () => void;
    onMouseLeave: () => void;
  }) => React.ReactNode;
}

const getContrastTextColor = (hexColor?: string) => {
  if (!hexColor) return '#0f172a';
  try {
    const hex = hexColor.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16) || 0;
    const g = parseInt(hex.substring(2, 4), 16) || 0;
    const b = parseInt(hex.substring(4, 6), 16) || 0;
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 135 ? '#0f172a' : '#ffffff';
  } catch {
    return '#0f172a';
  }
};

// Mini Arena Thumbnail for Category Card
const MiniStageThumbnail: React.FC<{
  catIndex: number;
  totalCats: number;
  color?: string;
  isSelected?: boolean;
}> = ({ catIndex, totalCats, color = '#22c55e', isSelected }) => {
  const highlightColor = color;
  const isFloor = catIndex === 0 || (totalCats > 4 && catIndex === 1);

  return (
    <svg viewBox="0 0 100 90" className="w-14 h-14 flex-shrink-0 select-none">
      {/* Outer bowl */}
      <path
        d="M 15 75 L 15 45 C 15 15, 85 15, 85 45 L 85 75 Z"
        fill="none"
        stroke="#334155"
        strokeWidth="1.5"
      />
      {/* STAGE at bottom */}
      <rect x="32" y="72" width="36" height="8" rx="2" fill="#1e293b" stroke="#475569" strokeWidth="0.8" />
      <text x="50" y="78" textAnchor="middle" fontSize="5" fill="#94a3b8" fontWeight="bold">
        STAGE
      </text>

      {/* Floor area */}
      <rect
        x="33"
        y="42"
        width="34"
        height="26"
        rx="2"
        fill={isFloor ? highlightColor : '#1e293b'}
        stroke={isFloor ? highlightColor : '#334155'}
        strokeWidth={isFloor ? '1.5' : '1'}
      />

      {/* Tribune Left */}
      <rect
        x="18"
        y="42"
        width="12"
        height="26"
        rx="1"
        fill={!isFloor && catIndex % 2 === 1 ? highlightColor : '#0f172a'}
        stroke={!isFloor && catIndex % 2 === 1 ? highlightColor : '#334155'}
        strokeWidth={!isFloor && catIndex % 2 === 1 ? '1.5' : '1'}
      />

      {/* Tribune Right */}
      <rect
        x="70"
        y="42"
        width="12"
        height="26"
        rx="1"
        fill={!isFloor && (catIndex % 2 === 0 || catIndex === 2) && catIndex > 0 ? highlightColor : '#0f172a'}
        stroke={!isFloor && (catIndex % 2 === 0 || catIndex === 2) && catIndex > 0 ? highlightColor : '#334155'}
        strokeWidth={!isFloor && (catIndex % 2 === 0 || catIndex === 2) && catIndex > 0 ? '1.5' : '1'}
      />

      {/* Tribune Center Upper Arc */}
      <path
        d="M 22 28 C 35 16, 65 16, 78 28 L 81 21 C 65 10, 35 10, 19 21 Z"
        fill={!isFloor && catIndex >= Math.floor(totalCats / 2) ? highlightColor : '#0f172a'}
        stroke={!isFloor && catIndex >= Math.floor(totalCats / 2) ? highlightColor : '#334155'}
        strokeWidth="1"
      />
    </svg>
  );
};

export const SeatingMap: React.FC<SeatingMapProps> = ({
  concert,
  selectedCategory,
  selectedSeat,
  onSelectCategory,
  onSelectSeat,
  ticketQuantity = 1,
  onQuantityChange,
}) => {
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [hoveredSectionId, setHoveredSectionId] = useState<string | null>(null);
  const [showSeatGridDrawer, setShowSeatGridDrawer] = useState<boolean>(false);
  const [localQty, setLocalQty] = useState<number>(ticketQuantity);

  const rawCategories = concert.categories || [];
  const categories: ConcertCategory[] = useMemo(() => {
    if (rawCategories.length > 0) return rawCategories;
    // Fallback if empty
    return [
      {
        id: 'cat-default-1',
        name: 'VIP Front Stage',
        tier: 'VIP',
        price: 1500000,
        color: '#22c55e',
        type: 'SEATED',
        quota: 500,
        availableSeats: 500,
        gate: 'Gate 1',
        benefits: ['Front view'],
      },
      {
        id: 'cat-default-2',
        name: 'Festival Standing',
        tier: 'FESTIVAL',
        price: 750000,
        color: '#3b82f6',
        type: 'STANDING',
        quota: 1000,
        availableSeats: 1000,
        gate: 'Gate 2',
        benefits: ['General view'],
      },
    ];
  }, [rawCategories]);

  const bookedSeats = concert.bookedSeats || [];
  const N = Math.min(Math.max(categories.length, 1), 10);

  // Generates DYNAMIC stadium layout matching the EXACT count of categories (1 to 10)
  const zones: StadiumZone[] = useMemo(() => {
    const list: StadiumZone[] = [];

    // Color palettes for sections - always respect user edited cat.color
    const getZoneColor = (idx: number, isSel: boolean, isHov: boolean, baseColor?: string) => {
      if (baseColor && baseColor.startsWith('#')) return baseColor;
      const palette = [
        '#2563eb', // blue
        '#16a34a', // green
        '#d97706', // amber
        '#dc2626', // red
        '#9333ea', // purple
        '#0284c7', // sky
        '#ea580c', // orange
        '#0d9488', // teal
        '#db2777', // pink
        '#4f46e5', // indigo
      ];
      return palette[idx % palette.length];
    };

    const getStrokeColor = (idx: number, isSel: boolean) => {
      if (isSel) return '#ffffff';
      return '#0f172a';
    };

    const ratings = [
      '10.0 Amazing',
      '9.8 Great',
      '9.5 Great',
      '9.2 Good',
      '9.0 Good',
      '8.8 Fair',
      '8.6 Fair',
      '8.4 Clear View',
      '8.2 Standard',
      '8.0 Standard',
    ];

    // Build zones depending on exact count N
    for (let i = 0; i < N; i++) {
      const cat = categories[i];
      const rating = ratings[i % ratings.length];

      if (N === 1) {
        // 1 CAT: 1 single grand arena bowl
        list.push({
          cat,
          index: i,
          label: cat.name,
          badgeX: '50%',
          badgeY: '52%',
          rating,
          renderSvg: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => {
            const fill = getZoneColor(i, isSelected, isHovered, cat.color);
            const stroke = getStrokeColor(i, isSelected);
            return (
              <g key={cat.id} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <path
                  d="M 65 410 L 65 190 C 65 70, 475 70, 475 190 L 475 410 Z"
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected ? '3.5' : '1.5'}
                  className="transition-all duration-150"
                />
                <text x="270" y="270" textAnchor="middle" fontSize="16" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none select-none">
                  {cat.name}
                </text>
              </g>
            );
          },
        });
      } else if (N === 2) {
        // 2 CATs: Exactly 2 options!
        // Zone 0: Front Floor (Festival/VIP)
        // Zone 1: Surrounding Tribune Bowl
        if (i === 0) {
          list.push({
            cat,
            index: 0,
            label: cat.name,
            badgeX: '50%',
            badgeY: '60%',
            rating,
            renderSvg: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g key={cat.id} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <rect
                  x="150"
                  y="200"
                  width="240"
                  height="210"
                  rx="14"
                  fill={getZoneColor(0, isSelected, isHovered, cat.color)}
                  stroke={getStrokeColor(0, isSelected)}
                  strokeWidth={isSelected ? '3.5' : '2'}
                  className="transition-all duration-150"
                />
                <text x="270" y="280" textAnchor="middle" fontSize="14" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none select-none">
                  {cat.name}
                </text>
              </g>
            ),
          });
        } else {
          list.push({
            cat,
            index: 1,
            label: cat.name,
            badgeX: '50%',
            badgeY: '25%',
            rating,
            renderSvg: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g key={cat.id} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <path
                  d="M 50 410 L 50 190 C 50 65, 490 65, 490 190 L 490 410 L 410 410 L 410 190 C 410 120, 130 120, 130 190 L 130 410 Z"
                  fill={getZoneColor(1, isSelected, isHovered, cat.color)}
                  stroke={getStrokeColor(1, isSelected)}
                  strokeWidth={isSelected ? '3.5' : '2'}
                  className="transition-all duration-150"
                />
                <text x="270" y="105" textAnchor="middle" fontSize="13" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none select-none">
                  {cat.name}
                </text>
              </g>
            ),
          });
        }
      } else if (N === 3) {
        // 3 CATs: Exactly 3 options!
        // Zone 0: Front Stage VIP (y: 310 - 410)
        // Zone 1: Festival Mid Floor (y: 200 - 300)
        // Zone 2: Tribune Seating Bowl
        if (i === 0) {
          list.push({
            cat,
            index: 0,
            label: cat.name,
            badgeX: '50%',
            badgeY: '73%',
            rating,
            renderSvg: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g key={cat.id} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <rect
                  x="155"
                  y="315"
                  width="230"
                  height="95"
                  rx="10"
                  fill={getZoneColor(0, isSelected, isHovered, cat.color)}
                  stroke={getStrokeColor(0, isSelected)}
                  strokeWidth={isSelected ? '3.5' : '2'}
                  className="transition-all duration-150"
                />
                <text x="270" y="360" textAnchor="middle" fontSize="13" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none select-none">
                  {cat.name}
                </text>
              </g>
            ),
          });
        } else if (i === 1) {
          list.push({
            cat,
            index: 1,
            label: cat.name,
            badgeX: '50%',
            badgeY: '50%',
            rating,
            renderSvg: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g key={cat.id} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <rect
                  x="155"
                  y="205"
                  width="230"
                  height="95"
                  rx="10"
                  fill={getZoneColor(1, isSelected, isHovered, cat.color)}
                  stroke={getStrokeColor(1, isSelected)}
                  strokeWidth={isSelected ? '3.5' : '2'}
                  className="transition-all duration-150"
                />
                <text x="270" y="250" textAnchor="middle" fontSize="13" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none select-none">
                  {cat.name}
                </text>
              </g>
            ),
          });
        } else {
          list.push({
            cat,
            index: 2,
            label: cat.name,
            badgeX: '50%',
            badgeY: '25%',
            rating,
            renderSvg: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g key={cat.id} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <path
                  d="M 50 410 L 50 190 C 50 65, 490 65, 490 190 L 490 410 L 405 410 L 405 190 C 405 125, 135 125, 135 190 L 135 410 Z"
                  fill={getZoneColor(2, isSelected, isHovered, cat.color)}
                  stroke={getStrokeColor(2, isSelected)}
                  strokeWidth={isSelected ? '3.5' : '2'}
                  className="transition-all duration-150"
                />
                <text x="270" y="105" textAnchor="middle" fontSize="13" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none select-none">
                  {cat.name}
                </text>
              </g>
            ),
          });
        }
      } else if (N === 4) {
        // 4 CATs: Exactly 4 options!
        // 0: VIP Front Stage
        // 1: Festival Center Floor
        // 2: Lower Tribune Ring
        // 3: Upper Tribune Ring
        if (i === 0) {
          list.push({
            cat,
            index: 0,
            label: cat.name,
            badgeX: '50%',
            badgeY: '73%',
            rating,
            renderSvg: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g key={cat.id} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <rect x="155" y="315" width="230" height="95" rx="10" fill={getZoneColor(0, isSelected, isHovered, cat.color)} stroke={getStrokeColor(0, isSelected)} strokeWidth={isSelected ? '3.5' : '2'} />
                <text x="270" y="360" textAnchor="middle" fontSize="12" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          });
        } else if (i === 1) {
          list.push({
            cat,
            index: 1,
            label: cat.name,
            badgeX: '50%',
            badgeY: '50%',
            rating,
            renderSvg: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g key={cat.id} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <rect x="155" y="205" width="230" height="95" rx="10" fill={getZoneColor(1, isSelected, isHovered, cat.color)} stroke={getStrokeColor(1, isSelected)} strokeWidth={isSelected ? '3.5' : '2'} />
                <text x="270" y="250" textAnchor="middle" fontSize="12" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          });
        } else if (i === 2) {
          list.push({
            cat,
            index: 2,
            label: cat.name,
            badgeX: '50%',
            badgeY: '33%',
            rating,
            renderSvg: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g key={cat.id} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <path
                  d="M 100 410 L 100 190 C 100 120, 440 120, 440 190 L 440 410 L 400 410 L 400 190 C 400 145, 140 145, 140 190 L 140 410 Z"
                  fill={getZoneColor(2, isSelected, isHovered, cat.color)}
                  stroke={getStrokeColor(2, isSelected)}
                  strokeWidth={isSelected ? '3.5' : '2'}
                />
                <text x="270" y="140" textAnchor="middle" fontSize="12" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          });
        } else {
          list.push({
            cat,
            index: 3,
            label: cat.name,
            badgeX: '50%',
            badgeY: '18%',
            rating,
            renderSvg: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g key={cat.id} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <path
                  d="M 50 410 L 50 190 C 50 65, 490 65, 490 190 L 490 410 L 445 410 L 445 190 C 445 110, 95 110, 95 190 L 95 410 Z"
                  fill={getZoneColor(3, isSelected, isHovered, cat.color)}
                  stroke={getStrokeColor(3, isSelected)}
                  strokeWidth={isSelected ? '3.5' : '2'}
                />
                <text x="270" y="90" textAnchor="middle" fontSize="12" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          });
        }
      } else if (N === 5) {
        // 5 CATs: Exactly 5 options!
        // 0: VIP Front Stage
        // 1: Festival Center Floor
        // 2: Center Tribune
        // 3: Wing Tribunes (Left & Right)
        // 4: Upper Tribune Ring
        if (i === 0) {
          list.push({
            cat,
            index: 0,
            label: cat.name,
            badgeX: '50%',
            badgeY: '73%',
            rating,
            renderSvg: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g key={cat.id} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <rect x="160" y="320" width="220" height="90" rx="8" fill={getZoneColor(0, isSelected, isHovered, cat.color)} stroke={getStrokeColor(0, isSelected)} strokeWidth={isSelected ? '3.5' : '2'} />
                <text x="270" y="365" textAnchor="middle" fontSize="11" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          });
        } else if (i === 1) {
          list.push({
            cat,
            index: 1,
            label: cat.name,
            badgeX: '50%',
            badgeY: '52%',
            rating,
            renderSvg: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g key={cat.id} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <rect x="160" y="215" width="220" height="95" rx="8" fill={getZoneColor(1, isSelected, isHovered, cat.color)} stroke={getStrokeColor(1, isSelected)} strokeWidth={isSelected ? '3.5' : '2'} />
                <text x="270" y="260" textAnchor="middle" fontSize="11" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          });
        } else if (i === 2) {
          list.push({
            cat,
            index: 2,
            label: cat.name,
            badgeX: '50%',
            badgeY: '33%',
            rating,
            renderSvg: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g key={cat.id} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <path
                  d="M 180 125 C 230 105, 310 105, 360 125 L 350 175 C 310 160, 230 160, 190 175 Z"
                  fill={getZoneColor(2, isSelected, isHovered, cat.color)}
                  stroke={getStrokeColor(2, isSelected)}
                  strokeWidth={isSelected ? '3.5' : '2'}
                />
                <text x="270" y="145" textAnchor="middle" fontSize="11" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          });
        } else if (i === 3) {
          list.push({
            cat,
            index: 3,
            label: cat.name,
            badgeX: '20%',
            badgeY: '60%',
            rating,
            renderSvg: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g key={cat.id} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <rect x="95" y="215" width="55" height="195" rx="6" fill={getZoneColor(3, isSelected, isHovered, cat.color)} stroke={getStrokeColor(3, isSelected)} strokeWidth={isSelected ? '3.5' : '2'} />
                <rect x="390" y="215" width="55" height="195" rx="6" fill={getZoneColor(3, isSelected, isHovered, cat.color)} stroke={getStrokeColor(3, isSelected)} strokeWidth={isSelected ? '3.5' : '2'} />
                <text x="122" y="315" textAnchor="middle" fontSize="10" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
                <text x="418" y="315" textAnchor="middle" fontSize="10" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          });
        } else {
          list.push({
            cat,
            index: 4,
            label: cat.name,
            badgeX: '50%',
            badgeY: '17%',
            rating,
            renderSvg: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g key={cat.id} onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <path
                  d="M 45 410 L 45 190 C 45 60, 495 60, 495 190 L 495 410 L 445 410 L 445 190 C 445 100, 95 100, 95 190 L 95 410 Z"
                  fill={getZoneColor(4, isSelected, isHovered, cat.color)}
                  stroke={getStrokeColor(4, isSelected)}
                  strokeWidth={isSelected ? '3.5' : '2'}
                />
                <text x="270" y="85" textAnchor="middle" fontSize="11" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          });
        }
      } else {
        // N >= 6 (6 to 10 CATs): Partitioned into distinct sections matching N exactly!
        // 0: VVIP Front
        // 1: Festival Center
        // 2: Tribune Center Lower
        // 3: Tribune West Lower
        // 4: Tribune East Lower
        // 5: Tribune Center Upper
        // 6: Tribune West Upper
        // 7: Tribune East Upper
        // 8: Outer Balcony Tier
        // 9: Skyline Lounge
        const configs: { [k: number]: { badgeX: string; badgeY: string; render: (args: any) => React.ReactNode } } = {
          0: {
            badgeX: '50%',
            badgeY: '73%',
            render: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <rect x="165" y="335" width="210" height="75" rx="8" fill={getZoneColor(0, isSelected, isHovered, cat.color)} stroke={getStrokeColor(0, isSelected)} strokeWidth={isSelected ? '3.5' : '1.5'} />
                <text x="270" y="375" textAnchor="middle" fontSize="11" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          },
          1: {
            badgeX: '50%',
            badgeY: '54%',
            render: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <rect x="165" y="235" width="210" height="90" rx="8" fill={getZoneColor(1, isSelected, isHovered, cat.color)} stroke={getStrokeColor(1, isSelected)} strokeWidth={isSelected ? '3.5' : '1.5'} />
                <text x="270" y="280" textAnchor="middle" fontSize="11" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          },
          2: {
            badgeX: '50%',
            badgeY: '36%',
            render: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <path d="M 195 135 C 235 120, 305 120, 345 135 L 335 180 C 305 168, 235 168, 205 180 Z" fill={getZoneColor(2, isSelected, isHovered, cat.color)} stroke={getStrokeColor(2, isSelected)} strokeWidth={isSelected ? '3.5' : '1.5'} />
                <text x="270" y="155" textAnchor="middle" fontSize="10" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          },
          3: {
            badgeX: '21%',
            badgeY: '60%',
            render: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <rect x="105" y="245" width="50" height="165" rx="6" fill={getZoneColor(3, isSelected, isHovered, cat.color)} stroke={getStrokeColor(3, isSelected)} strokeWidth={isSelected ? '3.5' : '1.5'} />
                <text x="130" y="325" textAnchor="middle" fontSize="9" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          },
          4: {
            badgeX: '79%',
            badgeY: '60%',
            render: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <rect x="385" y="245" width="50" height="165" rx="6" fill={getZoneColor(4, isSelected, isHovered, cat.color)} stroke={getStrokeColor(4, isSelected)} strokeWidth={isSelected ? '3.5' : '1.5'} />
                <text x="410" y="325" textAnchor="middle" fontSize="9" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          },
          5: {
            badgeX: '50%',
            badgeY: '23%',
            render: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <path d="M 180 85 C 235 70, 305 70, 360 85 L 345 125 C 305 112, 235 112, 195 125 Z" fill={getZoneColor(5, isSelected, isHovered, cat.color)} stroke={getStrokeColor(5, isSelected)} strokeWidth={isSelected ? '3.5' : '1.5'} />
                <text x="270" y="105" textAnchor="middle" fontSize="10" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          },
          6: {
            badgeX: '12%',
            badgeY: '60%',
            render: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <rect x="50" y="245" width="45" height="165" rx="6" fill={getZoneColor(6, isSelected, isHovered, cat.color)} stroke={getStrokeColor(6, isSelected)} strokeWidth={isSelected ? '3.5' : '1.5'} />
                <text x="72" y="325" textAnchor="middle" fontSize="9" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          },
          7: {
            badgeX: '88%',
            badgeY: '60%',
            render: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <rect x="445" y="245" width="45" height="165" rx="6" fill={getZoneColor(7, isSelected, isHovered, cat.color)} stroke={getStrokeColor(7, isSelected)} strokeWidth={isSelected ? '3.5' : '1.5'} />
                <text x="468" y="325" textAnchor="middle" fontSize="9" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          },
          8: {
            badgeX: '50%',
            badgeY: '13%',
            render: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <path d="M 120 70 C 180 45, 360 45, 420 70 L 400 95 C 350 78, 190 78, 140 95 Z" fill={getZoneColor(8, isSelected, isHovered, cat.color)} stroke={getStrokeColor(8, isSelected)} strokeWidth={isSelected ? '3.5' : '1.5'} />
                <text x="270" y="70" textAnchor="middle" fontSize="10" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          },
          9: {
            badgeX: '50%',
            badgeY: '5%',
            render: ({ isSelected, isHovered, onClick, onMouseEnter, onMouseLeave }) => (
              <g onClick={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} className="cursor-pointer">
                <path d="M 70 70 C 140 25, 400 25, 470 70 L 450 90 C 390 50, 150 50, 90 90 Z" fill={getZoneColor(9, isSelected, isHovered, cat.color)} stroke={getStrokeColor(9, isSelected)} strokeWidth={isSelected ? '3.5' : '1.5'} />
                <text x="270" y="45" textAnchor="middle" fontSize="9" fontWeight="bold" fill={getContrastTextColor(cat.color)} className="pointer-events-none">{cat.name}</text>
              </g>
            ),
          },
        };

        const conf = configs[i % Object.keys(configs).length];
        list.push({
          cat,
          index: i,
          label: cat.name,
          badgeX: conf.badgeX,
          badgeY: conf.badgeY,
          rating,
          renderSvg: conf.render,
        });
      }
    }

    return list;
  }, [categories, N]);

  const handleZoom = (delta: number) => {
    setZoomLevel(prev => Math.min(Math.max(0.85, prev + delta), 1.5));
  };

  const handleResetZoom = () => {
    setZoomLevel(1);
  };

  const handleSectionClick = (cat: ConcertCategory) => {
    onSelectCategory(cat);
    onSelectSeat(null);
  };

  const handleQuantitySelect = (qty: number) => {
    setLocalQty(qty);
    if (onQuantityChange) onQuantityChange(qty);
  };

  const getRows = (cat: ConcertCategory): string[] => {
    if (!cat.rowPrefix) return ['A', 'B', 'C', 'D'];
    return cat.rowPrefix.split(',').map(r => r.trim());
  };

  const getSeatsCountPerRow = (cat: ConcertCategory): number => {
    return cat.seatsPerRow || 16;
  };

  const isSeatBooked = (catId: string, row: string, num: number): boolean => {
    const seatKey = `${catId}-${row}-${num}`;
    return bookedSeats.includes(seatKey);
  };

  if (rawCategories.length === 0) {
    return (
      <div className="p-8 rounded-2xl bg-slate-900/80 border border-slate-800 text-center space-y-2 text-slate-300">
        <p className="text-sm font-bold text-white">Kategori Tiket Belum Tersedia</p>
        <p className="text-xs text-slate-400">
          Konser ini belum memiliki kategori tiket aktif. Silakan muat ulang halaman atau hubungi promotor.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-slate-200">
      {/* 1. Header Alert Banner */}
      <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/60 flex items-center justify-between text-xs text-rose-300">
        <div className="flex items-center space-x-2">
          <Flame className="w-4 h-4 text-rose-400 flex-shrink-0 animate-pulse" />
          <span className="font-semibold">
            Almost sold out! Ketersediaan tiket terbatas ({categories.length} Kategori Tersedia).
          </span>
        </div>
        <div className="hidden sm:flex items-center space-x-1 text-slate-400 text-[11px]">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Resale dilarang. Tiket resmi SoundPass terproteksi.</span>
        </div>
      </div>

      {/* 2. Top Bar Filters & Quantity */}
      <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-800">
        <div className="flex items-center space-x-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Denah Stadion Interaktif ({categories.length} Opsi Kategori)
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-950/80 text-blue-400 font-semibold border border-blue-800/60">
            Klik Area Stage
          </span>
        </div>

        {/* Quantity Dropdown */}
        <div className="flex items-center space-x-2">
          <label className="text-xs text-slate-400 font-medium hidden sm:inline">Jumlah:</label>
          <div className="relative">
            <select
              value={localQty}
              onChange={e => handleQuantitySelect(Number(e.target.value))}
              className="appearance-none pl-3 pr-8 py-1.5 text-xs font-semibold rounded-lg border border-slate-700 bg-slate-900 text-white hover:border-slate-600 focus:outline-hidden focus:border-blue-500 cursor-pointer shadow-xs"
            >
              <option value={1}>1 ticket</option>
              <option value={2}>2 tickets</option>
              <option value={3}>3 tickets</option>
              <option value={4}>4 tickets</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* 3. Main Split View: Left = Interactive Dynamic Stage SVG Map, Right = Section Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: THE INTERACTIVE STADIUM STAGE SVG MAP */}
        <div className="lg:col-span-7 rounded-2xl bg-slate-950/70 border border-slate-800 p-4 relative overflow-hidden flex flex-col shadow-lg">
          {/* Map Top Toolbar */}
          <div className="flex items-center justify-between mb-2 z-10">
            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-slate-900/90 border border-slate-700 text-[11px] font-semibold text-slate-300 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span>Layout {categories.length} Opsi CAT</span>
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center space-x-1 bg-slate-900/90 border border-slate-700 rounded-lg p-0.5 shadow-xs">
              <button
                type="button"
                onClick={() => handleZoom(0.15)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded transition"
                title="Perbesar Peta"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleZoom(-0.15)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded transition"
                title="Perkecil Peta"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleResetZoom}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded transition"
                title="Reset Tampilan"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* SVG Stage Canvas with Transform Zoom */}
          <div className="relative w-full aspect-[11/10] bg-[#090d18] rounded-xl border border-slate-800 overflow-hidden flex items-center justify-center">
            <div
              className="w-full h-full transition-transform duration-200 ease-out flex items-center justify-center p-2 relative"
              style={{ transform: `scale(${zoomLevel})` }}
            >
              <svg
                viewBox="0 0 540 500"
                className="w-full h-full max-h-[460px] select-none"
              >
                {/* Stadium background bowl contour */}
                <path
                  d="M 45 440 L 45 250 C 45 70, 495 70, 495 250 L 495 440 Z"
                  fill="#0e1526"
                  stroke="#1e293b"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                />

                {/* DYNAMIC SECTIONS RENDERED BASED ON EXACT CATEGORIES COUNT N */}
                {zones.map(z => {
                  const isSelected = selectedCategory?.id === z.cat.id;
                  const isHovered = hoveredSectionId === z.cat.id;

                  return z.renderSvg({
                    isSelected,
                    isHovered,
                    fillColor: z.cat.color,
                    strokeColor: '#090d18',
                    onClick: () => handleSectionClick(z.cat),
                    onMouseEnter: () => setHoveredSectionId(z.cat.id),
                    onMouseLeave: () => setHoveredSectionId(null),
                  });
                })}

                {/* STAGE AREA (Bottom) */}
                <rect
                  x="170"
                  y="425"
                  width="200"
                  height="44"
                  rx="8"
                  fill="#1e293b"
                  stroke="#334155"
                  strokeWidth="2"
                  className="shadow-md"
                />
                <text
                  x="270"
                  y="452"
                  textAnchor="middle"
                  fontSize="16"
                  fontWeight="900"
                  fill="#f1f5f9"
                  letterSpacing="4"
                  className="pointer-events-none select-none tracking-widest"
                >
                  STAGE
                </text>
              </svg>

              {/* DYNAMIC FLOATING BADGES - Exactly 1 badge per zone */}
              {zones.map(z => {
                const isSelected = selectedCategory?.id === z.cat.id;
                const isSoldOut = (z.cat.availableSeats ?? z.cat.quota) <= 0;
                const remaining = z.cat.availableSeats !== undefined ? z.cat.availableSeats : z.cat.quota;

                return (
                  <button
                    key={`badge-${z.cat.id}`}
                    type="button"
                    onClick={() => handleSectionClick(z.cat)}
                    onMouseEnter={() => setHoveredSectionId(z.cat.id)}
                    onMouseLeave={() => setHoveredSectionId(null)}
                    style={{
                      left: z.badgeX,
                      top: z.badgeY,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`absolute px-2.5 py-1.5 rounded-xl text-center shadow-xl transition-transform hover:scale-105 active:scale-95 cursor-pointer z-10 ${
                      isSelected
                        ? 'bg-blue-600 text-white ring-2 ring-blue-400 scale-105 shadow-blue-500/20'
                        : isSoldOut
                        ? 'bg-slate-900/90 text-slate-500 border border-slate-800 cursor-not-allowed'
                        : 'bg-slate-900/95 text-white border border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-center space-x-1.5 mb-0.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block border border-white/20 flex-shrink-0"
                        style={{ backgroundColor: z.cat.color }}
                      />
                      <span className="text-[11px] font-bold truncate max-w-[85px] leading-tight text-white">
                        {z.cat.name}
                      </span>
                    </div>
                    <span className="block text-[11px] font-bold font-mono leading-tight whitespace-nowrap text-white">
                      Rp {z.cat.price.toLocaleString('id-ID')}
                    </span>
                    <span
                      className={`block text-[9px] font-semibold mt-0.5 ${
                        isSoldOut ? 'text-slate-500' : 'text-emerald-400'
                      }`}
                    >
                      {isSoldOut ? 'Habis (Sold Out)' : `Sisa ${Number(remaining).toLocaleString('id-ID')} kuota`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Map Footer Legend with exact category colors */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 mt-3 pt-2.5 border-t border-slate-800 text-[11px] text-slate-400">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center space-x-1.5">
                <span className="w-3.5 h-3.5 rounded bg-slate-700"></span>
                <span className="font-semibold text-slate-300">Stage Panggung</span>
              </div>
              {categories.map(c => (
                <div key={c.id} className="flex items-center space-x-1.5">
                  <span
                    className="w-3 h-3 rounded-full border border-slate-600 shadow-xs flex-shrink-0"
                    style={{ backgroundColor: c.color }}
                  />
                  <span className="font-medium text-slate-300">{c.name}</span>
                </div>
              ))}
            </div>
            <span className="text-[10px] text-slate-500">
              *Warna tribune & denah sesuai kategori ({categories.length} area)
            </span>
          </div>
        </div>

        {/* RIGHT COLUMN: THE CATEGORY CARDS (Exact match to zones count) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between pb-1">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Daftar Section ({categories.length} Opsi Kategori)
            </span>
            <span className="text-[11px] text-slate-400 font-medium">
              Filter: Rekomendasi
            </span>
          </div>

          <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
            {categories.map((cat, idx) => {
              const isSelected = selectedCategory?.id === cat.id;
              const isSoldOut = cat.availableSeats <= 0;
              const zone = zones[idx];

              return (
                <div
                  key={cat.id}
                  onClick={() => {
                    if (!isSoldOut) {
                      onSelectCategory(cat);
                      onSelectSeat(null);
                    }
                  }}
                  onMouseEnter={() => setHoveredSectionId(cat.id)}
                  onMouseLeave={() => setHoveredSectionId(null)}
                  className={`p-3.5 rounded-xl border text-left transition-all duration-150 cursor-pointer relative flex items-center justify-between gap-3 ${
                    isSoldOut
                      ? 'opacity-50 bg-slate-950/40 border-slate-800 cursor-not-allowed text-slate-500'
                      : isSelected
                      ? 'bg-blue-950/60 border-blue-500 ring-2 ring-blue-500/30 shadow-lg text-white'
                      : hoveredSectionId === cat.id
                      ? 'bg-slate-800/80 border-slate-700 text-white'
                      : 'bg-slate-900/80 border-slate-800 hover:border-slate-700 hover:bg-slate-850 text-slate-200'
                  }`}
                >
                  {/* Left: Mini Arena Schematic Thumbnail */}
                  <div className="flex items-center space-x-3 flex-1 min-w-0">
                    <MiniStageThumbnail
                      catIndex={idx}
                      totalCats={categories.length}
                      color={cat.color || '#22c55e'}
                      isSelected={isSelected}
                    />

                    {/* Middle info */}
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center space-x-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <h4 className="font-bold text-xs sm:text-sm text-white truncate">
                          {cat.name}
                        </h4>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                        <span className="flex items-center space-x-1">
                          <Eye className="w-3 h-3 text-slate-400" />
                          <span>Clear view</span>
                        </span>
                        <span>•</span>
                        <span>{cat.type === 'SEATED' ? 'Kursi Nomor' : 'Standing Festival'}</span>
                        <span>•</span>
                        <span>{cat.gate}</span>
                      </div>

                      {/* Urgency tags */}
                      <div className="flex items-center space-x-2 pt-0.5">
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-950/60 text-rose-300 border border-rose-800/60 flex items-center space-x-1">
                          <Flame className="w-2.5 h-2.5" />
                          <span>Last tickets</span>
                        </span>
                        <span className="text-[11px] font-mono font-semibold text-emerald-400">
                          Sisa Kuota: {Number(cat.availableSeats ?? cat.quota).toLocaleString('id-ID')} / {Number(cat.quota).toLocaleString('id-ID')} tiket
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Price & Rating Badge */}
                  <div className="text-right flex flex-col items-end justify-between flex-shrink-0">
                    <div>
                      <span className="text-sm sm:text-base font-bold font-mono text-white block">
                        Rp {cat.price.toLocaleString('id-ID')}
                      </span>
                      <span className="text-[10px] text-slate-400 block -mt-0.5">
                        / tiket
                      </span>
                    </div>

                    <div className="mt-2 flex items-center space-x-1">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                        {zone?.rating?.split(' ')[0] || '9.8'}
                      </span>
                      <span className="text-[10px] font-semibold text-emerald-400 hidden sm:inline">
                        {zone?.rating?.split(' ')[1] || 'Great'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. SEATED SPECIFIC SEAT NUMBER SELECTION (When Seated Category is Chosen) */}
      {selectedCategory && (
        <div className="mt-4 p-4 rounded-xl bg-slate-950/70 border border-slate-800 text-slate-200">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2">
              <span className="font-bold text-xs uppercase tracking-wider text-slate-300">
                Pilihan Kursi: {selectedCategory.name}
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold font-mono border border-slate-700">
                {selectedCategory.type === 'SEATED' ? 'Kursi Bernomor' : 'Standing Festival'}
              </span>
            </div>

            {selectedCategory.type === 'SEATED' && (
              <button
                type="button"
                onClick={() => setShowSeatGridDrawer(!showSeatGridDrawer)}
                className="text-xs text-blue-400 font-semibold hover:underline"
              >
                {showSeatGridDrawer ? 'Tutup Denah Kursi' : 'Pilih Baris & Nomor Kursi Manual'}
              </button>
            )}
          </div>

          {selectedCategory.type === 'SEATED' ? (
            <div>
              {/* Summary or Best Available quick status */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-slate-900 border border-slate-800">
                <div>
                  <span className="text-xs text-slate-400 block">Status Kursi Penonton:</span>
                  <p className="text-xs font-bold text-white mt-0.5">
                    {selectedSeat ? (
                      <span className="text-blue-400">
                        Baris {selectedSeat.row} - Kursi {String(selectedSeat.number).padStart(2, '0')} (Terpilih)
                      </span>
                    ) : (
                      <span className="text-emerald-400">
                        Otomatis Best Available (Alokasi Terbaik Dekat Panggung)
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => onSelectSeat({ row: 'A', number: 1 })}
                    className="px-3 py-1.5 rounded-lg bg-blue-950/70 text-blue-300 hover:bg-blue-900/80 text-xs font-semibold border border-blue-800/80 transition"
                  >
                    Best Available (Row A-01)
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSeatGridDrawer(true)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 text-xs font-semibold transition"
                  >
                    Buka Grid Kursi
                  </button>
                </div>
              </div>

              {/* Expandable Manual Seat Grid */}
              {showSeatGridDrawer && (
                <div className="mt-3 p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-3 overflow-x-auto">
                  <div className="text-center py-1.5 bg-slate-950 text-slate-300 rounded text-[11px] font-bold tracking-wider mb-2 border border-slate-800">
                    ━━ ARAH PANGGUNG (STAGE) ━━
                  </div>

                  <div className="min-w-[500px] space-y-2">
                    {getRows(selectedCategory).map(rowLetter => {
                      const seatsCount = getSeatsCountPerRow(selectedCategory);
                      const seatNumbers = Array.from({ length: seatsCount }, (_, i) => i + 1);

                      return (
                        <div key={rowLetter} className="flex items-center space-x-2">
                          <span className="w-7 text-center text-xs font-bold text-slate-400 font-mono">
                            {rowLetter}
                          </span>
                          <div className="flex-1 flex items-center justify-center space-x-1">
                            {seatNumbers.map(num => {
                              const isBooked = isSeatBooked(selectedCategory.id, rowLetter, num);
                              const isSelected =
                                selectedSeat?.row === rowLetter && selectedSeat?.number === num;

                              return (
                                <button
                                  key={num}
                                  type="button"
                                  disabled={isBooked}
                                  onClick={() => onSelectSeat({ row: rowLetter, number: num })}
                                  className={`w-7 h-7 rounded text-[10px] font-mono font-bold transition flex items-center justify-center ${
                                    isBooked
                                      ? 'bg-slate-950 text-slate-600 border border-slate-800/80 cursor-not-allowed'
                                      : isSelected
                                      ? 'bg-blue-600 text-white ring-2 ring-blue-400 scale-105'
                                      : 'bg-slate-800/90 text-slate-200 hover:bg-blue-600/30 hover:border-blue-500 hover:text-white border border-slate-700'
                                  }`}
                                  title={`Row ${rowLetter} Seat ${num}`}
                                >
                                  {isBooked ? <Lock className="w-3 h-3 text-slate-600" /> : num}
                                </button>
                              );
                            })}
                          </div>
                          <span className="w-7 text-center text-xs font-bold text-slate-400 font-mono">
                            {rowLetter}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Standing Info */
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between text-xs text-slate-300">
              <div className="flex items-center space-x-2">
                <span className="text-base">🧍</span>
                <span>
                  Kategori <strong className="text-white">Standing</strong>: Nomor antrean (Queue Number) otomatis diterbitkan saat checkout.
                </span>
              </div>
              <span className="font-semibold text-slate-200">{selectedCategory.gate}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
