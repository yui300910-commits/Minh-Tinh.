import type { ProductCategory, StatRank, WaterArmyPackage } from '../types';

export const ADMIN_EMAIL = 'yui300910@gmail.com';
export const SYNTHETIC_DOMAIN = 'players.minhtinhvien.app';

export const HERO_IMAGE = '/src/assets/images/hero_showbiz_archive_1797704598451.jpg';
export const DESK_IMAGE = '/src/assets/images/banner_editorial_desk_1797704600192.jpg';
export const STAGE_IMAGE = '/src/assets/images/banner_press_stage_1797704599488.jpg';

export function usernameToEmail(username: string): string {
  const clean = username.trim().toLowerCase();
  return `${clean}@${SYNTHETIC_DOMAIN}`;
}

export function isValidUsername(username: string): boolean {
  const clean = username.trim();
  return /^[a-zA-Z0-9_.-]{3,32}$/.test(clean);
}

export function safeUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function formatPoints(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))} điểm`;
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateShort(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function calculateRank(totalScore: number): StatRank {
  if (totalScore >= 680) return 'S+';
  if (totalScore >= 600) return 'S';
  if (totalScore >= 520) return 'A';
  if (totalScore >= 440) return 'B';
  return 'C';
}

export function generateConfessionCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  const day = String(new Date().getDate()).padStart(2, '0');
  const month = String(new Date().getMonth() + 1).padStart(2, '0');
  return `CFS-${month}${day}-${suffix}`;
}

export function categoryLabel(category: 'artist' | 'enterprise' | 'other'): string {
  switch (category) {
    case 'artist':
      return 'Nghệ sĩ';
    case 'enterprise':
      return 'Doanh nghiệp';
    case 'other':
      return 'Nghề nghiệp khác';
  }
}

export function statusLabel(status: 'pending' | 'approved' | 'rejected'): string {
  switch (status) {
    case 'pending':
      return 'Chờ duyệt';
    case 'approved':
      return 'Đã duyệt';
    case 'rejected':
      return 'Từ chối';
  }
}

export const WATER_ARMY_PACKAGES: WaterArmyPackage[] = [
  {
    id: 'pkg-boost-light',
    name: 'Gói Seeding Cơ Bản',
    description: 'Tăng nhẹ tương tác, bình luận ủng hộ hoặc kéo chủ đề trên Confession / Mạng xã hội.',
    price: 50000,
    unit: '1 chiến dịch',
    boostValue: 1,
    impactText: '+1 điểm đẩy nhiệt · ~30 bình luận định hướng',
  },
  {
    id: 'pkg-hot-search',
    name: 'Gói Đẩy Nhiệt Tìm Kiếm',
    description: 'Đưa từ khoá, bài đăng sản phẩm hoặc tin tức nghệ sĩ lên nhóm thảo luận nổi bật.',
    price: 150000,
    unit: '1 chiến dịch',
    boostValue: 3,
    impactText: '+3 điểm đẩy nhiệt · Phủ sóng bình luận đa chiều',
  },
  {
    id: 'pkg-pr-shield',
    name: 'Gói Thanh Minh / Bảo Vệ Hình Tượng',
    description: 'Tập trung dập tin đồn tiêu cực, định hướng dư luận tích cực và làm loãng bài bóc phốt.',
    price: 250000,
    unit: '1 chiến dịch',
    boostValue: 5,
    impactText: '+5 điểm đẩy nhiệt · Điều hướng bình luận trọng tâm',
  },
  {
    id: 'pkg-rival-storm',
    name: 'Gói Công Kích / Hạ Nhiệt Đối Thủ',
    description: 'Lan truyền nghi vấn, tạo áp lực dư luận lên bài đăng mục tiêu (bảo mật danh tính 100%).',
    price: 350000,
    unit: '1 chiến dịch',
    boostValue: 7,
    impactText: '+7 điểm đẩy nhiệt · Phủ bình luận trái chiều',
  },
  {
    id: 'pkg-campaign-vip',
    name: 'Gói Tổng Lực Truyền Thông',
    description: 'Chiến dịch quy mô lớn kết hợp nhiều hướng truyền thông cho dự án phim, album, sự kiện.',
    price: 600000,
    unit: '1 chiến dịch',
    boostValue: 12,
    impactText: '+12 điểm đẩy nhiệt · Ưu tiên xử lý đặc biệt',
  },
];

export const SOCIAL_TEMPLATES: { id: string; label: string; content: string; hashtags: string }[] = [
  {
    id: 'artist-daily',
    label: 'Mẫu cập nhật Nghệ sĩ',
    content:
      '【CẬP NHẬT LỊCH TRÌNH】\n\nHôm nay đã hoàn thành buổi ghi hình/chụp ảnh cho dự án sắp tới. Cảm ơn mọi người đã luôn chờ đợi và ủng hộ!\n\nHẹn gặp lại trong thời gian sớm nhất.',
    hashtags: '#LichTrinh #NgheSi',
  },
  {
    id: 'company-notice',
    label: 'Mẫu thông cáo Doanh nghiệp',
    content:
      '【THÔNG CÁO CHÍNH THỨC】\n\nThay mặt công ty [Tên Doanh Nghiệp], chúng tôi xin thông báo về [nội dung thông cáo].\n\nMọi thông tin sai lệch ảnh hưởng đến danh dự nghệ sĩ trực thuộc sẽ được lưu giữ bằng chứng và xử lý theo quy định.\n\nTrân trọng thông báo.',
    hashtags: '#ThongCaoChinhThuc #PhongCongTac',
  },
  {
    id: 'melon-rumor',
    label: 'Mẫu YXH / Tung dưa',
    content:
      '【GÓC TIN HÀNH LANG】\n\nNghe nói một nghệ sĩ tuyến [A/B/C] họ [X] sắp có dự án mới cùng ekip đình đám. Tuy nhiên hai bên hiện vẫn chưa lên tiếng xác nhận.\n\nCả nhà nghĩ sao về màn hợp tác này?',
    hashtags: '#TinHanhLang #Showbiz',
  },
  {
    id: 'release-promo',
    label: 'Mẫu quảng bá Sản phẩm mới',
    content:
      '【CHÍNH THỨC PHÁT HÀNH】\n\nDự án: [Tên tác phẩm]\nThể loại: [Âm nhạc / Phim / Tạp chí]\nThời gian lên sóng: [Ngày/giờ]\n\nMong nhận được sự đón nhận và góp ý từ tất cả khán giả!',
    hashtags: '#PhatHanh #DuAnMoi',
  },
  {
    id: 'fan-letter',
    label: 'Mẫu thư gửi khán giả',
    content:
      '【ĐÔI LỜI CHIA SẺ】\n\nCảm ơn mọi người vì đã đồng hành cùng tôi suốt chặng đường vừa qua. Mỗi lời động viên đều là động lực lớn để tôi hoàn thiện hơn từng ngày.',
    hashtags: '#CamOn #TamSu',
  },
];

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Âm nhạc',
  'Phim',
  'Trailer Âm nhạc',
  'Trailer Phim',
  'Show giải trí',
  'Sự kiện',
  'Tạp chí',
  'Thương hiệu',
  'Tuần san',
];

export const PRODUCT_TEMPLATES: Record<
  ProductCategory,
  { titleHint: string; description: string; credits: string }
> = {
  'Âm nhạc': {
    titleHint: '[Single / EP / Album] Tên sản phẩm âm nhạc',
    description:
      '• Loại phát hành: Single / Digital EP / Full Album\n• Thời lượng / Số ca khúc:\n• Thể loại âm nhạc:\n• Concept / Chủ đề chính:\n• Nền tảng phát hành:\n• Ghi chú / Thành tích dự kiến:',
    credits: 'Sáng tác: \nPhối khí: \nSản xuất: \nĐạo diễn MV: \nCông ty phát hành: ',
  },
  Phim: {
    titleHint: '[Phim điện ảnh / Truyền hình / Web-drama] Tên phim',
    description:
      '• Định dạng: Phim điện ảnh / Truyền hình / Web-drama\n• Số tập / Thời lượng:\n• Thể loại:\n• Tóm tắt nội dung:\n• Lịch chiếu / Nền tảng phát sóng:\n• Vai diễn & Thiết lập nhân vật:',
    credits: 'Đạo diễn: \nBiên kịch: \nDiễn viên chính: \nĐơn vị sản xuất: ',
  },
  'Trailer Âm nhạc': {
    titleHint: '[MV Teaser / Trailer] Tên ca khúc',
    description:
      '• Phiên bản: Teaser 1 / Teaser 2 / Highlight Medley / Official Trailer\n• Thời lượng:\n• Bối cảnh & Điểm nhấn thị giác:\n• Thời gian ra mắt chính thức:',
    credits: 'Nghệ sĩ: \nEkip hình ảnh: \nĐạo diễn MV: ',
  },
  'Trailer Phim': {
    titleHint: '[Official Trailer / Teaser] Tên bộ phim',
    description:
      '• Phiên bản: Teaser / First Look / Official Trailer\n• Thời lượng:\n• Phân cảnh nổi bật hé lộ:\n• Lịch công chiếu chính thức:',
    credits: 'Đạo diễn: \nDiễn viên xuất hiện: \nNhà sản xuất: ',
  },
  'Show giải trí': {
    titleHint: '[Show / Variety] Tên chương trình',
    description:
      '• Thể loại: Thực tế / Sống còn / Talkshow / Âm nhạc\n• Số tập / Chu kỳ phát sóng:\n• Format & Nội dung chính:\n• Khách mời / Dàn cast cố định:',
    credits: 'Đài / Nền tảng: \nĐạo diễn chương trình: \nKhách mời: ',
  },
  'Sự kiện': {
    titleHint: '[Sự kiện / Lễ trao giải / Showcase] Tên sự kiện',
    description:
      '• Quy mô sự kiện:\n• Địa điểm & Thời gian tổ chức:\n• Chủ đề / Dress code:\n• Lịch trình thảm đỏ & hoạt động chính:\n• Danh sách nghệ sĩ tham dự:',
    credits: 'Đơn vị tổ chức: \nNhà tài trợ: \nĐại diện truyền thông: ',
  },
  'Tạp chí': {
    titleHint: '[Bìa tạp chí] Tên tạp chí — Số phát hành',
    description:
      '• Tên tạp chí & Hạng mục (Ngũ đại / Nhị tiểu / Độc lập):\n• Số báo / Kỳ phát hành (Tháng/Năm):\n• Số lượng bìa & Chủ đề bộ ảnh:\n• Phục trang & Trang sức tài trợ:',
    credits: 'Nhiếp ảnh gia: \nStylist: \nMakeup & Hair: \nTrang phục: ',
  },
  'Thương hiệu': {
    titleHint: '[Hợp đồng Thương hiệu] Tên thương hiệu × Nghệ sĩ',
    description:
      '• Tên thương hiệu & Ngành hàng:\n• Danh phận (Đại sứ toàn cầu / Bạn thân / Đại diện dòng sản phẩm / Gương mặt chiến dịch):\n• Phạm vi thị trường & Thời hạn hợp đồng:\n• Chiến dịch / Bộ sưu tập quảng bá:',
    credits: 'Thương hiệu: \nNghệ sĩ đại diện: \nCông ty quản lý: ',
  },
  'Tuần san': {
    titleHint: '[Tuần san] Tên ấn phẩm — Kỳ số',
    description:
      '• Tên tuần san & Kỳ xuất bản:\n• Chuyên mục tiêu điểm:\n• Tóm tắt bài viết / Phỏng vấn nổi bật:\n• Hình ảnh trang bìa & Nội dung đi kèm:',
    credits: 'Biên tập viên: \nNhiếp ảnh: \nNhân vật trang bìa: ',
  },
};

export const DISTRICTS_SUGGESTIONS = [
  'Quận Trung Tâm (Khu Giải Trí)',
  'Quận Đông Thành (Khu Truyền Thông)',
  'Quận Nam Hồ (Khu Hãng Phim & Studio)',
  'Quận Tây Uyển (Khu Thời Trang & Tạp Chí)',
  'Quận Bắc Hải (Khu Nghệ Thuật Độc Lập)',
];
