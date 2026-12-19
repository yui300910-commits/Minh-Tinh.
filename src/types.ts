export type PageKey =
  | 'home'
  | 'archives'
  | 'register'
  | 'stats'
  | 'water-army'
  | 'confessions'
  | 'announcements'
  | 'missions'
  | 'social'
  | 'products'
  | 'tax-salary'
  | 'account';

export type DossierCategory = 'artist' | 'enterprise' | 'other';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type StatRank = 'S+' | 'S' | 'A' | 'B' | 'C';

export interface UserAccount {
  uid: string;
  username: string;
  role: 'player' | 'admin';
  createdAt: string;
  updatedAt?: string;
}

export interface Wallet {
  uid: string;
  username: string;
  balance: number;
  updatedAt: string;
}

export interface WalletLog {
  id: string;
  ownerUid: string;
  username: string;
  type: 'salary' | 'tax' | 'water_army' | 'bonus' | 'penalty' | 'adjustment';
  amount: number;
  balanceAfter: number;
  note: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  title: string;
  body: string;
  category: 'dossier' | 'water_army' | 'stats' | 'finance' | 'system';
  isRead: boolean;
  createdAt: string;
}

export interface StatRoll {
  id: string;
  targetUid: string;
  targetUsername: string;
  note?: string;
  visual: number;
  vocal: number;
  dance: number;
  acting: number;
  stagePresence: number;
  mediaPr: number;
  charisma: number;
  potential: number;
  totalScore: number;
  rank: StatRank;
  status: 'available' | 'claimed';
  usedByDossierId: string;
  rolledAt: string;
}

export interface Dossier {
  id: string;
  category: DossierCategory;
  displayName: string;
  realName?: string;
  gender?: string;
  age?: string;
  debutDate?: string;
  companyName?: string;
  summary: string;
  achievements?: string;
  avatarUrl?: string;
  businessModel?: string;
  managerName?: string;
  district?: string;
  scale?: string;
  visionMission?: string;
  occupation?: string;
  statRollId?: string;
  statsSnapshot?: {
    visual: number;
    vocal: number;
    dance: number;
    acting: number;
    stagePresence: number;
    mediaPr: number;
    charisma: number;
    potential: number;
    totalScore: number;
    rank: StatRank;
  };
  status: ApprovalStatus;
  adminNote: string;
  ownerUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  category: 'Chung' | 'Luật lệ' | 'Sự kiện' | 'Tài chính';
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Mission {
  id: string;
  title: string;
  description: string;
  category: 'Cá nhân' | 'Doanh nghiệp' | 'Nghệ sĩ' | 'Sự kiện' | 'Khác';
  rewardText: string;
  deadlineText: string;
  status: 'open' | 'closed';
  createdAt: string;
  updatedAt: string;
}

export interface MissionClaim {
  id: string;
  missionId: string;
  dossierId: string;
  ocName: string;
  ocCategory: DossierCategory;
  comment: string;
  ownerUid: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
}

export interface Confession {
  id: string;
  code: string;
  title: string;
  content: string;
  tag: 'Tâng bốc' | 'Bóc phốt' | 'Hạ bệ' | 'Tâm sự' | 'Hỏi đáp';
  likesCount: number;
  commentsCount: number;
  waterArmyBoostCount: number;
  createdAt: string;
}

export interface ConfessionComment {
  id: string;
  confessionId: string;
  alias: string;
  content: string;
  createdAt: string;
}

export interface SocialPost {
  id: string;
  dossierId: string;
  ocName: string;
  ocCategory: DossierCategory;
  ocAvatar?: string;
  templateType?: string;
  content: string;
  imageUrl?: string;
  hashtags?: string;
  likesCount: number;
  commentsCount: number;
  waterArmyBoostCount: number;
  ownerUid: string;
  createdAt: string;
}

export interface SocialComment {
  id: string;
  postId: string;
  dossierId: string;
  ocName: string;
  ocAvatar?: string;
  content: string;
  ownerUid: string;
  createdAt: string;
}

export type ProductCategory =
  | 'Âm nhạc'
  | 'Phim'
  | 'Trailer Âm nhạc'
  | 'Trailer Phim'
  | 'Show giải trí'
  | 'Sự kiện'
  | 'Tạp chí'
  | 'Thương hiệu'
  | 'Tuần san';

export interface Product {
  id: string;
  category: ProductCategory;
  title: string;
  creatorOcName: string;
  dossierId?: string;
  companyName?: string;
  releaseDate?: string;
  coverUrl?: string;
  mediaLink?: string;
  description?: string;
  credits?: string;
  status: ApprovalStatus;
  waterArmyBoostCount: number;
  ownerUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface WaterArmyPackage {
  id: string;
  name: string;
  description: string;
  price: number;
  unit: string;
  boostValue: number;
  impactText: string;
}

export interface WaterArmyOrder {
  id: string;
  ownerUid: string;
  ownerUsername: string;
  buyerOcName: string;
  packageId: string;
  packageName: string;
  price: number;
  targetType: 'confession' | 'social' | 'product' | 'custom';
  targetId?: string;
  targetLabel?: string;
  directive: string;
  secretNote?: string;
  status: ApprovalStatus;
  adminNote: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface TaxSalaryRecord {
  id: string;
  targetUid: string;
  targetUsername: string;
  type: 'salary' | 'tax' | 'fine' | 'bonus';
  grossAmount: number;
  taxRate: number;
  taxAmount: number;
  netAmount: number;
  periodLabel: string;
  memo: string;
  createdAt: string;
}
