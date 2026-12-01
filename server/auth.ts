import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { User, UserRole } from './types.js';
import { db } from './db.js';

if (process.env.VERCEL && !process.env.JWT_SECRET) {
  console.warn('[Auth] JWT_SECRET is not set in Vercel Environment Variables; tokens will not verify across serverless instances.');
}

const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const JWT_EXPIRES_IN = '7d';

export interface AuthRequest extends Request {
  user?: User;
}

export function generateToken(user: User): string {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

export async function authMiddleware(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Akses ditolak. Token otentikasi tidak ditemukan.' });
    return;
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { id: string; email: string; role: UserRole };
    let user = db.users.find(u => u.id === decoded.id && u.isActive);
    if (!user) {
      await db.refreshUsersFromSupabase();
      user = db.users.find(u => u.id === decoded.id && u.isActive);
    }
    if (!user) {
      res.status(401).json({ error: 'Pengguna tidak ditemukan atau akun dinonaktifkan.' });
      return;
    }
    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Sesi kedaluwarsa atau token tidak valid. Silakan login kembali.' });
    return;
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Otentikasi diperlukan.' });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: `Akses dilarang. Role '${req.user.role}' tidak memiliki izin untuk tindakan ini.`,
        requiredRoles: allowedRoles,
      });
      return;
    }

    next();
  };
}
