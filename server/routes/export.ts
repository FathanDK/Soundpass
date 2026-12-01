import { Router } from 'express';
import * as XLSX from 'xlsx';
import { db } from '../db.js';
import { authMiddleware, requireRole } from '../auth.js';

const router = Router();

// EXPORT Concert Guest List / Ticket Orders to Excel
router.get('/registrations', authMiddleware, requireRole('ADMIN', 'PROMOTER'), (req, res) => {
  const { concertId, eventId } = req.query;
  const targetId = (concertId || eventId) as string | undefined;

  let orders = [...db.orders];
  if (targetId && targetId !== 'all') {
    orders = orders.filter(o => o.concertId === targetId);
  }

  const rows = orders.map((o, idx) => ({
    No: idx + 1,
    'No. Pesanan': o.orderNumber,
    'Kode Tiket': o.ticketCode,
    'Nama Konser': o.concertTitle,
    Artis: o.artist,
    Kategori: o.catName,
    'Posisi / Kursi': o.seatInfo,
    Gate: o.gate,
    'Nama Pembeli': o.buyerName,
    'NIK / Paspor': o.buyerNik,
    Email: o.buyerEmail,
    'No. WhatsApp': o.buyerPhone,
    'Harga Tiket (Rp)': o.ticketPrice,
    'Pajak 10% (Rp)': o.taxAmount,
    'Biaya Layanan (Rp)': o.adminFee,
    'Total Bayar (Rp)': o.totalAmount,
    'Metode Pembayaran': o.paymentMethod,
    'Status Pembayaran': o.paymentStatus,
    'Status Check-In': o.isCheckedIn ? 'SUDAH HADIR' : 'BELUM',
    'Waktu Check-In': o.checkedInAt || '-',
    'Tanggal Transaksi': o.purchasedAt,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Daftar_Penonton_Konser');

  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const filename = `Data_Penonton_SoundPass_${new Date().toISOString().slice(0, 10)}.xlsx`;

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
});

// EXPORT Concert Catalog & Revenue
router.get('/events', authMiddleware, requireRole('ADMIN', 'PROMOTER'), (_req, res) => {
  const rows = db.concerts.map((c, idx) => {
    const concertOrders = db.orders.filter(o => o.concertId === c.id && o.paymentStatus === 'PAID');
    const rev = concertOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    return {
      No: idx + 1,
      'Judul Konser': c.title,
      Artis: c.artist,
      'Nama Tour': c.tourName,
      Genre: c.genre,
      Venue: c.venue,
      Kota: c.city,
      'Tanggal Show': c.date,
      'Waktu Show': `${c.doorsOpenTime} - ${c.showTime}`,
      Status: c.status,
      Promotor: c.promoter,
      'Total Kuota Tiket': c.totalQuota,
      'Tiket Terjual': concertOrders.length,
      'Total Pendapatan Bruto (Rp)': rev,
    };
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Data_Konser_SoundPass');

  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const filename = `Laporan_Konser_SoundPass_${new Date().toISOString().slice(0, 10)}.xlsx`;

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
});

// EXPORT Gate Check-In Audit Logs
router.get('/checkins', authMiddleware, requireRole('ADMIN', 'PROMOTER'), (_req, res) => {
  const rows = db.checkIns.map((l, idx) => ({
    No: idx + 1,
    'Kode Tiket': l.ticketCode,
    'Nama Penonton': l.buyerName,
    'Nama Konser': l.concertTitle,
    Kategori: l.catName,
    'Kursi / QN': l.seatInfo,
    Gate: l.gate,
    'Waktu Masuk': l.checkedInAt,
    'Petugas Scanner': l.checkedInByName,
    'Metode Validasi': l.validationMethod,
    Status: l.status,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Audit_Log_Gate_Masuk');

  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const filename = `Presensi_Gate_Konser_${new Date().toISOString().slice(0, 10)}.xlsx`;

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
});

export default router;
