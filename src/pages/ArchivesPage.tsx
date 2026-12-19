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
import { Search, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { MediaImage } from '../components/MediaImage';
import { useAuth } from '../contexts/AuthContext';
import { categoryLabel, formatDateShort, statusLabel } from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Dossier, DossierCategory, PageKey } from '../types';

interface ArchivesPageProps {
  onNavigate: (page: PageKey) => void;
}

export function ArchivesPage({ onNavigate }: ArchivesPageProps) {
  const { user, isAdmin } = useAuth();
  const [categoryFilter, setCategoryFilter] = useState<'all' | DossierCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'approved' | 'pending' | 'rejected'>(
    'approved',
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [dossiers, setDossiers] = useState<Dossier[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Dossier | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const q = isAdmin
      ? query(collection(db, 'dossiers'), limit(150))
      : query(collection(db, 'dossiers'), where('status', '==', 'approved'), limit(150));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Dossier, 'id'>) }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setDossiers(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'dossiers');
      },
    );
    return unsub;
  }, [isAdmin]);

  const filtered = useMemo(() => {
    return dossiers.filter((d) => {
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      if (isAdmin && statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const hay = `${d.displayName} ${d.companyName || ''} ${d.occupation || ''} ${d.businessModel || ''} ${d.district || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dossiers, categoryFilter, statusFilter, searchTerm, isAdmin]);

  const handleReview = async (dossier: Dossier, nextStatus: 'approved' | 'rejected') => {
    if (!isAdmin) return;
    setBusyId(dossier.id);
    try {
      const now = new Date().toISOString();
      await updateDoc(doc(db, 'dossiers', dossier.id), {
        status: nextStatus,
        adminNote: adminNote.trim(),
        updatedAt: now,
      });
      await addDoc(collection(db, 'notifications'), {
        recipientUid: dossier.ownerUid,
        title:
          nextStatus === 'approved'
            ? `Hồ sơ "${dossier.displayName}" đã được duyệt`
            : `Hồ sơ "${dossier.displayName}" chưa được chấp nhận`,
        body:
          adminNote.trim() ||
          (nextStatus === 'approved'
            ? 'Hồ sơ của bạn đã chính thức xuất hiện trong Kho lưu trữ và có thể hoạt động.'
            : 'Vui lòng kiểm tra lại nội dung báo danh theo quy định của Quản trị viên.'),
        category: 'dossier',
        isRead: false,
        createdAt: now,
      });
      setSelected(null);
      setAdminNote('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `dossiers/${dossier.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (dossier: Dossier) => {
    if (!isAdmin && dossier.ownerUid !== user?.uid) return;
    setBusyId(dossier.id);
    try {
      await deleteDoc(doc(db, 'dossiers', dossier.id));
      if (selected?.id === dossier.id) setSelected(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `dossiers/${dossier.id}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E4DDD3] pb-6">
        <div className="space-y-2">
          <p className="text-xs text-[#665F58]">Kho lưu trữ công khai</p>
          <h1 className="font-serif text-3xl lg:text-4xl font-semibold text-[#181615]">
            Hồ Sơ Nhân Vật &amp; Doanh Nghiệp
          </h1>
          <p className="text-sm text-[#665F58] max-w-2xl">
            Chỉ hiển thị thông tin nhân vật đã được Quản trị viên xác nhận. Mọi thông tin tài khoản người chơi đều
            được ẩn hoàn toàn để bảo mật quyền riêng tư.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('register')}
          className="px-5 py-2.5 bg-[#7C1D2E] text-white text-sm font-medium hover:bg-[#631523] transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          Báo danh mới
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1ECE4] self-start">
          {(
            [
              { key: 'all', label: 'Tất cả' },
              { key: 'artist', label: 'Nghệ sĩ' },
              { key: 'enterprise', label: 'Doanh nghiệp' },
              { key: 'other', label: 'Nghề nghiệp khác' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setCategoryFilter(tab.key)}
              className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                categoryFilter === tab.key
                  ? 'bg-white text-[#181615] shadow-xs'
                  : 'text-[#665F58] hover:text-[#181615]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="px-3 py-2 text-xs bg-white border border-[#E4DDD3] text-[#181615] focus:outline-none focus:border-[#7C1D2E]"
            >
              <option value="all">Mọi trạng thái</option>
              <option value="pending">Chờ duyệt</option>
              <option value="approved">Đã duyệt</option>
              <option value="rejected">Từ chối</option>
            </select>
          )}
          <div className="relative">
            <Search className="w-4 h-4 text-[#665F58] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm nghệ danh, công ty..."
              className="pl-9 pr-4 py-2 text-xs bg-white border border-[#E4DDD3] w-64 focus:outline-none focus:border-[#7C1D2E]"
            />
          </div>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 bg-white border border-[#E4DDD3] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-16 px-6 bg-white border border-[#E4DDD3] text-center space-y-3">
          <h2 className="font-serif text-xl text-[#181615]">Kho lưu trữ hiện đang trống</h2>
          <p className="text-sm text-[#665F58] max-w-md mx-auto">
            Chưa có hồ sơ nào trong phân mục này được duyệt. Hãy bắt đầu báo danh hồ sơ mới để xây dựng danh bạ.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className="mt-2 px-5 py-2.5 bg-[#181615] text-white text-xs font-medium hover:bg-[#2E2A27] transition-colors"
          >
            Tới trang Báo danh OC
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelected(item);
                setAdminNote(item.adminNote || '');
              }}
              className="text-left bg-white border border-[#E4DDD3] hover:border-[#7C1D2E] transition-colors flex flex-col overflow-hidden group"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#F1ECE4]">
                <MediaImage
                  src={item.avatarUrl}
                  alt={item.displayName}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  fallbackLabel={item.displayName}
                />
              </div>
              <div className="p-5 space-y-2 flex-1 flex flex-col">
                <div className="flex items-center gap-2 text-xs text-[#665F58]">
                  <span>{categoryLabel(item.category)}</span>
                  {item.statsSnapshot?.rank && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[#9A7B3E] font-medium">
                        Hạng {item.statsSnapshot.rank}
                      </span>
                    </>
                  )}
                  {isAdmin && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          item.status === 'approved'
                            ? 'text-[#14532D]'
                            : item.status === 'rejected'
                              ? 'text-[#7C1D2E]'
                              : 'text-[#9A7B3E]'
                        }
                      >
                        {statusLabel(item.status)}
                      </span>
                    </>
                  )}
                </div>
                <h3 className="font-serif text-xl font-medium text-[#181615]">
                  {item.displayName}
                </h3>
                <p className="text-xs text-[#665F58] line-clamp-2 leading-relaxed">
                  {item.category === 'enterprise'
                    ? `${item.businessModel || 'Doanh nghiệp'} · ${item.district || 'Chưa cập nhật quận'}`
                    : item.companyName || item.occupation || item.summary}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E4DDD3] w-full max-w-2xl max-h-[90vh] overflow-y-auto relative">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="sticky top-4 float-right mr-4 p-2 bg-white border border-[#E4DDD3] text-[#665F58] hover:text-[#181615] z-10"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-12">
              <div className="sm:col-span-5 bg-[#F1ECE4] min-h-[220px]">
                <MediaImage
                  src={selected.avatarUrl}
                  alt={selected.displayName}
                  className="w-full h-full object-cover"
                  fallbackLabel={selected.displayName}
                />
              </div>
              <div className="sm:col-span-7 p-6 space-y-4">
                <div className="space-y-1">
                  <p className="text-xs text-[#665F58]">
                    {categoryLabel(selected.category)} · {statusLabel(selected.status)} ·{' '}
                    <span className="font-mono">{formatDateShort(selected.createdAt)}</span>
                  </p>
                  <h2 className="font-serif text-2xl font-semibold text-[#181615]">
                    {selected.displayName}
                  </h2>
                </div>

                <dl className="divide-y divide-[#E4DDD3] text-sm">
                  {selected.category === 'artist' && (
                    <>
                      {selected.realName && (
                        <div className="py-2 flex justify-between gap-4">
                          <dt className="text-[#665F58]">Họ tên thật</dt>
                          <dd className="text-[#181615] text-right">{selected.realName}</dd>
                        </div>
                      )}
                      <div className="py-2 flex justify-between gap-4">
                        <dt className="text-[#665F58]">Giới tính / Tuổi</dt>
                        <dd className="text-[#181615] text-right">
                          {selected.gender || '—'} · {selected.age || '—'}
                        </dd>
                      </div>
                      <div className="py-2 flex justify-between gap-4">
                        <dt className="text-[#665F58]">Ngày xuất đạo</dt>
                        <dd className="text-[#181615] font-mono text-right">
                          {selected.debutDate || '—'}
                        </dd>
                      </div>
                      <div className="py-2 flex justify-between gap-4">
                        <dt className="text-[#665F58]">Công ty chủ quản</dt>
                        <dd className="text-[#181615] text-right">{selected.companyName || 'Tự do'}</dd>
                      </div>
                    </>
                  )}
                  {selected.category === 'enterprise' && (
                    <>
                      <div className="py-2 flex justify-between gap-4">
                        <dt className="text-[#665F58]">Mô hình</dt>
                        <dd className="text-[#181615] text-right">{selected.businessModel || '—'}</dd>
                      </div>
                      <div className="py-2 flex justify-between gap-4">
                        <dt className="text-[#665F58]">Chủ quản</dt>
                        <dd className="text-[#181615] text-right">{selected.managerName || '—'}</dd>
                      </div>
                      <div className="py-2 flex justify-between gap-4">
                        <dt className="text-[#665F58]">Quận hoạt động</dt>
                        <dd className="text-[#181615] text-right">{selected.district || '—'}</dd>
                      </div>
                      <div className="py-2 flex justify-between gap-4">
                        <dt className="text-[#665F58]">Quy mô</dt>
                        <dd className="text-[#181615] text-right">{selected.scale || '—'}</dd>
                      </div>
                    </>
                  )}
                  {selected.category === 'other' && (
                    <>
                      <div className="py-2 flex justify-between gap-4">
                        <dt className="text-[#665F58]">Giới tính / Tuổi</dt>
                        <dd className="text-[#181615] text-right">
                          {selected.gender || '—'} · {selected.age || '—'}
                        </dd>
                      </div>
                      <div className="py-2 flex justify-between gap-4">
                        <dt className="text-[#665F58]">Nghề nghiệp</dt>
                        <dd className="text-[#181615] text-right">{selected.occupation || '—'}</dd>
                      </div>
                      <div className="py-2 flex justify-between gap-4">
                        <dt className="text-[#665F58]">Công ty chủ quản</dt>
                        <dd className="text-[#181615] text-right">{selected.companyName || 'Tự do'}</dd>
                      </div>
                    </>
                  )}
                </dl>
              </div>
            </div>

            <div className="p-6 border-t border-[#E4DDD3] space-y-5">
              {selected.statsSnapshot && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-base font-medium text-[#181615]">
                      Chỉ số nghệ sĩ
                    </h3>
                    <span className="font-mono text-xs text-[#9A7B3E] font-semibold">
                      Tổng {selected.statsSnapshot.totalScore}/800 · Hạng {selected.statsSnapshot.rank}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {[
                      ['Ngoại hình', selected.statsSnapshot.visual],
                      ['Thanh nhạc', selected.statsSnapshot.vocal],
                      ['Vũ đạo', selected.statsSnapshot.dance],
                      ['Diễn xuất', selected.statsSnapshot.acting],
                      ['Khí chất', selected.statsSnapshot.stagePresence],
                      ['Truyền thông', selected.statsSnapshot.mediaPr],
                      ['Sức hút', selected.statsSnapshot.charisma],
                      ['Tiềm năng', selected.statsSnapshot.potential],
                    ].map(([label, val]) => (
                      <div key={String(label)} className="p-2.5 bg-[#F9F7F3] border border-[#E4DDD3]">
                        <p className="text-[#665F58]">{label}</p>
                        <p className="font-mono tabular-nums text-sm font-medium text-[#181615] mt-0.5">
                          {val}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h3 className="font-serif text-base font-medium text-[#181615]">
                  {selected.category === 'enterprise' ? 'Tầm nhìn & Sứ mệnh' : 'Tóm tắt kịch bản nhân vật'}
                </h3>
                <p className="text-sm text-[#3A3531] whitespace-pre-line leading-relaxed">
                  {selected.category === 'enterprise'
                    ? selected.visionMission || selected.summary
                    : selected.summary}
                </p>
              </div>

              {selected.achievements && (
                <div className="space-y-2">
                  <h3 className="font-serif text-base font-medium text-[#181615]">Thành tích</h3>
                  <p className="text-sm text-[#3A3531] whitespace-pre-line leading-relaxed">
                    {selected.achievements}
                  </p>
                </div>
              )}

              {isAdmin && (
                <div className="pt-4 border-t border-[#E4DDD3] space-y-3 bg-[#F9F7F3] -mx-6 -mb-6 p-6">
                  <p className="text-xs font-medium text-[#181615]">Quản trị xét duyệt hồ sơ</p>
                  <textarea
                    rows={2}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Ghi chú gửi tới người chơi (nếu duyệt hoặc từ chối)..."
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === selected.id}
                        onClick={() => handleReview(selected, 'approved')}
                        className="px-4 py-2 bg-[#14532D] text-white text-xs font-medium hover:opacity-90 disabled:opacity-50"
                      >
                        Duyệt hồ sơ
                      </button>
                      <button
                        type="button"
                        disabled={busyId === selected.id}
                        onClick={() => handleReview(selected, 'rejected')}
                        className="px-4 py-2 bg-[#7C1D2E] text-white text-xs font-medium hover:bg-[#631523] disabled:opacity-50"
                      >
                        Từ chối
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === selected.id}
                      onClick={() => handleDelete(selected)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#7C1D2E] hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Xoá hồ sơ
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
