import React, { useState } from 'react';
import {
  Ticket,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LoginView: React.FC = () => {
  const { login, register } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Login inputs
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register inputs (Khusus Pembeli Tiket / BUYER)
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regNik, setRegNik] = useState('');
  const [regPhone, setRegPhone] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword.trim()) {
      setError('Harap isi email dan kata sandi Anda.');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await login(loginEmail.trim(), loginPassword);
    } catch (err: any) {
      setError(err.message || 'Login gagal. Periksa kembali email dan kata sandi Anda.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regEmail.trim() || !regPassword.trim()) {
      setError('Nama lengkap, email, dan kata sandi wajib diisi.');
      return;
    }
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

      // Arahkan ke halaman Sign In setelah berhasil mendaftar (tidak langsung masuk)
      setLoginEmail(registeredEmail);
      setLoginPassword('');
      setRegName('');
      setRegEmail('');
      setRegPassword('');
      setRegNik('');
      setRegPhone('');
      setShowPassword(false);
      setMode('login');
      setSuccessMsg('Pendaftaran berhasil! Silakan Sign In menggunakan email dan kata sandi Anda.');
    } catch (err: any) {
      setError(err.message || 'Pendaftaran akun gagal. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0e1219] flex flex-col justify-center items-center p-4 sm:p-6 antialiased text-white selection:bg-blue-600 selection:text-white">
      {/* Spotify-styled Card with SoundPass tone and font */}
      <div className="w-full max-w-[390px] bg-[#1e222a] rounded-[28px] p-8 sm:p-9 shadow-2xl border border-white/5 space-y-6">
        {/* Brand Header: SoundPass Logo + Name */}
        <div className="flex items-center justify-center space-x-2.5">
          <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/30">
            <Ticket className="w-5 h-5" />
          </div>
          <span className="text-2xl font-black text-white tracking-tight font-display">
            Sound<span className="text-blue-500">Pass</span>
          </span>
        </div>

        {/* Tab Switcher: SIGN IN / SIGN UP (Spotify tab style) */}
        <div className="flex items-center justify-center space-x-8 pt-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className="relative pb-2 text-xs sm:text-sm font-bold tracking-wider uppercase transition cursor-pointer"
          >
            <span className={mode === 'login' ? 'text-white' : 'text-slate-400 hover:text-slate-200'}>
              SIGN IN
            </span>
            {mode === 'login' && (
              <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-blue-600 rounded-full" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
              setSuccessMsg(null);
            }}
            className="relative pb-2 text-xs sm:text-sm font-bold tracking-wider uppercase transition cursor-pointer"
          >
            <span className={mode === 'register' ? 'text-white' : 'text-slate-400 hover:text-slate-200'}>
              SIGN UP
            </span>
            {mode === 'register' && (
              <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-blue-600 rounded-full" />
            )}
          </button>
        </div>

        {/* Success Alert */}
        {successMsg && (
          <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-start space-x-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start space-x-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 text-rose-400 mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form Body */}
        {mode === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            {/* Pill-shaped Input 1: Username / Email */}
            <div>
              <input
                type="email"
                required
                autoFocus
                value={loginEmail}
                onChange={e => setLoginEmail(e.target.value)}
                placeholder="Username or Email"
                className="w-full px-5 py-3.5 rounded-full bg-white text-slate-900 placeholder:text-slate-400 text-xs sm:text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500 transition shadow-inner"
              />
            </div>

            {/* Pill-shaped Input 2: Password */}
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={loginPassword}
                onChange={e => setLoginPassword(e.target.value)}
                placeholder="Password"
                className="w-full px-5 pr-12 py-3.5 rounded-full bg-white text-slate-900 placeholder:text-slate-400 text-xs sm:text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500 transition shadow-inner"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-3.5 text-slate-400 hover:text-slate-700 transition p-0.5"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {/* stay signed in Checkbox */}
            <div className="flex items-center space-x-2.5 px-1 pt-0.5">
              <input
                type="checkbox"
                id="stay-signed-in"
                defaultChecked
                className="w-4 h-4 rounded accent-blue-600 bg-white/20 border-white/30 cursor-pointer"
              />
              <label
                htmlFor="stay-signed-in"
                className="text-xs text-slate-300 cursor-pointer select-none"
              >
                stay signed in
              </label>
            </div>

            {/* Big Pill Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-6 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-bold uppercase tracking-wider text-xs sm:text-sm shadow-lg shadow-blue-600/30 transition active:scale-98 cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <div className="flex items-center justify-center space-x-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>MEMVERIFIKASI...</span>
                </div>
              ) : (
                'SIGN IN'
              )}
            </button>

            {/* Forgot Password Link */}
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setSuccessMsg('Hubungi administrator SoundPass untuk bantuan pemulihan kata sandi.');
                }}
                className="text-xs text-slate-400 hover:text-slate-200 transition font-medium cursor-pointer"
              >
                Forgot Password?
              </button>
            </div>
          </form>
        ) : (
          /* Register Form in Spotify Pill Style */
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div>
              <input
                type="text"
                required
                value={regName}
                onChange={e => setRegName(e.target.value)}
                placeholder="Full Name (Nama Lengkap)"
                className="w-full px-5 py-3 rounded-full bg-white text-slate-900 placeholder:text-slate-400 text-xs sm:text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500 transition shadow-inner"
              />
            </div>

            <div>
              <input
                type="email"
                required
                value={regEmail}
                onChange={e => setRegEmail(e.target.value)}
                placeholder="Email Address"
                className="w-full px-5 py-3 rounded-full bg-white text-slate-900 placeholder:text-slate-400 text-xs sm:text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500 transition shadow-inner"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <input
                  type="text"
                  value={regNik}
                  onChange={e => setRegNik(e.target.value)}
                  placeholder="NIK KTP / Paspor"
                  className="w-full px-4 py-2.5 rounded-full bg-white text-slate-900 placeholder:text-slate-400 text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-blue-500 transition shadow-inner"
                />
              </div>
              <div>
                <input
                  type="tel"
                  value={regPhone}
                  onChange={e => setRegPhone(e.target.value)}
                  placeholder="No. WhatsApp"
                  className="w-full px-4 py-2.5 rounded-full bg-white text-slate-900 placeholder:text-slate-400 text-xs focus:outline-hidden focus:ring-2 focus:ring-blue-500 transition shadow-inner"
                />
              </div>
            </div>

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={regPassword}
                onChange={e => setRegPassword(e.target.value)}
                placeholder="Password (Min. 6 karakter)"
                className="w-full px-5 pr-12 py-3 rounded-full bg-white text-slate-900 placeholder:text-slate-400 text-xs sm:text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500 transition shadow-inner"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-3 text-slate-400 hover:text-slate-700 transition p-0.5"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-6 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-bold uppercase tracking-wider text-xs sm:text-sm shadow-lg shadow-blue-600/30 transition active:scale-98 cursor-pointer disabled:opacity-60"
            >
              {loading ? 'MENDAFTARKAN...' : 'SIGN UP'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
