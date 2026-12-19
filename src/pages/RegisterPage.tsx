import { collection, doc, limit, onSnapshot, query, runTransaction, where } from 'firebase/firestore';
import { Lock } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { DISTRICTS_SUGGESTIONS } from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { DossierCategory, PageKey, StatRoll } from '../types';

interface RegisterPageProps {
  onNavigate: (page: PageKey) => void;
  onOpenAuth: (tab?: 'login' | 'register') => void;
}

export function RegisterPage({ onNavigate, onOpenAuth }: RegisterPageProps) {
  const { user, isAdmin } = useAuth();
  const [category, setCategory] = useState<DossierCategory>('artist');
  const [myRolls, setMyRolls] = useState<StatRoll[]>([]);
  const [selectedRollId, setSelectedRollId] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Common + Artist + Enterprise + Other form fields
  const [realName, setRealName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [gender, setGender] = useState('');
  const [age, setAge] = useState('');
  const [debutDate, setDebutDate] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [summary, setSummary] = useState('');
  const [achievements, setAchievements] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');

  // Enterprise specific
  const [businessModel, setBusinessModel] = useState('');
  const [managerName, setManagerName] = useState('');
  const [district, setDistrict] = useState('');
  const [scale, setScale] = useState('Nhỏ');
  const [visionMission, setVisionMission] = useState('');

  // Other specific
  const [occupation, setOccupation] = useState('');

  useEffect(() => {
    if (!user) {
      setMyRolls([]);
      return;
    }
    const q = query(
      collection(db, 'statRolls'),
      where('targetUid', '==', user.uid),
      limit(20),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const available = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<StatRoll, 'id'>) }))
          .filter((r) => r.status === 'available')
          .sort((a, b) => b.rolledAt.localeCompare(a.rolledAt));
        setMyRolls(available);
        if (available.length > 0 && !selectedRollId) {
          setSelectedRollId(available[0].id);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'statRolls');
      },
    );
    return unsub;
  }, [user, selectedRollId]);

  const selectedRoll = myRolls.find((r) => r.id === selectedRollId) || null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth('login');
      return;
    }
    setMessage(null);

    if (category === 'artist' && !isAdmin && !selectedRoll) {
      setMessage({
        type: 'err',
        text: 'Bạn cần được Quản trị viên quay random chỉ số nghệ sĩ trước khi nộp hồ sơ.',
      });
      return;
    }

    setBusy(true);
    try {
      const now = new Date().toISOString();
      const newDossierRef = doc(collection(db, 'dossiers'));

      await runTransaction(db, async (tx) => {
        let statsSnapshot: Record<string, unknown> | undefined;
        if (category === 'artist' && selectedRoll) {
          const rollRef = doc(db, 'statRolls', selectedRoll.id);
          const rollSnap = await tx.get(rollRef);
          if (!rollSnap.exists()) {
            throw new Error('Không tìm thấy bảng chỉ số.');
          }
          const rollData = rollSnap.data() as StatRoll;
          if (rollData.status !== 'available') {
            throw new Error('Bảng chỉ số này đã được sử dụng cho hồ sơ khác.');
          }
          statsSnapshot = {
            visual: rollData.visual,
            vocal: rollData.vocal,
            dance: rollData.dance,
            acting: rollData.acting,
            stagePresence: rollData.stagePresence,
            mediaPr: rollData.mediaPr,
            charisma: rollData.charisma,
            potential: rollData.potential,
            totalScore: rollData.totalScore,
            rank: rollData.rank,
          };
          tx.update(rollRef, {
            status: 'claimed',
            usedByDossierId: newDossierRef.id,
          });
        }

        const payload: Record<string, unknown> = {
          category,
          displayName: displayName.trim(),
          summary: category === 'enterprise' ? visionMission.trim() : summary.trim(),
          status: isAdmin ? 'approved' : 'pending',
          adminNote: '',
          ownerUid: user.uid,
          createdAt: now,
          updatedAt: now,
        };

        if (category === 'artist') {
          payload.realName = realName.trim();
          payload.gender = gender.trim();
          payload.age = age.trim();
          payload.debutDate = debutDate.trim();
          payload.companyName = companyName.trim();
          payload.achievements = achievements.trim();
          payload.avatarUrl = avatarUrl.trim();
          if (selectedRoll && statsSnapshot) {
            payload.statRollId = selectedRoll.id;
            payload.statsSnapshot = statsSnapshot;
          }
        } else if (category === 'enterprise') {
          payload.businessModel = businessModel.trim();
          payload.managerName = managerName.trim();
          payload.district = district.trim();
          payload.scale = scale;
          payload.visionMission = visionMission.trim();
          payload.avatarUrl = avatarUrl.trim();
        } else {
          payload.age = age.trim();
          payload.gender = gender.trim();
          payload.occupation = occupation.trim();
          payload.companyName = companyName.trim();
          payload.avatarUrl = avatarUrl.trim();
        }

        tx.set(newDossierRef, payload);
      });

      setMessage({
        type: 'ok',
        text: isAdmin
          ? 'Đã tạo và duyệt hồ sơ thành công.'
          : 'Đã gửi hồ sơ báo danh. Vui lòng chờ Quản trị viên xác nhận trước khi hoạt động.',
      });
      setRealName('');
      setDisplayName('');
      setGender('');
      setAge('');
      setDebutDate('');
      setCompanyName('');
      setSummary('');
      setAchievements('');
      setAvatarUrl('');
      setBusinessModel('');
      setManagerName('');
      setDistrict('');
      setVisionMission('');
      setOccupation('');
      setSelectedRollId('');
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể nộp hồ sơ. Vui lòng thử lại.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div className="space-y-2 border-b border-[#E4DDD3] pb-6">
        <p className="text-xs text-[#665F58]">Tiếp nhận hồ sơ mới</p>
        <h1 className="font-serif text-3xl lg:text-4xl font-semibold text-[#181615]">
          Báo Danh Hồ Sơ OC
        </h1>
        <p className="text-sm text-[#665F58]">
          Vui lòng chọn đúng phân mục và đọc kỹ lưu ý trước khi nộp. Riêng mục Báo danh Nghệ sĩ bắt buộc phải
          có bảng chỉ số do Quản trị viên quay trước.
        </p>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-[#F1ECE4] w-fit">
        {(
          [
            { key: 'artist', label: 'I. Báo danh Nghệ sĩ' },
            { key: 'enterprise', label: 'II. Báo danh Doanh nghiệp' },
            { key: 'other', label: 'III. Báo danh Nghề nghiệp khác' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setCategory(tab.key);
              setMessage(null);
            }}
            className={`px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              category === tab.key
                ? 'bg-white text-[#181615] shadow-xs'
                : 'text-[#665F58] hover:text-[#181615]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {!user && (
        <div className="p-6 bg-white border border-[#E4DDD3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-serif text-lg text-[#181615]">Cần đăng nhập để báo danh</p>
            <p className="text-xs text-[#665F58]">
              Chỉ cần tên đăng nhập và mật khẩu, không cần Gmail hay Facebook.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="px-5 py-2.5 bg-[#7C1D2E] text-white text-xs font-medium hover:bg-[#631523] whitespace-nowrap"
          >
            Đăng nhập ngay
          </button>
        </div>
      )}

      {/* Artist prerequisite stat roll gate */}
      {category === 'artist' && user && !isAdmin && (
        <div className="p-6 bg-white border border-[#E4DDD3] space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#181615]">
                {myRolls.length === 0 && <Lock className="w-4 h-4 text-[#7C1D2E]" />}
                <h2 className="font-serif text-lg font-medium">
                  Bước 1: Xác nhận chỉ số nghệ sĩ
                </h2>
              </div>
              <p className="text-xs text-[#665F58] leading-relaxed">
                {myRolls.length === 0
                  ? 'Tài khoản của bạn chưa có bảng chỉ số khả dụng. Vui lòng chờ Quản trị viên quay random chỉ số trước rồi mới có thể gửi hồ sơ nghệ sĩ.'
                  : 'Chọn một bảng chỉ số chưa sử dụng đã được Quản trị viên cấp cho bạn.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('stats')}
              className="text-xs font-medium text-[#7C1D2E] hover:underline whitespace-nowrap shrink-0"
            >
              Xem chỉ số của tôi
            </button>
          </div>

          {myRolls.length > 0 && (
            <div className="space-y-3">
              <select
                value={selectedRollId}
                onChange={(e) => setSelectedRollId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              >
                {myRolls.map((r) => (
                  <option key={r.id} value={r.id}>
                    Hạng {r.rank} · Tổng {r.totalScore}/800 {r.note ? `(${r.note})` : ''}
                  </option>
                ))}
              </select>

              {selectedRoll && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {[
                    ['Ngoại hình', selectedRoll.visual],
                    ['Thanh nhạc', selectedRoll.vocal],
                    ['Vũ đạo', selectedRoll.dance],
                    ['Diễn xuất', selectedRoll.acting],
                    ['Khí chất', selectedRoll.stagePresence],
                    ['Truyền thông', selectedRoll.mediaPr],
                    ['Sức hút', selectedRoll.charisma],
                    ['Tiềm năng', selectedRoll.potential],
                  ].map(([lbl, val]) => (
                    <div key={String(lbl)} className="p-2.5 bg-[#F9F7F3] border border-[#E4DDD3]">
                      <p className="text-[#665F58]">{lbl}</p>
                      <p className="font-mono tabular-nums text-sm text-[#181615] font-medium mt-0.5">
                        {val}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mandatory notices verbatim */}
      <div className="p-6 bg-[#F1ECE4]/60 border border-[#E4DDD3] space-y-2.5">
        <p className="text-xs font-semibold text-[#7C1D2E] tracking-wide">LƯU Ý</p>
        <ul className="space-y-1.5 text-xs text-[#3A3531] list-disc pl-5 leading-relaxed">
          <li>Không tự ý hoạt động khi chưa được xác nhận báo danh.</li>
          {category === 'artist' && (
            <>
              <li>Chỉ nhận hình ảnh đại diện là nghệ sĩ Trung Quốc và Hàn Quốc.</li>
              <li>
                Báo danh tại phần trả lời bình luận của chủ quản công ty (nếu là nghệ sĩ trực thuộc công ty).
              </li>
            </>
          )}
          <li>Không thay đổi nội dung hồ sơ đã duyệt nếu chưa có sự đồng ý của Quản trị.</li>
          <li>Tuân thủ đúng các điều khoản và luật.</li>
        </ul>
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

      {/* Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-[#E4DDD3] p-6 lg:p-8 space-y-5">
        {category === 'artist' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#181615] mb-1.5">
                  Họ tên thật (nếu có)
                </label>
                <input
                  type="text"
                  value={realName}
                  onChange={(e) => setRealName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#181615] mb-1.5">
                  Nghệ danh chính thức *
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#181615] mb-1.5">
                  Giới tính *
                </label>
                <input
                  type="text"
                  required
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  placeholder="Nam / Nữ / Khác"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#181615] mb-1.5">
                  Tuổi tác *
                </label>
                <input
                  type="text"
                  required
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#181615] mb-1.5">
                  Ngày xuất đạo *
                </label>
                <input
                  type="text"
                  required
                  value={debutDate}
                  onChange={(e) => setDebutDate(e.target.value)}
                  placeholder="DD/MM/YYYY"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Công ty chủ quản (nếu có)
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Để trống nếu hoạt động tự do"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Tóm tắt kịch bản nhân vật *
              </label>
              <textarea
                rows={4}
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Thành tích (nếu có)
              </label>
              <textarea
                rows={3}
                value={achievements}
                onChange={(e) => setAchievements(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Hình ảnh đại diện (URL — chỉ nhận nghệ sĩ Trung Quốc và Hàn Quốc)
              </label>
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>
          </>
        )}

        {category === 'enterprise' && (
          <>
            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Tên doanh nghiệp *
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#181615] mb-1.5">
                  Mô hình hoạt động *
                </label>
                <input
                  type="text"
                  required
                  value={businessModel}
                  onChange={(e) => setBusinessModel(e.target.value)}
                  placeholder="Giải trí / Truyền thông / Studio / Hãng phim / YXH..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#181615] mb-1.5">
                  Chủ quản *
                </label>
                <input
                  type="text"
                  required
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#181615] mb-1.5">
                  Địa chỉ quận hoạt động *
                </label>
                <input
                  type="text"
                  required
                  list="district-suggestions"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                />
                <datalist id="district-suggestions">
                  {DISTRICTS_SUGGESTIONS.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#181615] mb-1.5">
                  Quy mô khởi điểm *
                </label>
                <select
                  value={scale}
                  onChange={(e) => setScale(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                >
                  <option value="Nhỏ">Nhỏ</option>
                  <option value="Trung">Trung</option>
                  <option value="Lớn">Lớn</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Tầm nhìn, sứ mệnh (ngắn gọn) *
              </label>
              <textarea
                rows={4}
                required
                value={visionMission}
                onChange={(e) => setVisionMission(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Logo / Hình ảnh đại diện doanh nghiệp (URL)
              </label>
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>
          </>
        )}

        {category === 'other' && (
          <>
            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Họ tên *
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#181615] mb-1.5">
                  Tuổi tác *
                </label>
                <input
                  type="text"
                  required
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#181615] mb-1.5">
                  Giới tính *
                </label>
                <input
                  type="text"
                  required
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#181615] mb-1.5">
                  Nghề nghiệp *
                </label>
                <input
                  type="text"
                  required
                  value={occupation}
                  onChange={(e) => setOccupation(e.target.value)}
                  placeholder="Biên kịch / Đạo diễn / Quản lý / Stylist..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#181615] mb-1.5">
                  Công ty chủ quản (nếu có)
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
                Tóm tắt kịch bản nhân vật *
              </label>
              <textarea
                rows={4}
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#181615] mb-1.5">
                Hình ảnh đại diện (URL)
              </label>
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F3] border border-[#E4DDD3] focus:outline-none focus:border-[#7C1D2E]"
              />
            </div>
          </>
        )}

        <div className="pt-2">
          <button
            type="submit"
            disabled={busy || (Boolean(user) && category === 'artist' && !isAdmin && !selectedRoll)}
            className="px-6 py-3 bg-[#7C1D2E] text-white text-sm font-medium hover:bg-[#631523] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
          >
            {busy ? 'Đang gửi hồ sơ...' : 'Gửi hồ sơ báo danh'}
          </button>
        </div>
      </form>
    </div>
  );
}
