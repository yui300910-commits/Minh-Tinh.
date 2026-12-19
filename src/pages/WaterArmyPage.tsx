import {
  addDoc,
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  query,
  runTransaction,
  where,
} from 'firebase/firestore';
import { Lock, Shield } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  formatDateTime,
  formatPoints,
  statusLabel,
  WATER_ARMY_PACKAGES,
} from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { WaterArmyOrder, Wallet } from '../types';

export interface WaterArmyPrefill {
  targetType: 'confession' | 'social' | 'product' | 'custom';
  targetId: string;
  targetLabel: string;
}

interface WaterArmyPageProps {
  onOpenAuth: (tab?: 'login' | 'admin') => void;
  prefill: WaterArmyPrefill | null;
  onClearPrefill: () => void;
}

export function WaterArmyPage({
  onOpenAuth,
  prefill,
  onClearPrefill,
}: WaterArmyPageProps) {
  const { user, isAdmin, profile, wallet, approvedDossiers } = useAuth();
  const [selectedPkgId, setSelectedPkgId] = useState(WATER_ARMY_PACKAGES[0].id);
  const [buyerOcName, setBuyerOcName] = useState('');
  const [targetType, setTargetType] = useState<WaterArmyOrder['targetType']>('custom');
  const [targetId, setTargetId] = useState('');
  const [targetLabel, setTargetLabel] = useState('');
  const [directive, setDirective] = useState('');
  const [secretNote, setSecretNote] = useState('');
  const [orders, setOrders] = useState<WaterArmyOrder[]>([]);
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (prefill) {
      setTargetType(prefill.targetType);
      setTargetId(prefill.targetId);
      setTargetLabel(prefill.targetLabel);
    }
  }, [prefill]);

  useEffect(() => {
    if (approvedDossiers.length > 0 && !buyerOcName) {
      setBuyerOcName(approvedDossiers[0].displayName);
    } else if (!buyerOcName && profile?.username) {
      setBuyerOcName(profile.username);
    }
  }, [approvedDossiers, profile, buyerOcName]);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      return;
    }
    // Strictly private: Admin reads all orders; Players read ONLY their own
    const q = isAdmin
      ? query(collection(db, 'waterArmyOrders'), limit(100))
      : query(
          collection(db, 'waterArmyOrders'),
          where('ownerUid', '==', user.uid),
          limit(50),
        );

    const unsub = onSnapshot(
      q,
      (snap) => {
        setOrders(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<WaterArmyOrder, 'id'>) }))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'waterArmyOrders');
      },
    );
    return unsub;
  }, [user, isAdmin]);

  const selectedPkg =
    WATER_ARMY_PACKAGES.find((p) => p.id === selectedPkgId) || WATER_ARMY_PACKAGES[0];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth('login');
      return;
    }
    setMessage(null);
    if (!buyerOcName.trim() || !directive.trim()) {
      setMessage({ type: 'err', text: 'Vui lòng điền đầy đủ hồ sơ thuê thuỷ quân.' });
      return;
    }

    setBusy(true);
    try {
      await addDoc(collection(db, 'waterArmyOrders'), {
        ownerUid: user.uid,
        ownerUsername: profile?.username || 'player',
        buyerOcName: buyerOcName.trim(),
        packageId: selectedPkg.id,
        packageName: selectedPkg.name,
        price: selectedPkg.price,
        targetType,
        targetId: targetId.trim(),
        targetLabel: targetLabel.trim() || 'Mục tiêu tuỳ chỉnh',
        directive: directive.trim(),
        secretNote: secretNote.trim(),
        status: 'pending',
        adminNote: '',
        createdAt: new Date().toISOString(),
      });
      setDirective('');
      setSecretNote('');
      setTargetId('');
      setTargetLabel('');
      setTargetType('custom');
      onClearPrefill();
      setMessage({
        type: 'ok',
        text: 'Đã gửi hồ sơ thuê thuỷ quân. Đơn hàng chỉ hiển thị riêng giữa bạn và Quản trị viên.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'waterArmyOrders');
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (order: WaterArmyOrder) => {
    if (!isAdmin) return;
    setBusyOrderId(order.id);
    setMessage(null);
    const note = (adminNotes[order.id] || '').trim();
    const pkg = WATER_ARMY_PACKAGES.find((p) => p.id === order.packageId);
    const boostAmount = pkg?.boostValue ?? 1;
    const now = new Date().toISOString();

    try {
      await runTransaction(db, async (tx) => {
        const orderRef = doc(db, 'waterArmyOrders', order.id);
        const walletRef = doc(db, 'wallets', order.ownerUid);
        const targetCol =
          order.targetId && order.targetType === 'confession'
            ? 'confessions'
            : order.targetId && order.targetType === 'social'
              ? 'socialPosts'
              : order.targetId && order.targetType === 'product'
                ? 'products'
                : null;
        const targetRef = targetCol && order.targetId ? doc(db, targetCol, order.targetId) : null;

        // Read all documents before performing any writes
        const orderSnap = await tx.get(orderRef);
        if (!orderSnap.exists()) throw new Error('Đơn hàng không tồn tại.');
        if ((orderSnap.data() as WaterArmyOrder).status !== 'pending') {
          throw new Error('Đơn hàng này đã được xử lý trước đó.');
        }

        const wSnap = await tx.get(walletRef);
        const targetSnap = targetRef ? await tx.get(targetRef) : null;

        const currentBalance = wSnap.exists() ? (wSnap.data() as Wallet).balance : 0;
        if (currentBalance < order.price) {
          throw new Error(
            `Số dư tài khoản ${order.ownerUsername} không đủ (${formatPoints(currentBalance)} < ${formatPoints(order.price)}).`,
          );
        }
        const nextBalance = currentBalance - order.price;

        tx.set(
          walletRef,
          {
            uid: order.ownerUid,
            username: order.ownerUsername,
            balance: nextBalance,
            updatedAt: now,
          },
          { merge: true },
        );
        tx.update(orderRef, {
          status: 'approved',
          adminNote: note || 'Đã duyệt và khấu trừ điểm thành công.',
          reviewedAt: now,
        });

        const logRef = doc(collection(db, 'walletLogs'));
        tx.set(logRef, {
          ownerUid: order.ownerUid,
          username: order.ownerUsername,
          type: 'water_army',
          amount: -order.price,
          balanceAfter: nextBalance,
          note: `Thuê thuỷ quân: ${order.packageName} (${order.targetLabel || order.targetType})`,
          createdAt: now,
        });

        const notifRef = doc(collection(db, 'notifications'));
        tx.set(notifRef, {
          recipientUid: order.ownerUid,
          title: `Đơn thuê thuỷ quân đã được duyệt`,
          body: `Gói ${order.packageName} đã được duyệt và trừ ${formatPoints(order.price)} trực tiếp. Số dư còn lại: ${formatPoints(nextBalance)}. ${note ? `Ghi chú: ${note}` : ''}`,
          category: 'water_army',
          isRead: false,
          createdAt: now,
        });

        if (targetRef && targetSnap && targetSnap.exists()) {
          tx.update(targetRef, {
            waterArmyBoostCount: increment(boostAmount),
          });
        }
      });

      setMessage({
        type: 'ok',
        text: `Đã duyệt đơn của ${order.ownerUsername} và tự động trừ ${formatPoints(order.price)}.`,
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể duyệt đơn hàng.',
      });
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleReject = async (order: WaterArmyOrder) => {
    if (!isAdmin) return;
    setBusyOrderId(order.id);
    setMessage(null);
    const note = (adminNotes[order.id] || '').trim();
    const now = new Date().toISOString();

    try {
      await runTransaction(db, async (tx) => {
        const orderRef = doc(db, 'waterArmyOrders', order.id);
        tx.update(orderRef, {
          status: 'rejected',
          adminNote: note || 'Yêu cầu thuê thuỷ quân không được chấp nhận.',
          reviewedAt: now,
        });
        const notifRef = doc(collection(db, 'notifications'));
        tx.set(notifRef, {
          recipientUid: order.ownerUid,
          title: `Đơn thuê thuỷ quân không được chấp nhận`,
          body: `Yêu cầu gói ${order.packageName} không được duyệt và không bị trừ điểm. ${note ? `Lý do từ Quản trị: ${note}` : ''}`,
          category: 'water_army',
          isRead: false,
          createdAt: now,
        });
      });
      setMessage({
        type: 'ok',
        text: `Đã từ chối đơn của ${order.ownerUsername} và gửi thông báo phản hồi.`,
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể từ chối đơn hàng.',
      });
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="space-y-10">
      <div className="space-y-2 border-b border-[#E4DDD3] pb-6">
        <p className="text-xs text-[#665F58]">Dịch vụ truyền thông bảo mật tuyệt đối</p>
        <h1 className="font-serif text-3xl lg:text-4xl font-semibold text-[#181615]">
          Thuê Thuỷ Quân
        </h1>
        <p className="text-sm text-[#665F58] max-w-2xl">
          Danh sách người thuê được bảo mật tuyệt đối — chỉ duy nhất Quản trị viên mới nắm được. Khi đơn được duyệt,
          hệ thống tự động trừ điểm trực tiếp từ tài khoản; nếu từ chối sẽ gửi thông báo lại cho người chơi.
        </p>
      </div>

      {/* Price Table */}
      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-[#181615]">
          Bảng giá dịch vụ
        </h2>
        <div className="bg-white border border-[#E4DDD3] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E4DDD3] bg-[#F9F7F3] text-xs text-[#665F58]">
              <tr>
                <th className="py-3.5 px-5 font-medium">Gói dịch vụ</th>
                <th className="py-3.5 px-5 font-medium">Mô tả tác động</th>
                <th className="py-3.5 px-5 font-medium text-right">Đơn giá</th>
                <th className="py-3.5 px-5 font-medium text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4DDD3]">
              {WATER_ARMY_PACKAGES.map((pkg) => {
                const active = selectedPkgId === pkg.id;
                return (
                  <tr
                    key={pkg.id}
                    className={active ? 'bg-[#7C1D2E]/[0.04]' : 'hover:bg-[#F9F7F3]/60'}
                  >
                    <td className="py-4 px-5">
                      <p className="font-medium text-[#181615]">{pkg.name}</p>
                      <p className="text-xs text-[#665F58] mt-0.5">{pkg.impactText}</p>
                    </td>
                    <td className="py-4 px-5 text-xs text-[#3A3531] max-w-md">
                      {pkg.description}
                    </td>
                    <td className="py-4 px-5 text-right font-mono tabular-nums font-medium text-[#181615] whitespace-nowrap">
                      {formatPoints(pkg.price)}
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedPkgId(pkg.id)}
                        className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#7C1D2E] text-white'
                            : 'border border-[#E4DDD3] text-[#181615] hover:border-[#7C1D2E]'
                        }`}
                      >
                        {active ? 'Đang chọn' : 'Chọn gói'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {message && (
        <div
          className={`p-4 border text-sm ${
            message.type === 'ok'
              ? 'bg-[#14532D]/5 border-[#14532D]/25 text-[#14532D]'
              : 'bg-[#7C1D2E]/5 border-[#7C1D2E]/25 text-[#7C1D2E]'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Hiring Dossier Form */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-2xl font-semibold text-[#181615]">
            Hồ sơ thuê thuỷ quân
          </h2>
          {user && (
            <span className="text-xs text-[#665F58]">
              Số dư hiện tại:{' '}
              <strong className="font-mono tabular-nums text-[#181615]">
                {formatPoints(wallet?.balance ?? 0)}
              </strong>
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} className="bg-white border border-[#E4DDD3] p-6 lg:p-8 space-y-5">
          <div className="p-4 bg-[#F9F7F3] border border-[#E4DDD3] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#665F58]">
              Gói đã chọn: <strong className="text-[#181615]">{selectedPkg.name}</strong>
            </span>
            <span className="font-mono tabular-nums font-semibold text-[#7C1D2E]">
              {formatPoints(selectedPkg.price)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Tên OC / Bên thuê (chỉ Quản trị thấy) *
              </label>
              <input
                type="text"
                required
                value={buyerOcName}
                onChange={(e) => setBuyerOcName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Loại mục tiêu
              </label>
              <select
                value={targetType}
                onChange={(e) => setTargetType(e.target.value as WaterArmyOrder['targetType'])}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              >
                <option value="confession">Bài Confession ẩn danh</option>
                <option value="social">Bài đăng Mạng xã hội</option>
                <option value="product">Sản phẩm / Phát hành</option>
                <option value="custom">Mục tiêu khác / Tự do</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#181615] mb-1.5">
              Tên / Mô tả bài viết mục tiêu
            </label>
            <input
              type="text"
              value={targetLabel}
              onChange={(e) => setTargetLabel(e.target.value)}
              placeholder="Ví dụ: CFS-1219-AB12 hoặc link bài MXH..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#181615] mb-1.5">
              Nội dung chỉ đạo / Định hướng dư luận *
            </label>
            <textarea
              rows={4}
              required
              value={directive}
              onChange={(e) => setDirective(e.target.value)}
              placeholder="Mô tả chi tiết hướng dẫn bình luận, khen ngợi, tẩy trắng hay tạo áp lực dư luận..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#181615] mb-1.5">
              Ghi chú mật cho Quản trị (tùy chọn)
            </label>
            <textarea
              rows={2}
              value={secretNote}
              onChange={(e) => setSecretNote(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#7C1D2E] text-white text-sm font-medium hover:bg-[#631523] disabled:opacity-50"
          >
            <Shield className="w-4 h-4" />
            {busy ? 'Đang gửi hồ sơ...' : user ? 'Gửi hồ sơ thuê thuỷ quân' : 'Đăng nhập để thuê'}
          </button>
        </form>
      </section>

      {/* Private Order List */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-b border-[#E4DDD3] pb-3">
          <Lock className="w-4 h-4 text-[#7C1D2E]" />
          <h2 className="font-serif text-2xl font-semibold text-[#181615]">
            {isAdmin ? 'Danh sách khách hàng thuê thuỷ quân (Tuyệt mật)' : 'Đơn hàng của tôi'}
          </h2>
        </div>

        {!user ? (
          <p className="text-sm text-[#665F58]">
            Đăng nhập để xem lịch sử yêu cầu của riêng bạn.
          </p>
        ) : orders.length === 0 ? (
          <div className="py-12 px-6 bg-white border border-[#E4DDD3] text-center space-y-1.5">
            <p className="font-serif text-lg text-[#181615]">Chưa có hồ sơ thuê nào</p>
            <p className="text-xs text-[#665F58]">
              Mọi đơn hàng gửi lên sẽ chỉ hiển thị riêng cho chủ đơn và Quản trị viên.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <div key={order.id} className="bg-white border border-[#E4DDD3] p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#665F58]">
                      {isAdmin && (
                        <>
                          <span className="font-mono text-[#181615] font-medium">
                            {order.ownerUsername}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{order.buyerOcName}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span className="font-mono tabular-nums">{formatDateTime(order.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          order.status === 'approved'
                            ? 'text-[#14532D] font-medium'
                            : order.status === 'rejected'
                              ? 'text-[#7C1D2E] font-medium'
                              : 'text-[#9A7B3E] font-medium'
                        }
                      >
                        {statusLabel(order.status)}
                      </span>
                    </div>
                    <h3 className="font-serif text-lg font-medium text-[#181615]">
                      {order.packageName} — {order.targetLabel || order.targetType}
                    </h3>
                  </div>
                  <p className="font-mono tabular-nums text-sm font-semibold text-[#181615]">
                    {formatPoints(order.price)}
                  </p>
                </div>

                <p className="text-sm text-[#3A3531] whitespace-pre-line leading-relaxed">
                  {order.directive}
                </p>

                {order.secretNote && (
                  <p className="text-xs text-[#665F58] italic">Ghi chú mật: {order.secretNote}</p>
                )}

                {order.adminNote && (
                  <p className="text-xs p-3 bg-[#F9F7F3] border border-[#E4DDD3] text-[#181615]">
                    Phản hồi từ Quản trị: {order.adminNote}
                  </p>
                )}

                {isAdmin && order.status === 'pending' && (
                  <div className="pt-3 border-t border-[#E4DDD3] space-y-3">
                    <input
                      type="text"
                      value={adminNotes[order.id] || ''}
                      onChange={(e) =>
                        setAdminNotes((prev) => ({ ...prev, [order.id]: e.target.value }))
                      }
                      placeholder="Nhập ghi chú duyệt hoặc lý do từ chối gửi lại người chơi..."
                      className="w-full px-3 py-2 text-xs bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyOrderId === order.id}
                        onClick={() => handleApprove(order)}
                        className="px-4 py-2 bg-[#14532D] text-white text-xs font-medium hover:opacity-90 disabled:opacity-50"
                      >
                        Duyệt &amp; Trừ {formatPoints(order.price)}
                      </button>
                      <button
                        type="button"
                        disabled={busyOrderId === order.id}
                        onClick={() => handleReject(order)}
                        className="px-4 py-2 bg-[#7C1D2E] text-white text-xs font-medium hover:bg-[#631523] disabled:opacity-50"
                      >
                        Không duyệt &amp; Thông báo
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
