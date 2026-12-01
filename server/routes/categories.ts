import { Router } from 'express';
import { db } from '../db.js';
import { authMiddleware, requireRole } from '../auth.js';

const router = Router();

const DEFAULT_GENRES = [
  { id: 'gen-kpop', name: 'K-Pop', color: '#9333EA', icon: 'Sparkles', description: 'Korean Pop, World Tours & Hi-Touch' },
  { id: 'gen-rock', name: 'Rock & Metal', color: '#DC2626', icon: 'Flame', description: 'Stadium Rock, Metal Fest & Live Bands' },
  { id: 'gen-pop', name: 'Pop & R&B', color: '#2563EB', icon: 'Music2', description: 'International Pop Stars & Soul R&B' },
  { id: 'gen-indie', name: 'Indie & Alternative', color: '#059669', icon: 'Sparkles', description: 'Indie Folk, Sunset Festivals & Chill Vibes' },
  { id: 'gen-edm', name: 'EDM & Festival', color: '#D97706', icon: 'Zap', description: 'Electronic Dance Music & Multi-Stage Raves' },
  { id: 'gen-jazz', name: 'Jazz & Classic', color: '#4F46E5', icon: 'Music', description: 'Orchestras, Symphonies & Jazz Clubs' },
];

// GET concert genres
router.get('/', (_req, res) => {
  res.json({ categories: DEFAULT_GENRES, genres: DEFAULT_GENRES });
});

export default router;
