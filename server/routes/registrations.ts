import { Router } from 'express';
import QRCode from 'qrcode';
import { db } from '../db.js';
import { authMiddleware, AuthRequest } from '../auth.js';
import { TicketOrder, PaymentMethod } from '../types.js';
import { sendETicketEmail } from '../services/mailer.js';

const router = Router();

// GET all orders / tickets
// - Buyer: only sees their own tickets
// - Promoter / Admin: sees all tickets (can filter by concertId)
router.get('/', authMiddleware, (req: AuthRequest, res) => {
  const { concertId, eventId, status, search } = req.query;
  const user = req.user!;
  const targetConcertId = (concertId || eventId) as string | undefined;

  let list = [...db.orders];

  if (user.role === 'BUYER') {
    list = list.filter(o => o.userId === user.id);
  } else if (user.role === 'PROMOTER') {
    const myConcertIds = db.concerts.filter(c => c.promoterId === user.id).map(c => c.id);
    if (targetConcertId && targetConcertId !== 'all') {
      list = list.filter(o => o.concertId === targetConcertId);
    } else {
      list = list.filter(o => myConcertIds.includes(o.concertId));
    }
  } else if (user.role === 'ADMIN') {
    if (targetConcertId && targetConcertId !== 'all') {
      list = list.filter(o => o.concertId === targetConcertId);
    }
  }

  if (status && typeof status === 'string' && status !== 'all') {
    list = list.filter(o => o.paymentStatus === status);
  }

  if (search && typeof search === 'string' && search.trim() !== '') {
    const q = search.trim().toLowerCase();
    list = list.filter(
      o =>
        o.buyerName.toLowerCase().includes(q) ||
        o.ticketCode.toLowerCase().includes(q) ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.concertTitle.toLowerCase().includes(q) ||
        (o.buyerEmail && o.buyerEmail.toLowerCase().includes(q))
    );
  }

  // Sort by purchase time descending
  list.sort((a, b) => new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime());

  res.json({ orders: list, registrations: list });
});

// GET single ticket order by ID or Ticket Code
router.get('/:idOrCode', authMiddleware, (req: AuthRequest, res) => {
  const param = req.params.idOrCode;
  const order = db.orders.find(o => o.id === param || o.ticketCode === param || o.orderNumber === param);

  if (!order) {
    res.status(404).json({ error: 'Tiket konser tidak ditemukan.' });
    return;
  }

  const user = req.user!;
  if (user.role === 'BUYER' && order.userId !== user.id) {
    res.status(403).json({ error: 'Anda tidak memiliki akses untuk melihat tiket ini.' });
    return;
  }

  res.json({ order, registration: order });
});

