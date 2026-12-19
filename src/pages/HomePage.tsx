import { collection, getCountFromServer, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MediaImage } from '../components/MediaImage';
import { DESK_IMAGE, formatDateShort, HERO_IMAGE } from '../lib/constants';
import { db } from '../lib/firebase';
import type { Announcement, PageKey } from '../types';

interface HomePageProps {
  onNavigate: (page: PageKey) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const [counts, setCounts] = useState({
    artists: 0,
    enterprises: 0,
    others: 0,
    products: 0,
  });
  const [latestAnnouncements, setLatestAnnouncements] = useState<Announcement[]>([]);

  useEffect(() => {
    let active = true;
    async function loadSummary() {
      try {
        const [artSnap, entSnap, othSnap, prodSnap, annSnap] = await Promise.all([
          getCountFromServer(
            query(
              collection(db, 'dossiers'),
              where('status', '==', 'approved'),
              where('category', '==', 'artist'),
            ),
          ),
          getCountFromServer(
            query(
              collection(db, 'dossiers'),
              where('status', '==', 'approved'),
              where('category', '==', 'enterprise'),
            ),
          ),
          getCountFromServer(
            query(
              collection(db, 'dossiers'),
              where('status', '==', 'approved'),
              where('category', '==', 'other'),
            ),
          ),
          getCountFromServer(
            query(collection(db, 'products'), where('status', '==', 'approved')),
          ),
          getDocs(
            query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(4)),
          ),
        ]);
        if (!active) return;
        setCounts({
          artists: artSnap.data().count,
          enterprises: entSnap.data().count,
          others: othSnap.data().count,
          products: prodSnap.data().count,
        });
        setLatestAnnouncements(
          annSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) })),
        );
      } catch {
        // Leave counts at 0 gracefully if rules/indexes are still settling
      }
    }
    void loadSummary();
    return () => {
      active = false;
    };
  }, []);

  const directory: { num: string; title: string; desc: string; page: PageKey }[] = [
    {
      num: '01',
      title: 'Kho lưu trữ hồ sơ',
      desc: 'Danh sách nghệ sĩ, doanh nghiệp và nhân sự giải trí đã được xác nhận.',
      page: 'archives',
    },
    {
      num: '02',
      title: 'Báo danh chính thức',
      desc: 'Gửi hồ sơ theo đúng 3 mẫu quy chuẩn sau khi hoàn tất quay chỉ số nghệ sĩ.',
      page: 'register',
    },
    {
      num: '03',
      title: 'Mạng xã hội Showbiz',
      desc: 'Không gian tương tác hoàn toàn bằng danh tính OC, bảo mật thông tin thật.',
      page: 'social',
    },
    {
      num: '04',
      title: 'Confession ẩn danh',
      desc: 'Nơi đăng tải chia sẻ, góc khuất hoặc tin hành lang không lộ người gửi.',
      page: 'confessions',
    },
    {
      num: '05',
      title: 'Sản phẩm & Phát hành',
      desc: 'Cập nhật âm nhạc, phim, trailer, show giải trí, tạp chí, thương hiệu, tuần san.',
      page: 'products',
    },
    {
      num: '06',
      title: 'Thuê thuỷ quân bảo mật',
      desc: 'Bảng giá công khai, hồ sơ thuê và danh sách khách hàng tuyệt mật với Quản trị.',
      page: 'water-army',
    },
  ];

  return (
    <div className="space-y-14">
      {/* Editorial Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-5 flex flex-col justify-between py-2 space-y-8">
          <div className="space-y-5">
            <p className="text-xs tracking-wider text-[#665F58]">
              Cổng lưu trữ giải trí · Phiên bản mới
            </p>
            <h1 className="font-serif text-4xl lg:text-[46px] font-semibold leading-[1.15] text-[#181615]">
              Viện Lưu Trữ Hồ Sơ &amp; Truyền Thông Showbiz
            </h1>
            <p className="text-[15px] text-[#665F58] leading-relaxed max-w-md">
              Không gian quản trị hồ sơ nghệ sĩ, doanh nghiệp, mạng xã hội nhân vật và dữ liệu phát hành với cơ chế
              bảo mật riêng tư tuyệt đối. Mọi dữ liệu bắt đầu hoàn toàn trống để cộng đồng tự kiến tạo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="px-6 py-3 bg-[#7C1D2E] text-white text-sm font-medium hover:bg-[#631523] transition-colors whitespace-nowrap"
            >
              Báo danh hồ sơ
            </button>
            <button
              type="button"
              onClick={() => onNavigate('archives')}
              className="px-6 py-3 bg-white border border-[#E4DDD3] text-[#181615] text-sm font-medium hover:border-[#181615] transition-colors whitespace-nowrap"
            >
              Mở kho lưu trữ
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 overflow-hidden border border-[#E4DDD3] bg-[#F1ECE4] min-h-[300px] lg:min-h-[380px]">
          <MediaImage
            src={HERO_IMAGE}
            alt="Sảnh lưu trữ điện ảnh cổ điển Minh Tinh Viện"
            className="w-full h-full object-cover"
            fallbackLabel="Minh Tinh Viện"
          />
        </div>
      </section>

      {/* Full-width 4-column Archive Counter Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-y border-[#E4DDD3] divide-y lg:divide-y-0 lg:divide-x divide-[#E4DDD3] bg-white">
        {[
          { label: 'Nghệ sĩ đã duyệt', value: counts.artists },
          { label: 'Doanh nghiệp hoạt động', value: counts.enterprises },
          { label: 'Nghề nghiệp khác', value: counts.others },
          { label: 'Sản phẩm phát hành', value: counts.products },
        ].map((metric) => (
          <div key={metric.label} className="px-6 py-6">
            <p className="font-mono tabular-nums text-3xl font-medium text-[#181615]">
              {metric.value}
            </p>
            <p className="text-xs text-[#665F58] mt-1.5">{metric.label}</p>
          </div>
        ))}
      </section>

      {/* Directory Index */}
      <section className="space-y-6">
        <div className="flex items-end justify-between border-b border-[#E4DDD3] pb-4">
          <h2 className="font-serif text-2xl font-semibold text-[#181615]">
            Mục lục chuyên trang
          </h2>
          <span className="text-xs text-[#665F58]">06 phân khu chính</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-8">
          {directory.map((item) => (
            <button
              key={item.page}
              type="button"
              onClick={() => onNavigate(item.page)}
              className="group text-left pb-6 border-b border-[#E4DDD3] flex flex-col justify-between gap-4 hover:border-[#7C1D2E] transition-colors"
            >
              <div className="space-y-2">
                <p className="font-mono text-xs text-[#9A7B3E]">{item.num}.</p>
                <h3 className="font-serif text-xl font-medium text-[#181615] group-hover:text-[#7C1D2E] transition-colors">
                  {item.title}
                </h3>
                <p className="text-sm text-[#665F58] leading-relaxed">{item.desc}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#181615] group-hover:text-[#7C1D2E]">
                Truy cập
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Editorial Notice + Latest Announcements */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="aspect-[4/3] overflow-hidden border border-[#E4DDD3] bg-[#F1ECE4]">
            <MediaImage
              src={DESK_IMAGE}
              alt="Hồ sơ lưu trữ niêm phong sáp"
              className="w-full h-full object-cover"
              fallbackLabel="Quy trình báo danh"
            />
          </div>
          <div className="space-y-2 pt-1">
            <h3 className="font-serif text-xl font-medium text-[#181615]">
              Quy trình trước khi báo danh Nghệ sĩ
            </h3>
            <p className="text-sm text-[#665F58] leading-relaxed">
              Mọi người chơi đăng ký Nghệ sĩ cần liên hệ Quản trị viên để quay random chỉ số trước. Sau khi nhận bảng
              chỉ số riêng tư trong hệ thống, biểu mẫu báo danh Nghệ sĩ sẽ tự động mở khoá.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-end justify-between border-b border-[#E4DDD3] pb-3">
            <h2 className="font-serif text-2xl font-semibold text-[#181615]">
              Thông báo mới nhất
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('announcements')}
              className="text-xs font-medium text-[#7C1D2E] hover:underline"
            >
              Xem tất cả
            </button>
          </div>

          {latestAnnouncements.length === 0 ? (
            <div className="py-12 px-6 bg-white border border-[#E4DDD3] text-center space-y-2">
              <p className="font-serif text-lg text-[#181615]">Chưa có thông báo nào</p>
              <p className="text-sm text-[#665F58]">
                Các thông báo chính thức từ Quản trị viên sẽ hiển thị tại đây.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E4DDD3] bg-white border border-[#E4DDD3]">
              {latestAnnouncements.map((ann) => (
                <button
                  key={ann.id}
                  type="button"
                  onClick={() => onNavigate('announcements')}
                  className="w-full text-left px-6 py-4 hover:bg-[#F9F7F3] transition-colors space-y-1"
                >
                  <div className="flex items-center gap-2 text-xs text-[#665F58]">
                    <span>{ann.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatDateShort(ann.createdAt)}</span>
                    {ann.isPinned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#7C1D2E] font-medium">Đã ghim</span>
                      </>
                    )}
                  </div>
                  <p className="font-serif text-lg text-[#181615] font-medium">{ann.title}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
