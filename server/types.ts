export type UserRole = 'ADMIN' | 'PROMOTER' | 'BUYER';

export interface User {
  id: string;
  name: string;
  email: string;
  nik?: string; // Nomor Induk Kependudukan (KTP/Passport)
  role: UserRole;
  phone?: string;
  avatar?: string;
  passwordHash: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ConcertGenre = 'K-Pop' | 'Rock & Metal' | 'Pop & R&B' | 'Indie & Alternative' | 'EDM & Festival' | 'Jazz & Classic';

export interface ConcertCategory {
  id: string;
  name: string; // e.g. "VVIP Soundcheck Package", "CAT 1 Numbered Seating", "CAT 2 Festival Standing"
  tier: 'VVIP' | 'VIP' | 'FESTIVAL' | 'TRIBUNE';
  price: number; // in IDR (e.g. 3500000)
  color: string; // Hex color for badge & map
  type: 'SEATED' | 'STANDING';
  quota: number;
  availableSeats: number;
  gate: string; // e.g. "Gate 1 VIP West", "Gate 3 Festival Pit", "Gate 5 Tribune"
  benefits: string[];
  rowPrefix?: string; // e.g. "A".."F"
  seatsPerRow?: number; // e.g. 16
}

export type ConcertStatus = 'ON_SALE' | 'PRESALE' | 'SOLD_OUT' | 'UPCOMING' | 'COMPLETED';

export interface Concert {
  id: string;
  title: string;
  artist: string;
  tourName: string;
  genre: ConcertGenre;
  venue: string;
  city: string;
  date: string; // YYYY-MM-DD
  doorsOpenTime: string; // HH:mm
  showTime: string; // HH:mm
  posterUrl: string;
  bannerUrl: string;
  seatingPlanUrl?: string;
  status: ConcertStatus;
  promoter: string;
  promoterId: string;
  ageLimit: string; // e.g. "Semua Umur", "15+", "18+"
  description: string;
  terms: string;
  categories: ConcertCategory[];
  bookedSeats?: string[]; // array of strings e.g. ["cat-1-A-1", "cat-1-A-2"]
  totalQuota: number;
  totalSold: number;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethod = 'QRIS' | 'BCA_VA' | 'MANDIRI_VA' | 'CREDIT_CARD' | 'GOPAY';
export type OrderStatus = 'PAID' | 'PENDING' | 'CANCELLED';

export interface TicketOrder {
  id: string; // e.g. "tkt-179073094"
  orderNumber: string; // e.g. "ORD-2026-89412"
  concertId: string;
  concertTitle: string;
  artist: string;
  tourName: string;
  venue: string;
  city: string;
  concertDate: string;
  doorsOpenTime: string;
  showTime: string;
  posterUrl: string;
  
  // Category & Seat Info
  catId: string;
  catName: string;
  catTier: string;
  catColor: string;
  catType: 'SEATED' | 'STANDING';
  seatInfo: string; // e.g. "Row B - Seat 08" or "Queue #0421 (Standing)"
  gate: string;

  // Buyer Info
  userId: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  buyerNik: string;

  // Financials
  ticketPrice: number;
  taxAmount: number; // 10% Govt Entertainment Tax
  adminFee: number; // Fixed platform service fee (e.g. 15000)
  totalAmount: number;

  // Payment
  paymentMethod: PaymentMethod;
  paymentStatus: OrderStatus;
  paidAt?: string;

  // E-Ticket Security & QR
  ticketCode: string; // e.g. "TKT-SOUND-GBK-B08-8421"
  qrCodeDataUrl: string;
  barcodeNumber: string;
  securityHash: string;

  // Gate Check-in
  isCheckedIn: boolean;
  checkedInAt?: string;
  checkedInBy?: string;
  deviceInfo?: string;

  purchasedAt: string;
}

export interface CheckInLog {
  id: string;
  orderId: string;
  ticketCode: string;
  concertId: string;
  concertTitle: string;
  catName: string;
  buyerName: string;
  seatInfo: string;
  gate: string;
  checkedInAt: string;
  checkedInByUserId: string;
  checkedInByName: string;
  validationMethod: 'QR_CAMERA' | 'MANUAL_CODE';
  deviceInfo?: string;
  status: 'VALID' | 'ALREADY_CHECKED_IN' | 'INVALID';
}
