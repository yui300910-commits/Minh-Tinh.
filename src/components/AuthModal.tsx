import { ShieldCheck, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { ADMIN_EMAIL } from '../lib/constants';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  defaultTab?: 'login' | 'register' | 'admin';
}

export function AuthModal({ open, onClose, defaultTab = 'login' }: AuthModalProps) {
  const { registerPlayer, loginPlayer, loginAdminGoogle, authErrorCode, clearAuthError } =
    useAuth();
  const [tab, setTab] = useState<'login' | 'register' | 'admin'>(defaultTab);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTab(defaultTab);
      setError('');
      clearAuthError();
    }
  }, [open, defaultTab, clearAuthError]);

  if (!open) return null;

  const resetMessages = () => {
    setError('');
    clearAuthError();
  };

  const handlePlayerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (tab === 'register' && password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    setBusy(true);
    try {
      if (tab === 'register') {
        await registerPlayer(username, password);
      } else {
        await loginPlayer(username, password);
      }
      setUsername('');
      setPassword('');
      setConfirmPassword('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleAdmin = async () => {
    resetMessages();
    setBusy(true);
    try {
      await loginAdminGoogle();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập không thành công.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E4DDD3] p-8 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 text-[#665F58] hover:text-[#181615] transition-colors"
          aria-label="Đóng"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mb-6 pr-8">
          <p className="text-xs text-[#665F58] mb-1">Minh Tinh Viện</p>
          <h2 id="auth-modal-title" className="font-serif text-2xl font-semibold text-[#181615]">
            {tab === 'register'
              ? 'Đăng ký tài khoản người chơi'
              : tab === 'admin'
                ? 'Đăng nhập Quản trị viên'
                : 'Đăng nhập người chơi'}
          </h2>
        </div>

        <div className="flex border-b border-[#E4DDD3] mb-6 gap-6 text-sm">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              resetMessages();
            }}
            className={`pb-2.5 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              tab === 'login'
                ? 'border-[#7C1D2E] text-[#181615] font-medium'
                : 'border-transparent text-[#665F58] hover:text-[#181615]'
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              resetMessages();
            }}
            className={`pb-2.5 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              tab === 'register'
                ? 'border-[#7C1D2E] text-[#181615] font-medium'
                : 'border-transparent text-[#665F58] hover:text-[#181615]'
            }`}
          >
            Đăng ký
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('admin');
              resetMessages();
            }}
            className={`pb-2.5 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              tab === 'admin'
                ? 'border-[#7C1D2E] text-[#181615] font-medium'
                : 'border-transparent text-[#665F58] hover:text-[#181615]'
            }`}
          >
            Quản trị
          </button>
        </div>

        {error && (
          <div className="mb-5 p-3.5 bg-[#7C1D2E]/5 border border-[#7C1D2E]/25 text-xs text-[#7C1D2E] leading-relaxed">
            <p>{error}</p>
            {authErrorCode === 'auth/operation-not-allowed' && (
              <p className="mt-2 text-[#181615]">
                Quản trị viên cần mở Firebase Console → Authentication → Sign-in method → Bật mục{' '}
                <strong>Email/Password</strong> để cho phép người chơi đăng ký bằng tên đăng nhập và mật khẩu.
              </p>
            )}
          </div>
        )}

        {tab === 'admin' ? (
          <div className="space-y-5">
            <div className="p-4 bg-[#F9F7F3] border border-[#E4DDD3] text-xs text-[#665F58] leading-relaxed space-y-2">
              <div className="flex items-center gap-2 text-[#181615] font-medium">
                <ShieldCheck className="w-4 h-4 text-[#7C1D2E]" strokeWidth={1.75} />
                <span>Xác thực quyền Quản trị tối cao</span>
              </div>
              <p>
                Chỉ duy nhất tài khoản Google <span className="font-mono text-[#181615]">{ADMIN_EMAIL}</span> được
                phép truy cập quyền chỉnh sửa, duyệt hồ sơ, random chỉ số nghệ sĩ, duyệt thuỷ quân, đăng thông báo,
                đăng nhiệm vụ và quản lý thuế/lương.
              </p>
            </div>
            <button
              type="button"
              onClick={handleGoogleAdmin}
              disabled={busy}
              className="w-full py-3 px-4 bg-[#181615] text-white text-sm font-medium hover:bg-[#2E2A27] disabled:opacity-50 transition-colors"
            >
              {busy ? 'Đang xác thực...' : 'Đăng nhập bằng Google (Quản trị)'}
            </button>
          </div>
        ) : (
          <form onSubmit={handlePlayerSubmit} className="space-y-4">
            <p className="text-xs text-[#665F58] leading-relaxed">
              Không cần Gmail hay Facebook. Bạn chỉ cần tạo Tên đăng nhập và Mật khẩu riêng tư để báo danh OC và
              tham gia hoạt động.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Tên đăng nhập
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="vi_du_nghe_si"
                autoComplete="username"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E] transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Mật khẩu
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E] transition-colors"
              />
            </div>
            {tab === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#181615] mb-1.5">
                  Xác nhận mật khẩu
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu"
                  autoComplete="new-password"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E] transition-colors"
                />
              </div>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 px-4 bg-[#7C1D2E] text-white text-sm font-medium hover:bg-[#631523] disabled:opacity-50 transition-colors mt-2"
            >
              {busy
                ? 'Đang xử lý...'
                : tab === 'register'
                  ? 'Tạo tài khoản người chơi'
                  : 'Đăng nhập'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
