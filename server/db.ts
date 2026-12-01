import fs from 'fs';
import os from 'os';
import path from 'path';
import bcrypt from 'bcryptjs';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { User, Concert, ConcertCategory, TicketOrder, CheckInLog } from './types.js';

const IS_VERCEL = Boolean(process.env.VERCEL);
const BUNDLED_DB_FILE_PATH = path.resolve(process.cwd(), 'database', 'data.json');
const DB_FILE_PATH = IS_VERCEL
  ? path.join(os.tmpdir(), 'soundpass', 'data.json')
  : BUNDLED_DB_FILE_PATH;

// Persistent Concert E-Ticket Database Store (Supabase PostgreSQL + Local JSON mirror)
class ConcertDatabaseStore {
  users: User[] = [];
  concerts: Concert[] = [];
  orders: TicketOrder[] = [];
  checkIns: CheckInLog[] = [];
  deletedConcertIds: string[] = ['cct-1', 'cct-2', 'cct-3'];
  lastSavedAt: string = new Date().toISOString();
  filePath: string = DB_FILE_PATH;

  // Supabase connection state
  private supabase: SupabaseClient | null = null;
  supabaseEnabled: boolean = false;
  supabaseError: string | null = null;
  lastSupabaseSyncAt: string | null = null;

  // Track IDs currently known to exist in Supabase for clean diffing/deletion
  private knownUserIds = new Set<string>();
  private knownConcertIds = new Set<string>();
  private knownCategoryIds = new Set<string>();
  private knownOrderIds = new Set<string>();
  private knownCheckInIds = new Set<string>();
  private syncQueue: Promise<boolean> = Promise.resolve(true);
  private initPromise: Promise<void> | null = null;
  private lastRemotePullAt: number = 0;
  private refreshPromise: Promise<void> | null = null;

  constructor() {
    this.ensureDirectoryExists();
    this.loadFromFile();
    this.initSupabaseClient();
  }

