import { Router, Request, Response } from 'express';
import { db } from '../db.js';
import { authMiddleware, requireRole } from '../auth.js';
import { verifyEmailConfig } from '../services/mailer.js';

const router = Router();

// GET database persistent status & statistics
router.get('/status', (_req: Request, res: Response) => {
  const paidOrders = db.orders.filter(o => o.paymentStatus === 'PAID');
  const totalRevenue = paidOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  res.json({
    status: db.supabaseEnabled ? 'ACTIVE_SUPABASE' : 'ACTIVE_PERSISTENT',
    isPersistent: true,
    supabaseEnabled: db.supabaseEnabled,
    supabaseError: db.supabaseError,
    storageType: db.supabaseEnabled ? 'SUPABASE_POSTGRESQL' : 'JSON_DISK_PERSISTENCE + RELATIONAL_LAYER',
    storagePath: db.supabaseEnabled ? 'Supabase Cloud PostgreSQL' : db.filePath,
    lastSavedAt: db.lastSupabaseSyncAt || db.lastSavedAt,
    counts: {
      concerts: db.concerts.length,
      events: db.concerts.length,
      users: db.users.length,
      orders: db.orders.length,
      registrations: db.orders.length,
      checkIns: db.checkIns.length,
      totalRevenue,
    },
    message: db.supabaseEnabled
      ? 'Terhubung langsung ke Supabase PostgreSQL dan tersinkronisasi otomatis.'
      : 'Data tiket konser tersimpan permanen di disk dan aman dari restart/update aplikasi.',
  });
});

// GET SMTP email delivery health (boolean & error status only, no secrets)
router.get('/email-check', async (_req: Request, res: Response) => {
  const result = await verifyEmailConfig();
  res.json(result);
});

// GET complete database backup for download (.json)
router.get('/backup', authMiddleware, requireRole('ADMIN', 'PROMOTER'), (_req: Request, res: Response) => {
  const backupData = {
    exportDate: new Date().toISOString(),
    system: 'SoundPass Concert E-Ticket Platform',
    version: '2.0.0',
    data: {
      users: db.users,
      concerts: db.concerts,
      orders: db.orders,
      checkIns: db.checkIns,
    },
  };

  const filename = `Backup_SoundPass_Database_${new Date().toISOString().slice(0, 10)}.json`;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(JSON.stringify(backupData, null, 2));
});

// POST restore database from JSON backup payload
router.post('/restore', authMiddleware, requireRole('ADMIN', 'PROMOTER'), async (req: Request, res: Response) => {
  const body = req.body;
  const payloadToRestore = body.data ? body.data : body;

  const result = db.restore(payloadToRestore);
  if (!result.success) {
    res.status(400).json({ error: result.message });
    return;
  }

  if (db.supabaseEnabled) {
    await db.syncToSupabaseNow();
  }

  res.json({
    message: result.message,
    counts: {
      concerts: db.concerts.length,
      users: db.users.length,
      orders: db.orders.length,
      checkIns: db.checkIns.length,
    },
  });
});

// POST manual save now
router.post('/save-now', authMiddleware, requireRole('ADMIN', 'PROMOTER'), async (_req: Request, res: Response) => {
  const ok = db.save();
  const supaOk = db.supabaseEnabled ? await db.syncToSupabaseNow() : true;
  if (ok && supaOk) {
    res.json({
      message: db.supabaseEnabled
        ? 'Seluruh data konser dan tiket berhasil disinkronkan ke Supabase PostgreSQL.'
        : 'Seluruh data konser dan tiket berhasil disinkronkan ke penyimpanan permanen.',
      lastSavedAt: db.lastSupabaseSyncAt || db.lastSavedAt,
    });
  } else {
    res.status(500).json({ error: db.supabaseError || 'Gagal menyimpan data ke database.' });
  }
});

// POST seed sample concerts
router.post('/seed-sample', authMiddleware, requireRole('ADMIN', 'PROMOTER'), (_req: Request, res: Response) => {
  db.seedDefaultConcerts();
  db.save();

  res.json({
    message: 'Contoh jadwal konser tour dunia berhasil ditambahkan!',
    totalConcerts: db.concerts.length,
  });
});

export default router;
