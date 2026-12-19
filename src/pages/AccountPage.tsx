import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  ADMIN_EMAIL,
  categoryLabel,
  formatDateTime,
  formatPoints,
  statusLabel,
} from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { PageKey, WalletLog } from '../types';

interface AccountPageProps {
  onNavigate: (page: PageKey) => void;
  onOpenAuth: (tab?: 'login') => void;
}

export function AccountPage({ onNavigate, onOpenAuth }: AccountPageProps) {
  const { user, isAdmin, profile, wallet, myDossiers, notifications } = useAuth();
  const [logs, setLogs] = useState<WalletLog[]>([]);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'walletLogs'),
      where('ownerUid', '==', user.uid),
      limit(40),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setLogs(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<WalletLog, 'id'>) }))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'walletLogs');
      },
    );
    return unsub;
  }, [user]);

  const markRead = async (notifId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
    }
  };

  if (!user) {
    return (
      <div className="py-16 px-6 bg-white border border-[#E4DDD3] text-center space-y-4 max-w-lg mx-auto">
        <h1 className="font-serif text-2xl font-semibold text-[#181615]">Chưa đăng nhập</h1>
        <p className="text-sm text-[#665F58]">
          Đăng nhập để quản lý hồ sơ OC, thông báo riêng tư và số dư ví cá nhân.
        </p>
        <button
          type="button"
          onClick={() => onOpenAuth('login')}
          className="px-5 py-2.5 bg-[#7C1D2E] text-white text-xs font-medium hover:bg-[#631523]"
        >
          Đăng nhập ngay
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-10 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E4DDD3] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs text-[#665F58]">Thông tin riêng tư tuyệt đối</p>
          <h1 className="font-serif text-3xl lg:text-4xl font-semibold text-[#181615]">
            {isAdmin ? 'Bảng điều khiển Quản trị' : profile?.username || 'Tài khoản'}
          </h1>
          <p className="text-xs text-[#665F58] font-mono">
            {isAdmin ? ADMIN_EMAIL : 'Tài khoản người chơi (ẩn hoàn toàn khỏi công khai)'}
          </p>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-xs text-[#665F58]">Số dư hiện tại</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#7C1D2E]">
            {formatPoints(wallet?.balance ?? 0)}
          </p>
        </div>
      </div>

      {/* Notifications */}
      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-[#181615]">
          Thông báo riêng ({notifications.length})
        </h2>
        {notifications.length === 0 ? (
          <p className="text-sm text-[#665F58] py-8 px-6 bg-white border border-[#E4DDD3] text-center">
            Chưa có thông báo cá nhân nào.
          </p>
        ) : (
          <div className="divide-y divide-[#E4DDD3] bg-white border border-[#E4DDD3]">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-5 flex items-start justify-between gap-4 ${n.isRead ? 'opacity-75' : ''}`}
              >
                <div className="space-y-1">
                  <p className="text-xs text-[#665F58] font-mono">
                    {formatDateTime(n.createdAt)} {!n.isRead && '· Mới'}
                  </p>
                  <p className="font-medium text-sm text-[#181615]">{n.title}</p>
                  <p className="text-xs text-[#3A3531] leading-relaxed">{n.body}</p>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="text-xs text-[#7C1D2E] hover:underline whitespace-nowrap shrink-0"
                  >
                    Đã đọc
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Own dossiers */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-semibold text-[#181615]">
            Hồ sơ OC của tôi ({myDossiers.length})
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className="text-xs font-medium text-[#7C1D2E] hover:underline"
          >
            Báo danh thêm
          </button>
        </div>
        {myDossiers.length === 0 ? (
          <p className="text-sm text-[#665F58] py-8 px-6 bg-white border border-[#E4DDD3] text-center">
            Bạn chưa gửi hồ sơ OC nào.
          </p>
        ) : (
          <div className="divide-y divide-[#E4DDD3] bg-white border border-[#E4DDD3]">
            {myDossiers.map((d) => (
              <div key={d.id} className="p-5 space-y-1">
                <div className="flex items-center gap-2 text-xs text-[#665F58]">
                  <span>{categoryLabel(d.category)}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      d.status === 'approved'
                        ? 'text-[#14532D] font-medium'
                        : d.status === 'rejected'
                          ? 'text-[#7C1D2E] font-medium'
                          : 'text-[#9A7B3E] font-medium'
                    }
                  >
                    {statusLabel(d.status)}
                  </span>
                </div>
                <p className="font-serif text-lg font-medium text-[#181615]">{d.displayName}</p>
                {d.adminNote && (
                  <p className="text-xs text-[#665F58]">Ghi chú Quản trị: {d.adminNote}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Wallet logs */}
      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-[#181615]">Lịch sử biến động ví</h2>
        {logs.length === 0 ? (
          <p className="text-sm text-[#665F58] py-8 px-6 bg-white border border-[#E4DDD3] text-center">
            Chưa có giao dịch nào.
          </p>
        ) : (
          <div className="bg-white border border-[#E4DDD3] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4DDD3] bg-[#F9F7F3] text-[#665F58]">
                <tr>
                  <th className="py-3 px-4 font-medium">Thời gian</th>
                  <th className="py-3 px-4 font-medium">Nội dung</th>
                  <th className="py-3 px-4 font-medium text-right">Biến động</th>
                  <th className="py-3 px-4 font-medium text-right">Số dư sau</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4DDD3]">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 px-4 font-mono text-[#665F58] whitespace-nowrap">
                      {formatDateTime(l.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-[#181615]">{l.note}</td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-medium ${
                        l.amount >= 0 ? 'text-[#14532D]' : 'text-[#7C1D2E]'
                      }`}
                    >
                      {l.amount >= 0 ? '+' : ''}
                      {formatPoints(l.amount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#181615]">
                      {formatPoints(l.balanceAfter)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
