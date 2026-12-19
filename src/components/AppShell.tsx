import {
  Bell,
  BookOpen,
  ClipboardList,
  Clapperboard,
  Dices,
  FilePlus2,
  Home,
  Landmark,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareLock,
  Share2,
  Shield,
  User,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { formatPoints } from '../lib/constants';
import type { PageKey } from '../types';

interface NavItem {
  key: PageKey;
  label: string;
  icon: typeof Home;
  section: 'main' | 'community' | 'service' | 'admin';
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'home', label: 'Trang chủ', icon: Home, section: 'main' },
  { key: 'archives', label: 'Kho lưu trữ', icon: BookOpen, section: 'main' },
  { key: 'register', label: 'Báo danh OC', icon: FilePlus2, section: 'main' },
  { key: 'announcements', label: 'Thông báo', icon: Megaphone, section: 'main' },
  { key: 'social', label: 'Mạng xã hội', icon: Share2, section: 'community' },
  { key: 'confessions', label: 'Confession ẩn danh', icon: MessageSquareLock, section: 'community' },
  { key: 'products', label: 'Sản phẩm & Phát hành', icon: Clapperboard, section: 'community' },
  { key: 'missions', label: 'Nhiệm vụ', icon: ClipboardList, section: 'service' },
  { key: 'water-army', label: 'Thuê thuỷ quân', icon: Shield, section: 'service' },
  { key: 'stats', label: 'Random chỉ số', icon: Dices, section: 'admin', adminOnly: true },
  { key: 'tax-salary', label: 'Thuế & Nhận lương', icon: Landmark, section: 'admin', adminOnly: true },
];

interface AppShellProps {
  currentPage: PageKey;
  onNavigate: (page: PageKey) => void;
  onOpenAuth: (tab?: 'login' | 'register' | 'admin') => void;
  children: ReactNode;
}

