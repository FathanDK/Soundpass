export type UserRole = 'ADMIN' | 'PROMOTER' | 'BUYER';

export interface User {
  id: string;
  name: string;
  email: string;
  nik?: string;
  role: UserRole;
  phone?: string;
  avatar?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ConcertGenre = 'K-Pop' | 'Rock & Metal' | 'Pop & R&B' | 'Indie & Alternative' | 'EDM & Festival' | 'Jazz & Classic';

export interface ConcertCategory {
  id: string;
  name: string;
  tier: 'VVIP' | 'VIP' | 'FESTIVAL' | 'TRIBUNE';
  price: number;
  color: string;
  type: 'SEATED' | 'STANDING';
  quota: number;
  availableSeats: number;
  gate: string;
  benefits: string[];
  rowPrefix?: string;
  seatsPerRow?: number;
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
  date: string;
  doorsOpenTime: string;
  showTime: string;
  posterUrl: string;
  bannerUrl: string;
  seatingPlanUrl?: string;
  status: ConcertStatus;
  promoter: string;
  promoterId: string;
  ageLimit: string;
  description: string;
  terms: string;
  categories: ConcertCategory[];
  bookedSeats?: string[];
  totalQuota: number;
  totalSold: number;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethod = 'QRIS' | 'BCA_VA' | 'MANDIRI_VA' | 'CREDIT_CARD' | 'GOPAY';
export type OrderStatus = 'PAID' | 'PENDING' | 'CANCELLED';

export interface TicketOrder {
  id: string;
  orderNumber: string;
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
  
  catId: string;
  catName: string;
  catTier: string;
  catColor: string;
  catType: 'SEATED' | 'STANDING';
  seatInfo: string;
  gate: string;

  userId: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  buyerNik: string;

  ticketPrice: number;
  taxAmount: number;
  adminFee: number;
  totalAmount: number;

  paymentMethod: PaymentMethod;
  paymentStatus: OrderStatus;
  paidAt?: string;

  ticketCode: string;
  qrCodeDataUrl: string;
  barcodeNumber: string;
  securityHash: string;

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

export interface DashboardStats {
  totalRevenue: number;
  totalTicketsSold: number;
  activeConcertsCount: number;
  totalCheckInsCount: number;
  genreBreakdown: { genre: string; count: number; revenue: number }[];
  recentOrders: TicketOrder[];
  salesByConcert: { concertTitle: string; artist?: string; date?: string; venue?: string; soldCount: number; quota: number; revenue: number }[];
}
