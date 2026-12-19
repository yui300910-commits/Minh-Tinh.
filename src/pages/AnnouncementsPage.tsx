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
import { Pin, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { formatDateTime } from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Announcement } from '../types';

export function AnnouncementsPage() {
  const { isAdmin } = useAuth();
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<Announcement['category']>('Chung');
  const [isPinned, setIsPinned] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'announcements'), limit(80)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) }))
          .sort((a, b) => {
            if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
            return b.createdAt.localeCompare(a.createdAt);
          });
        setItems(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'announcements');
      },
    );
    return unsub;
  }, []);

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !title.trim() || !content.trim()) return;
    setBusy(true);
    try {
      const now = new Date().toISOString();
      await addDoc(collection(db, 'announcements'), {
        title: title.trim(),
        content: content.trim(),
        category,
        isPinned,
        createdAt: now,
        updatedAt: now,
      });
      setTitle('');
      setContent('');
      setIsPinned(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'announcements');
    } finally {
      setBusy(false);
    }
  };

  const togglePin = async (ann: Announcement) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'announcements', ann.id), {
        isPinned: !ann.isPinned,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `announcements/${ann.id}`);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'announcements', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `announcements/${id}`);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="space-y-2 border-b border-[#E4DDD3] pb-6">
        <p className="text-xs text-[#665F58]">Văn bản điều hành chính thức</p>
        <h1 className="font-serif text-3xl lg:text-4xl font-semibold text-[#181615]">
          Thông Báo
        </h1>
        <p className="text-sm text-[#665F58]">
          Chỉ duy nhất Quản trị viên có quyền đăng, ghim hoặc chỉnh sửa các thông báo chính thức trên trang này.
        </p>
      </div>

      {isAdmin && (
        <form onSubmit={handlePublish} className="bg-white border border-[#E4DDD3] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-xl font-medium text-[#181615]">Đăng thông báo mới</h2>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as Announcement['category'])}
              className="px-3 py-1.5 text-xs bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
            >
              <option value="Chung">Chung</option>
              <option value="Luật lệ">Luật lệ</option>
              <option value="Sự kiện">Sự kiện</option>
              <option value="Tài chính">Tài chính</option>
            </select>
          </div>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tiêu đề thông báo..."
            className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
          />
          <textarea
            rows={5}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Nội dung chi tiết..."
            className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#3A3531]">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="accent-[#7C1D2E]"
              />
              Ghim lên đầu trang
            </label>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 bg-[#7C1D2E] text-white text-xs font-medium hover:bg-[#631523] disabled:opacity-50"
            >
              {busy ? 'Đang đăng...' : 'Đăng thông báo'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="h-40 bg-white border border-[#E4DDD3] animate-pulse" />
      ) : items.length === 0 ? (
        <div className="py-16 px-6 bg-white border border-[#E4DDD3] text-center space-y-2">
          <h2 className="font-serif text-xl text-[#181615]">Chưa có thông báo nào</h2>
          <p className="text-sm text-[#665F58]">
            Các thông báo mới từ Quản trị viên sẽ được đăng tải tại đây.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {items.map((ann) => (
            <article key={ann.id} className="bg-white border border-[#E4DDD3] p-6 lg:p-8 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-[#665F58]">
                    {ann.category} ·{' '}
                    <span className="font-mono tabular-nums">{formatDateTime(ann.createdAt)}</span>
                    {ann.isPinned && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="text-[#7C1D2E] font-medium">Đã ghim</span>
                      </>
                    )}
                  </p>
                  <h2 className="font-serif text-2xl font-medium text-[#181615]">{ann.title}</h2>
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => togglePin(ann)}
                      className={`p-1.5 ${ann.isPinned ? 'text-[#7C1D2E]' : 'text-[#665F58] hover:text-[#181615]'}`}
                      aria-label="Ghim thông báo"
                    >
                      <Pin className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(ann.id)}
                      className="p-1.5 text-[#665F58] hover:text-[#7C1D2E]"
                      aria-label="Xoá thông báo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
              <p className="text-sm text-[#3A3531] whitespace-pre-line leading-relaxed max-w-3xl">
                {ann.content}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
