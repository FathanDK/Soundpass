import React, { useState } from 'react';
import { X, Ticket, Lock, Mail, User as UserIcon, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const { login, register } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Login form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form (Khusus Pembeli Tiket / BUYER)
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regNik, setRegNik] = useState('');
  const [regPhone, setRegPhone] = useState('');

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await login(loginEmail.trim(), loginPassword);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Login gagal.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regPassword.length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const registeredEmail = regEmail.trim();
      await register({
        name: regName.trim(),
        email: registeredEmail,
        password: regPassword,
        nik: regNik.trim() || undefined,
        phone: regPhone.trim() || undefined,
      });

      // Arahkan kembali ke tab Sign In setelah berhasil Sign Up
      setLoginEmail(registeredEmail);
      setLoginPassword('');
      setRegName('');
      setRegEmail('');
      setRegPassword('');
      setRegNik('');
      setRegPhone('');
      setMode('login');
      setSuccessMsg('Pendaftaran berhasil! Silakan Sign In menggunakan email dan kata sandi Anda.');
    } catch (err: any) {
      setError(err.message || 'Pendaftaran gagal.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-in fade-in duration-150">
      <div className="relative w-full max-w-[420px] bg-[#1a1f2c] rounded-[28px] p-7 sm:p-8 shadow-2xl border border-slate-800 my-auto max-h-[92dvh] overflow-y-auto text-white space-y-5">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 p-2 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition"
          aria-label="Tutup"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Brand Header */}
        <div className="flex flex-col items-center justify-center text-center space-y-2 pt-1">
          <div className="w-11 h-11 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/30">
            <Ticket className="w-6 h-6" />
          </div>
          <span className="text-2xl font-black text-white tracking-tight">
            Sound<span className="text-blue-500">Pass</span>
          </span>
        </div>

        {/* Mode Tabs (Spotify Style) */}
        <div className="flex justify-center border-b border-slate-800">
          <button
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`pb-3 px-6 text-xs sm:text-sm font-bold tracking-wider uppercase transition relative ${
              mode === 'login'
                ? 'text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            SIGN IN
            {mode === 'login' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-full" />
            )}
          </button>
          <button
            onClick={() => {
              setMode('register');
              setError(null);
              setSuccessMsg(null);
            }}
            className={`pb-3 px-6 text-xs sm:text-sm font-bold tracking-wider uppercase transition relative ${
              mode === 'register'
                ? 'text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            SIGN UP
            {mode === 'register' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-full" />
            )}
          </button>
        </div>

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-800/60 text-emerald-300 text-xs flex items-start space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-rose-300 text-xs">
            {error}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4 pt-1">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-300">
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={e => setLoginEmail(e.target.value)}
                  placeholder="email@contoh.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-full border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 text-xs sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-300">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={e => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-full border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 text-xs sm:text-sm"
                />
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-0.5">
              <input
                type="checkbox"
                id="staySignedInModal"
                defaultChecked
                className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-blue-600 focus:ring-blue-500"
              />
              <label htmlFor="staySignedInModal" className="text-xs text-slate-300 cursor-pointer select-none">
                stay signed in
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm uppercase tracking-wider transition active:scale-95 shadow-lg shadow-blue-600/30 flex items-center justify-center"
            >
              {loading ? <span>Processing...</span> : <span>SIGN IN</span>}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="space-y-3 pt-1">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-300">
                Nama Lengkap (Sesuai KTP)
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={e => setRegName(e.target.value)}
                  placeholder="Contoh: Rian Anggara"
                  className="w-full pl-10 pr-4 py-2.5 rounded-full border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 text-xs sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-300">
                Email Aktif
              </label>
              <input
                type="email"
                required
                value={regEmail}
                onChange={e => setRegEmail(e.target.value)}
                placeholder="rian@gmail.com"
                className="w-full px-4 py-2.5 rounded-full border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 text-xs sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nomor NIK KTP
                </label>
                <input
                  type="text"
                  value={regNik}
                  onChange={e => setRegNik(e.target.value)}
                  placeholder="3174..."
                  className="w-full px-3.5 py-2 rounded-full border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  WhatsApp / HP
                </label>
                <input
                  type="tel"
                  value={regPhone}
                  onChange={e => setRegPhone(e.target.value)}
                  placeholder="0812..."
                  className="w-full px-3.5 py-2 rounded-full border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-300">
                Password Baru
              </label>
              <input
                type="password"
                required
                value={regPassword}
                onChange={e => setRegPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full px-4 py-2.5 rounded-full border border-slate-700 bg-slate-950/70 text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 text-xs sm:text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm uppercase tracking-wider transition active:scale-95 shadow-lg shadow-blue-600/30"
            >
              {loading ? 'Registering...' : 'SIGN UP'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
