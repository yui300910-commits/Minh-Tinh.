import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
} from 'firebase/firestore';
import { Lock } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { ADMIN_EMAIL, formatDateTime, formatPoints } from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { TaxSalaryRecord, UserAccount, Wallet } from '../types';

interface TaxSalaryPageProps {
  onOpenAuth: (tab?: 'admin') => void;
}

export function TaxSalaryPage({ onOpenAuth }: TaxSalaryPageProps) {
  const { isAdmin } = useAuth();
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [wallets, setWallets] = useState<Record<string, Wallet>>({});
  const [records, setRecords] = useState<TaxSalaryRecord[]>([]);

  const [targetUid, setTargetUid] = useState('');
  const [type, setType] = useState<TaxSalaryRecord['type']>('salary');
  const [grossAmount, setGrossAmount] = useState('');
  const [taxRate, setTaxRate] = useState('10');
  const [periodLabel, setPeriodLabel] = useState('');
  const [memo, setMemo] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), limit(200)),
      (snap) => {
        setUsers(
          snap.docs
            .map((d) => d.data() as UserAccount)
            .filter((u) => u.role === 'player')
            .sort((a, b) => a.username.localeCompare(b.username)),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users'),
    );
    const unsubWallets = onSnapshot(
      query(collection(db, 'wallets'), limit(200)),
      (snap) => {
        const map: Record<string, Wallet> = {};
        snap.docs.forEach((d) => {
          map[d.id] = d.data() as Wallet;
        });
        setWallets(map);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'wallets'),
    );
    const unsubRecs = onSnapshot(
      query(collection(db, 'taxSalaryRecords'), limit(100)),
      (snap) => {
        setRecords(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<TaxSalaryRecord, 'id'>) }))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'taxSalaryRecords'),
    );
    return () => {
      unsubUsers();
      unsubWallets();
      unsubRecs();
    };
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="py-16 px-6 bg-white border border-[#E4DDD3] text-center space-y-4 max-w-xl mx-auto">
        <Lock className="w-7 h-7 mx-auto text-[#7C1D2E]" strokeWidth={1.6} />
        <h1 className="font-serif text-2xl font-semibold text-[#181615]">
          Khu vực dành riêng cho Quản trị viên
        </h1>
        <p className="text-sm text-[#665F58] leading-relaxed">
          Trang quản lý Thuế &amp; Nhận lương chỉ cho phép tài khoản Google{' '}
          <span className="font-mono text-[#181615]">{ADMIN_EMAIL}</span> truy cập và thực hiện giao dịch.
        </p>
        <button
          type="button"
          onClick={() => onOpenAuth('admin')}
          className="px-5 py-2.5 bg-[#181615] text-white text-xs font-medium hover:bg-[#2E2A27]"
        >
          Đăng nhập Quản trị (Google)
        </button>
      </div>
    );
  }

  const gross = Math.max(0, Number(grossAmount) || 0);
  const rate = Math.min(100, Math.max(0, Number(taxRate) || 0));
  const taxAmount = type === 'salary' ? Math.round((gross * rate) / 100) : type === 'tax' ? gross : 0;
  const netDelta =
    type === 'salary'
      ? gross - taxAmount
      : type === 'bonus'
        ? gross
        : -gross;

  const handleExecute = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const targetUser = users.find((u) => u.uid === targetUid);
    if (!targetUser || gross <= 0) {
      setMessage({ type: 'err', text: 'Vui lòng chọn người chơi và nhập số điểm lớn hơn 0.' });
      return;
    }

    setBusy(true);
    const now = new Date().toISOString();
    try {
      await runTransaction(db, async (tx) => {
        const walletRef = doc(db, 'wallets', targetUser.uid);
        const wSnap = await tx.get(walletRef);
        const current = wSnap.exists() ? (wSnap.data() as Wallet).balance : 0;
        const nextBalance = current + netDelta;
        if (nextBalance < 0) {
          throw new Error(
            `Số dư của ${targetUser.username} không đủ (${formatPoints(current)}) để khấu trừ ${formatPoints(Math.abs(netDelta))}.`,
          );
        }

        tx.set(
          walletRef,
          {
            uid: targetUser.uid,
            username: targetUser.username,
            balance: nextBalance,
            updatedAt: now,
          },
          { merge: true },
        );

        const recRef = doc(collection(db, 'taxSalaryRecords'));
        tx.set(recRef, {
          targetUid: targetUser.uid,
          targetUsername: targetUser.username,
          type,
          grossAmount: gross,
          taxRate: type === 'salary' ? rate : 0,
          taxAmount,
          netAmount: netDelta,
          periodLabel: periodLabel.trim() || 'Kỳ hiện tại',
          memo: memo.trim(),
          createdAt: now,
        });

        const logRef = doc(collection(db, 'walletLogs'));
        tx.set(logRef, {
          ownerUid: targetUser.uid,
          username: targetUser.username,
          type: type === 'fine' ? 'penalty' : type,
          amount: netDelta,
          balanceAfter: nextBalance,
          note:
            memo.trim() ||
            (type === 'salary'
              ? `Nhận lương kỳ ${periodLabel.trim() || 'hiện tại'} (thuế ${rate}%)`
              : type === 'tax'
                ? `Thu thuế kỳ ${periodLabel.trim() || 'hiện tại'}`
                : type === 'bonus'
                  ? 'Thưởng từ Quản trị'
                  : 'Phạt / Khấu trừ'),
          createdAt: now,
        });

        const notifRef = doc(collection(db, 'notifications'));
        tx.set(notifRef, {
          recipientUid: targetUser.uid,
          title:
            type === 'salary'
              ? `Đã nhận lương ${formatPoints(netDelta)}`
              : type === 'tax'
                ? `Đã thu thuế ${formatPoints(gross)}`
                : type === 'bonus'
                  ? `Đã nhận thưởng ${formatPoints(gross)}`
                  : `Thông báo khấu trừ ${formatPoints(gross)}`,
          body: `${memo.trim() || `Giao dịch kỳ ${periodLabel.trim() || 'hiện tại'}.`} Số dư mới: ${formatPoints(nextBalance)}.`,
          category: 'finance',
          isRead: false,
          createdAt: now,
        });
      });

      setMessage({
        type: 'ok',
        text: `Đã hoàn tất giao dịch cho ${targetUser.username} (${netDelta >= 0 ? '+' : ''}${formatPoints(netDelta)}).`,
      });
      setGrossAmount('');
      setMemo('');
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể thực hiện giao dịch.',
      });
    } finally {
      setBusy(false);
    }
  };

  const typeLabel: Record<TaxSalaryRecord['type'], string> = {
    salary: 'Phát lương',
    tax: 'Thu thuế',
    bonus: 'Thưởng',
    fine: 'Phạt / Khấu trừ',
  };

  return (
    <div className="space-y-10">
      <div className="space-y-2 border-b border-[#E4DDD3] pb-6">
        <p className="text-xs text-[#665F58]">Sổ cái tài chính riêng của Quản trị</p>
        <h1 className="font-serif text-3xl lg:text-4xl font-semibold text-[#181615]">
          Thuế &amp; Nhận Lương
        </h1>
        <p className="text-sm text-[#665F58] max-w-2xl">
          Phát lương (tự động tính thuế khấu trừ), thu thuế định kỳ, thưởng hoặc phạt trực tiếp vào số dư ví của
          từng người chơi kèm thông báo riêng tư.
        </p>
      </div>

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

      <form onSubmit={handleExecute} className="bg-white border border-[#E4DDD3] p-6 lg:p-8 space-y-5">
        <h2 className="font-serif text-xl font-medium text-[#181615]">Lập phiếu tài chính</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#181615] mb-1.5">Người chơi *</label>
            <select
              required
              value={targetUid}
              onChange={(e) => setTargetUid(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3]"
            >
              <option value="">-- Chọn tài khoản --</option>
              {users.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.username} ({formatPoints(wallets[u.uid]?.balance ?? 0)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#181615] mb-1.5">Nghiệp vụ</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as TaxSalaryRecord['type'])}
              className="w-full px-3 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3]"
            >
              <option value="salary">Phát lương (có thuế)</option>
              <option value="tax">Thu thuế riêng</option>
              <option value="bonus">Thưởng thêm</option>
              <option value="fine">Phạt / Khấu trừ</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#181615] mb-1.5">
              Số điểm gốc *
            </label>
            <input
              type="number"
              required
              min={1}
              value={grossAmount}
              onChange={(e) => setGrossAmount(e.target.value)}
              placeholder="Ví dụ: 500000"
              className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-[#F9F7F3] border border-[#E4DDD3]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#181615] mb-1.5">
              Thuế suất (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              disabled={type !== 'salary'}
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
              className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-[#F9F7F3] border border-[#E4DDD3] disabled:opacity-50"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="text"
            value={periodLabel}
            onChange={(e) => setPeriodLabel(e.target.value)}
            placeholder="Kỳ lương/thuế (ví dụ: Tháng 12/2026)"
            className="px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3]"
          />
          <input
            type="text"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="Ghi chú giao dịch..."
            className="px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3]"
          />
        </div>

        <div className="p-4 bg-[#F9F7F3] border border-[#E4DDD3] flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="space-x-4 text-[#665F58]">
            <span>
              Gốc: <strong className="font-mono text-[#181615]">{formatPoints(gross)}</strong>
            </span>
            {type === 'salary' && (
              <span>
                Thuế ({rate}%):{' '}
                <strong className="font-mono text-[#7C1D2E]">{formatPoints(taxAmount)}</strong>
              </span>
            )}
          </div>
          <span className="font-mono tabular-nums text-sm font-semibold text-[#181615]">
            Thực biến động: {netDelta >= 0 ? '+' : ''}
            {formatPoints(netDelta)}
          </span>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="px-6 py-3 bg-[#7C1D2E] text-white text-sm font-medium hover:bg-[#631523] disabled:opacity-50"
        >
          {busy ? 'Đang xử lý...' : 'Thực hiện giao dịch'}
        </button>
      </form>

      {/* Player Wallets Table */}
      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-semibold text-[#181615]">
          Số dư ví người chơi ({users.length})
        </h2>
        <div className="bg-white border border-[#E4DDD3] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E4DDD3] bg-[#F9F7F3] text-xs text-[#665F58]">
              <tr>
                <th className="py-3 px-5 font-medium">Tên đăng nhập</th>
                <th className="py-3 px-5 font-medium text-right">Số dư hiện tại</th>
                <th className="py-3 px-5 font-medium text-right">Cập nhật</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4DDD3]">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 px-5 text-center text-xs text-[#665F58]">
                    Chưa có tài khoản người chơi nào đăng ký.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const w = wallets[u.uid];
                  return (
                    <tr key={u.uid}>
                      <td className="py-3 px-5 font-mono text-xs text-[#181615]">{u.username}</td>
                      <td className="py-3 px-5 text-right font-mono tabular-nums font-medium text-[#181615]">
                        {formatPoints(w?.balance ?? 0)}
                      </td>
                      <td className="py-3 px-5 text-right font-mono text-xs text-[#665F58]">
                        {formatDateTime(w?.updatedAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Ledger */}
      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-semibold text-[#181615]">Lịch sử Thuế &amp; Lương</h2>
        <div className="bg-white border border-[#E4DDD3] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E4DDD3] bg-[#F9F7F3] text-xs text-[#665F58]">
              <tr>
                <th className="py-3 px-5 font-medium">Thời gian</th>
                <th className="py-3 px-5 font-medium">Tài khoản</th>
                <th className="py-3 px-5 font-medium">Loại</th>
                <th className="py-3 px-5 font-medium">Kỳ / Ghi chú</th>
                <th className="py-3 px-5 font-medium text-right">Thuế</th>
                <th className="py-3 px-5 font-medium text-right">Thực nhận/trừ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4DDD3] text-xs">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-5 text-center text-[#665F58]">
                    Chưa có giao dịch thuế hay lương nào.
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-5 font-mono text-[#665F58] whitespace-nowrap">
                      {formatDateTime(r.createdAt)}
                    </td>
                    <td className="py-3 px-5 font-mono text-[#181615]">{r.targetUsername}</td>
                    <td className="py-3 px-5 text-[#181615]">{typeLabel[r.type]}</td>
                    <td className="py-3 px-5 text-[#665F58]">
                      {r.periodLabel}
                      {r.memo ? ` · ${r.memo}` : ''}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-[#7C1D2E]">
                      {r.taxAmount > 0 ? formatPoints(r.taxAmount) : '—'}
                    </td>
                    <td
                      className={`py-3 px-5 text-right font-mono tabular-nums font-medium ${
                        r.netAmount >= 0 ? 'text-[#14532D]' : 'text-[#7C1D2E]'
                      }`}
                    >
                      {r.netAmount >= 0 ? '+' : ''}
                      {formatPoints(r.netAmount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
