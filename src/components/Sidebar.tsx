import React from 'react';
import {
  Music2,
  Ticket,
  QrCode,
  LayoutDashboard,
  Users,
  FileSpreadsheet,
  X,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type NavTab =
  | 'events'
  | 'tickets'
  | 'scanner'
  | 'dashboard'
  | 'concerts_manage'
  | 'participants'
  | 'users'
  | 'export';

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isOpen: boolean;
  onClose: () => void;
  onOpenCreateEvent?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isOpen,
  onClose,
  onOpenCreateEvent,
}) => {
  const { role } = useAuth();

  const handleNav = (tab: NavTab) => {
    onSelectTab(tab);
    onClose();
  };

  const navItems = [
    {
      id: 'events' as NavTab,
      label: 'Katalog Konser',
      icon: Music2,
      roles: ['ADMIN', 'PROMOTER', 'BUYER'],
      badge: null,
    },
    {
      id: 'tickets' as NavTab,
      label: 'Tiket Saya',
      icon: Ticket,
      roles: ['BUYER'],
      badge: null,
    },
    {
      id: 'scanner' as NavTab,
      label: 'Scan QR',
      icon: QrCode,
      roles: ['ADMIN', 'PROMOTER'],
      badge: null,
    },
    {
      id: 'dashboard' as NavTab,
      label: 'Dashboard',
      icon: LayoutDashboard,
      roles: ['ADMIN', 'PROMOTER'],
      badge: null,
    },
    {
      id: 'concerts_manage' as NavTab,
      label: 'Kelola Konser & CAT',
      icon: SlidersHorizontal,
      roles: ['ADMIN', 'PROMOTER'],
      badge: null,
    },
    {
      id: 'participants' as NavTab,
      label: 'Daftar Penonton',
      icon: Users,
      roles: ['ADMIN', 'PROMOTER'],
      badge: null,
    },
    {
      id: 'users' as NavTab,
      label: 'Kelola Pengguna',
      icon: Users,
      roles: ['ADMIN'],
      badge: null,
    },
    {
      id: 'export' as NavTab,
      label: 'Export Laporan',
      icon: FileSpreadsheet,
      roles: ['ADMIN', 'PROMOTER'],
      badge: null,
    },
  ];

  const visibleItems = navItems.filter(item => !item.roles || (role && item.roles.includes(role)));

  return (
    <>
      {/* Backdrop for all screen sizes */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm transition-opacity duration-200"
          aria-hidden="true"
        />
      )}

      {/* Slide-out Sidebar Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 h-full w-72 sm:w-80 max-w-[85vw] bg-[#0c0f17] border-r border-slate-800 text-white shadow-2xl transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } flex flex-col justify-between overflow-y-auto`}
      >
        <div className="p-5 space-y-6">
          {/* Header with Brand & Close Button */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
            <div className="flex items-center space-x-2.5">
              <span className="text-xl font-black text-blue-400">✱</span>
              <span className="font-extrabold text-lg tracking-tight text-white">
                Sound<span className="text-blue-500">Pass</span>
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition active:scale-95"
              aria-label="Tutup Menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Action Button for Promoter & Admin */}
          {(role === 'ADMIN' || role === 'PROMOTER') && onOpenCreateEvent && (
            <button
              onClick={() => {
                onOpenCreateEvent();
                onClose();
              }}
              className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-white hover:bg-slate-200 text-slate-950 transition active:scale-95 shadow-md"
            >
              <Plus className="w-4 h-4 text-slate-950" />
              <span>Buat Konser Baru</span>
            </button>
          )}

          {/* Nav List */}
          <nav className="space-y-1.5">
            <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Navigasi Menu
            </div>
            {visibleItems.map(item => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition ${
                    isActive
                      ? 'bg-blue-600/20 text-blue-400 font-semibold border border-blue-500/30'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-blue-400' : 'text-slate-400'}`} />
                    <span className="whitespace-nowrap truncate">{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                        isActive
                          ? 'bg-blue-500/20 text-blue-400'
                          : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer info */}
        <div className="p-5 border-t border-slate-800/80 text-xs text-slate-400 space-y-1">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <p className="font-semibold text-slate-200">SoundPass Live Engine</p>
          </div>
          <p className="text-[11px] text-slate-500">Platform E-Ticket Konser & Gate Scanner</p>
        </div>
      </aside>
    </>
  );
};
