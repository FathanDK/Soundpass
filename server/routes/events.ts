import { Router } from 'express';
import { db } from '../db.js';
import { authMiddleware, AuthRequest } from '../auth.js';
import { Concert, ConcertCategory } from '../types.js';

const router = Router();

// GET all concerts with filter
router.get('/', (req, res) => {
  const { genre, status, search, city } = req.query;

  // Filter out any deleted concerts
  let filtered = db.concerts.filter(c => !db.deletedConcertIds?.includes(c.id));

  if (genre && typeof genre === 'string' && genre !== 'all') {
    filtered = filtered.filter(c => c.genre.toLowerCase() === genre.toLowerCase());
  }

  if (status && typeof status === 'string' && status !== 'all') {
    filtered = filtered.filter(c => c.status === status);
  }

  if (city && typeof city === 'string' && city !== 'all') {
    filtered = filtered.filter(c => c.city.toLowerCase().includes(city.toLowerCase()));
  }

  if (search && typeof search === 'string' && search.trim() !== '') {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter(
      c =>
        c.title.toLowerCase().includes(q) ||
        c.artist.toLowerCase().includes(q) ||
        c.venue.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.genre.toLowerCase().includes(q)
    );
  }

  // Sort by date ascending
  filtered.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  res.json({ concerts: filtered, events: filtered });
});

// GET single concert by ID
router.get('/:id', (req, res) => {
  const concert = db.concerts.find(c => c.id === req.params.id);
  if (!concert) {
    res.status(404).json({ error: 'Konser tidak ditemukan.' });
    return;
  }

  // Count check-in
  const concertOrders = db.orders.filter(o => o.concertId === concert.id && o.paymentStatus === 'PAID');
  const checkedInCount = concertOrders.filter(o => o.isCheckedIn).length;

  res.json({
    concert: {
      ...concert,
      checkedInCount,
      totalOrders: concertOrders.length,
    },
    event: {
      ...concert,
      checkedInCount,
      totalOrders: concertOrders.length,
    },
  });
});

// CREATE concert tour (Admin or Promoter only)
router.post('/', authMiddleware, async (req: AuthRequest, res) => {
  if (req.user!.role !== 'ADMIN' && req.user!.role !== 'PROMOTER') {
    res.status(403).json({ error: 'Hanya Admin atau Promotor yang dapat membuat konser.' });
    return;
  }

  const {
    title,
    artist,
    tourName,
    genre,
    venue,
    city,
    date,
    doorsOpenTime,
    showTime,
    posterUrl,
    bannerUrl,
    seatingPlanUrl,
    status,
    ageLimit,
    description,
    terms,
    categories,
  } = req.body;

  if (!title || !artist || !venue || !date) {
    res.status(400).json({ error: 'Harap lengkapi judul konser, artis, lokasi venue, dan tanggal pelaksanaan.' });
    return;
  }

  const now = new Date().toISOString();
  const concertId = `cct-${Date.now()}`;
  const rawCats: ConcertCategory[] = (Array.isArray(categories) && categories.length > 0
    ? categories
    : [
        {
          id: `${concertId}-cat-vip`,
          name: 'VIP Front Stage (Numbered Seated)',
          tier: 'VIP',
          price: 2500000,
          color: '#9333EA',
          type: 'SEATED',
          quota: 200,
          availableSeats: 200,
          gate: 'Gate 1 VIP',
          benefits: ['Tempat Duduk Terdepan', 'VIP Lanyard & Souvenir Pass'],
          rowPrefix: 'A,B,C',
          seatsPerRow: 16,
        },
        {
          id: `${concertId}-cat-ga`,
          name: 'General Admission (Standing)',
          tier: 'FESTIVAL',
          price: 1200000,
          color: '#16A34A',
          type: 'STANDING',
          quota: 800,
          availableSeats: 800,
          gate: 'Gate 2 Festival',
          benefits: ['Akses Area Festival', 'Nomor Antrean Queue'],
        },
      ]
  ).map((cat, idx) => {
    const existingOtherIds = new Set(
      db.concerts.flatMap(c => (c.categories || []).map(x => x.id))
    );
    let safeId = cat.id && !existingOtherIds.has(cat.id) ? cat.id : `${concertId}-cat-${idx + 1}`;
    if (safeId === 'cat-vvip' || safeId === 'cat-1' || safeId === 'cat-2') {
      safeId = `${concertId}-cat-${idx + 1}`;
    }
    return {
      ...cat,
      id: safeId,
      price: Math.max(0, Number(cat.price) || 0),
      quota: Math.max(0, Number(cat.quota) || 0),
      availableSeats: Math.max(0, Number(cat.availableSeats !== undefined ? cat.availableSeats : cat.quota) || 0),
    };
  });

  const totalQuota = rawCats.reduce((acc, cur) => acc + (cur.quota || 0), 0);

  const newConcert: Concert = {
    id: concertId,
    title: title.trim(),
    artist: artist.trim(),
    tourName: tourName?.trim() || title.trim(),
    genre: genre || 'Pop & R&B',
    venue: venue.trim(),
    city: city?.trim() || 'Jakarta',
    date,
    doorsOpenTime: doorsOpenTime || '16:00',
    showTime: showTime || '19:30',
    posterUrl: posterUrl?.trim() || '/src/assets/images/concert_poster_kpop_1790730960593.jpg',
    bannerUrl: bannerUrl?.trim() || '/src/assets/images/hero_concert_stage_1790730946580.jpg',
    seatingPlanUrl: seatingPlanUrl?.trim() || '/src/assets/images/concert_seating_layout_1790731004508.jpg',
    status: status || 'ON_SALE',
    promoter: req.user!.name,
    promoterId: req.user!.id,
    ageLimit: ageLimit || 'Semua Umur',
    description: description?.trim() || 'Pengalaman konser musik spektakuler dengan tata visual dan audio panggung kelas dunia.',
    terms: terms?.trim() || '1. Tiket tidak dapat di-refund kecuali konser dibatalkan promotor.\n2. Wajib membawa identitas saat masuk gate.',
    categories: rawCats,
    bookedSeats: [],
    totalQuota,
    totalSold: 0,
    createdAt: now,
    updatedAt: now,
  };

  db.concerts.unshift(newConcert);
  db.repairAndDeduplicateConcertCategories();
  await db.saveAndSync();

  res.status(201).json({
    message: 'Konser baru berhasil dipublikasikan!',
    concert: newConcert,
    event: newConcert,
  });
});