  private initSupabaseClient() {
    const supabaseUrl = process.env.SUPABASE_URL?.trim();
    const supabaseKey = (
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY
    )?.trim();

    if (supabaseUrl && supabaseKey) {
      try {
        this.supabase = createClient(supabaseUrl, supabaseKey, {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
          },
        });
      } catch (err: any) {
        this.supabaseError = err?.message || 'Gagal menginisialisasi klien Supabase.';
        console.error('[Supabase] Client init failed:', this.supabaseError);
      }
    }
  }

  async ensureInitialized(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.init().catch(err => {
        this.initPromise = null;
        throw err;
      });
    }
    await this.initPromise;

    if (IS_VERCEL && this.supabase && this.supabaseEnabled && Date.now() - this.lastRemotePullAt > 2000) {
      if (!this.refreshPromise) {
        this.refreshPromise = (async () => {
          try {
            await this.syncQueue;
            await this.pullFromSupabase(false);
          } finally {
            this.refreshPromise = null;
          }
        })();
      }
      await this.refreshPromise;
    }
  }

  async init(): Promise<void> {
    if (!this.supabase) {
      this.initSupabaseClient();
    }
    if (!this.supabase) {
      console.log('[DB] Running with local JSON persistence (Supabase secrets not set).');
      return;
    }

    await this.pullFromSupabase(true);
  }

  private async pullFromSupabase(allowInitialSeedSync: boolean): Promise<void> {
    if (!this.supabase) return;

    try {
      const [usersRes, concertsRes, catsRes, ordersRes, checkInsRes] = await Promise.all([
        this.supabase.from('users').select('*'),
        this.supabase.from('concerts').select('*').order('date', { ascending: true }),
        this.supabase.from('concert_categories').select('*'),
        this.supabase.from('ticket_orders').select('*').order('purchased_at', { ascending: false }),
        this.supabase.from('check_in_logs').select('*').order('checked_in_at', { ascending: false }),
      ]);

      const firstError =
        usersRes.error ||
        concertsRes.error ||
        catsRes.error ||
        ordersRes.error ||
        checkInsRes.error;

      if (firstError) {
        this.supabaseEnabled = false;
        this.supabaseError = firstError.message;
        console.error('[Supabase] Initial load error (falling back to local JSON):', firstError.message);
        return;
      }

      this.supabaseEnabled = true;
      this.supabaseError = null;
      this.lastRemotePullAt = Date.now();

      const remoteUsers = (usersRes.data || []).map(this.mapUserFromRow);
      const remoteCats = (catsRes.data || []).map(this.mapCategoryFromRow);
      const catsByConcert = new Map<string, ConcertCategory[]>();
      for (const item of remoteCats) {
        const list = catsByConcert.get(item.concertId) || [];
        list.push(item.category);
        catsByConcert.set(item.concertId, list);
      }

      const remoteConcerts = (concertsRes.data || []).map((row: any) =>
        this.mapConcertFromRow(row, catsByConcert.get(row.id) || [])
      );
      const remoteOrders = (ordersRes.data || []).map(this.mapOrderFromRow);
      const remoteCheckIns = (checkInsRes.data || []).map(this.mapCheckInFromRow);

      this.knownUserIds = new Set(remoteUsers.map(u => u.id));
      this.knownConcertIds = new Set(remoteConcerts.map(c => c.id));
      this.knownCategoryIds = new Set(remoteCats.map(item => item.category.id));
      this.knownOrderIds = new Set(remoteOrders.map(o => o.id));
      this.knownCheckInIds = new Set(remoteCheckIns.map(c => c.id));

      let needsSync = false;

      // Seed default users into Supabase if users table is empty
      if (remoteUsers.length === 0) {
        if (this.users.length === 0) {
          this.seedDefaultUsers();
        }
        needsSync = true;
        console.log('[Supabase] Users table is empty, seeding default SoundPass accounts...');
      } else {
        // Merge any local users not yet in Supabase (by id or email) so no local accounts are lost
        const mergedUsers = [...remoteUsers];
        for (const localUser of this.users) {
          const existsInRemote = mergedUsers.some(
            ru => ru.id === localUser.id || ru.email.toLowerCase() === localUser.email.toLowerCase()
          );
          if (!existsInRemote) {
            mergedUsers.push(localUser);
            needsSync = true;
          }
        }
        this.users = mergedUsers;
      }

      // If Supabase concerts table is empty but local disk already has user-created concerts, push them up
      if (remoteConcerts.length === 0 && this.concerts.length > 0) {
        needsSync = true;
        console.log(`[Supabase] Migrating ${this.concerts.length} local concert(s) to Supabase...`);
      } else {
        this.concerts = remoteConcerts.filter(c => !this.deletedConcertIds.includes(c.id));
        this.orders = remoteOrders;
        this.checkIns = remoteCheckIns;
      }

      const categoriesRepaired = this.repairAndDeduplicateConcertCategories();
      if (categoriesRepaired) {
        needsSync = true;
      }

      this.saveToFile();
      if (allowInitialSeedSync || needsSync) {
        await this.syncToSupabaseNow();
      }
      console.log(
        `[Supabase] Connected! Loaded ${this.users.length} users, ${this.concerts.length} concerts, ${this.orders.length} orders.`
      );
    } catch (err: any) {
      this.supabaseEnabled = false;
      this.supabaseError = err?.message || 'Gagal terhubung ke Supabase.';
      console.error('[Supabase] Init exception:', this.supabaseError);
    }
  }

  repairAndDeduplicateConcertCategories(): boolean {
    let changed = false;
    const seenCatIds = new Set<string>();

    for (const concert of this.concerts) {
      if (!Array.isArray(concert.categories) || concert.categories.length === 0) {
        const targetQuota = Math.max(100, Number(concert.totalQuota) || 950);
        const q1 = Math.max(1, Math.round(targetQuota * (100 / 950)));
        const q2 = Math.max(1, Math.round(targetQuota * (250 / 950)));
        const q3 = Math.max(1, targetQuota - q1 - q2);
        concert.categories = [
          {
            id: `${concert.id}-cat-vvip`,
            name: 'VVIP Soundcheck Experience',
            tier: 'VVIP',
            price: 3500000,
            color: '#2563EB',
            type: 'SEATED',
            quota: q1,
            availableSeats: q1,
            gate: 'Gate 1 VIP',
            benefits: ['Akses Soundcheck', 'Holographic Lanyard Pass', 'Kursi Terdepan'],
            rowPrefix: 'A,B',
            seatsPerRow: 16,
          },
          {
            id: `${concert.id}-cat-1`,
            name: 'CAT 1 VIP Numbered Seating',
            tier: 'VIP',
            price: 2400000,
            color: '#4F46E5',
            type: 'SEATED',
            quota: q2,
            availableSeats: q2,
            gate: 'Gate 2 VIP',
            benefits: ['Kursi Bernomor Central Floor', 'Souvenir Pass'],
            rowPrefix: 'C,D,E',
            seatsPerRow: 16,
          },
          {
            id: `${concert.id}-cat-2`,
            name: 'CAT 2 Festival Standing Pit',
            tier: 'FESTIVAL',
            price: 1650000,
            color: '#059669',
            type: 'STANDING',
            quota: q3,
            availableSeats: q3,
            gate: 'Gate 3 Festival',
            benefits: ['Akses Festival Standing', 'Nomor Antrean Queue'],
          },
        ];
        concert.totalQuota = concert.categories.reduce((acc, c) => acc + (Number(c.quota) || 0), 0);
        changed = true;
        console.log(`[DB] Repaired missing ticket categories for concert "${concert.title}" (${concert.id}).`);
      }

      for (let i = 0; i < concert.categories.length; i++) {
        const cat = concert.categories[i];
        let catId = cat.id;
        if (!catId || seenCatIds.has(catId)) {
          const oldId = catId;
          catId = `${concert.id}-cat-${i + 1}`;
          while (seenCatIds.has(catId)) {
            catId = `${concert.id}-cat-${i + 1}-${Math.floor(Math.random() * 10000)}`;
          }
          cat.id = catId;
          if (oldId && Array.isArray(concert.bookedSeats)) {
            concert.bookedSeats = concert.bookedSeats.map(s =>
              s.startsWith(`${oldId}-`) ? `${catId}-${s.slice(oldId.length + 1)}` : s
            );
          }
          for (const order of this.orders) {
            if (order.concertId === concert.id && order.catId === oldId) {
              order.catId = catId;
            }
          }
          changed = true;
        }
        seenCatIds.add(catId);
      }
    }

    return changed;
  }

  async refreshUsersFromSupabase(): Promise<void> {
    if (!this.supabase || !this.supabaseEnabled) return;
    try {
      const { data, error } = await this.supabase.from('users').select('*');
      if (!error && Array.isArray(data) && data.length > 0) {
        const remoteUsers = data.map(this.mapUserFromRow);
        const merged = [...remoteUsers];
        for (const localUser of this.users) {
          if (!merged.some(u => u.id === localUser.id || u.email.toLowerCase() === localUser.email.toLowerCase())) {
            merged.push(localUser);
          }
        }
        this.users = merged;
        this.knownUserIds = new Set(remoteUsers.map(u => u.id));
      }
    } catch {}
  }

  private mapUserFromRow = (row: any): User => ({
    id: row.id,
    name: row.name,
    email: row.email,
    nik: row.nik || undefined,
    role: row.role,
    phone: row.phone || undefined,
    avatar: row.avatar || undefined,
    passwordHash: row.password_hash,
    isActive: row.is_active !== false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });

  private mapUserToRow = (u: User) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    nik: u.nik || null,
    role: u.role,
    phone: u.phone || null,
    avatar: u.avatar || null,
    password_hash: u.passwordHash,
    is_active: u.isActive,
    created_at: u.createdAt,
    updated_at: u.updatedAt,
  });

  private mapCategoryFromRow = (row: any): { concertId: string; category: ConcertCategory } => ({
    concertId: row.concert_id,
    category: {
      id: row.id,
      name: row.name,
      tier: row.tier,
      price: Number(row.price) || 0,
      color: row.color || '#2563EB',
      type: row.type,
      quota: Number(row.quota) || 0,
      availableSeats: Number(row.available_seats ?? row.quota) || 0,
      gate: row.gate,
      benefits: Array.isArray(row.benefits) ? row.benefits : [],
      rowPrefix: row.row_prefix || undefined,
      seatsPerRow: row.seats_per_row !== null && row.seats_per_row !== undefined ? Number(row.seats_per_row) : undefined,
    },
  });

  private mapCategoryToRow = (cat: ConcertCategory, concertId: string) => ({
    id: cat.id,
    concert_id: concertId,
    name: cat.name,
    tier: cat.tier || 'TRIBUNE',
    price: Math.max(0, Math.round(Number(cat.price) || 0)),
    color: cat.color || '#2563EB',
    type: cat.type || 'SEATED',
    quota: Math.max(0, Math.round(Number(cat.quota) || 0)),
    available_seats: Math.max(0, Math.round(Number(cat.availableSeats ?? cat.quota) || 0)),
    gate: cat.gate || 'Main Gate',
    benefits: Array.isArray(cat.benefits) ? cat.benefits : [],
    row_prefix: cat.rowPrefix || null,
    seats_per_row: cat.seatsPerRow !== undefined ? Number(cat.seatsPerRow) : null,
  });

  private mapConcertFromRow = (row: any, categories: ConcertCategory[]): Concert => ({
    id: row.id,
    title: row.title,
    artist: row.artist,
    tourName: row.tour_name,
    genre: row.genre,
    venue: row.venue,
    city: row.city,
    date: row.date,
    doorsOpenTime: row.doors_open_time,
    showTime: row.show_time,
    posterUrl: row.poster_url,
    bannerUrl: row.banner_url,
    seatingPlanUrl: row.seating_plan_url || undefined,
    status: row.status,
    promoter: row.promoter,
    promoterId: row.promoter_id,
    ageLimit: row.age_limit,
    description: row.description,
    terms: row.terms,
    categories,
    bookedSeats: Array.isArray(row.booked_seats) ? row.booked_seats : [],
    totalQuota: Number(row.total_quota) || 0,
    totalSold: Number(row.total_sold) || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });

  private mapConcertToRow = (c: Concert, fallbackUserId: string) => {
    const validPromoterId = this.users.some(u => u.id === c.promoterId)
      ? c.promoterId
      : fallbackUserId;
    return {
      id: c.id,
      title: c.title,
      artist: c.artist,
      tour_name: c.tourName || c.title,
      genre: c.genre || 'Pop & R&B',
      venue: c.venue,
      city: c.city || 'Jakarta',
      date: c.date,
      doors_open_time: c.doorsOpenTime || '16:00',
      show_time: c.showTime || '19:30',
      poster_url: c.posterUrl || '',
      banner_url: c.bannerUrl || c.posterUrl || '',
      seating_plan_url: c.seatingPlanUrl || null,
      status: c.status || 'ON_SALE',
      promoter: c.promoter || 'SoundPass',
      promoter_id: validPromoterId,
      age_limit: c.ageLimit || 'Semua Umur',
      description: c.description || '',
      terms: c.terms || '',
      booked_seats: Array.isArray(c.bookedSeats) ? c.bookedSeats : [],
      total_quota: Math.max(0, Math.round(Number(c.totalQuota) || 0)),
      total_sold: Math.max(0, Math.round(Number(c.totalSold) || 0)),
      created_at: c.createdAt || new Date().toISOString(),
      updated_at: c.updatedAt || new Date().toISOString(),
    };
  };

  private mapOrderFromRow = (row: any): TicketOrder => ({
    id: row.id,
    orderNumber: row.order_number,
    concertId: row.concert_id,
    concertTitle: row.concert_title,
    artist: row.artist,
    tourName: row.tour_name,
    venue: row.venue,
    city: row.city,
    concertDate: row.concert_date,
    doorsOpenTime: row.doors_open_time,
    showTime: row.show_time,
    posterUrl: row.poster_url,
    catId: row.cat_id,
    catName: row.cat_name,
    catTier: row.cat_tier,
    catColor: row.cat_color,
    catType: row.cat_type,
    seatInfo: row.seat_info,
    gate: row.gate,
    userId: row.user_id,
    buyerName: row.buyer_name,
    buyerEmail: row.buyer_email,
    buyerPhone: row.buyer_phone,
    buyerNik: row.buyer_nik,
    ticketPrice: Number(row.ticket_price) || 0,
    taxAmount: Number(row.tax_amount) || 0,
    adminFee: Number(row.admin_fee) || 0,
    totalAmount: Number(row.total_amount) || 0,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    paidAt: row.paid_at || undefined,
    ticketCode: row.ticket_code,
    qrCodeDataUrl: row.qr_code_data_url,
    barcodeNumber: row.barcode_number,
    securityHash: row.security_hash,
    isCheckedIn: Boolean(row.is_checked_in),
    checkedInAt: row.checked_in_at || undefined,
    checkedInBy: row.checked_in_by || undefined,
    deviceInfo: row.device_info || undefined,
    purchasedAt: row.purchased_at,
  });

  private mapOrderToRow = (o: TicketOrder, fallbackUserId: string) => {
    const validUserId = this.users.some(u => u.id === o.userId) ? o.userId : fallbackUserId;
    return {
      id: o.id,
      order_number: o.orderNumber,
      concert_id: o.concertId,
      concert_title: o.concertTitle,
      artist: o.artist,
      tour_name: o.tourName || o.concertTitle,
      venue: o.venue,
      city: o.city,
      concert_date: o.concertDate,
      doors_open_time: o.doorsOpenTime || '16:00',
      show_time: o.showTime || '19:30',
      poster_url: o.posterUrl || '',
      cat_id: o.catId,
      cat_name: o.catName,
      cat_tier: o.catTier || 'TRIBUNE',
      cat_color: o.catColor || '#2563EB',
      cat_type: o.catType || 'SEATED',
      seat_info: o.seatInfo,
      gate: o.gate,
      user_id: validUserId,
      buyer_name: o.buyerName,
      buyer_email: o.buyerEmail,
      buyer_phone: o.buyerPhone,
      buyer_nik: o.buyerNik,
      ticket_price: Math.max(0, Math.round(Number(o.ticketPrice) || 0)),
      tax_amount: Math.max(0, Math.round(Number(o.taxAmount) || 0)),
      admin_fee: Math.max(0, Math.round(Number(o.adminFee) || 0)),
      total_amount: Math.max(0, Math.round(Number(o.totalAmount) || 0)),
      payment_method: o.paymentMethod || 'QRIS',
      payment_status: o.paymentStatus || 'PAID',
      paid_at: o.paidAt || null,
      ticket_code: o.ticketCode,
      qr_code_data_url: o.qrCodeDataUrl || '',
      barcode_number: o.barcodeNumber || '',
      security_hash: o.securityHash || '',
      is_checked_in: Boolean(o.isCheckedIn),
      checked_in_at: o.checkedInAt || null,
      checked_in_by: o.checkedInBy || null,
      device_info: o.deviceInfo || null,
      purchased_at: o.purchasedAt || new Date().toISOString(),
    };
  };

  private mapCheckInFromRow = (row: any): CheckInLog => ({
    id: row.id,
    orderId: row.order_id,
    ticketCode: row.ticket_code,
    concertId: row.concert_id,
    concertTitle: row.concert_title,
    catName: row.cat_name,
    buyerName: row.buyer_name,
    seatInfo: row.seat_info,
    gate: row.gate,
    checkedInAt: row.checked_in_at,
    checkedInByUserId: row.checked_in_by_user_id,
    checkedInByName: row.checked_in_by_name,
    validationMethod: row.validation_method,
    deviceInfo: row.device_info || undefined,
    status: row.status,
  });

  private mapCheckInToRow = (c: CheckInLog, fallbackUserId: string) => {
    const validOperatorId = this.users.some(u => u.id === c.checkedInByUserId)
      ? c.checkedInByUserId
      : fallbackUserId;
    return {
      id: c.id,
      order_id: c.orderId,
      ticket_code: c.ticketCode,
      concert_id: c.concertId,
      concert_title: c.concertTitle,
      cat_name: c.catName,
      buyer_name: c.buyerName,
      seat_info: c.seatInfo,
      gate: c.gate,
      checked_in_at: c.checkedInAt || new Date().toISOString(),
      checked_in_by_user_id: validOperatorId,
      checked_in_by_name: c.checkedInByName,
      validation_method: c.validationMethod || 'QR_CAMERA',
      device_info: c.deviceInfo || null,
      status: c.status || 'VALID',
    };
  };

  private queueSupabaseSync() {
    if (!this.supabase || !this.supabaseEnabled) return;
    this.syncQueue = this.syncQueue
      .then(() => this.performSupabaseSync())
      .catch(err => {
        console.error('[Supabase] Sync queue error:', err);
        return false;
      });
  }

  async syncToSupabaseNow(): Promise<boolean> {
    if (!this.supabase) return false;
    this.syncQueue = this.syncQueue.then(() => this.performSupabaseSync());
    return this.syncQueue;
  }

  private async performSupabaseSync(): Promise<boolean> {
    if (!this.supabase) return false;

    try {
      const fallbackUserId = this.users[0]?.id || 'usr-admin-1';

      const currentUserIds = new Set(this.users.map(u => u.id));
      const currentConcertIds = new Set(this.concerts.map(c => c.id));
      const currentCategoryRows: any[] = [];
      const currentCategoryIds = new Set<string>();
      for (const concert of this.concerts) {
        for (const cat of concert.categories || []) {
          currentCategoryIds.add(cat.id);
          currentCategoryRows.push(this.mapCategoryToRow(cat, concert.id));
        }
      }
      const currentOrderIds = new Set(this.orders.map(o => o.id));
      const currentCheckInIds = new Set(this.checkIns.map(c => c.id));

      // 1. Delete removed records (child tables before parent tables)
      const deletedCheckIns = [...this.knownCheckInIds].filter(id => !currentCheckInIds.has(id));
      if (deletedCheckIns.length > 0) {
        await this.supabase.from('check_in_logs').delete().in('id', deletedCheckIns);
      }

      const deletedOrders = [...this.knownOrderIds].filter(id => !currentOrderIds.has(id));
      if (deletedOrders.length > 0) {
        await this.supabase.from('ticket_orders').delete().in('id', deletedOrders);
      }

      const deletedCats = [...this.knownCategoryIds].filter(id => !currentCategoryIds.has(id));
      if (deletedCats.length > 0) {
        await this.supabase.from('concert_categories').delete().in('id', deletedCats);
      }

      const deletedConcerts = [...this.knownConcertIds].filter(id => !currentConcertIds.has(id));
      if (deletedConcerts.length > 0) {
        await this.supabase.from('concerts').delete().in('id', deletedConcerts);
      }

      const deletedUsers = [...this.knownUserIds].filter(id => !currentUserIds.has(id));
      if (deletedUsers.length > 0) {
        await this.supabase.from('users').delete().in('id', deletedUsers);
      }

      // 2. Upsert users
      if (this.users.length > 0) {
        const { error } = await this.supabase
          .from('users')
          .upsert(this.users.map(this.mapUserToRow), { onConflict: 'id' });
        if (error) throw new Error(`Users sync: ${error.message}`);
      }

      // 3. Upsert concerts
      if (this.concerts.length > 0) {
        const { error } = await this.supabase
          .from('concerts')
          .upsert(this.concerts.map(c => this.mapConcertToRow(c, fallbackUserId)), { onConflict: 'id' });
        if (error) throw new Error(`Concerts sync: ${error.message}`);
      }

      // 4. Insert brand-new categories first (with available_seats >= 1 if any) so FK & order triggers pass
      const newCategoryRows = currentCategoryRows.filter(row => !this.knownCategoryIds.has(row.id));
      if (newCategoryRows.length > 0) {
        const seedRows = newCategoryRows.map(r => ({
          ...r,
          available_seats: Math.max(1, r.available_seats),
          quota: Math.max(1, r.quota),
        }));
        const { error } = await this.supabase
          .from('concert_categories')
          .upsert(seedRows, { onConflict: 'id' });
        if (error) throw new Error(`New categories sync: ${error.message}`);
      }

      // 5. Upsert ticket_orders
      if (this.orders.length > 0) {
        const { error } = await this.supabase
          .from('ticket_orders')
          .upsert(this.orders.map(o => this.mapOrderToRow(o, fallbackUserId)), { onConflict: 'id' });
        if (error) throw new Error(`Orders sync: ${error.message}`);
      }

      // 6. Upsert final authoritative concert_categories & concerts (exact quota, available_seats, total_sold)
      if (currentCategoryRows.length > 0) {
        const { error } = await this.supabase
          .from('concert_categories')
          .upsert(currentCategoryRows, { onConflict: 'id' });
        if (error) throw new Error(`Categories sync: ${error.message}`);
      }

      if (this.concerts.length > 0) {
        const { error } = await this.supabase
          .from('concerts')
          .upsert(this.concerts.map(c => this.mapConcertToRow(c, fallbackUserId)), { onConflict: 'id' });
        if (error) throw new Error(`Concerts final sync: ${error.message}`);
      }

      // 7. Upsert check_in_logs
      if (this.checkIns.length > 0) {
        const { error } = await this.supabase
          .from('check_in_logs')
          .upsert(this.checkIns.map(c => this.mapCheckInToRow(c, fallbackUserId)), { onConflict: 'id' });
        if (error) throw new Error(`Check-ins sync: ${error.message}`);
      }

      this.knownUserIds = currentUserIds;
      this.knownConcertIds = currentConcertIds;
      this.knownCategoryIds = currentCategoryIds;
      this.knownOrderIds = currentOrderIds;
      this.knownCheckInIds = currentCheckInIds;
      this.supabaseEnabled = true;
      this.supabaseError = null;
      this.lastSupabaseSyncAt = new Date().toISOString();
      return true;
    } catch (err: any) {
      this.supabaseError = err?.message || 'Gagal sinkronisasi ke Supabase.';
      console.error('[Supabase] Sync failed:', this.supabaseError);
      return false;
    }
  }

  private ensureDirectoryExists() {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    } catch (err) {
      console.error('Failed to create database directory:', err);
    }
  }

  loadFromFile() {
    try {
      const sourcePath = fs.existsSync(this.filePath)
        ? this.filePath
        : IS_VERCEL && fs.existsSync(BUNDLED_DB_FILE_PATH)
          ? BUNDLED_DB_FILE_PATH
          : null;

      if (sourcePath) {
        const raw = fs.readFileSync(sourcePath, 'utf-8');
        if (raw.trim()) {
          const parsed = JSON.parse(raw);
          if (parsed && (Array.isArray(parsed.concerts) || parsed.version || parsed.system)) {
            this.deletedConcertIds = Array.isArray(parsed.deletedConcertIds) ? parsed.deletedConcertIds : ['cct-1', 'cct-2', 'cct-3'];
            this.users = Array.isArray(parsed.users) ? parsed.users : [];
            const loadedConcerts = Array.isArray(parsed.concerts) ? parsed.concerts : [];
            const mockIds = ['cct-1', 'cct-2', 'cct-3'];
            this.concerts = loadedConcerts.filter((c: any) => !this.deletedConcertIds.includes(c.id) && !mockIds.includes(c.id));
            this.orders = Array.isArray(parsed.orders) ? parsed.orders : [];
            this.checkIns = Array.isArray(parsed.checkIns) ? parsed.checkIns : [];
            this.lastSavedAt = parsed.lastSavedAt || new Date().toISOString();

            if (this.users.length === 0) {
              this.seedDefaultUsers();
            }
            if (this.repairAndDeduplicateConcertCategories()) {
              this.saveToFile();
            }
            console.log(`[DB] Loaded local cache from ${sourcePath}. Concerts: ${this.concerts.length}`);
            return;
          }
        }
      }
    } catch (err) {
      console.error('[DB] Error loading persistent concert data:', err);
    }

    this.seedDefaultUsers();
    this.concerts = [];
    this.orders = [];
    this.checkIns = [];
    this.deletedConcertIds = ['cct-1', 'cct-2', 'cct-3'];
    this.saveToFile();
  }

  seedDefaultUsers() {
    const adminHash = bcrypt.hashSync('admin123', 10);
    const promoterHash = bcrypt.hashSync('promoter123', 10);
    const buyerHash = bcrypt.hashSync('buyer123', 10);

    this.users = [
      {
        id: 'usr-admin-1',
        name: 'SoundPass Master Admin',
        email: 'admin@soundpass.id',
        role: 'ADMIN',
        phone: '081299887766',
        avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150',
        passwordHash: adminHash,
        isActive: true,
        createdAt: '2026-01-01T08:00:00Z',
        updatedAt: '2026-01-01T08:00:00Z',
      },
      {
        id: 'usr-promoter-1',
        name: 'Live Nation & SoundVerse Asia',
        email: 'promoter@soundpass.id',
        role: 'PROMOTER',
        phone: '081388776655',
        avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150',
        passwordHash: promoterHash,
        isActive: true,
        createdAt: '2026-01-10T09:00:00Z',
        updatedAt: '2026-01-10T09:00:00Z',
      },
      {
        id: 'usr-buyer-1',
        name: 'Ananda Pratama',
        email: 'buyer@soundpass.id',
        nik: '3174092801990001',
        role: 'BUYER',
        phone: '085711223344',
        avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
        passwordHash: buyerHash,
        isActive: true,
        createdAt: '2026-01-15T10:00:00Z',
        updatedAt: '2026-01-15T10:00:00Z',
      },
    ];
  }

  seedDefaultConcerts() {
    this.concerts = [];
  }

  saveToFile(): boolean {
    try {
      this.ensureDirectoryExists();
      this.lastSavedAt = new Date().toISOString();
      const payload = {
        version: '2.0.0',
        system: 'SoundPass Concert E-Ticket Platform',
        initialized: true,
        lastSavedAt: this.lastSavedAt,
        deletedConcertIds: this.deletedConcertIds,
        users: this.users,
        concerts: this.concerts,
        orders: this.orders,
        checkIns: this.checkIns,
      };

      const tempPath = `${this.filePath}.tmp`;
      fs.writeFileSync(tempPath, JSON.stringify(payload, null, 2), 'utf-8');
      fs.renameSync(tempPath, this.filePath);
      return true;
    } catch (err) {
      console.error('[DB] Failed to save concert database to disk:', err);
      return false;
    }
  }

  save(): boolean {
    const fileOk = this.saveToFile();
    this.queueSupabaseSync();
    return fileOk;
  }

  async saveAndSync(): Promise<boolean> {
    const fileOk = this.saveToFile();
    if (!this.supabase) {
      this.initSupabaseClient();
    }
    if (this.supabase) {
      const supaOk = await this.syncToSupabaseNow();
      return IS_VERCEL ? supaOk : fileOk && supaOk;
    }
    return fileOk;
  }

  async deleteConcert(id: string): Promise<boolean> {
    if (!this.deletedConcertIds.includes(id)) {
      this.deletedConcertIds.push(id);
    }
    this.concerts = this.concerts.filter(c => c.id !== id);
    this.orders = this.orders.filter(o => o.concertId !== id);
    this.checkIns = this.checkIns.filter(c => c.concertId !== id);
    return this.saveAndSync();
  }

  restore(payload: any): { success: boolean; message: string } {
    try {
      if (!payload || typeof payload !== 'object') {
        return { success: false, message: 'Format berkas cadangan konser tidak valid.' };
      }

      if (Array.isArray(payload.concerts)) {
        this.concerts = payload.concerts;
      }
      if (Array.isArray(payload.users)) {
        this.users = payload.users;
      }
      if (Array.isArray(payload.orders)) {
        this.orders = payload.orders;
      }
      if (Array.isArray(payload.checkIns)) {
        this.checkIns = payload.checkIns;
      }

      this.save();
      return {
        success: true,
        message: `Database konser berhasil dipulihkan! (${this.concerts.length} Konser, ${this.orders.length} Tiket Pesanan, ${this.users.length} Akun)`,
      };
    } catch (err: any) {
      return { success: false, message: `Gagal memulihkan database konser: ${err.message}` };
    }
  }
}

export const db = new ConcertDatabaseStore();
