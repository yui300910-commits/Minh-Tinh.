import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  updateDoc,
} from 'firebase/firestore';
import { MessageSquare, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { categoryLabel, formatDateTime } from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Mission, MissionClaim } from '../types';

interface MissionsPageProps {
  onOpenAuth: (tab?: 'login') => void;
}

const CATEGORIES: Mission['category'][] = [
  'Cá nhân',
  'Doanh nghiệp',
  'Nghệ sĩ',
  'Sự kiện',
  'Khác',
];

export function MissionsPage({ onOpenAuth }: MissionsPageProps) {
  const { user, isAdmin, approvedDossiers } = useAuth();
  const [missions, setMissions] = useState<Mission[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCat, setFilterCat] = useState<'all' | Mission['category']>('all');

  // Admin form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Mission['category']>('Cá nhân');
  const [rewardText, setRewardText] = useState('');
  const [deadlineText, setDeadlineText] = useState('');
  const [busy, setBusy] = useState(false);

  // Claim comments
  const [openMissionId, setOpenMissionId] = useState<string | null>(null);
  const [claimsMap, setClaimsMap] = useState<Record<string, MissionClaim[]>>({});
  const [selectedDossierId, setSelectedDossierId] = useState('');
  const [claimComment, setClaimComment] = useState('');
  const [claimFeedback, setClaimFeedback] = useState('');

  useEffect(() => {
    if (approvedDossiers.length > 0 && !selectedDossierId) {
      setSelectedDossierId(approvedDossiers[0].id);
    }
  }, [approvedDossiers, selectedDossierId]);

  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'missions'), limit(80)),
      (snap) => {
        setMissions(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Mission, 'id'>) }))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        );
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'missions');
      },
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (!openMissionId) return;
    const unsub = onSnapshot(
      query(collection(db, 'missions', openMissionId, 'claims'), limit(100)),
      (snap) => {
        setClaimsMap((prev) => ({
          ...prev,
          [openMissionId]: snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<MissionClaim, 'id'>) }))
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
        }));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `missions/${openMissionId}/claims`);
      },
    );
    return unsub;
  }, [openMissionId]);

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !title.trim() || !description.trim()) return;
    setBusy(true);
    try {
      const now = new Date().toISOString();
      await addDoc(collection(db, 'missions'), {
        title: title.trim(),
        description: description.trim(),
        category,
        rewardText: rewardText.trim(),
        deadlineText: deadlineText.trim(),
        status: 'open',
        createdAt: now,
        updatedAt: now,
      });
      setTitle('');
      setDescription('');
      setRewardText('');
      setDeadlineText('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'missions');
    } finally {
      setBusy(false);
    }
  };

  const handleClaim = async (e: FormEvent, mission: Mission) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth('login');
      return;
    }
    const chosen = approvedDossiers.find((d) => d.id === selectedDossierId);
    if (!chosen) {
      setClaimFeedback('Chỉ hồ sơ OC đã được duyệt mới có thể bình luận nhận nhiệm vụ.');
      return;
    }
    if (!claimComment.trim()) return;
    setClaimFeedback('');
    try {
      await addDoc(collection(db, 'missions', mission.id, 'claims'), {
        missionId: mission.id,
        dossierId: chosen.id,
        ocName: chosen.displayName,
        ocCategory: chosen.category,
        comment: claimComment.trim(),
        ownerUid: user.uid,
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
      setClaimComment('');
      setClaimFeedback('Đã gửi bình luận nhận nhiệm vụ.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `missions/${mission.id}/claims`);
    }
  };

  const handleToggleStatus = async (m: Mission) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'missions', m.id), {
        status: m.status === 'open' ? 'closed' : 'open',
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `missions/${m.id}`);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'missions', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `missions/${id}`);
    }
  };

  const visible = missions.filter((m) => filterCat === 'all' || m.category === filterCat);

  return (
    <div className="space-y-8">
      <div className="space-y-2 border-b border-[#E4DDD3] pb-6">
        <p className="text-xs text-[#665F58]">Bảng phân công &amp; hoạt động</p>
        <h1 className="font-serif text-3xl lg:text-4xl font-semibold text-[#181615]">
          Nhiệm Vụ
        </h1>
        <p className="text-sm text-[#665F58] max-w-2xl">
          Chỉ duy nhất Quản trị viên được đăng nhiệm vụ. Mọi hồ sơ OC đã được duyệt đều có thể bình luận nhận
          nhiệm vụ ngay bên dưới bài đăng.
        </p>
      </div>

      {isAdmin && (
        <form onSubmit={handlePublish} className="bg-white border border-[#E4DDD3] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-xl font-medium text-[#181615]">Đăng nhiệm vụ mới</h2>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as Mission['category'])}
              className="px-3 py-1.5 text-xs bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  Loại: {c}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tên nhiệm vụ..."
            className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
          />
          <textarea
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Yêu cầu chi tiết & điều kiện hoàn thành..."
            className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              value={rewardText}
              onChange={(e) => setRewardText(e.target.value)}
              placeholder="Phần thưởng (ví dụ: +100.000 điểm)"
              className="px-3.5 py-2 text-xs bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
            />
            <input
              type="text"
              value={deadlineText}
              onChange={(e) => setDeadlineText(e.target.value)}
              placeholder="Hạn chót (DD/MM/YYYY)"
              className="px-3.5 py-2 text-xs bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 bg-[#7C1D2E] text-white text-xs font-medium hover:bg-[#631523] disabled:opacity-50"
          >
            {busy ? 'Đang đăng...' : 'Đăng nhiệm vụ'}
          </button>
        </form>
      )}

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-[#F1ECE4] w-fit">
        {(['all', ...CATEGORIES] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setFilterCat(c)}
            className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              filterCat === c ? 'bg-white text-[#181615] shadow-xs' : 'text-[#665F58]'
            }`}
          >
            {c === 'all' ? 'Tất cả' : c}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-44 bg-white border border-[#E4DDD3] animate-pulse" />
      ) : visible.length === 0 ? (
        <div className="py-16 px-6 bg-white border border-[#E4DDD3] text-center space-y-2">
          <h3 className="font-serif text-xl text-[#181615]">Chưa có nhiệm vụ nào</h3>
          <p className="text-sm text-[#665F58]">
            Các nhiệm vụ cá nhân, doanh nghiệp, nghệ sĩ và sự kiện sẽ được Quản trị đăng tại đây.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {visible.map((m) => {
            const claims = claimsMap[m.id] || [];
            const expanded = openMissionId === m.id;
            return (
              <article key={m.id} className="bg-white border border-[#E4DDD3] p-6 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#665F58]">
                      <span>{m.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className={m.status === 'open' ? 'text-[#14532D] font-medium' : 'text-[#7C1D2E]'}>
                        {m.status === 'open' ? 'Đang mở' : 'Đã đóng'}
                      </span>
                      {m.deadlineText && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">Hạn: {m.deadlineText}</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-serif text-2xl font-medium text-[#181615]">{m.title}</h3>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-3 text-xs shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(m)}
                        className="text-[#665F58] hover:text-[#181615]"
                      >
                        {m.status === 'open' ? 'Đóng' : 'Mở lại'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(m.id)}
                        className="text-[#665F58] hover:text-[#7C1D2E]"
                        aria-label="Xoá nhiệm vụ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-sm text-[#3A3531] whitespace-pre-line leading-relaxed">
                  {m.description}
                </p>

                {m.rewardText && (
                  <p className="text-xs text-[#9A7B3E] font-medium">
                    Phần thưởng: {m.rewardText}
                  </p>
                )}

                <div className="pt-3 border-t border-[#E4DDD3]">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMissionId(expanded ? null : m.id);
                      setClaimFeedback('');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C1D2E] hover:underline"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    {expanded ? 'Ẩn bình luận nhận nhiệm vụ' : 'Xem & Bình luận nhận nhiệm vụ'}
                  </button>
                </div>

                {expanded && (
                  <div className="pt-4 border-t border-[#E4DDD3] bg-[#F9F7F3] -mx-6 -mb-6 p-5 space-y-4">
                    {claims.length === 0 ? (
                      <p className="text-xs text-[#665F58]">Chưa có OC nào nhận nhiệm vụ này.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {claims.map((cl) => (
                          <div
                            key={cl.id}
                            className="text-xs pb-2 border-b border-[#E4DDD3] last:border-b-0 space-y-0.5"
                          >
                            <p className="font-medium text-[#181615]">
                              {cl.ocName}{' '}
                              <span className="font-normal text-[#665F58]">
                                ({categoryLabel(cl.ocCategory)}) ·{' '}
                                <span className="font-mono">{formatDateTime(cl.createdAt)}</span>
                              </span>
                            </p>
                            <p className="text-[#3A3531]">{cl.comment}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {m.status === 'open' && (
                      <>
                        {approvedDossiers.length === 0 ? (
                          <p className="text-xs text-[#7C1D2E]">
                            {user
                              ? 'Chỉ hồ sơ OC đã được Quản trị duyệt mới được bình luận nhận nhiệm vụ.'
                              : 'Vui lòng đăng nhập bằng tài khoản có OC đã duyệt để nhận nhiệm vụ.'}
                          </p>
                        ) : (
                          <form onSubmit={(e) => handleClaim(e, m)} className="space-y-2.5">
                            <select
                              value={selectedDossierId}
                              onChange={(e) => setSelectedDossierId(e.target.value)}
                              className="w-full sm:w-auto px-3 py-1.5 text-xs bg-white border border-[#E4DDD3]"
                            >
                              {approvedDossiers.map((d) => (
                                <option key={d.id} value={d.id}>
                                  OC nhận: {d.displayName} ({categoryLabel(d.category)})
                                </option>
                              ))}
                            </select>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                required
                                value={claimComment}
                                onChange={(e) => setClaimComment(e.target.value)}
                                placeholder="Bình luận xác nhận nhận nhiệm vụ..."
                                className="flex-1 px-3 py-2 text-xs bg-white border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                              />
                              <button
                                type="submit"
                                className="px-4 py-2 bg-[#181615] text-white text-xs font-medium hover:bg-[#2E2A27]"
                              >
                                Nhận
                              </button>
                            </div>
                          </form>
                        )}
                      </>
                    )}
                    {claimFeedback && <p className="text-xs text-[#14532D]">{claimFeedback}</p>}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