// UPDATE concert (Admin or owning Promoter)
router.put('/:id', authMiddleware, async (req: AuthRequest, res) => {
  if (req.user!.role !== 'ADMIN' && req.user!.role !== 'PROMOTER') {
    res.status(403).json({ error: 'Hanya Admin atau Promotor yang dapat mengubah data konser.' });
    return;
  }

  const index = db.concerts.findIndex(c => c.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: 'Konser tidak ditemukan.' });
    return;
  }

  const existing = db.concerts[index];
  if (req.user!.role === 'PROMOTER' && existing.promoterId !== req.user!.id) {
    res.status(403).json({ error: 'Anda tidak memiliki akses untuk mengubah konser milik promotor lain.' });
    return;
  }

  const {
    title,
    artist,
    tourName,
    genre,
    venue,
    city,
    date,
    doorsOpenTime,
    showTime,
    posterUrl,
    bannerUrl,
    seatingPlanUrl,
    status,
    ageLimit,
    description,
    terms,
    categories,
  } = req.body;

  const otherConcertCategoryIds = new Set(
    db.concerts
      .filter(c => c.id !== existing.id)
      .flatMap(c => (c.categories || []).map(x => x.id))
  );

  const updatedCategories: ConcertCategory[] = Array.isArray(categories)
    ? categories.map((cat, idx) => ({
        ...cat,
        id: cat.id && !otherConcertCategoryIds.has(cat.id) ? cat.id : `${existing.id}-cat-${Date.now()}-${idx + 1}`,
        name: String(cat.name || `CAT ${idx + 1}`).trim(),
        tier: cat.tier || 'TRIBUNE',
        type: cat.type === 'STANDING' ? 'STANDING' : 'SEATED',
        color: cat.color || '#2563EB',
        gate: String(cat.gate || `Gate ${idx + 1}`).trim(),
        price: Math.max(0, Number(cat.price) || 0),
        quota: Math.max(0, Number(cat.quota) || 0),
        availableSeats: Math.max(0, Number(cat.availableSeats !== undefined ? cat.availableSeats : cat.quota) || 0),
        benefits: Array.isArray(cat.benefits) ? cat.benefits.map((b: any) => String(b).trim()).filter(Boolean) : [],
        rowPrefix: cat.type === 'STANDING' ? undefined : (cat.rowPrefix ? String(cat.rowPrefix).trim() : undefined),
        seatsPerRow: cat.type === 'STANDING' ? undefined : (cat.seatsPerRow ? Math.max(1, Number(cat.seatsPerRow)) : undefined),
      }))
    : existing.categories;

  const totalQuota = updatedCategories.reduce((acc, cur) => acc + (Number(cur.quota) || 0), 0);

  const updated: Concert = {
    ...existing,
    title: title !== undefined ? title.trim() : existing.title,
    artist: artist !== undefined ? artist.trim() : existing.artist,
    tourName: tourName !== undefined ? tourName.trim() : existing.tourName,
    genre: genre || existing.genre,
    venue: venue !== undefined ? venue.trim() : existing.venue,
    city: city !== undefined ? city.trim() : existing.city,
    date: date || existing.date,
    doorsOpenTime: doorsOpenTime || existing.doorsOpenTime,
    showTime: showTime || existing.showTime,
    posterUrl: posterUrl !== undefined ? posterUrl.trim() : existing.posterUrl,
    bannerUrl: bannerUrl !== undefined ? bannerUrl.trim() : existing.bannerUrl,
    seatingPlanUrl: seatingPlanUrl !== undefined ? seatingPlanUrl.trim() : existing.seatingPlanUrl,
    status: status || existing.status,
    ageLimit: ageLimit || existing.ageLimit,
    description: description !== undefined ? description.trim() : existing.description,
    terms: terms !== undefined ? terms.trim() : existing.terms,
    categories: updatedCategories,
    totalQuota,
    updatedAt: new Date().toISOString(),
  };

  db.concerts[index] = updated;
  await db.saveAndSync();

  res.json({
    message: 'Informasi konser berhasil diperbarui.',
    concert: updated,
    event: updated,
  });
});