// POST purchase concert ticket (Buy E-Ticket)
router.post('/', authMiddleware, async (req: AuthRequest, res) => {
  const {
    concertId,
    eventId,
    catId,
    seatRow,
    seatNumber,
    buyerName,
    buyerEmail,
    buyerPhone,
    buyerNik,
    paymentMethod,
    quantity = 1,
  } = req.body;

  const targetConcertId = concertId || eventId;
  const currentUser = req.user!;

  if (!targetConcertId || !catId) {
    res.status(400).json({ error: 'Konser dan Kategori Tiket (CAT) wajib dipilih.' });
    return;
  }

  const concert = db.concerts.find(c => c.id === targetConcertId);
  if (!concert) {
    res.status(404).json({ error: 'Konser tidak ditemukan.' });
    return;
  }

  const cat = concert.categories.find(c => c.id === catId);
  if (!cat) {
    res.status(404).json({ error: 'Kategori tiket tidak ditemukan.' });
    return;
  }

  if (cat.availableSeats <= 0) {
    res.status(400).json({ error: `Maaf, tiket kategori ${cat.name} sudah habis terjual (Sold Out).` });
    return;
  }

  // Determine seat assignment or queue number
  let seatKey = '';
  let seatInfo = '';

  if (cat.type === 'SEATED') {
    const selectedRow = seatRow || 'A';
    const selectedNum = Number(seatNumber) || 1;
    seatKey = `${cat.id}-${selectedRow}-${selectedNum}`;

    if (!concert.bookedSeats) concert.bookedSeats = [];

    // Check if seat already booked
    if (concert.bookedSeats.includes(seatKey)) {
      res.status(409).json({
        error: `Kursi Baris ${selectedRow} No. ${selectedNum} sudah dipesan orang lain. Silakan pilih kursi lain di denah.`,
      });
      return;
    }

    concert.bookedSeats.push(seatKey);
    seatInfo = `Row ${selectedRow} - Seat ${String(selectedNum).padStart(2, '0')}`;
  } else {
    // Standing queue number
    const currentStandingCount = db.orders.filter(o => o.concertId === concert.id && o.catId === cat.id).length + 1;
    seatInfo = `Queue #${String(currentStandingCount).padStart(4, '0')} (Standing)`;
  }

  // Decrement CAT quota & availability (e.g., from 2000 to 1999)
  const purchaseQty = Math.max(1, Number(quantity) || 1);
  const currentQuota = Number(cat.quota ?? cat.availableSeats) || 0;
  const newQuota = Math.max(0, currentQuota - purchaseQty);
  cat.quota = newQuota;
  cat.availableSeats = newQuota;
  concert.totalSold = (concert.totalSold || 0) + purchaseQty;
  concert.totalQuota = concert.categories.reduce((acc, c) => acc + (Number(c.quota) || 0), 0);
  concert.updatedAt = new Date().toISOString();

  // Calculate fees
  const ticketPrice = cat.price;
  const taxAmount = Math.round(ticketPrice * 0.10); // 10% Government Entertainment Tax
  const adminFee = 15000; // Rp 15.000 Platform Service Fee
  const totalAmount = ticketPrice + taxAmount + adminFee;

  // Generate Unique Ticket Code & Barcode
  const randomHex = Math.floor(10000 + Math.random() * 90000);
  const cleanCatTier = cat.tier || 'CAT';
  const ticketCode = `TKT-${concert.id.toUpperCase().replace('CCT-', 'SP')}-${cleanCatTier}-${randomHex}`;
  const orderNumber = `ORD-2026-${Date.now().toString().slice(-6)}`;
  const barcodeNumber = `899${Date.now().toString().slice(-9)}`;
  const securityHash = `AUTH-${Buffer.from(`${ticketCode}-${buyerEmail || currentUser.email}`).toString('base64').slice(0, 16)}`;

  // Generate QR Code Data URL
  let qrCodeDataUrl = '';
  try {
    qrCodeDataUrl = await QRCode.toDataURL(ticketCode, {
      width: 320,
      margin: 1,
      color: {
        dark: '#0a0a0c',
        light: '#ffffff',
      },
    });
  } catch (err) {
    console.error('Failed to generate QR Code:', err);
  }

  const now = new Date().toISOString();

  const newOrder: TicketOrder = {
    id: `tkt-${Date.now()}`,
    orderNumber,
    concertId: concert.id,
    concertTitle: concert.title,
    artist: concert.artist,
    tourName: concert.tourName,
    venue: concert.venue,
    city: concert.city,
    concertDate: concert.date,
    doorsOpenTime: concert.doorsOpenTime,
    showTime: concert.showTime,
    posterUrl: concert.posterUrl,

    catId: cat.id,
    catName: cat.name,
    catTier: cat.tier,
    catColor: cat.color,
    catType: cat.type,
    seatInfo,
    gate: cat.gate,

    userId: currentUser.id,
    buyerName: buyerName?.trim() || currentUser.name,
    buyerEmail: buyerEmail?.trim() || currentUser.email,
    buyerPhone: buyerPhone?.trim() || currentUser.phone || '08123456789',
    buyerNik: buyerNik?.trim() || currentUser.nik || '3174092801990001',

    ticketPrice,
    taxAmount,
    adminFee,
    totalAmount,

    paymentMethod: (paymentMethod as PaymentMethod) || 'QRIS',
    paymentStatus: 'PAID',
    paidAt: now,

    ticketCode,
    qrCodeDataUrl,
    barcodeNumber,
    securityHash,

    isCheckedIn: false,
    purchasedAt: now,
  };

  db.orders.unshift(newOrder);
  await db.saveAndSync();

  const emailDelivery = await sendETicketEmail(newOrder);

  res.status(201).json({
    message: emailDelivery.sent
      ? `Pembelian Tiket Berhasil! E-Ticket digital resmi telah diterbitkan dan dikirim ke ${emailDelivery.recipient}.`
      : 'Pembelian Tiket Berhasil! E-Ticket digital resmi telah diterbitkan.',
    order: newOrder,
    registration: newOrder,
    concert,
    emailDelivery,
  });
});

