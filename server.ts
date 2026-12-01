import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

// Import route modules
import authRoutes from './server/routes/auth.js';
import eventRoutes from './server/routes/events.js';
import categoryRoutes from './server/routes/categories.js';
import registrationRoutes from './server/routes/registrations.js';
import checkInRoutes from './server/routes/checkins.js';
import userRoutes from './server/routes/users.js';
import exportRoutes from './server/routes/export.js';
import dashboardRoutes from './server/routes/dashboard.js';
import databaseRoutes from './server/routes/database.js';
import { db } from './server/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProduction = process.env.NODE_ENV === 'production';
const isVercel = Boolean(process.env.VERCEL);
const PORT = parseInt(process.env.PORT || '3000', 10);

export const app = express();
app.set('trust proxy', 1);

// Same-origin / configured APP_URL CORS & security headers
app.use((req: Request, res: Response, next: NextFunction) => {
  const requestOrigin = req.headers.origin;
  const appUrl = process.env.APP_URL;
  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  const proto = forwardedProto || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const hostOrigin = host ? `${proto}://${host}` : undefined;

  if (requestOrigin && (requestOrigin === appUrl || requestOrigin === hostOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', requestOrigin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
    return;
  }
  next();
});

app.use(express.json());

// Ensure database & Supabase sync is initialized before handling API routes (essential on Vercel serverless)
app.use('/api', async (_req: Request, _res: Response, next: NextFunction) => {
  try {
    await db.ensureInitialized();
    next();
  } catch (err) {
    next(err);
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/registrations', registrationRoutes);
app.use('/api/check-ins', checkInRoutes);
app.use('/api/users', userRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/database', databaseRoutes);

// System & Database Architecture Info API
app.get('/api/system/info', (_req: Request, res: Response) => {
  res.json({
    systemName: 'SoundPass Concert E-Ticket Vendor Platform',
    version: '2.0.0',
    database: {
      engine: 'PostgreSQL (Supabase)',
      port: 5432,
      tables: ['users', 'concerts', 'concert_categories', 'ticket_orders', 'check_in_logs'],
      connectionStatus: db.supabaseEnabled
        ? 'CONNECTED (Supabase PostgreSQL)'
        : 'CONNECTED (Local JSON Store)',
      stats: {
        usersCount: db.users.length,
        concertsCount: db.concerts.length,
        ordersCount: db.orders.length,
        checkInsCount: db.checkIns.length,
      },
    },
    architecture: {
      frontend: 'React 19 + TypeScript + Tailwind CSS',
      backend: 'REST API + JWT Auth + RBAC',
      security: 'Bcrypt Hash + JWT + Parameterized SQL',
    },
  });
});

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString(), supabaseEnabled: db.supabaseEnabled });
});

async function startServer() {
  // Connect and load initial data from Supabase (or local JSON fallback)
  await db.ensureInitialized();

  // Mount Vite or serve static files when running standalone Node server
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
}

if (!isVercel) {
  startServer().catch(err => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export default app;
