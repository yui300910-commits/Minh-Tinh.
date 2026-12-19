import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Copy, ExternalLink, Shield, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { MediaImage } from '../components/MediaImage';
import { useAuth } from '../contexts/AuthContext';
import {
  formatDateShort,
  PRODUCT_CATEGORIES,
  PRODUCT_TEMPLATES,
  safeUrl,
  statusLabel,
} from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Product, ProductCategory } from '../types';

interface ProductsPageProps {
  onOpenAuth: (tab?: 'login') => void;
  onHireWaterArmy: (target: {
    targetType: 'product';
    targetId: string;
    targetLabel: string;
  }) => void;
}

export function ProductsPage({ onOpenAuth, onHireWaterArmy }: ProductsPageProps) {
  const { user, isAdmin, approvedDossiers } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCat, setFilterCat] = useState<'all' | ProductCategory>('all');
  const [showForm, setShowForm] = useState(false);

  const [category, setCategory] = useState<ProductCategory>('Âm nhạc');
  const [title, setTitle] = useState('');
  const [creatorOcName, setCreatorOcName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [releaseDate, setReleaseDate] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [mediaLink, setMediaLink] = useState('');
  const [description, setDescription] = useState(PRODUCT_TEMPLATES['Âm nhạc'].description);
  const [credits, setCredits] = useState(PRODUCT_TEMPLATES['Âm nhạc'].credits);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (approvedDossiers.length > 0 && !creatorOcName) {
      setCreatorOcName(approvedDossiers[0].displayName);
      setCompanyName(approvedDossiers[0].companyName || '');
    }
  }, [approvedDossiers, creatorOcName]);

  useEffect(() => {
    const q = isAdmin
      ? query(collection(db, 'products'), limit(120))
      : query(collection(db, 'products'), where('status', '==', 'approved'), limit(120));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setProducts(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        );
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'products');
      },
    );
    return unsub;
  }, [isAdmin]);

  const handleCategoryChange = (nextCat: ProductCategory) => {
    setCategory(nextCat);
    const tpl = PRODUCT_TEMPLATES[nextCat];
    setDescription(tpl.description);
    setCredits(tpl.credits);
  };

  const handleCopyTemplate = async (cat: ProductCategory) => {
    const tpl = PRODUCT_TEMPLATES[cat];
    const text = `【MẪU CẬP NHẬT: ${cat.toUpperCase()}】\nTiêu đề: ${tpl.titleHint}\nNghệ sĩ / Doanh nghiệp:\nCông ty chủ quản:\nNgày phát hành:\n\n${tpl.description}\n\n${tpl.credits}`;
    try {
      await navigator.clipboard.writeText(text);
      setFeedback(`Đã sao chép mẫu bài đăng ${cat}.`);
      setTimeout(() => setFeedback(''), 2000);
    } catch {
      setFeedback('Không thể sao chép tự động.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth('login');
      return;
    }
    setBusy(true);
    setFeedback('');
    try {
      const now = new Date().toISOString();
      await addDoc(collection(db, 'products'), {
        category,
        title: title.trim(),
        creatorOcName: creatorOcName.trim(),
        companyName: companyName.trim(),
        releaseDate: releaseDate.trim(),
        coverUrl: coverUrl.trim(),
        mediaLink: mediaLink.trim(),
        description: description.trim(),
        credits: credits.trim(),
        status: isAdmin ? 'approved' : 'pending',
        waterArmyBoostCount: 0,
        ownerUid: user.uid,
        createdAt: now,
        updatedAt: now,
      });
      setTitle('');
      setCoverUrl('');
      setMediaLink('');
      setReleaseDate('');
      setShowForm(false);
      setFeedback(
        isAdmin
          ? 'Đã đăng sản phẩm mới.'
          : 'Đã gửi sản phẩm. Vui lòng chờ Quản trị viên duyệt hiển thị.',
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'products');
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (p: Product, status: 'approved' | 'rejected') => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'products', p.id), {
        status,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${p.id}`);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'products', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${id}`);
    }
  };

  const visible = products.filter((p) => filterCat === 'all' || p.category === filterCat);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E4DDD3] pb-6">
        <div className="space-y-2">
          <p className="text-xs text-[#665F58]">Lưu trữ tác phẩm &amp; truyền thông</p>
          <h1 className="font-serif text-3xl lg:text-4xl font-semibold text-[#181615]">
            Sản Phẩm &amp; Phát Hành
          </h1>
          <p className="text-sm text-[#665F58] max-w-2xl">
            Cập nhật âm nhạc, phim, trailer, show giải trí, sự kiện, tạp chí, thương hiệu và tuần san. Có sẵn mẫu
            bài đăng chuẩn cho từng hạng mục.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!user) {
              onOpenAuth('login');
              return;
            }
            setShowForm(!showForm);
          }}
          className="px-5 py-2.5 bg-[#7C1D2E] text-white text-sm font-medium hover:bg-[#631523] whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          {showForm ? 'Đóng biểu mẫu' : 'Cập nhật sản phẩm'}
        </button>
      </div>

      {feedback && (
        <div className="p-3.5 bg-[#14532D]/5 border border-[#14532D]/20 text-xs text-[#14532D]">
          {feedback}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-[#E4DDD3] p-6 lg:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-xl font-medium text-[#181615]">
              Hồ sơ phát hành sản phẩm mới
            </h2>
            <button
              type="button"
              onClick={() => handleCopyTemplate(category)}
              className="inline-flex items-center gap-1.5 text-xs text-[#7C1D2E] font-medium hover:underline"
            >
              <Copy className="w-3.5 h-3.5" />
              Sao chép mẫu {category}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Hạng mục sản phẩm *
              </label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as ProductCategory)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Ngày phát hành / tổ chức
              </label>
              <input
                type="text"
                value={releaseDate}
                onChange={(e) => setReleaseDate(e.target.value)}
                placeholder="DD/MM/YYYY"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#181615] mb-1.5">
              Tên sản phẩm / Tiêu đề *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={PRODUCT_TEMPLATES[category].titleHint}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Nghệ sĩ / Doanh nghiệp đại diện *
              </label>
              <input
                type="text"
                required
                value={creatorOcName}
                onChange={(e) => setCreatorOcName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Công ty chủ quản / Đơn vị sản xuất
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#181615] mb-1.5">
              Thông tin chi tiết (theo mẫu {category})
            </label>
            <textarea
              rows={6}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#181615] mb-1.5">
              Ekip / Credit
            </label>
            <textarea
              rows={3}
              value={credits}
              onChange={(e) => setCredits(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Ảnh bìa / Poster (URL)
              </label>
              <input
                type="url"
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Đường dẫn MV / Trailer / Ấn phẩm (URL)
              </label>
              <input
                type="url"
                value={mediaLink}
                onChange={(e) => setMediaLink(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="px-6 py-3 bg-[#7C1D2E] text-white text-sm font-medium hover:bg-[#631523] disabled:opacity-50"
          >
            {busy ? 'Đang gửi...' : 'Gửi hồ sơ sản phẩm'}
          </button>
        </form>
      )}

      {/* Quick category template drawer */}
      <section className="space-y-3">
        <div className="flex flex-wrap gap-1 p-1 bg-[#F1ECE4]">
          <button
            type="button"
            onClick={() => setFilterCat('all')}
            className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              filterCat === 'all' ? 'bg-white text-[#181615] shadow-xs' : 'text-[#665F58]'
            }`}
          >
            Tất cả
          </button>
          {PRODUCT_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setFilterCat(c)}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                filterCat === c ? 'bg-white text-[#181615] shadow-xs' : 'text-[#665F58]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        {filterCat !== 'all' && (
          <div className="flex items-center justify-between px-4 py-2.5 bg-white border border-[#E4DDD3] text-xs">
            <span className="text-[#665F58]">
              Mẫu bài đăng chuẩn cho mục <strong className="text-[#181615]">{filterCat}</strong> đã sẵn sàng.
            </span>
            <button
              type="button"
              onClick={() => handleCopyTemplate(filterCat)}
              className="inline-flex items-center gap-1.5 text-[#7C1D2E] font-medium hover:underline whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              Sao chép mẫu
            </button>
          </div>
        )}
      </section>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 bg-white border border-[#E4DDD3] animate-pulse" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="py-16 px-6 bg-white border border-[#E4DDD3] text-center space-y-2">
          <h3 className="font-serif text-xl text-[#181615]">Chưa có sản phẩm nào</h3>
          <p className="text-sm text-[#665F58]">
            Các ấn phẩm âm nhạc, phim, tạp chí, thương hiệu và tuần san đã duyệt sẽ xuất hiện tại đây.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visible.map((p) => {
            const link = safeUrl(p.mediaLink);
            return (
              <article key={p.id} className="bg-white border border-[#E4DDD3] flex flex-col overflow-hidden">
                <div className="aspect-[4/3] bg-[#F1ECE4] overflow-hidden">
                  <MediaImage
                    src={p.coverUrl}
                    alt={p.title}
                    className="w-full h-full object-cover"
                    fallbackLabel={p.title}
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#665F58]">
                      <span>{p.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{p.releaseDate || formatDateShort(p.createdAt)}</span>
                      {isAdmin && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              p.status === 'approved'
                                ? 'text-[#14532D]'
                                : p.status === 'rejected'
                                  ? 'text-[#7C1D2E]'
                                  : 'text-[#9A7B3E]'
                            }
                          >
                            {statusLabel(p.status)}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="font-serif text-xl font-medium text-[#181615]">{p.title}</h3>
                    <p className="text-xs text-[#3A3531]">
                      {p.creatorOcName}
                      {p.companyName ? ` · ${p.companyName}` : ''}
                    </p>
                    {p.description && (
                      <p className="text-xs text-[#665F58] whitespace-pre-line line-clamp-4 leading-relaxed">
                        {p.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#E4DDD3] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3">
                      {link && (
                        <a
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#181615] hover:text-[#7C1D2E] font-medium"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Xem
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onHireWaterArmy({
                            targetType: 'product',
                            targetId: p.id,
                            targetLabel: `${p.category}: ${p.title}`,
                          })
                        }
                        className="inline-flex items-center gap-1 text-[#7C1D2E] font-medium hover:underline"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        Thuỷ quân
                      </button>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-2">
                        {p.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleApprove(p, 'approved')}
                            className="text-[#14532D] font-medium hover:underline"
                          >
                            Duyệt
                          </button>
                        )}
                        {p.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => handleApprove(p, 'rejected')}
                            className="text-[#9A7B3E] hover:underline"
                          >
                            Từ chối
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id)}
                          className="text-[#665F58] hover:text-[#7C1D2E]"
                          aria-label="Xoá sản phẩm"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