// POST send / resend E-Ticket to buyer email
router.post('/:id/send-email', authMiddleware, async (req: AuthRequest, res) => {
  const order = db.orders.find(o => o.id === req.params.id || o.ticketCode === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    return;
  }

  const user = req.user!;
  if (user.role === 'BUYER' && order.userId !== user.id) {
    res.status(403).json({ error: 'Anda tidak memiliki akses ke tiket ini.' });
    return;
  }

  const targetEmail = typeof req.body?.email === 'string' && req.body.email.trim()
    ? req.body.email.trim()
    : order.buyerEmail;

  let qrCodeDataUrl = order.qrCodeDataUrl;
  if (!qrCodeDataUrl) {
    try {
      qrCodeDataUrl = await QRCode.toDataURL(order.ticketCode, {
        width: 320,
        margin: 1,
        color: { dark: '#0a0a0c', light: '#ffffff' },
      });
    } catch {}
  }

  const deliveryResult = await sendETicketEmail({
    ...order,
    qrCodeDataUrl,
    buyerEmail: targetEmail,
  });

  if (!deliveryResult.sent) {
    res.status(400).json({
      error: deliveryResult.reason || 'Gagal mengirim E-Ticket ke email.',
      emailDelivery: deliveryResult,
    });
    return;
  }

  res.json({
    message: `E-Ticket berhasil dikirim ke ${deliveryResult.recipient}.`,
    emailDelivery: deliveryResult,
  });
});

// CANCEL / REFUND Ticket Order (Admin or Promoter)
router.delete('/:id', authMiddleware, async (req: AuthRequest, res) => {
  const index = db.orders.findIndex(o => o.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: 'Data tiket tidak ditemukan.' });
    return;
  }

  const order = db.orders[index];
  const user = req.user!;

  if (user.role === 'BUYER' && order.userId !== user.id) {
    res.status(403).json({ error: 'Anda tidak dapat membatalkan tiket orang lain.' });
    return;
  }

  if (order.isCheckedIn) {
    res.status(400).json({ error: 'Tiket tidak dapat dibatalkan karena telah digunakan check-in di gate venue.' });
    return;
  }

  // Restore seat & quota
  const concert = db.concerts.find(c => c.id === order.concertId);
  if (concert) {
    const cat = concert.categories.find(c => c.id === order.catId);
    if (cat) {
      cat.quota = (Number(cat.quota) || 0) + 1;
      cat.availableSeats = (Number(cat.availableSeats) || 0) + 1;
    }
    concert.totalSold = Math.max(0, (concert.totalSold || 1) - 1);
    concert.totalQuota = concert.categories.reduce((acc, c) => acc + (Number(c.quota) || 0), 0);

    // Free booked seat
    if (concert.bookedSeats) {
      concert.bookedSeats = concert.bookedSeats.filter(s => !s.includes(order.seatInfo.replace(/\s+/g, '')));
    }
  }

  const deleted = db.orders.splice(index, 1)[0];
  db.checkIns = db.checkIns.filter(c => c.orderId !== deleted.id);
  await db.saveAndSync();

  res.json({
    message: `Tiket "${deleted.ticketCode}" (${deleted.concertTitle}) berhasil dibatalkan.`,
    order: deleted,
  });
});

export default router;
