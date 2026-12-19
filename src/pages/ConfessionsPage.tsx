import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  increment,
  limit,
  onSnapshot,
  query,
  runTransaction,
  updateDoc,
} from 'firebase/firestore';
import { Heart, MessageCircle, Shield, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { formatDateTime, generateConfessionCode } from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Confession, ConfessionComment } from '../types';

interface ConfessionsPageProps {
  onOpenAuth: (tab?: 'login') => void;
  onHireWaterArmy: (target: {
    targetType: 'confession';
    targetId: string;
    targetLabel: string;
  }) => void;
}

const TAGS: Confession['tag'][] = ['Tâng bốc', 'Bóc phốt', 'Hạ bệ', 'Tâm sự', 'Hỏi đáp'];

export function ConfessionsPage({ onOpenAuth, onHireWaterArmy }: ConfessionsPageProps) {
  const { user, isAdmin } = useAuth();
  const [items, setItems] = useState<Confession[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTag, setFilterTag] = useState<'all' | Confession['tag']>('all');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tag, setTag] = useState<Confession['tag']>('Tâm sự');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [commentsMap, setCommentsMap] = useState<Record<string, ConfessionComment[]>>({});
  const [commentText, setCommentText] = useState('');
  const [likedIds, setLikedIds] = useState<string[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'confessions'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setItems(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Confession, 'id'>) }))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        );
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'confessions');
      },
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (!openId) return;
    const unsub = onSnapshot(
      query(collection(db, 'confessions', openId, 'comments'), limit(100)),
      (snap) => {
        setCommentsMap((prev) => ({
          ...prev,
          [openId]: snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<ConfessionComment, 'id'>) }))
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
        }));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `confessions/${openId}/comments`);
      },
    );
    return unsub;
  }, [openId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth('login');
      return;
    }
    if (!title.trim() || !content.trim()) return;
    setBusy(true);
    setNotice('');
    try {
      const now = new Date().toISOString();
      const confRef = doc(collection(db, 'confessions'));
      const privRef = doc(db, 'confessionPrivate', confRef.id);
      const code = generateConfessionCode();

      // Store public confession with ZERO author fields; isolate ownership separately
      await runTransaction(db, async (tx) => {
        tx.set(confRef, {
          code,
          title: title.trim(),
          content: content.trim(),
          tag,
          likesCount: 0,
          commentsCount: 0,
          waterArmyBoostCount: 0,
          createdAt: now,
        });
        tx.set(privRef, {
          confessionId: confRef.id,
          ownerUid: user.uid,
          createdAt: now,
        });
      });

      setTitle('');
      setContent('');
      setNotice(`Đã đăng ẩn danh thành công (${code}). Danh tính người gửi được tách biệt hoàn toàn.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'confessions');
    } finally {
      setBusy(false);
    }
  };

  const handleLike = async (c: Confession) => {
    if (!user) {
      onOpenAuth('login');
      return;
    }
    const already = likedIds.includes(c.id);
    setLikedIds((prev) =>
      already ? prev.filter((id) => id !== c.id) : [...prev, c.id],
    );
    try {
      await updateDoc(doc(db, 'confessions', c.id), {
        likesCount: increment(already ? -1 : 1),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `confessions/${c.id}`);
    }
  };

  const handleComment = async (e: FormEvent, c: Confession) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth('login');
      return;
    }
    if (!commentText.trim()) return;
    try {
      await addDoc(collection(db, 'confessions', c.id, 'comments'), {
        confessionId: c.id,
        alias: 'Người qua đường ẩn danh',
        content: commentText.trim(),
        createdAt: new Date().toISOString(),
      });
      await updateDoc(doc(db, 'confessions', c.id), {
        commentsCount: increment(1),
      });
      setCommentText('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `confessions/${c.id}/comments`);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'confessions', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `confessions/${id}`);
    }
  };

  const visible = items.filter((i) => filterTag === 'all' || i.tag === filterTag);

  return (
    <div className="space-y-8">
      <div className="space-y-2 border-b border-[#E4DDD3] pb-6">
        <p className="text-xs text-[#665F58]">Bảo mật danh tính tuyệt đối</p>
        <h1 className="font-serif text-3xl lg:text-4xl font-semibold text-[#181615]">
          Confession Ẩn Danh
        </h1>
        <p className="text-sm text-[#665F58] max-w-2xl">
          Mọi bài đăng và bình luận tại đây đều hiển thị hoàn toàn ẩn danh — không lưu tên người dùng hay nghệ danh
          trên bài viết công khai. Có thể thuê thuỷ quân trực tiếp để đẩy nhiệt hoặc điều hướng dư luận.
        </p>
      </div>

      {/* Submission form */}
      <form onSubmit={handleSubmit} className="bg-white border border-[#E4DDD3] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-medium text-[#181615]">Gửi confession mới</h2>
          <select
            value={tag}
            onChange={(e) => setTag(e.target.value as Confession['tag'])}
            className="px-3 py-1.5 text-xs bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
          >
            {TAGS.map((t) => (
              <option key={t} value={t}>
                Chủ đề: {t}
              </option>
            ))}
          </select>
        </div>

        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Tiêu đề confession..."
          className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
        />
        <textarea
          rows={4}
          required
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Nội dung ẩn danh (hạ bệ, tâng bốc, tâm sự, góc khuất showbiz)..."
          className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[#14532D]">{notice}</span>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 bg-[#7C1D2E] text-white text-xs font-medium hover:bg-[#631523] disabled:opacity-50"
          >
            {busy ? 'Đang gửi...' : user ? 'Đăng ẩn danh' : 'Đăng nhập để gửi'}
          </button>
        </div>
      </form>

      {/* Filter bar */}
      <div className="flex flex-wrap gap-1 p-1 bg-[#F1ECE4] w-fit">
        {(['all', ...TAGS] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilterTag(t)}
            className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              filterTag === t
                ? 'bg-white text-[#181615] shadow-xs'
                : 'text-[#665F58] hover:text-[#181615]'
            }`}
          >
            {t === 'all' ? 'Tất cả' : t}
          </button>
        ))}
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 bg-white border border-[#E4DDD3] animate-pulse" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="py-14 px-6 bg-white border border-[#E4DDD3] text-center space-y-2">
          <h3 className="font-serif text-xl text-[#181615]">Chưa có confession nào</h3>
          <p className="text-sm text-[#665F58]">
            Hộp thư ẩn danh hiện đang hoàn toàn trống.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {visible.map((item) => {
            const cList = commentsMap[item.id] || [];
            const liked = likedIds.includes(item.id);
            return (
              <article key={item.id} className="bg-white border border-[#E4DDD3] p-6 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#665F58]">
                      <span className="font-mono text-[#9A7B3E] font-medium">{item.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.tag}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatDateTime(item.createdAt)}</span>
                      {item.waterArmyBoostCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#7C1D2E] font-medium">
                            Độ nhiệt +{item.waterArmyBoostCount}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="font-serif text-xl font-medium text-[#181615]">
                      {item.title}
                    </h3>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-1.5 text-[#665F58] hover:text-[#7C1D2E]"
                      aria-label="Xoá confession"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <p className="text-sm text-[#3A3531] whitespace-pre-line leading-relaxed">
                  {item.content}
                </p>

                <div className="pt-3 border-t border-[#E4DDD3] flex flex-wrap items-center justify-between gap-3 text-xs text-[#665F58]">
                  <div className="flex items-center gap-5">
                    <button
                      type="button"
                      onClick={() => handleLike(item)}
                      className={`inline-flex items-center gap-1.5 hover:text-[#7C1D2E] ${
                        liked ? 'text-[#7C1D2E] font-medium' : ''
                      }`}
                    >
                      <Heart className="w-4 h-4" fill={liked ? 'currentColor' : 'none'} />
                      <span className="font-mono tabular-nums">{item.likesCount}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenId(openId === item.id ? null : item.id)}
                      className="inline-flex items-center gap-1.5 hover:text-[#181615]"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span className="font-mono tabular-nums">{item.commentsCount}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onHireWaterArmy({
                        targetType: 'confession',
                        targetId: item.id,
                        targetLabel: `${item.code}: ${item.title}`,
                      })
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C1D2E] hover:underline"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Thuê thuỷ quân cho bài này
                  </button>
                </div>

                {openId === item.id && (
                  <div className="pt-4 border-t border-[#E4DDD3] space-y-3 bg-[#F9F7F3] -mx-6 -mb-6 p-5">
                    {cList.length === 0 ? (
                      <p className="text-xs text-[#665F58]">Chưa có bình luận ẩn danh nào.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {cList.map((cm) => (
                          <div key={cm.id} className="text-xs pb-2 border-b border-[#E4DDD3] last:border-b-0">
                            <p className="font-medium text-[#181615]">
                              {cm.alias}{' '}
                              <span className="font-normal text-[#665F58] font-mono">
                                · {formatDateTime(cm.createdAt)}
                              </span>
                            </p>
                            <p className="text-[#3A3531] mt-0.5">{cm.content}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    <form onSubmit={(e) => handleComment(e, item)} className="flex gap-2">
                      <input
                        type="text"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="Viết bình luận ẩn danh..."
                        className="flex-1 px-3 py-2 text-xs bg-white border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 bg-[#181615] text-white text-xs font-medium hover:bg-[#2E2A27]"
                      >
                        Gửi
                      </button>
                    </form>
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
