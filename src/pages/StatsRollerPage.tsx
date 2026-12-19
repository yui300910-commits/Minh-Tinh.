import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { Dices, Lock, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { ADMIN_EMAIL, calculateRank, formatDateTime } from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { PageKey, StatRoll, UserAccount } from '../types';

interface StatsRollerPageProps {
  onNavigate: (page: PageKey) => void;
  onOpenAuth: (tab?: 'login' | 'admin') => void;
}

function randomStat(min = 42, max = 98): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function StatsRollerPage({ onNavigate, onOpenAuth }: StatsRollerPageProps) {
  const { user, isAdmin } = useAuth();
  const [players, setPlayers] = useState<UserAccount[]>([]);
  const [rolls, setRolls] = useState<StatRoll[]>([]);
  const [selectedUid, setSelectedUid] = useState('');
  const [note, setNote] = useState('');
  const [rolling, setRolling] = useState(false);
  const [preview, setPreview] = useState<Omit<StatRoll, 'id' | 'targetUid' | 'targetUsername' | 'status' | 'usedByDossierId' | 'rolledAt'> | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setRolls([]);
      return;
    }
    const q = isAdmin
      ? query(collection(db, 'statRolls'), limit(100))
      : query(collection(db, 'statRolls'), where('targetUid', '==', user.uid), limit(50));

    const unsub = onSnapshot(
      q,
      (snap) => {
        setRolls(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<StatRoll, 'id'>) }))
            .sort((a, b) => b.rolledAt.localeCompare(a.rolledAt)),
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'statRolls');
      },
    );
    return unsub;
  }, [user, isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    const unsub = onSnapshot(
      query(collection(db, 'users'), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as UserAccount)
          .filter((u) => u.role === 'player')
          .sort((a, b) => a.username.localeCompare(b.username));
        setPlayers(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'users');
      },
    );
    return unsub;
  }, [isAdmin]);

  const handleRoll = async () => {
    if (!isAdmin) return;
    const target = players.find((p) => p.uid === selectedUid);
    if (!target) {
      setMessage('Vui lòng chọn tài khoản người chơi cần quay chỉ số nghệ sĩ.');
      return;
    }
    setMessage(null);
    setRolling(true);

    // Quick tactile preview ticks before saving final random values
    let finalValues = {
      visual: 0,
      vocal: 0,
      dance: 0,
      acting: 0,
      stagePresence: 0,
      mediaPr: 0,
      charisma: 0,
      potential: 0,
    };

    for (let step = 0; step < 6; step++) {
      finalValues = {
        visual: randomStat(),
        vocal: randomStat(),
        dance: randomStat(),
        acting: randomStat(),
        stagePresence: randomStat(),
        mediaPr: randomStat(),
        charisma: randomStat(),
        potential: randomStat(),
      };
      const total = Object.values(finalValues).reduce((a, b) => a + b, 0);
      setPreview({ ...finalValues, totalScore: total, rank: calculateRank(total) });
      await new Promise((res) => setTimeout(res, 75));
    }

    const totalScore = Object.values(finalValues).reduce((a, b) => a + b, 0);
    const rank = calculateRank(totalScore);
    const now = new Date().toISOString();

    try {
      await addDoc(collection(db, 'statRolls'), {
        targetUid: target.uid,
        targetUsername: target.username,
        note: note.trim(),
        ...finalValues,
        totalScore,
        rank,
        status: 'available',
        usedByDossierId: '',
        rolledAt: now,
      });
      await addDoc(collection(db, 'notifications'), {
        recipientUid: target.uid,
        title: `Bạn đã nhận bảng chỉ số Nghệ sĩ (Hạng ${rank})`,
        body: `Tổng điểm: ${totalScore}/800. Bạn hiện có thể truy cập mục Báo danh OC → Báo danh Nghệ sĩ để nộp hồ sơ.`,
        category: 'stats',
        isRead: false,
        createdAt: now,
      });
      setMessage(`Đã quay và lưu bảng chỉ số Hạng ${rank} (${totalScore}/800) cho tài khoản ${target.username}.`);
      setNote('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'statRolls');
    } finally {
      setRolling(false);
    }
  };

  const handleDelete = async (rollId: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'statRolls', rollId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `statRolls/${rollId}`);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2 border-b border-[#E4DDD3] pb-6">
        <p className="text-xs text-[#665F58]">Phân mục độc quyền cho Nghệ sĩ</p>
        <h1 className="font-serif text-3xl lg:text-4xl font-semibold text-[#181615]">
          Random Chỉ Số Nghệ Sĩ
        </h1>
        <p className="text-sm text-[#665F58] max-w-2xl">
          Chỉ số này chỉ áp dụng riêng cho hồ sơ Nghệ sĩ. Duy nhất Quản trị viên ({ADMIN_EMAIL}) được phép thực
          hiện quay random và cấp phát cho người chơi.
        </p>
      </div>

      {!user ? (
        <div className="p-10 bg-white border border-[#E4DDD3] text-center space-y-4">
          <Lock className="w-6 h-6 mx-auto text-[#7C1D2E]" strokeWidth={1.6} />
          <h2 className="font-serif text-xl text-[#181615]">Khu vực bảo mật</h2>
          <p className="text-sm text-[#665F58] max-w-md mx-auto">
            Người chơi đăng nhập để xem chỉ số đã được cấp riêng cho mình. Quản trị viên đăng nhập bằng Google để
            quay chỉ số.
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-5 py-2.5 bg-[#7C1D2E] text-white text-xs font-medium hover:bg-[#631523]"
            >
              Đăng nhập người chơi
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('admin')}
              className="px-5 py-2.5 bg-white border border-[#E4DDD3] text-xs text-[#181615] hover:border-[#181615]"
            >
              Đăng nhập Quản trị
            </button>
          </div>
        </div>
      ) : (
        <>
          {isAdmin ? (
            <section className="bg-white border border-[#E4DDD3] p-6 lg:p-8 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-5">
                  <label className="block text-xs font-medium text-[#181615] mb-1.5">
                    Chọn tài khoản người chơi
                  </label>
                  <select
                    value={selectedUid}
                    onChange={(e) => setSelectedUid(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                  >
                    <option value="">-- Chọn người chơi --</option>
                    {players.map((p) => (
                      <option key={p.uid} value={p.uid}>
                        {p.username}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-4">
                  <label className="block text-xs font-medium text-[#181615] mb-1.5">
                    Ghi chú (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ví dụ: Slot ca sĩ / diễn viên..."
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                  />
                </div>
                <div className="md:col-span-3">
                  <button
                    type="button"
                    disabled={rolling}
                    onClick={handleRoll}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#7C1D2E] text-white text-sm font-medium hover:bg-[#631523] disabled:opacity-50 transition-colors"
                  >
                    <Dices className="w-4 h-4" />
                    {rolling ? 'Đang quay...' : 'Quay chỉ số'}
                  </button>
                </div>
              </div>

              {message && (
                <p className="text-xs text-[#14532D] bg-[#14532D]/5 border border-[#14532D]/20 px-4 py-3">
                  {message}
                </p>
              )}

              {preview && (
                <div className="pt-4 border-t border-[#E4DDD3] space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="font-serif text-lg font-medium text-[#181615]">Kết quả quay mới nhất</p>
                    <p className="font-mono text-sm font-semibold text-[#9A7B3E]">
                      Tổng {preview.totalScore}/800 · Hạng {preview.rank}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      ['Ngoại hình', preview.visual],
                      ['Thanh nhạc', preview.vocal],
                      ['Vũ đạo', preview.dance],
                      ['Diễn xuất', preview.acting],
                      ['Khí chất sân khấu', preview.stagePresence],
                      ['Truyền thông / PR', preview.mediaPr],
                      ['Sức hút', preview.charisma],
                      ['Tiềm năng', preview.potential],
                    ].map(([label, val]) => (
                      <div key={String(label)} className="p-3 bg-[#F9F7F3] border border-[#E4DDD3]">
                        <p className="text-xs text-[#665F58]">{label}</p>
                        <p className="font-mono tabular-nums text-2xl font-medium text-[#181615] mt-1">
                          {val}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          ) : (
            <div className="p-5 bg-[#F1ECE4]/70 border border-[#E4DDD3] flex items-center gap-3 text-xs text-[#3A3531]">
              <Lock className="w-4 h-4 text-[#7C1D2E] shrink-0" />
              <span>
                Chức năng quay random chỉ mở cho Quản trị viên. Dưới đây là danh sách chỉ số đã được cấp riêng cho
                bạn (những người chơi khác không thể xem).
              </span>
            </div>
          )}

          {/* History list */}
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4DDD3] pb-3">
              <h2 className="font-serif text-2xl font-semibold text-[#181615]">
                {isAdmin ? 'Toàn bộ lịch sử quay chỉ số' : 'Bảng chỉ số của tôi'}
              </h2>
              {!isAdmin && rolls.some((r) => r.status === 'available') && (
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="text-xs font-medium text-[#7C1D2E] hover:underline"
                >
                  Tới Báo danh Nghệ sĩ
                </button>
              )}
            </div>

            {rolls.length === 0 ? (
              <div className="py-12 px-6 bg-white border border-[#E4DDD3] text-center space-y-2">
                <p className="font-serif text-lg text-[#181615]">Chưa có bảng chỉ số nào</p>
                <p className="text-sm text-[#665F58]">
                  {isAdmin
                    ? 'Hãy chọn một tài khoản người chơi và bấm Quay chỉ số để cấp phát.'
                    : 'Hãy chờ Quản trị viên quay chỉ số cho bạn trước khi nộp hồ sơ Nghệ sĩ.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {rolls.map((r) => (
                  <div key={r.id} className="bg-white border border-[#E4DDD3] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#665F58]">
                          {isAdmin && (
                            <>
                              <span className="font-mono text-[#181615] font-medium">
                                {r.targetUsername}
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span>{formatDateTime(r.rolledAt)}</span>
                          <span aria-hidden="true">·</span>
                          <span className={r.status === 'available' ? 'text-[#14532D]' : 'text-[#665F58]'}>
                            {r.status === 'available' ? 'Chưa dùng' : 'Đã gắn vào hồ sơ'}
                          </span>
                        </div>
                        <p className="font-serif text-lg font-medium text-[#181615]">
                          Hạng {r.rank} — Tổng {r.totalScore}/800
                          {r.note ? ` · ${r.note}` : ''}
                        </p>
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          className="p-2 text-[#665F58] hover:text-[#7C1D2E] transition-colors"
                          aria-label="Xoá bảng chỉ số"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-xs">
                      {[
                        ['Ngoại hình', r.visual],
                        ['Thanh nhạc', r.vocal],
                        ['Vũ đạo', r.dance],
                        ['Diễn xuất', r.acting],
                        ['Khí chất', r.stagePresence],
                        ['PR', r.mediaPr],
                        ['Sức hút', r.charisma],
                        ['Tiềm năng', r.potential],
                      ].map(([lbl, val]) => (
                        <div key={String(lbl)} className="p-2 bg-[#F9F7F3] border border-[#E4DDD3] text-center">
                          <p className="text-[11px] text-[#665F58] truncate">{lbl}</p>
                          <p className="font-mono tabular-nums text-sm font-medium text-[#181615] mt-0.5">
                            {val}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