// DELETE concert - permanently delete and record into deletedConcertIds
router.delete('/:id', authMiddleware, async (req: AuthRequest, res) => {
  if (req.user!.role !== 'ADMIN' && req.user!.role !== 'PROMOTER') {
    res.status(403).json({ error: 'Hanya Admin atau Promotor yang dapat menghapus konser.' });
    return;
  }

  const { id } = req.params;
  const existing = db.concerts.find(c => c.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Konser tidak ditemukan.' });
    return;
  }

  if (req.user!.role === 'PROMOTER' && existing.promoterId !== req.user!.id) {
    res.status(403).json({ error: 'Anda tidak memiliki akses untuk menghapus konser milik promotor lain.' });
    return;
  }

  await db.deleteConcert(id);

  res.json({
    message: `Konser "${existing.title}" berhasil dihapus secara permanen.`,
    id: existing.id,
  });
});

// SYNC custom concerts and deleted IDs from client browser storage
router.post('/sync', async (req, res) => {
  const { customConcerts, deletedIds } = req.body;
  let changesMade = false;

  // Process deleted IDs
  if (Array.isArray(deletedIds) && deletedIds.length > 0) {
    for (const id of deletedIds) {
      if (typeof id === 'string' && !db.deletedConcertIds.includes(id)) {
        db.deletedConcertIds.push(id);
        db.concerts = db.concerts.filter(c => c.id !== id);
        changesMade = true;
      }
    }
  }

  // Process custom concerts created by user
  if (Array.isArray(customConcerts) && customConcerts.length > 0) {
    for (const incoming of customConcerts) {
      if (!incoming || !incoming.id || db.deletedConcertIds.includes(incoming.id)) {
        continue;
      }
      const existingIdx = db.concerts.findIndex(c => c.id === incoming.id);
      if (existingIdx !== -1) {
        db.concerts[existingIdx] = { ...db.concerts[existingIdx], ...incoming };
      } else {
        db.concerts.unshift(incoming);
      }
      changesMade = true;
    }
  }

  if (changesMade) {
    db.repairAndDeduplicateConcertCategories();
    await db.saveAndSync();
  }

  const activeConcerts = db.concerts.filter(c => !db.deletedConcertIds.includes(c.id));
  res.json({
    success: true,
    message: 'Data konser berhasil disinkronisasi ke server.',
    concerts: activeConcerts,
  });
});

export default router;
