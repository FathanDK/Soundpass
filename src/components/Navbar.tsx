import React, { useState } from 'react';
import {
  QrCode,
  LogOut,
  Menu,
  Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { NavTab } from './Sidebar';

interface NavbarProps {
  onToggleSidebar: () => void;
  onOpenScanner: () => void;
  onOpenAuthModal: () => void;
  currentTab?: NavTab;
  onSelectTab?: (tab: NavTab) => void;
  onOpenCreateEvent?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onToggleSidebar,
  onOpenScanner,
  onOpenAuthModal,
  currentTab = 'events',
  onSelectTab,
  onOpenCreateEvent,
}) => {
  const { user, role, logout } = useAuth();
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  const handleNav = (tab: NavTab) => {
    if (onSelectTab) {
      onSelectTab(tab);
    }
  };

  return (
    <header className="sticky top-0 z-30 w-full bg-[#080a10]/90 backdrop-blur-md border-b border-white/[0.08] text-white">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Left: Hamburger at Top Left & Asterisk Brand */}
        <div className="flex items-center space-x-3 flex-shrink-0 min-w-0">
          <button
            onClick={onToggleSidebar}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition active:scale-95 flex-shrink-0"
            aria-label="Buka Menu Navigasi"
            title="Buka Menu Navigasi"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div
            onClick={() => handleNav('events')}
            className="flex items-center space-x-2.5 cursor-pointer select-none group"
          >
            <span className="text-xl font-black text-white group-hover:text-blue-400 transition-transform duration-300 group-hover:rotate-45 leading-none">
              ✱
            </span>
            <span className="font-extrabold text-base sm:text-lg tracking-tight text-white">
              Sound<span className="text-blue-500">Pass</span>
            </span>
          </div>
        </div>

        {/* Center: Floating Glassmorphism Pill Navigation (like the reference hero) */}
        <nav className="hidden md:flex items-center bg-white/[0.06] backdrop-blur-md border border-white/10 rounded-full px-2 py-1 shadow-lg space-x-1">
          <button
            onClick={() => handleNav('events')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-full transition ${
              currentTab === 'events'
                ? 'bg-white/15 text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Konser
          </button>

          {role === 'BUYER' && (
            <button
              onClick={() => handleNav('tickets')}
              className={`px-4 py-1.5 text-xs font-semibold rounded-full transition ${
                currentTab === 'tickets'
                  ? 'bg-white/15 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Tiket Saya
            </button>
          )}

          {(role === 'ADMIN' || role === 'PROMOTER') && (
            <button
              onClick={() => handleNav('dashboard')}
              className={`px-4 py-1.5 text-xs font-semibold rounded-full transition ${
                currentTab === 'dashboard'
                  ? 'bg-white/15 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Dashboard
            </button>
          )}
        </nav>

        {/* Right: Role Switcher & Action CTA / Profile */}
        <div className="flex items-center space-x-2.5 sm:space-x-3 flex-shrink-0">
          {/* Quick Create Concert Button for Promoter & Admin */}
          {(role === 'ADMIN' || role === 'PROMOTER') && onOpenCreateEvent && (
            <button
              onClick={onOpenCreateEvent}
              className="hidden lg:flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-slate-200 text-slate-950 font-bold text-xs shadow-md transition active:scale-95 flex-shrink-0"
              title="Buat Konser Baru"
            >
              <Plus className="w-3.5 h-3.5 text-slate-950" />
              <span>Buat Konser</span>
            </button>
          )}

          {/* Quick Gate Scanner Button */}
          {(role === 'ADMIN' || role === 'PROMOTER') && (
            <button
              onClick={onOpenScanner}
              className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-full bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 transition active:scale-95 flex-shrink-0"
              title="Buka Kamera Scanner QR Code Gate"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Scan Gate</span>
            </button>
          )}

          {/* Static Role Indicator Badge */}
          {role && (
            <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full border border-white/10 bg-white/[0.04] text-slate-300 text-xs font-semibold flex-shrink-0">
              {role}
            </span>
          )}

          {/* User Profile / Masuk Button */}
          {user ? (
            <div className="relative">
              <button
                onClick={() => {
                  setIsProfileMenuOpen(!isProfileMenuOpen);
                }}
                className="p-0.5 rounded-full hover:ring-2 hover:ring-blue-500/50 transition flex items-center justify-center flex-shrink-0"
                title={user.name}
                aria-label={`Menu profil ${user.name}`}
              >
                <img
                  src={user.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(user.name)}`}
                  alt={user.name}
                  className="w-8 h-8 rounded-full object-cover border border-white/20"
                />
              </button>

              {/* Mobile backdrop */}
              {isProfileMenuOpen && (
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsProfileMenuOpen(false)}
                />
              )}

              {isProfileMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[#0f121a] shadow-2xl border border-slate-800 py-2 z-50 animate-in fade-in text-white">
                  <div className="px-4 py-3 border-b border-slate-800">
                    <p className="text-xs font-bold text-white truncate">{user.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
                    <div className="mt-2">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/10 text-slate-300 border border-white/10 uppercase">
                        Role: {user.role}
                      </span>
                    </div>
                  </div>

                  <div className="p-1.5">
                    <button
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center space-x-2 px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/10 rounded-xl transition"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Keluar Akun</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={onOpenAuthModal}
              className="px-4 py-1.5 text-xs font-bold rounded-full bg-white text-slate-950 hover:bg-slate-200 transition shadow-xs flex-shrink-0"
            >
              Masuk
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