export function AppShell({
  currentPage,
  onNavigate,
  onOpenAuth,
  children,
}: AppShellProps) {
  const { user, isAdmin, profile, wallet, unreadCount, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleNav = (page: PageKey) => {
    onNavigate(page);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const sectionLabels: Record<NavItem['section'], string> = {
    main: 'Lưu trữ & Hành chính',
    community: 'Không gian Showbiz',
    service: 'Tác vụ & Dịch vụ',
    admin: 'Khu vực chuyên biệt',
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-[#E4DDD3]">
      <div className="px-6 py-6 border-b border-[#E4DDD3]">
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="text-left block w-full"
        >
          <span className="font-serif text-xl font-semibold tracking-tight text-[#181615] block">
            Minh Tinh Viện
          </span>
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Điều hướng chính">
        {(['main', 'community', 'service', 'admin'] as const).map((sec) => (
          <div key={sec}>
            <p className="px-3 mb-2 text-[11px] font-medium text-[#665F58] tracking-wide">
              {sectionLabels[sec]}
            </p>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((i) => i.section === sec).map((item) => {
                const Icon = item.icon;
                const active = currentPage === item.key;
                const locked = Boolean(item.adminOnly && !isAdmin);
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNav(item.key)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm text-left transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#7C1D2E] text-white font-medium'
                        : 'text-[#3A3531] hover:bg-[#F1ECE4] hover:text-[#181615]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0 truncate">
                      <Icon className="w-4 h-4 shrink-0 opacity-80" strokeWidth={1.6} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {locked && (
                      <Lock
                        className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white/80' : 'text-[#9A7B3E]'}`}
                        strokeWidth={1.75}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-[#E4DDD3] bg-[#F9F7F3] space-y-3">
        {user ? (
          <>
            <button
              type="button"
              onClick={() => handleNav('account')}
              className={`w-full flex items-center gap-3 p-2 text-left transition-colors ${
                currentPage === 'account' ? 'bg-[#F1ECE4]' : 'hover:bg-[#F1ECE4]'
              }`}
            >
              <div className="w-8 h-8 bg-[#181615] text-white flex items-center justify-center text-xs font-medium shrink-0">
                {isAdmin ? 'QT' : (profile?.username?.[0] || 'U').toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[#181615] truncate">
                  {isAdmin ? 'Quản trị viên' : profile?.username || 'Tài khoản'}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#665F58] truncate">
                  {formatPoints(wallet?.balance ?? 0)}
                </p>
              </div>
              {unreadCount > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-[#7C1D2E] font-semibold">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={logout}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 border border-[#E4DDD3] bg-white text-xs font-medium text-[#665F58] hover:text-[#181615] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Đăng xuất</span>
            </button>
          </>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="w-full py-2.5 px-3 bg-[#7C1D2E] text-white text-xs font-medium hover:bg-[#631523] transition-colors"
            >
              Đăng nhập / Đăng ký
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('admin')}
              className="w-full py-2 px-3 border border-[#E4DDD3] bg-white text-xs text-[#665F58] hover:text-[#181615] transition-colors"
            >
              Cổng Quản trị (Google)
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F9F7F3] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute top-4 right-4 p-2 text-[#665F58] hover:text-[#181615]"
              aria-label="Đóng menu"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Strict 3-zone top bar */}
        <header className="sticky top-0 z-30 bg-[#F9F7F3]/95 backdrop-blur-sm border-b border-[#E4DDD3] px-5 lg:px-10 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand or mobile menu trigger */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#181615]"
              aria-label="Mở menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleNav('home')}
              className="lg:hidden font-serif text-lg font-semibold text-[#181615] whitespace-nowrap shrink-0"
            >
              Minh Tinh Viện
            </button>
            <span className="hidden lg:inline text-sm text-[#665F58] whitespace-nowrap shrink-0">
              {NAV_ITEMS.find((n) => n.key === currentPage)?.label || 'Hồ sơ tài khoản'}
            </span>
          </div>

          {/* Zone 2: Concise single-line quick nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm text-[#665F58]">
            <button
              type="button"
              onClick={() => handleNav('archives')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#181615] ${
                currentPage === 'archives' ? 'text-[#7C1D2E] font-medium' : ''
              }`}
            >
              Kho lưu trữ
            </button>
            <button
              type="button"
              onClick={() => handleNav('social')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#181615] ${
                currentPage === 'social' ? 'text-[#7C1D2E] font-medium' : ''
              }`}
            >
              Mạng xã hội
            </button>
            <button
              type="button"
              onClick={() => handleNav('confessions')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#181615] ${
                currentPage === 'confessions' ? 'text-[#7C1D2E] font-medium' : ''
              }`}
            >
              Confession
            </button>
            <button
              type="button"
              onClick={() => handleNav('products')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#181615] ${
                currentPage === 'products' ? 'text-[#7C1D2E] font-medium' : ''
              }`}
            >
              Sản phẩm
            </button>
            <button
              type="button"
              onClick={() => handleNav('water-army')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#181615] ${
                currentPage === 'water-army' ? 'text-[#7C1D2E] font-medium' : ''
              }`}
            >
              Thuỷ quân
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => handleNav('account')}
                className="flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-[#E4DDD3] text-[#181615] hover:border-[#7C1D2E] transition-colors whitespace-nowrap shrink-0"
              >
                {unreadCount > 0 ? (
                  <Bell className="w-3.5 h-3.5 text-[#7C1D2E]" strokeWidth={1.75} />
                ) : (
                  <User className="w-3.5 h-3.5" strokeWidth={1.75} />
                )}
                <span>{isAdmin ? 'Quản trị' : profile?.username || 'Hồ sơ'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-4 py-2 text-xs font-medium bg-[#7C1D2E] text-white hover:bg-[#631523] transition-colors whitespace-nowrap shrink-0"
              >
                Đăng nhập
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1160px] mx-auto px-5 lg:px-10 py-8 lg:py-12">
          {children}
        </main>

        <footer className="border-t border-[#E4DDD3] px-5 lg:px-10 py-6 text-xs text-[#665F58]">
          <div className="max-w-[1160px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <span className="font-serif text-sm text-[#181615]">Minh Tinh Viện</span>
            <span>Lưu trữ hồ sơ giải trí &amp; bảo mật thông tin người chơi tuyệt đối.</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
