import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F9F7F3] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E4DDD3] p-8 space-y-4">
            <p className="text-xs tracking-wider text-[#7C1D2E] font-medium">
              Thông báo hệ thống
            </p>
            <h1 className="font-serif text-2xl font-semibold text-[#181615]">
              Đã xảy ra lỗi hiển thị
            </h1>
            <p className="text-sm text-[#665F58] leading-relaxed">
              Không thể hoàn tất thao tác hoặc quyền truy cập dữ liệu bị từ chối. Vui lòng tải lại trang hoặc đăng nhập đúng tài khoản.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#7C1D2E] text-white text-sm font-medium hover:bg-[#631523] transition-colors"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
