import React from 'react';
import {
  Music2,
  Ticket,
  QrCode,
  LayoutDashboard,
  Menu,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { NavTab } from './Sidebar';

interface MobileBottomNavProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenSidebar: () => void;
  onOpenScanner?: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentTab,
  onSelectTab,
  onOpenSidebar,
  onOpenScanner,
}) => {
  const { role } = useAuth();

  return (
    <nav
      aria-label="Navigasi Bawah Ponsel"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0c0f17]/95 backdrop-blur-md border-t border-slate-800 px-2 py-1.5 shadow-2xl flex items-center justify-around text-slate-400"
    >
      {/* 1. Konser */}
      <button
        onClick={() => onSelectTab('events')}
        className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition min-w-[56px] ${
          currentTab === 'events'
            ? 'text-blue-400 font-bold'
            : 'text-slate-400 hover:text-white'
        }`}
      >
        <Music2 className={`w-5 h-5 ${currentTab === 'events' ? 'stroke-[2.5]' : 'stroke-2'}`} />
        <span className="text-[10px] mt-0.5 tracking-tight">Konser</span>
      </button>

      {/* 2. Tiket Saya (Khusus Akun Pembeli / BUYER saja) */}
      {role === 'BUYER' && (
        <button
          onClick={() => onSelectTab('tickets')}
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition min-w-[56px] ${
            currentTab === 'tickets'
              ? 'text-blue-400 font-bold'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Ticket className={`w-5 h-5 ${currentTab === 'tickets' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          <span className="text-[10px] mt-0.5 tracking-tight">Tiket Saya</span>
        </button>
      )}

      {/* 3. Center QR Scanner for Gate (Admin & Promotor) */}
      {(role === 'ADMIN' || role === 'PROMOTER') && (
        <button
          onClick={() => {
            if (onOpenScanner) {
              onOpenScanner();
            } else {
              onSelectTab('scanner');
            }
          }}
          className="flex flex-col items-center justify-center -mt-4 py-1 px-2.5 transition group"
        >
          <div className="w-11 h-11 rounded-2xl bg-blue-600 group-active:scale-95 text-white flex items-center justify-center shadow-lg shadow-blue-600/30">
            <QrCode className="w-5 h-5" />
          </div>
          <span className="text-[10px] mt-0.5 font-bold text-slate-200 tracking-tight">Gate QR</span>
        </button>
      )}

      {/* 4. Dashboard for Promoter/Admin */}
      {(role === 'ADMIN' || role === 'PROMOTER') && (
        <button
          onClick={() => onSelectTab('dashboard')}
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition min-w-[56px] ${
            currentTab === 'dashboard'
              ? 'text-blue-400 font-bold'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <LayoutDashboard className={`w-5 h-5 ${currentTab === 'dashboard' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          <span className="text-[10px] mt-0.5 tracking-tight">Dashboard</span>
        </button>
      )}

      {/* 5. Menu Drawer */}
      <button
        onClick={onOpenSidebar}
        className="flex flex-col items-center justify-center py-1 px-2.5 rounded-xl text-slate-400 hover:text-white transition min-w-[56px]"
      >
        <Menu className="w-5 h-5" />
        <span className="text-[10px] mt-0.5 font-medium tracking-tight">Menu</span>
      </button>
    </nav>
  );
};
