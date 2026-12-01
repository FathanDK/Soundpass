import { Router } from 'express';
import { db } from '../db.js';
import { authMiddleware, AuthRequest } from '../auth.js';

const router = Router();

// GET concert ticket vendor dashboard analytics
router.get('/stats', authMiddleware, (req: AuthRequest, res) => {
  const user = req.user!;

  const allOrders = [...db.orders];
  const paidOrders = allOrders.filter(o => o.paymentStatus === 'PAID');

  // Total Gross Revenue
  const totalRevenue = paidOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const totalTicketsSold = paidOrders.length;
  const activeConcertsCount = db.concerts.filter(c => c.status === 'ON_SALE' || c.status === 'PRESALE').length;
  const totalCheckInsCount = db.checkIns.length;

  // Genre breakdown
  const genreMap: Record<string, { count: number; revenue: number }> = {};
  db.concerts.forEach(c => {
    if (!genreMap[c.genre]) genreMap[c.genre] = { count: 0, revenue: 0 };
  });

  paidOrders.forEach(o => {
    const c = db.concerts.find(concert => concert.id === o.concertId);
    const genre = c?.genre || 'Other';
    if (!genreMap[genre]) genreMap[genre] = { count: 0, revenue: 0 };
    genreMap[genre].count += 1;
    genreMap[genre].revenue += o.totalAmount;
  });

  const genreBreakdown = Object.entries(genreMap).map(([genre, data]) => ({
    genre,
    count: data.count,
    revenue: data.revenue,
  }));

  // Sales by concert
  const salesByConcert = db.concerts.map(c => {
    const concertOrders = paidOrders.filter(o => o.concertId === c.id);
    const rev = concertOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    return {
      concertTitle: c.title,
      artist: c.artist,
      soldCount: concertOrders.length,
      quota: c.totalQuota,
      revenue: rev,
      date: c.date,
      venue: c.venue,
    };
  });

  // Recent orders
  const recentOrders = allOrders.slice(0, 8);

  res.json({
    role: user.role,
    totalRevenue,
    totalTicketsSold,
    activeConcertsCount,
    totalCheckInsCount,
    genreBreakdown,
    recentOrders,
    salesByConcert,
    stats: {
      totalRevenue,
      totalTicketsSold,
      activeConcertsCount,
      totalCheckInsCount,
    },
  });
});

export default router;
