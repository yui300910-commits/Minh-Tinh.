import { useState } from 'react';
import { AppShell } from './components/AppShell';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AccountPage } from './pages/AccountPage';
import { AnnouncementsPage } from './pages/AnnouncementsPage';
import { ArchivesPage } from './pages/ArchivesPage';
import { ConfessionsPage } from './pages/ConfessionsPage';
import { HomePage } from './pages/HomePage';
import { MissionsPage } from './pages/MissionsPage';
import { ProductsPage } from './pages/ProductsPage';
import { RegisterPage } from './pages/RegisterPage';
import { SocialPage } from './pages/SocialPage';
import { StatsRollerPage } from './pages/StatsRollerPage';
import { TaxSalaryPage } from './pages/TaxSalaryPage';
import { WaterArmyPage, type WaterArmyPrefill } from './pages/WaterArmyPage';
import type { PageKey } from './types';

function AppContent() {
  const { authReady } = useAuth();
  const [page, setPage] = useState<PageKey>('home');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'admin'>('login');
  const [waterArmyPrefill, setWaterArmyPrefill] = useState<WaterArmyPrefill | null>(null);

  const openAuth = (tab: 'login' | 'register' | 'admin' = 'login') => {
    setAuthTab(tab);
    setAuthModalOpen(true);
  };

  const handleHireWaterArmy = (target: WaterArmyPrefill) => {
    setWaterArmyPrefill(target);
    setPage('water-army');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F9F7F3] flex items-center justify-center">
        <p className="font-serif text-lg text-[#665F58]">Đang tải Minh Tinh Viện...</p>
      </div>
    );
  }

  return (
    <AppShell currentPage={page} onNavigate={setPage} onOpenAuth={openAuth}>
      {page === 'home' && <HomePage onNavigate={setPage} />}
      {page === 'archives' && <ArchivesPage onNavigate={setPage} />}
      {page === 'register' && <RegisterPage onNavigate={setPage} onOpenAuth={openAuth} />}
      {page === 'stats' && <StatsRollerPage onNavigate={setPage} onOpenAuth={openAuth} />}
      {page === 'water-army' && (
        <WaterArmyPage
          onOpenAuth={openAuth}
          prefill={waterArmyPrefill}
          onClearPrefill={() => setWaterArmyPrefill(null)}
        />
      )}
      {page === 'confessions' && (
        <ConfessionsPage onOpenAuth={openAuth} onHireWaterArmy={handleHireWaterArmy} />
      )}
      {page === 'announcements' && <AnnouncementsPage />}
      {page === 'missions' && <MissionsPage onOpenAuth={openAuth} />}
      {page === 'social' && (
        <SocialPage onOpenAuth={openAuth} onHireWaterArmy={handleHireWaterArmy} />
      )}
      {page === 'products' && (
        <ProductsPage onOpenAuth={openAuth} onHireWaterArmy={handleHireWaterArmy} />
      )}
      {page === 'tax-salary' && <TaxSalaryPage onOpenAuth={openAuth} />}
      {page === 'account' && <AccountPage onNavigate={setPage} onOpenAuth={openAuth} />}

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultTab={authTab}
      />
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ErrorBoundary>
  );
}
