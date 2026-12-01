import { Concert, TicketOrder, CheckInLog, User, UserRole, DashboardStats } from '../types';
import {
  getLocalCustomConcerts,
  saveLocalCustomConcert,
  removeLocalCustomConcert,
  mergeConcertsWithLocal,
} from './storage';

const BASE_URL = '/api';

function getToken(): string | null {
  return localStorage.getItem('soundpass_auth_token') || localStorage.getItem('school_event_token');
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';

  if (!response.ok) {
    let errorMsg = 'Terjadi kesalahan sistem.';
    if (contentType.includes('application/json')) {
      try {
        const data = await response.json();
        errorMsg = data.error || errorMsg;
      } catch {}
    } else if (response.status === 404 || contentType.includes('text/html')) {
      errorMsg = 'Layanan API server tidak ditemukan (404). Pastikan backend /api dan Environment Variables di hosting sudah aktif.';
    }
    throw new Error(errorMsg);
  }

  if (!contentType.includes('application/json')) {
    throw new Error('Server API merespons bukan dalam format JSON. Pastikan routing /api/* di Vercel mengarah ke backend.');
  }

  return response.json();
}

async function downloadFile(endpoint: string, fallbackFilename: string): Promise<void> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${endpoint}`, { headers });
  if (!res.ok) {
    let err = 'Gagal mengunduh berkas.';
    try {
      const data = await res.json();
      err = data.error || err;
    } catch {}
    throw new Error(err);
  }

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;

  const disposition = res.headers.get('content-disposition');
  let filename = fallbackFilename;
  if (disposition && disposition.indexOf('filename=') !== -1) {
    const matches = /filename="([^"]+)"/.exec(disposition);
    if (matches && matches[1]) filename = matches[1];
  }

  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export const api = {
  // Auth
  login: (email: string, password: string) =>
    request<{ message: string; token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (data: { name: string; email: string; password: string; nik?: string; phone?: string }) =>
    request<{ message: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getMe: () => request<{ user: User }>('/auth/me'),

  // Concerts
  getConcerts: async (params?: { genre?: string; status?: string; search?: string; city?: string }) => {
    let serverConcerts: Concert[] = [];
    try {
      const query = new URLSearchParams();
      if (params?.genre) query.append('genre', params.genre);
      if (params?.status) query.append('status', params.status);
      if (params?.search) query.append('search', params.search);
      if (params?.city) query.append('city', params.city);
      const res = await request<{ concerts: Concert[]; events: Concert[] }>(`/events?${query.toString()}`);
      serverConcerts = res.concerts || res.events || [];
    } catch (err) {
      console.warn('[API] Could not fetch server concerts, using localStorage fallback:', err);
    }

    // Always merge with localStorage custom concerts so newly created concerts NEVER disappear
    let merged = mergeConcertsWithLocal(serverConcerts);

    if (params?.genre && params.genre !== 'all') {
      merged = merged.filter(c => c.genre.toLowerCase() === params.genre!.toLowerCase());
    }
    if (params?.status && params.status !== 'all') {
      merged = merged.filter(c => c.status === params.status);
    }
    if (params?.city && params.city !== 'all') {
      merged = merged.filter(c => c.city.toLowerCase().includes(params.city!.toLowerCase()));
    }
    if (params?.search && params.search.trim()) {
      const q = params.search.trim().toLowerCase();
      merged = merged.filter(
        c =>
          c.title.toLowerCase().includes(q) ||
          c.artist.toLowerCase().includes(q) ||
          c.venue.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          c.genre.toLowerCase().includes(q)
      );
    }

    return { concerts: merged, events: merged };
  },

  getConcert: async (id: string) => {
    const localCustom = getLocalCustomConcerts();
    const foundLocal = localCustom.find(c => c.id === id);

    try {
      const res = await request<{ concert: Concert; event: Concert }>(`/events/${id}`);
      const serverConcert = res.concert || res.event;
      const finalConcert = serverConcert || foundLocal;
      if (serverConcert) {
        saveLocalCustomConcert(serverConcert);
      }
      return { concert: finalConcert, event: finalConcert };
    } catch (err) {
      if (foundLocal) {
        return { concert: foundLocal, event: foundLocal };
      }
      throw err;
    }
  },

  createConcert: async (data: Partial<Concert>) => {
    const res = await request<{ message: string; concert: Concert }>('/events', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    // Immediately persist created concert to localStorage
    if (res.concert) {
      saveLocalCustomConcert(res.concert);
    }
    return res;
  },

  updateConcert: async (id: string, data: Partial<Concert>) => {
    const res = await request<{ message: string; concert: Concert }>(`/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    // Immediately update in localStorage
    if (res.concert) {
      saveLocalCustomConcert(res.concert);
    }
    return res;
  },

  deleteConcert: async (id: string) => {
    // Immediately remove from localStorage and blacklist
    removeLocalCustomConcert(id);
    try {
      return await request<{ message: string; id: string }>(`/events/${id}`, {
        method: 'DELETE',
      });
    } catch {
      return { message: 'Konser berhasil dihapus.', id };
    }
  },

  syncConcerts: (data: { customConcerts: Concert[]; deletedIds: string[] }) =>
    request<{ success: boolean; message: string; concerts: Concert[] }>('/events/sync', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Ticket Orders & E-Tickets
  getTicketOrders: (params?: { concertId?: string; status?: string; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.concertId) query.append('concertId', params.concertId);
    if (params?.status) query.append('status', params.status);
    if (params?.search) query.append('search', params.search);
    return request<{ orders: TicketOrder[]; registrations: TicketOrder[] }>(`/registrations?${query.toString()}`);
  },

  getTicketOrder: (idOrCode: string) =>
    request<{ order: TicketOrder; registration: TicketOrder }>(`/registrations/${idOrCode}`),

  buyTicket: (data: {
    concertId: string;
    catId: string;
    seatRow?: string;
    seatNumber?: number;
    buyerName?: string;
    buyerEmail?: string;
    buyerPhone?: string;
    buyerNik?: string;
    paymentMethod?: string;
  }) =>
    request<{ message: string; order: TicketOrder; registration: TicketOrder; concert?: Concert }>('/registrations', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  createTicketOrder: async (data: {
    concertId: string;
    catId: string;
    seatRow?: string;
    seatNumber?: number;
    buyerName?: string;
    buyerEmail?: string;
    buyerPhone?: string;
    buyerNik?: string;
    paymentMethod?: string;
  }) => {
    const res = await request<{ message: string; order: TicketOrder; registration: TicketOrder; concert?: Concert }>('/registrations', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.concert) {
      saveLocalCustomConcert(res.concert);
    }
    return res;
  },

  cancelTicket: (id: string) =>
    request<{ message: string; order: TicketOrder }>(`/registrations/${id}`, {
      method: 'DELETE',
    }),

  sendTicketEmail: (id: string, email?: string) =>
    request<{
      message: string;
      emailDelivery: { sent: boolean; configured: boolean; recipient?: string; reason?: string };
    }>(`/registrations/${id}/send-email`, {
      method: 'POST',
      body: JSON.stringify(email ? { email } : {}),
    }),

  // Gate QR Scanner & Validation
  scanGateQr: (data: { ticketCode: string; concertId?: string; deviceInfo?: string }) =>
    request<{
      message: string;
      order: TicketOrder;
      registration: TicketOrder;
      checkInLog: CheckInLog;
      log: CheckInLog;
    }>('/check-ins/scan', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  scanQrCode: (data: { ticketCode: string; concertId?: string; deviceInfo?: string }) =>
    request<{
      message: string;
      order: TicketOrder;
      registration: TicketOrder;
      checkInLog: CheckInLog;
      log: CheckInLog;
    }>('/check-ins/scan', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  manualGateCheckIn: (data: { orderId?: string; registrationId?: string }) =>
    request<{
      message: string;
      order: TicketOrder;
      registration: TicketOrder;
      checkInLog: CheckInLog;
    }>('/check-ins/manual', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getGateLogs: (params?: { concertId?: string; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.concertId) query.append('concertId', params.concertId);
    if (params?.search) query.append('search', params.search);
    return request<{ checkIns: CheckInLog[] }>(`/check-ins?${query.toString()}`);
  },

  // Users (Admin)
  getUsers: (params?: { role?: string; search?: string; status?: string }) => {
    const query = new URLSearchParams();
    if (params?.role) query.append('role', params.role);
    if (params?.search) query.append('search', params.search);
    if (params?.status) query.append('status', params.status);
    return request<{ users: User[] }>(`/users?${query.toString()}`);
  },

  createUser: (data: any) =>
    request<{ message: string; user: User }>('/users', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateUser: (id: string, data: any) =>
    request<{ message: string; user: User }>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteUser: (id: string) =>
    request<{ message: string }>(`/users/${id}`, {
      method: 'DELETE',
    }),

  // Dashboard
  getDashboardStats: () => request<DashboardStats>('/dashboard/stats'),

  // Excel Exports
  exportConcerts: () => downloadFile('/export/events', 'Laporan_Jadwal_Konser.xlsx'),
  exportAttendees: (concertId?: string) =>
    downloadFile(
      concertId ? `/export/registrations?concertId=${concertId}` : '/export/registrations',
      'Data_Penonton_Konser.xlsx'
    ),
  exportGateLogs: (concertId?: string) =>
    downloadFile(
      concertId ? `/export/checkins?concertId=${concertId}` : '/export/checkins',
      'Audit_Log_Gate_Masuk.xlsx'
    ),

  // Database Persistent Storage & Backup
  getDatabaseStatus: () => request<any>('/database/status'),
  downloadDatabaseBackup: () =>
    downloadFile('/database/backup', `Backup_SoundPass_Database_${new Date().toISOString().slice(0, 10)}.json`),
  restoreDatabaseBackup: (payload: any) =>
    request<{ message: string; counts: any }>('/database/restore', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  saveDatabaseNow: () =>
    request<{ message: string; lastSavedAt: string }>('/database/save-now', {
      method: 'POST',
    }),
  seedSampleConcerts: () =>
    request<{ message: string; totalConcerts: number }>('/database/seed-sample', {
      method: 'POST',
    }),
};
