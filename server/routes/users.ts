import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { authMiddleware, requireRole, AuthRequest } from '../auth.js';
import { User, UserRole } from '../types.js';

const router = Router();

// GET all users (Admin only)
router.get('/', authMiddleware, requireRole('ADMIN'), (req, res) => {
  const { role, search, status } = req.query;

  let users = db.users.map(({ passwordHash: _, ...u }) => u);

  if (role && typeof role === 'string' && role !== 'all') {
    users = users.filter(u => u.role === role);
  }

  if (status !== undefined && status !== 'all') {
    const isActive = status === 'active';
    users = users.filter(u => u.isActive === isActive);
  }

  if (search && typeof search === 'string' && search.trim() !== '') {
    const q = search.trim().toLowerCase();
    users = users.filter(
      u =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.nik && u.nik.includes(q)) ||
        (u.phone && u.phone.includes(q))
    );
  }

  res.json({ users });
});

// CREATE user (Admin only)
router.post('/', authMiddleware, requireRole('ADMIN'), async (req, res) => {
  const { name, email, password, role, nik, phone } = req.body;

  if (!name || !email || !password || !role) {
    res.status(400).json({ error: 'Nama, email, password, dan role wajib diisi.' });
    return;
  }

  const existing = db.users.find(u => u.email.toLowerCase() === email.trim().toLowerCase());
  if (existing) {
    res.status(409).json({ error: 'Email sudah terdaftar.' });
    return;
  }

  const cleanNik = typeof nik === 'string' && nik.trim() ? nik.trim() : undefined;
  if (cleanNik && db.users.some(u => u.nik === cleanNik)) {
    res.status(409).json({ error: 'NIK sudah digunakan oleh pengguna lain.' });
    return;
  }

  const validRoles: UserRole[] = ['ADMIN', 'PROMOTER', 'BUYER'];
  if (!validRoles.includes(role)) {
    res.status(400).json({ error: 'Role tidak valid. Pilihan: ADMIN, PROMOTER, BUYER.' });
    return;
  }

  const now = new Date().toISOString();
  const newUser: User = {
    id: `usr-${Date.now()}`,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role,
    nik: cleanNik,
    phone: phone?.trim() || undefined,
    passwordHash: bcrypt.hashSync(password, 10),
    isActive: true,
    avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}`,
    createdAt: now,
    updatedAt: now,
  };

  db.users.push(newUser);
  await db.saveAndSync();
  const { passwordHash: _, ...userWithoutPassword } = newUser;

  res.status(201).json({
    message: 'Pengguna baru berhasil ditambahkan.',
    user: userWithoutPassword,
  });
});

// UPDATE user (Admin only)
router.put('/:id', authMiddleware, requireRole('ADMIN'), async (req, res) => {
  const index = db.users.findIndex(u => u.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    return;
  }

  const existing = db.users[index];
  const { name, email, role, nik, phone, password, isActive } = req.body;

  // Check email uniqueness if changed
  if (email && email.toLowerCase() !== existing.email.toLowerCase()) {
    const conflict = db.users.find(u => u.id !== existing.id && u.email.toLowerCase() === email.toLowerCase());
    if (conflict) {
      res.status(409).json({ error: 'Email sudah digunakan oleh pengguna lain.' });
      return;
    }
  }

  const cleanNik = nik !== undefined ? (nik.trim() || undefined) : existing.nik;
  if (cleanNik && db.users.some(u => u.id !== existing.id && u.nik === cleanNik)) {
    res.status(409).json({ error: 'NIK sudah digunakan oleh pengguna lain.' });
    return;
  }

  const updated: User = {
    ...existing,
    name: name !== undefined ? name.trim() : existing.name,
    email: email !== undefined ? email.trim().toLowerCase() : existing.email,
    role: role || existing.role,
    nik: cleanNik,
    phone: phone !== undefined ? (phone.trim() || undefined) : existing.phone,
    isActive: isActive !== undefined ? Boolean(isActive) : existing.isActive,
    passwordHash: password ? bcrypt.hashSync(password, 10) : existing.passwordHash,
    updatedAt: new Date().toISOString(),
  };

  db.users[index] = updated;
  await db.saveAndSync();
  const { passwordHash: _, ...userWithoutPassword } = updated;

  res.json({
    message: 'Data pengguna berhasil diperbarui.',
    user: userWithoutPassword,
  });
});

// DELETE user (Admin only)
router.delete('/:id', authMiddleware, requireRole('ADMIN'), async (req: AuthRequest, res) => {
  if (req.user!.id === req.params.id) {
    res.status(400).json({ error: 'Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif digunakan.' });
    return;
  }

  const index = db.users.findIndex(u => u.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: 'Pengguna tidak ditemukan dalam sistem.' });
    return;
  }

  const deleted = db.users.splice(index, 1)[0];

  // Cascade delete orders and check-ins for this user
  db.orders = db.orders.filter(o => o.userId !== deleted.id);
  db.checkIns = db.checkIns.filter(c => c.checkedInByUserId !== deleted.id);

  // Recalculate sold count on concerts
  db.concerts.forEach(c => {
    c.totalSold = db.orders.filter(o => o.concertId === c.id && o.paymentStatus === 'PAID').length;
  });

  await db.saveAndSync();
  res.json({ message: `Pengguna "${deleted.name}" (${deleted.email}) berhasil dihapus.` });
});

export default router;
