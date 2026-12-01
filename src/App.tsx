import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Navbar } from './components/Navbar';
import { Sidebar, NavTab } from './components/Sidebar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ToastContainer, ToastMessage } from './components/Toast';
import { ConfirmationModal } from './components/ConfirmationModal';
import { QrCode } from 'lucide-react';

// Views and Modals
import { LoginView } from './pages/LoginView';
import { DashboardView } from './pages/DashboardView';
import { EventsView } from './pages/EventsView';
import { ConcertManageView } from './pages/ConcertManageView';
import { ConcertDetailModal } from './pages/ConcertDetailModal';
import { ConcertBookingModal } from './pages/ConcertBookingModal';
import { EventFormModal } from './pages/EventFormModal';
import { StudentTicketsView } from './pages/StudentTicketsView';
import { QrScannerModal } from './pages/QrScannerModal';
import { ParticipantsView } from './pages/ParticipantsView';
import { UsersView } from './pages/UsersView';
import { ExportReportsView } from './pages/ExportReportsView';
import { AuthModal } from './pages/AuthModal';

import { Concert, TicketOrder } from './types';
import { api } from './services/api';
import { getLocalCustomConcerts, getLocalDeletedIds, saveLocalCustomConcert } from './services/storage';

function MainApp() {
  const { user, role } = useAuth();

  // Navigation State
  const [currentTab, setCurrentTab] = useState<NavTab>('events');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [eventsRefreshKey, setEventsRefreshKey] = useState<number>(0);

  // Auto-redirect if ADMIN or PROMOTER is on tickets tab
  React.useEffect(() => {
    if ((role === 'ADMIN' || role === 'PROMOTER') && currentTab === 'tickets') {
      setCurrentTab('events');
    }
  }, [role, currentTab]);

  // Background auto-sync custom concerts and deletions with server
  React.useEffect(() => {
    const customConcerts = getLocalCustomConcerts();
    const deletedIds = getLocalDeletedIds();
    if (customConcerts.length > 0 || deletedIds.length > 0) {
      api.syncConcerts({ customConcerts, deletedIds }).catch(err => {
        console.warn('[Sync] Background sync notice:', err);
      });
    }
  }, []);

  // Modals
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerInitialConcert, setScannerInitialConcert] = useState<Concert | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  
  // Concert Detail & Booking Modals
  const [selectedConcertForDetail, setSelectedConcertForDetail] = useState<Concert | null>(null);
  const [selectedConcertForBooking, setSelectedConcertForBooking] = useState<Concert | null>(null);
  
  // Concert Create & Edit Modal
  const [isConcertFormOpen, setIsConcertFormOpen] = useState(false);
  const [concertToEdit, setConcertToEdit] = useState<Concert | null>(null);
  const [editInitialFocus, setEditInitialFocus] = useState<'info' | 'categories'>('info');
  
  // Concert Delete Confirmation
  const [concertToDelete, setConcertToDelete] = useState<Concert | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (type: 'success' | 'error' | 'info', title: string, message?: string) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts(prev => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4500);
  };

  const handleDismissToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Open Create Concert
  const handleOpenCreateConcert = () => {
    setConcertToEdit(null);
    setEditInitialFocus('info');
    setIsConcertFormOpen(true);
  };

  // Open Edit Concert
  const handleOpenEditConcert = (concert: Concert, initialFocus: 'info' | 'categories' = 'info') => {
    setConcertToEdit(concert);
    setEditInitialFocus(initialFocus);
    setIsConcertFormOpen(true);
  };

  // Confirm Delete Concert
  const handleConfirmDeleteConcert = (concert: Concert) => {
    setConcertToDelete(concert);
  };

  const executeDeleteConcert = async () => {
    if (!concertToDelete) return;
    const deletedId = concertToDelete.id;
    const deletedTitle = concertToDelete.title;
    setIsDeleting(true);
    try {
      await api.deleteConcert(deletedId);
      // Immediately register in local deleted list to ensure it NEVER returns
      try {
        const existingDeleted: string[] = JSON.parse(localStorage.getItem('soundpass_deleted_ids') || '[]');
        if (!existingDeleted.includes(deletedId)) {
          existingDeleted.push(deletedId);
          localStorage.setItem('soundpass_deleted_ids', JSON.stringify(existingDeleted));
        }
      } catch {}
      setEventsRefreshKey(prev => prev + 1);
      addToast('success', 'Konser Berhasil Dihapus', `Konser "${deletedTitle}" telah dihapus secara permanen.`);
      setConcertToDelete(null);
      if (selectedConcertForDetail?.id === deletedId) {
        setSelectedConcertForDetail(null);
      }
    } catch (err: any) {
      addToast('error', 'Gagal Menghapus Konser', err.message || 'Terjadi kesalahan saat menghapus konser.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleOpenBooking = (concert: Concert) => {
    setSelectedConcertForDetail(null);
    setSelectedConcertForBooking(concert);
  };

  const handleSuccessOrder = (order: TicketOrder, updatedConcert?: Concert) => {
    if (updatedConcert) {
      saveLocalCustomConcert(updatedConcert);
      if (selectedConcertForBooking?.id === updatedConcert.id) {
        setSelectedConcertForBooking(updatedConcert);
      }
      if (selectedConcertForDetail?.id === updatedConcert.id) {
        setSelectedConcertForDetail(updatedConcert);
      }
    }
    setEventsRefreshKey(prev => prev + 1);
    addToast(
      'success',
      'Pembelian Tiket Berhasil!',
      `E-Ticket resmi (${order.ticketCode}) telah diterbitkan. Buka tab "Tiket Saya" untuk melihat tiket.`
    );
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#080a10] text-slate-100 overflow-x-hidden">
      {/* Top Navbar */}
      <Navbar
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        onOpenScanner={() => {
          setScannerInitialConcert(null);
          setIsScannerOpen(true);
        }}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenCreateEvent={handleOpenCreateConcert}
      />

      {/* Slide-out Overlay Sidebar Drawer */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onOpenCreateEvent={handleOpenCreateConcert}
      />

      {/* Dynamic Main View Area */}
      {currentTab === 'events' ? (
        <main className="flex-1 w-full min-w-0 flex flex-col justify-between">
          <EventsView
            onSelectConcert={setSelectedConcertForDetail}
            onOpenBooking={handleOpenBooking}
            onOpenCreateModal={handleOpenCreateConcert}
            onOpenEditModal={handleOpenEditConcert}
            onConfirmDelete={handleConfirmDeleteConcert}
            refreshKey={eventsRefreshKey}
          />
        </main>
      ) : (
        <div className="flex-1 w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 min-w-0">
          <main className="w-full">
            {currentTab === 'tickets' && role === 'BUYER' && (
              <StudentTicketsView onNavigateToCatalog={() => setCurrentTab('events')} />
            )}

            {currentTab === 'scanner' && (
              <div className="py-8">
                <div className="max-w-xl mx-auto text-center space-y-4 p-8 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl text-white">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-blue-500/20 text-blue-400 flex items-center justify-center border border-blue-500/30">
                    <QrCode className="w-8 h-8 text-blue-400" />
                  </div>
                  <h2 className="text-xl font-bold text-white">
                    Pemindai QR Code Gate Masuk Konser
                  </h2>
                  <p className="text-sm text-slate-400">
                    Arahkan kamera ke barcode / QR code pada E-Ticket penonton untuk verifikasi identitas, nomor gate, dan status check-in secara real-time.
                  </p>
                  <button
                    onClick={() => {
                      setScannerInitialConcert(null);
                      setIsScannerOpen(true);
                    }}
                    className="px-6 py-3 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md transition active:scale-95"
                  >
                    Buka Jendela Scanner Gate Sekarang
                  </button>
                </div>
              </div>
            )}

            {currentTab === 'dashboard' && (
              <DashboardView
                onNavigate={setCurrentTab}
                onOpenScanner={() => {
                  setScannerInitialConcert(null);
                  setIsScannerOpen(true);
                }}
                onOpenCreateConcert={handleOpenCreateConcert}
              />
            )}

            {currentTab === 'concerts_manage' && (role === 'ADMIN' || role === 'PROMOTER') && (
              <ConcertManageView
                refreshKey={eventsRefreshKey}
                onOpenCreateModal={handleOpenCreateConcert}
                onOpenEditModal={handleOpenEditConcert}
                onConfirmDelete={handleConfirmDeleteConcert}
                onUpdated={(title, message) => {
                  setEventsRefreshKey(prev => prev + 1);
                  addToast('success', title, message);
                }}
              />
            )}

            {currentTab === 'participants' && (
              <ParticipantsView
                onOpenScanner={() => {
                  setScannerInitialConcert(null);
                  setIsScannerOpen(true);
                }}
              />
            )}

            {currentTab === 'users' && <UsersView />}

            {currentTab === 'export' && <ExportReportsView />}
          </main>
        </div>
      )}

      {/* Global Modals */}
      {/* 1. Gate QR Scanner */}
      <QrScannerModal
        isOpen={isScannerOpen}
        initialConcert={scannerInitialConcert}
        onClose={() => setIsScannerOpen(false)}
        onSuccessCheckIn={() => {
          addToast('success', 'Gate Check-In Berhasil!', 'Penonton telah diverifikasi dan pintu masuk terbuka.');
        }}
      />

      {/* 2. Concert Detail Modal */}
      <ConcertDetailModal
        concert={selectedConcertForDetail}
        onClose={() => setSelectedConcertForDetail(null)}
        onOpenBooking={handleOpenBooking}
      />

      {/* 3. Interactive Seat & CAT Booking Modal */}
      <ConcertBookingModal
        isOpen={Boolean(selectedConcertForBooking)}
        concert={selectedConcertForBooking}
        onClose={() => setSelectedConcertForBooking(null)}
        onSuccessOrder={handleSuccessOrder}
      />

      {/* 4. Concert Creation / Edit Modal */}
      <EventFormModal
        isOpen={isConcertFormOpen}
        eventToEdit={concertToEdit}
        initialFocus={editInitialFocus}
        onClose={() => setIsConcertFormOpen(false)}
        onSaveSuccess={() => {
          setEventsRefreshKey(prev => prev + 1);
          addToast(
            'success',
            'Berhasil Disimpan',
            concertToEdit ? 'Informasi konser telah diperbarui.' : 'Konser baru berhasil dipublikasikan.'
          );
        }}
      />

      {/* 5. User Auth Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />

      {/* 6. Delete Concert Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(concertToDelete)}
        title="Konfirmasi Hapus Konser"
        message={`Apakah Anda yakin ingin menghapus konser "${concertToDelete?.title}"? Seluruh data pesanan tiket dan log gate masuk akan ikut dibatalkan.`}
        confirmText="Hapus Konser"
        cancelText="Batal"
        isDestructive={true}
        isLoading={isDeleting}
        onConfirm={executeDeleteConcert}
        onClose={() => setConcertToDelete(null)}
      />

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenSidebar={() => setIsSidebarOpen(true)}
        onOpenScanner={() => {
          setScannerInitialConcert(null);
          setIsScannerOpen(true);
        }}
      />

      {/* Toast Notification Layer */}
      <ToastContainer toasts={toasts} onDismiss={handleDismissToast} />
    </div>
  );
}

function AuthGate() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#080a10] flex flex-col items-center justify-center p-4">
        <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-slate-400 font-mono">Memuat sesi SoundPass...</p>
      </div>
    );
  }

  // If user is not logged in, show dedicated Login portal page
  if (!user) {
    return <LoginView />;
  }

  // Once authenticated with email & password, grant access to the website
  return <MainApp />;
}

function GlobalSyncRunner() {
  React.useEffect(() => {
    const customConcerts = getLocalCustomConcerts();
    const deletedIds = getLocalDeletedIds();
    if (customConcerts.length > 0 || deletedIds.length > 0) {
      api.syncConcerts({ customConcerts, deletedIds }).catch(err => {
        console.warn('[Sync] Global sync notice:', err);
      });
    }
  }, []);
  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <GlobalSyncRunner />
        <AuthGate />
      </ThemeProvider>
    </AuthProvider>
  );
}
