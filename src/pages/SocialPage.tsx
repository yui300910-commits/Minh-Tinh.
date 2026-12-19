import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  increment,
  limit,
  onSnapshot,
  query,
  updateDoc,
} from 'firebase/firestore';
import { Copy, Heart, MessageCircle, Shield, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { MediaImage } from '../components/MediaImage';
import { useAuth } from '../contexts/AuthContext';
import {
  categoryLabel,
  formatDateTime,
  SOCIAL_TEMPLATES,
  STAGE_IMAGE,
} from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { SocialComment, SocialPost } from '../types';

interface SocialPageProps {
  onOpenAuth: (tab?: 'login') => void;
  onHireWaterArmy: (target: {
    targetType: 'social';
    targetId: string;
    targetLabel: string;
  }) => void;
}

export function SocialPage({ onOpenAuth, onHireWaterArmy }: SocialPageProps) {
  const { user, isAdmin, approvedDossiers } = useAuth();
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDossierId, setSelectedDossierId] = useState('');
  const [templateType, setTemplateType] = useState('');
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentsMap, setCommentsMap] = useState<Record<string, SocialComment[]>>({});
  const [commentText, setCommentText] = useState('');
  const [likedIds, setLikedIds] = useState<string[]>([]);

  useEffect(() => {
    if (approvedDossiers.length > 0 && !selectedDossierId) {
      setSelectedDossierId(approvedDossiers[0].id);
    }
  }, [approvedDossiers, selectedDossierId]);

  useEffect(() => {
    const q = query(collection(db, 'socialPosts'), limit(80));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setPosts(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<SocialPost, 'id'>) }))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        );
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'socialPosts');
      },
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (!openCommentsPostId) return;
    const q = query(
      collection(db, 'socialPosts', openCommentsPostId, 'comments'),
      limit(100),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SocialComment, 'id'>) }))
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        setCommentsMap((prev) => ({ ...prev, [openCommentsPostId]: list }));
      },
      (err) => {
        handleFirestoreError(
          err,
          OperationType.LIST,
          `socialPosts/${openCommentsPostId}/comments`,
        );
      },
    );
    return unsub;
  }, [openCommentsPostId]);

  const applyTemplate = (tplId: string) => {
    const tpl = SOCIAL_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    setTemplateType(tpl.label);
    setContent(tpl.content);
    setHashtags(tpl.hashtags);
  };

  const handleCopyTemplate = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback('Đã sao chép mẫu bài đăng.');
      setTimeout(() => setFeedback(''), 2000);
    } catch {
      setFeedback('Không thể tự sao chép, vui lòng bôi đen nội dung.');
    }
  };

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth('login');
      return;
    }
    const chosen = approvedDossiers.find((d) => d.id === selectedDossierId);
    if (!chosen && !isAdmin) {
      setFeedback('Bạn cần có ít nhất một hồ sơ OC đã được duyệt để đăng bài.');
      return;
    }
    if (!content.trim()) return;

    setBusy(true);
    setFeedback('');
    try {
      await addDoc(collection(db, 'socialPosts'), {
        dossierId: chosen?.id || 'admin-official',
        ocName: chosen?.displayName || 'Ban Quản Trị Minh Tinh Viện',
        ocCategory: chosen?.category || 'enterprise',
        ocAvatar: chosen?.avatarUrl || '',
        templateType: templateType || 'Bài đăng tự do',
        content: content.trim(),
        imageUrl: imageUrl.trim(),
        hashtags: hashtags.trim(),
        likesCount: 0,
        commentsCount: 0,
        waterArmyBoostCount: 0,
        ownerUid: user.uid,
        createdAt: new Date().toISOString(),
      });
      setContent('');
      setImageUrl('');
      setHashtags('');
      setTemplateType('');
      setFeedback('Đã đăng bài lên Mạng xã hội.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'socialPosts');
    } finally {
      setBusy(false);
    }
  };

  const handleLike = async (post: SocialPost) => {
    if (!user) {
      onOpenAuth('login');
      return;
    }
    const already = likedIds.includes(post.id);
    setLikedIds((prev) =>
      already ? prev.filter((id) => id !== post.id) : [...prev, post.id],
    );
    try {
      await updateDoc(doc(db, 'socialPosts', post.id), {
        likesCount: increment(already ? -1 : 1),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `socialPosts/${post.id}`);
    }
  };

  const handleComment = async (e: FormEvent, post: SocialPost) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth('login');
      return;
    }
    const chosen = approvedDossiers.find((d) => d.id === selectedDossierId);
    if (!chosen && !isAdmin) {
      setFeedback('Chỉ OC đã được duyệt mới có thể bình luận.');
      return;
    }
    if (!commentText.trim()) return;
    try {
      await addDoc(collection(db, 'socialPosts', post.id, 'comments'), {
        postId: post.id,
        dossierId: chosen?.id || 'admin-official',
        ocName: chosen?.displayName || 'Ban Quản Trị',
        ocAvatar: chosen?.avatarUrl || '',
        content: commentText.trim(),
        ownerUid: user.uid,
        createdAt: new Date().toISOString(),
      });
      await updateDoc(doc(db, 'socialPosts', post.id), {
        commentsCount: increment(1),
      });
      setCommentText('');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `socialPosts/${post.id}/comments`,
      );
    }
  };

  const handleDelete = async (post: SocialPost) => {
    if (!isAdmin && post.ownerUid !== user?.uid) return;
    try {
      await deleteDoc(doc(db, 'socialPosts', post.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `socialPosts/${post.id}`);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header banner */}
      <section className="relative overflow-hidden border border-[#E4DDD3] bg-[#181615]">
        <div className="h-44 lg:h-52 relative">
          <MediaImage
            src={STAGE_IMAGE}
            alt="Không gian truyền thông Showbiz"
            className="w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6 lg:p-8 text-white space-y-1.5">
            <p className="text-xs text-white/80">Ẩn toàn bộ thông tin tài khoản thật</p>
            <h1 className="font-serif text-3xl lg:text-4xl font-semibold">
              Mạng Xã Hội Showbiz
            </h1>
            <p className="text-sm text-white/85 max-w-2xl">
              Chỉ hiển thị nghệ danh, tên doanh nghiệp và thông tin nhân vật OC. Hỗ trợ mẫu bài đăng chuẩn và dịch
              vụ thuê thuỷ quân bảo mật trực tiếp trên từng bài viết.
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Composer + Feed */}
        <div className="lg:col-span-8 space-y-6">
          <form onSubmit={handlePublish} className="bg-white border border-[#E4DDD3] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-xl font-medium text-[#181615]">Đăng bài viết mới</h2>
              {approvedDossiers.length > 0 && (
                <select
                  value={selectedDossierId}
                  onChange={(e) => setSelectedDossierId(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                >
                  {approvedDossiers.map((d) => (
                    <option key={d.id} value={d.id}>
                      Đăng với tư cách: {d.displayName} ({categoryLabel(d.category)})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {!user ? (
              <p className="text-xs text-[#665F58]">
                Vui lòng{' '}
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="text-[#7C1D2E] font-medium underline"
                >
                  đăng nhập
                </button>{' '}
                bằng tài khoản có OC đã được duyệt để đăng bài.
              </p>
            ) : approvedDossiers.length === 0 && !isAdmin ? (
              <p className="text-xs text-[#7C1D2E] bg-[#7C1D2E]/5 border border-[#7C1D2E]/20 p-3">
                Bạn chưa có hồ sơ OC nào được Quản trị duyệt. Sau khi hồ sơ được duyệt, bạn có thể đăng bài và bình
                luận bằng danh tính OC.
              </p>
            ) : null}

            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Chia sẻ trạng thái, lịch trình, thông cáo doanh nghiệp hoặc chọn mẫu bài đăng ở cột bên cạnh..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Link hình ảnh đính kèm (tùy chọn)"
                className="px-3.5 py-2 text-xs bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
              <input
                type="text"
                value={hashtags}
                onChange={(e) => setHashtags(e.target.value)}
                placeholder="#Hashtag #ChuDe"
                className="px-3.5 py-2 text-xs bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-[#665F58]">{feedback}</span>
              <button
                type="submit"
                disabled={busy || (!isAdmin && approvedDossiers.length === 0)}
                className="px-5 py-2.5 bg-[#7C1D2E] text-white text-xs font-medium hover:bg-[#631523] disabled:opacity-45 transition-colors"
              >
                {busy ? 'Đang đăng...' : 'Đăng bài'}
              </button>
            </div>
          </form>

          {/* Feed */}
          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="h-44 bg-white border border-[#E4DDD3] animate-pulse" />
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="py-16 px-6 bg-white border border-[#E4DDD3] text-center space-y-2">
              <h3 className="font-serif text-xl text-[#181615]">Bảng tin đang trống</h3>
              <p className="text-sm text-[#665F58]">
                Chưa có bài đăng nào từ các nghệ sĩ hoặc doanh nghiệp.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {posts.map((post) => {
                const postComments = commentsMap[post.id] || [];
                const isLiked = likedIds.includes(post.id);
                return (
                  <article key={post.id} className="bg-white border border-[#E4DDD3] p-6 space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 overflow-hidden bg-[#F1ECE4] border border-[#E4DDD3] shrink-0">
                          <MediaImage
                            src={post.ocAvatar}
                            alt={post.ocName}
                            className="w-full h-full object-cover"
                            fallbackLabel={post.ocName[0]}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-serif text-lg font-medium text-[#181615] truncate">
                            {post.ocName}
                          </p>
                          <p className="text-xs text-[#665F58]">
                            {categoryLabel(post.ocCategory)} ·{' '}
                            <span className="font-mono tabular-nums">
                              {formatDateTime(post.createdAt)}
                            </span>
                            {post.waterArmyBoostCount > 0 && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="text-[#9A7B3E] font-medium">
                                  Độ nhiệt +{post.waterArmyBoostCount}
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                      {(isAdmin || post.ownerUid === user?.uid) && (
                        <button
                          type="button"
                          onClick={() => handleDelete(post)}
                          className="p-1.5 text-[#665F58] hover:text-[#7C1D2E]"
                          aria-label="Xoá bài viết"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <p className="text-sm text-[#181615] whitespace-pre-line leading-relaxed">
                      {post.content}
                    </p>

                    {post.hashtags && (
                      <p className="text-xs text-[#7C1D2E] font-medium">{post.hashtags}</p>
                    )}

                    {post.imageUrl && (
                      <div className="aspect-[16/10] overflow-hidden border border-[#E4DDD3] bg-[#F1ECE4]">
                        <MediaImage
                          src={post.imageUrl}
                          alt={`Ảnh bài đăng của ${post.ocName}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <div className="pt-3 border-t border-[#E4DDD3] flex flex-wrap items-center justify-between gap-3 text-xs text-[#665F58]">
                      <div className="flex items-center gap-5">
                        <button
                          type="button"
                          onClick={() => handleLike(post)}
                          className={`inline-flex items-center gap-1.5 hover:text-[#7C1D2E] transition-colors ${
                            isLiked ? 'text-[#7C1D2E] font-medium' : ''
                          }`}
                        >
                          <Heart className="w-4 h-4" fill={isLiked ? 'currentColor' : 'none'} />
                          <span className="font-mono tabular-nums">{post.likesCount}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenCommentsPostId(openCommentsPostId === post.id ? null : post.id)
                          }
                          className="inline-flex items-center gap-1.5 hover:text-[#181615] transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span className="font-mono tabular-nums">{post.commentsCount}</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onHireWaterArmy({
                            targetType: 'social',
                            targetId: post.id,
                            targetLabel: `Bài MXH của ${post.ocName}: ${post.content.slice(0, 40)}...`,
                          })
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C1D2E] hover:underline"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        Thuê thuỷ quân cho bài này
                      </button>
                    </div>

                    {openCommentsPostId === post.id && (
                      <div className="pt-4 border-t border-[#E4DDD3] space-y-3 bg-[#F9F7F3] -mx-6 -mb-6 p-5">
                        {postComments.length === 0 ? (
                          <p className="text-xs text-[#665F58]">Chưa có bình luận nào.</p>
                        ) : (
                          <div className="space-y-3">
                            {postComments.map((c) => (
                              <div key={c.id} className="text-xs space-y-0.5 pb-2 border-b border-[#E4DDD3] last:border-b-0">
                                <p className="font-medium text-[#181615]">
                                  {c.ocName}{' '}
                                  <span className="font-normal text-[#665F58] font-mono">
                                    · {formatDateTime(c.createdAt)}
                                  </span>
                                </p>
                                <p className="text-[#3A3531] leading-relaxed">{c.content}</p>
                              </div>
                            ))}
                          </div>
                        )}
                        <form onSubmit={(e) => handleComment(e, post)} className="flex gap-2">
                          <input
                            type="text"
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            placeholder="Bình luận bằng danh tính OC..."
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

        {/* Right rail: Official Social Post Templates */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-[#E4DDD3] p-6 space-y-4">
            <div className="space-y-1 border-b border-[#E4DDD3] pb-3">
              <h3 className="font-serif text-lg font-medium text-[#181615]">
                Mẫu bài đăng mạng xã hội
              </h3>
              <p className="text-xs text-[#665F58]">
                Chọn để điền trực tiếp vào khung soạn thảo hoặc sao chép nhanh.
              </p>
            </div>
            <div className="space-y-3">
              {SOCIAL_TEMPLATES.map((tpl) => (
                <div key={tpl.id} className="pb-3 border-b border-[#E4DDD3] last:border-b-0 last:pb-0 space-y-2">
                  <p className="text-xs font-medium text-[#181615]">{tpl.label}</p>
                  <p className="text-[11px] text-[#665F58] line-clamp-2 whitespace-pre-line">
                    {tpl.content}
                  </p>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => applyTemplate(tpl.id)}
                      className="text-[#7C1D2E] font-medium hover:underline"
                    >
                      Dùng mẫu này
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyTemplate(`${tpl.content}\n\n${tpl.hashtags}`)
                      }
                      className="inline-flex items-center gap-1 text-[#665F58] hover:text-[#181615]"
                    >
                      <Copy className="w-3 h-3" />
                      Sao chép
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
