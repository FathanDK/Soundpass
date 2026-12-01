import { Router } from 'express';
import { db } from '../db.js';
import { authMiddleware, requireRole, AuthRequest } from '../auth.js';
import { CheckInLog } from '../types.js';

const router = Router();

// SCAN or VALIDATE Concert Ticket QR Code at Gate
router.post('/scan', authMiddleware, requireRole('ADMIN', 'PROMOTER'), async (req: AuthRequest, res) => {
  const { ticketCode, concertId, eventId, deviceInfo } = req.body;
  const operator = req.user!;
  const targetConcertId = concertId || eventId;

  if (!ticketCode || typeof ticketCode !== 'string') {
    res.status(400).json({ error: 'Kode tiket atau QR Code tidak terbaca.' });
    return;
  }

  const cleanCode = ticketCode.trim().toUpperCase();

  // Find ticket order by ticketCode or order ID or barcode
  const order = db.orders.find(
    o =>
      o.ticketCode.toUpperCase() === cleanCode ||
      o.id.toUpperCase() === cleanCode ||
      (o.barcodeNumber && o.barcodeNumber === cleanCode)
  );

  if (!order) {
    res.status(404).json({
      error: 'Tiket PALSU atau tidak terdaftar! Data tidak ditemukan dalam sistem SoundPass.',
      code: 'TICKET_NOT_FOUND',
      scannedCode: cleanCode,
    });
    return;
  }

  // Check concert match
  if (targetConcertId && targetConcertId !== 'all' && order.concertId !== targetConcertId) {
    const concert = db.concerts.find(c => c.id === order.concertId);
    res.status(400).json({
      error: `Tiket ini bukan untuk show ini! Tiket terdaftar untuk konser: "${concert?.title || order.concertTitle}".`,
      code: 'CONCERT_MISMATCH',
      registeredConcertTitle: concert?.title,
    });
    return;
  }

  // Check payment status
  if (order.paymentStatus !== 'PAID') {
    res.status(400).json({
      error: 'Pembayaran tiket ini belum terverifikasi (Belum Lunas).',
      code: 'PAYMENT_UNPAID',
      order,
    });
    return;
  }

  // ANTI-FRAUD / ANTI-DUPLICATE: Check if already used
  if (order.isCheckedIn) {
    const previousLog = db.checkIns.find(c => c.orderId === order.id);
    res.status(409).json({
      error: 'PERINGATAN: Tiket ini SUDAH DIGUNAKAN untuk check-in sebelumnya!',
      code: 'ALREADY_CHECKED_IN',
      order,
      firstCheckedInAt: order.checkedInAt,
      firstCheckedInBy: order.checkedInBy || previousLog?.checkedInByName,
    });
    return;
  }

  // Process Gate Check-in
  const now = new Date().toISOString();
  order.isCheckedIn = true;
  order.checkedInAt = now;
  order.checkedInBy = operator.name;
  order.deviceInfo = deviceInfo || 'Gate Scanner';

  const log: CheckInLog = {
    id: `chk-${Date.now()}`,
    orderId: order.id,
    ticketCode: order.ticketCode,
    concertId: order.concertId,
    concertTitle: order.concertTitle,
    catName: order.catName,
    buyerName: order.buyerName,
    seatInfo: order.seatInfo,
    gate: order.gate,
    checkedInAt: now,
    checkedInByUserId: operator.id,
    checkedInByName: operator.name,
    validationMethod: 'QR_CAMERA',
    deviceInfo: deviceInfo || 'Gate Entrance Scanner',
    status: 'VALID',
  };

  db.checkIns.unshift(log);
  await db.saveAndSync();

  res.json({
    message: 'VERIFIKASI GATE BERHASIL! Silakan masuk ke area venue.',
    order,
    registration: order,
    checkInLog: log,
  });
});

// MANUAL check-in by Ticket Code
router.post('/manual', authMiddleware, requireRole('ADMIN', 'PROMOTER'), async (req: AuthRequest, res) => {
  const { registrationId, orderId } = req.body;
  const operator = req.user!;
  const targetId = orderId || registrationId;

  const order = db.orders.find(o => o.id === targetId || o.ticketCode === targetId);
  if (!order) {
    res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    return;
  }

  if (order.isCheckedIn) {
    res.status(409).json({
      error: 'Tiket ini sudah pernah check-in sebelumnya.',
      order,
    });
    return;
  }

  const now = new Date().toISOString();
  order.isCheckedIn = true;
  order.checkedInAt = now;
  order.checkedInBy = operator.name;

  const log: CheckInLog = {
    id: `chk-${Date.now()}`,
    orderId: order.id,
    ticketCode: order.ticketCode,
    concertId: order.concertId,
    concertTitle: order.concertTitle,
    catName: order.catName,
    buyerName: order.buyerName,
    seatInfo: order.seatInfo,
    gate: order.gate,
    checkedInAt: now,
    checkedInByUserId: operator.id,
    checkedInByName: operator.name,
    validationMethod: 'MANUAL_CODE',
    deviceInfo: 'Validasi Manual Loket Gate',
    status: 'VALID',
  };

  db.checkIns.unshift(log);
  await db.saveAndSync();

  res.json({
    message: 'Check-in manual loket gate berhasil.',
    order,
    registration: order,
    checkInLog: log,
  });
});

// GET check-in logs list
router.get('/', authMiddleware, requireRole('ADMIN', 'PROMOTER'), (req: AuthRequest, res) => {
  const { concertId, eventId, search } = req.query;
  const operator = req.user!;
  const targetConcertId = (concertId || eventId) as string | undefined;

  let logs = [...db.checkIns];

  if (operator.role === 'PROMOTER') {
    const myConcertIds = db.concerts.filter(c => c.promoterId === operator.id).map(c => c.id);
    if (targetConcertId && targetConcertId !== 'all') {
      logs = logs.filter(c => c.concertId === targetConcertId);
    } else {
      logs = logs.filter(c => myConcertIds.includes(c.concertId));
    }
  } else if (operator.role === 'ADMIN') {
    if (targetConcertId && targetConcertId !== 'all') {
      logs = logs.filter(c => c.concertId === targetConcertId);
    }
  }

  if (search && typeof search === 'string' && search.trim() !== '') {
    const q = search.trim().toLowerCase();
    logs = logs.filter(
      l =>
        l.buyerName.toLowerCase().includes(q) ||
        l.ticketCode.toLowerCase().includes(q) ||
        l.concertTitle.toLowerCase().includes(q) ||
        l.catName.toLowerCase().includes(q) ||
        l.gate.toLowerCase().includes(q)
    );
  }

  res.json({ checkIns: logs });
});

export default router;
