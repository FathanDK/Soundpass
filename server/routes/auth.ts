import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { generateToken, authMiddleware, AuthRequest } from '../auth.js';
import { UserRole } from '../types.js';

const router = Router();

// Login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  let user = db.users.find(u => u.email.toLowerCase() === normalizedEmail);
  if (!user) {
    await db.refreshUsersFromSupabase();
    user = db.users.find(u => u.email.toLowerCase() === normalizedEmail);
  }
  if (!user) {
    res.status(401).json({ error: 'Email atau kata sandi tidak cocok.' });
    return;
  }

  if (!user.isActive) {
    res.status(403).json({ error: 'Akun Anda dinonaktifkan. Silakan hubungi Customer Support.' });
    return;
  }

  const isPasswordValid = bcrypt.compareSync(password, user.passwordHash);
  if (!isPasswordValid) {
    res.status(401).json({ error: 'Email atau kata sandi tidak cocok.' });
    return;
  }

  const token = generateToken(user);
  const { passwordHash: _, ...userWithoutPassword } = user;

  res.json({
    message: 'Selamat datang kembali!',
    token,
    user: userWithoutPassword,
  });
});

// Register Buyer only (Public registration is strictly restricted to BUYER)
router.post('/register', async (req, res) => {
  const { name, email, password, nik, phone, role } = req.body;

  if (!name || !email || !password || typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Nama lengkap, email, dan kata sandi wajib diisi.' });
    return;
  }

  if (password.length < 6) {
    res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
    return;
  }

  if (role && role !== 'BUYER') {
    res.status(403).json({ error: 'Pendaftaran publik hanya tersedia untuk akun Pembeli Tiket (BUYER).' });
    return;
  }

  await db.refreshUsersFromSupabase();

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = db.users.find(u => u.email.toLowerCase() === normalizedEmail);
  if (existingUser) {
    res.status(409).json({ error: 'Email sudah terdaftar. Silakan Sign In.' });
    return;
  }

  const cleanNik = typeof nik === 'string' && nik.trim() ? nik.trim() : undefined;
  if (cleanNik && db.users.some(u => u.nik === cleanNik)) {
    res.status(409).json({ error: 'Nomor NIK KTP sudah terdaftar pada akun lain.' });
    return;
  }

  const newUser = {
    id: `usr-${Date.now()}`,
    name: name.trim(),
    email: normalizedEmail,
    nik: cleanNik,
    phone: typeof phone === 'string' && phone.trim() ? phone.trim() : undefined,
    role: 'BUYER' as UserRole,
    passwordHash: bcrypt.hashSync(password, 10),
    isActive: true,
    avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name.trim())}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.users.push(newUser);
  const synced = await db.saveAndSync();
  if (!synced && db.supabaseEnabled && db.supabaseError) {
    console.error('[Auth Register] Supabase save notice:', db.supabaseError);
  }
  const { passwordHash: _, ...userWithoutPassword } = newUser;

  res.status(201).json({
    message: 'Pendaftaran akun berhasil! Silakan Sign In dengan email dan kata sandi Anda.',
    user: userWithoutPassword,
  });
});

// Get current profile
router.get('/me', authMiddleware, (req: AuthRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: 'Tidak terotentikasi.' });
    return;
  }

  const { passwordHash: _, ...userWithoutPassword } = req.user;
  res.json({ user: userWithoutPassword });
});

export default router;
