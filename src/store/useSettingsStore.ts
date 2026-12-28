// src/store/useSettingsStore.ts
import { create } from 'zustand';
import { AccessibilityInfo, Platform } from 'react-native';
import { storage } from '../services/storage';
import { api } from '../services/api';
import { uploadHeroWallpaperToCloud } from '../services/cloudMediaService';
import { ThemePreset, ColorMode, CounterDisplayStyle } from '../constants/theme';

export type HeartSkinType = '❤️' | '💖' | '🌸' | '✨' | '🔥' | '🧸' | '💌';
export type HeartAnimationStyle = 'FLOAT_UP' | 'BURST_RADIAL' | 'FOUNTAIN';

export interface PersonProfile {
  userId?: string | null;
  nickname: string;
  avatarUri: string | null;
  avatarUpdatedAt?: string | null;
  birthDate: string | null;
  moodEmoji: string;
  customStatusText: string;
  lastActiveAt: string;
  updatedAt?: string | null;
}

export type CouponApprovalStatus = 'AVAILABLE' | 'PENDING_APPROVAL' | 'USED';

export interface LoveCouponItem {
  id: string;
  title: string;
  desc: string;
  icon: string;
  ownerUserId?: string | null;
  ownerSlot?: 'USER_1' | 'USER_2';
  createdByUserId?: string | null;
  status: CouponApprovalStatus;
  used: boolean;
  requestedByUserId?: string | null;
  requestedAt?: string | null;
  approvedByUserId?: string | null;
  approvedAt?: string | null;
}

export interface PersonalPrivateNote {
  favDrink: string;
  shoeClothSize: string;
  howToComfort: string;
  secretNote: string;
  updatedAt?: string;
}

export interface NotificationPrefs {
  masterEnabled: boolean;
  enableAnniversary: boolean;
  enableBirthday: boolean;
  enableGoals: boolean;
  enableLocket: boolean;
  enableAiFunnyTone: boolean;
  soundAndVibration: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  hideLockScreenContent: boolean;
}

export interface SocialMessengerPrefs {
  activeStatusOnline: boolean;
  readReceipts: boolean;
  typingIndicator: boolean;
  autoPlayVideos: boolean;
  hdMediaUpload: boolean;
  quickReactionEmoji: string;
  heartBoxSkin: HeartSkinType;
  heartAnimationStyle: HeartAnimationStyle;
  heartTapHaptics: boolean;
}

export interface MomoContributionLog {
  id: string;
  contributorId?: string;
  contributorName: string;
  amount: number;
  goalTitle: string;
  createdAt: string;
}

export interface MomoFundConfig {
  enabled?: boolean;
  holderPhone: string;
  holderName: string;
  momoPaymentLink: string;
  qrBankBin?: string;      // <-- THÊM DÒNG NÀY (mặc định '971025' là ví MoMo)
  qrAccountName?: string;  // <-- THÊM DÒNG NÀY (tên chủ quỹ in hoa không dấu)
  quickAmounts: number[];
  contributions: MomoContributionLog[];
  qrImageUri?: string | null; // ảnh mã QR chung do hai bạn tự tải lên
  qrImageUpdatedAt?: string | null;
}

interface SyncIdentityPayload {
  userId: string;
  coupleId?: string | null;
  myFullName?: string | null;
  myAvatarUrl?: string | null;
  partnerId?: string | null;
  partnerName?: string | null;
  partnerAvatarUrl?: string | null;
  sharedRoomPayload?: any;
}

interface SettingsState {
  activeUserId: string | null;
  activeCoupleId: string | null;
  activePartnerId: string | null;
  membersById: Record<string, PersonProfile>;
  themePreset: ThemePreset;
  colorMode: ColorMode;
  counterStyle: CounterDisplayStyle;
  countFromOne: boolean;
  enableHeroParticles: boolean;
  systemReduceMotion: boolean;
  heroWallpaperUri: string | null;
  heroWallpaperUpdatedAt: string | null;
  appPinCode: string | null;
  isAppLocked: boolean;
  geminiApiKey: string;
  notificationPrefs: NotificationPrefs;
  socialPrefs: SocialMessengerPrefs;
  myProfile: PersonProfile;
  partnerProfile: PersonProfile;
  myPrivateNote: PersonalPrivateNote;
  loveCoupons: LoveCouponItem[];
  streakDays: number;
  heartTapTotal: number;
  lastMissYouSentAt: string | null;
  momoFund: MomoFundConfig;

  hydrateSettings: (userId?: string | null, coupleId?: string | null) => Promise<void>;
  syncIdentityFromAuth: (payload: SyncIdentityPayload) => Promise<void>;
  pullSharedRoomSettingsFromServer: () => Promise<void>;
  resetMemoryOnLogout: () => void;
  setGeminiApiKey: (key: string) => Promise<void>;
  updateAppearance: (patch: Partial<{
    themePreset: ThemePreset;
    colorMode: ColorMode;
    counterStyle: CounterDisplayStyle;
    countFromOne: boolean;
    enableHeroParticles: boolean;
    heroWallpaperUri: string | null;
  }>) => Promise<void>;
  updateNotificationPrefs: (patch: Partial<NotificationPrefs>) => Promise<void>;
  updateSocialPrefs: (patch: Partial<SocialMessengerPrefs>) => Promise<void>;
  updateProfiles: (myPatch?: Partial<PersonProfile>, partnerPatch?: Partial<PersonProfile>) => Promise<void>;
  updateMyPrivateNote: (patch: Partial<PersonalPrivateNote>) => Promise<void>;
  addLoveCoupon: (
      title: string,
      desc: string,
      icon?: string,
      targetOwner?: 'ME' | 'PARTNER',
  ) => Promise<void>;
  updateLoveCoupon: (
      id: string,
      title: string,
      desc: string,
      icon?: string,
      targetOwner?: 'ME' | 'PARTNER',
  ) => Promise<void>;
  requestUseLoveCoupon: (id: string) => Promise<{ ok: boolean; reason?: string }>;
  respondLoveCouponRequest: (id: string, approve: boolean) => Promise<{ ok: boolean; reason?: string }>;
  toggleLoveCouponUsed: (id: string) => Promise<void>;
  deleteLoveCoupon: (id: string) => Promise<void>;
  incrementHeartTap: (count?: number) => Promise<void>;
  setPinCode: (pin: string | null) => Promise<void>;
  unlockAppWithPin: (inputPin: string) => boolean;
  lockAppNow: () => void;
  recordInteractionStreak: () => Promise<void>;
  updateMomoFund: (patch: Partial<MomoFundConfig>) => Promise<void>;
  setMomoQrImage: (localUri: string) => Promise<void>;
  recordMomoContribution: (contributorName: string, amount: number, goalTitle: string) => Promise<void>;
}

const getSharedRoomStorageKey = (coupleId?: string | null, userId?: string | null) =>
    `lovevault_room_shared_v7_${coupleId || 'no_couple'}_${userId || 'guest'}`;

const getLegacyV6RoomStorageKey = (coupleId?: string | null) =>
    `lovevault_room_shared_v6_${coupleId || 'no_couple'}`;

const getUserPrivateStorageKey = (userId?: string | null) =>
    `lovevault_user_private_v7_${userId || 'guest'}`;

const isPlaceholderUid = (k?: string | null): boolean =>
    typeof k === 'string' && (k.startsWith('partner_in_') || k.startsWith('local_'));

const parseTs = (v?: string | null): number => {
  if (!v) return 0;
  const t = Date.parse(v);
  return Number.isNaN(t) ? 0 : t;
};

// Theo dõi các thao tác ghi đang chạy để vòng pull nền không bao giờ ghi đè cài đặt vừa bấm
let pendingLocalWrites = 0;
let localWriteVersion = 0;
let onSharedSettingsSynced: ((payload: { updatedAt: string }) => void) | null = null;
export const registerSharedSettingsSyncedHandler = (
    cb: ((payload: { updatedAt: string }) => void) | null,
) => {
  onSharedSettingsSynced = cb;
};
const isSyncableMediaUri = (uri?: string | null): uri is string =>
    typeof uri === 'string' && (/^https?:\/\//i.test(uri) || /^data:image\//i.test(uri));

const isCloudHttpUrl = (uri?: string | null): uri is string =>
    typeof uri === 'string' && /^https?:\/\//i.test(uri);

const cleanAvatarUri = (uri?: string | null): string | null => {
  if (!uri || typeof uri !== 'string') return null;
  const trimmed = uri.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return null;
  if (Platform.OS === 'web' && trimmed.startsWith('blob:')) return null;
  return trimmed;
};

// Tải ảnh đại diện trực tiếp lên S3 qua presigned-url (KHÔNG gửi caption='Hero Wallpaper'
// nên không bao giờ làm backend xóa mất ảnh nền phòng hay ảnh đại diện của người kia).
async function uploadAvatarDirectlyToCloud(localUri: string): Promise<string | null> {
  try {
    const response = await fetch(localUri);
    const blob = await response.blob();
    const contentType = blob.type || 'image/jpeg';
    const ext = contentType.includes('png')
        ? 'png'
        : contentType.includes('webp')
            ? 'webp'
            : 'jpg';

    const presignRes = await api.post('/api/v1/media/presigned-url', {
      filename: `avatar_${Date.now()}.${ext}`,
      contentType,
    });

    const uploadUrl: string | undefined = presignRes.data?.uploadUrl;
    const publicUrl: string | undefined =
        presignRes.data?.publicUrl || presignRes.data?.remoteUrl;
    if (!uploadUrl || !publicUrl) return null;

    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      body: blob,
    });
    if (!putRes.ok) return null;

    return publicUrl;
  } catch {
    return null;
  }
}

function sanitizeRemoteRoomPayload(remote: any) {
  if (!remote || typeof remote !== 'object') return {};
  const next = { ...remote };

  delete next.myProfile;
  delete next.partnerProfile;
  delete next.themePreset;
  delete next.colorMode;

  // Giữ lại giá trị null tường minh (khi một bên bấm "Xóa ảnh nền chung"), chỉ bỏ link hỏng/local
  if (next.heroWallpaperUri !== null && !isSyncableMediaUri(next.heroWallpaperUri)) {
    delete next.heroWallpaperUri;
  }

  const rawMap = next.membersById || next.profiles;
  if (rawMap && typeof rawMap === 'object') {
    const cleanMembers: Record<string, any> = {};
    for (const [uid, prof] of Object.entries(rawMap)) {
      if (isPlaceholderUid(uid)) continue;
      if (prof && typeof prof === 'object') {
        const { avatarUri, avatarUpdatedAt, ...rest } = prof as any;
        cleanMembers[uid] = isSyncableMediaUri(avatarUri)
            ? { ...rest, avatarUri, avatarUpdatedAt: avatarUpdatedAt ?? null, userId: uid }
            : { ...rest, userId: uid };
      }
    }
    next.membersById = cleanMembers;
    next.profiles = cleanMembers;
  }

  return next;
}

const DEFAULT_MY_PROFILE: PersonProfile = {
  userId: null,
  nickname: 'Bạn',
  avatarUri: null,
  avatarUpdatedAt: null,
  birthDate: null,
  moodEmoji: '😊',
  customStatusText: 'Đang nghĩ về người ấy',
  lastActiveAt: 'Đang hoạt động',
  updatedAt: null,
};

const DEFAULT_PARTNER_PROFILE: PersonProfile = {
  userId: null,
  nickname: 'Người ấy',
  avatarUri: null,
  avatarUpdatedAt: null,
  birthDate: null,
  moodEmoji: '🥰',
  customStatusText: 'Trực tuyến',
  lastActiveAt: 'Vừa truy cập',
  updatedAt: null,
};

const DEFAULT_PRIVATE_NOTE: PersonalPrivateNote = {
  favDrink: 'Trà sữa trân châu trắng ít đường',
  shoeClothSize: 'Áo size M, Giày size 37',
  howToComfort: 'Mua đồ ăn ngon và ôm một cái',
  secretNote: '',
};

const DEFAULT_COUPONS: LoveCouponItem[] = [
  {
    id: 'cp_1',
    icon: '🎟',
    title: 'Phiếu Miễn Giận 1 Lần',
    desc: 'Sử dụng để làm hòa ngay lập tức',
    ownerSlot: 'USER_1',
    status: 'AVAILABLE',
    used: false,
  },
  {
    id: 'cp_2',
    icon: '🧋',
    title: 'Phiếu Trà Sữa Full Topping',
    desc: 'Người kia phải bao ngay 1 ly',
    ownerSlot: 'USER_1',
    status: 'AVAILABLE',
    used: false,
  },
  {
    id: 'cp_3',
    icon: '💆',
    title: 'Phiếu Đấm Lưng 15 Phút',
    desc: 'Áp dụng sau một ngày đi học hoặc đi làm mệt',
    ownerSlot: 'USER_2',
    status: 'AVAILABLE',
    used: false,
  },
  {
    id: 'cp_4',
    icon: '🎬',
    title: 'Quyền Chọn Phim Tối Nay',
    desc: 'Không được phản đối bộ phim đã chọn',
    ownerSlot: 'USER_2',
    status: 'AVAILABLE',
    used: false,
  },
];

const DEFAULT_MOMO_FUND: MomoFundConfig = {
  enabled: true,
  holderPhone: '',
  holderName: 'Quỹ chung hai đứa',
  momoPaymentLink: '',
  qrBankBin: '971025',     // <-- THÊM DÒNG NÀY
  qrAccountName: '',       // <-- THÊM DÒNG NÀY
  quickAmounts: [50000, 100000, 200000, 500000],
  contributions: [],
};

const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  masterEnabled: true,
  enableAnniversary: true,
  enableBirthday: true,
  enableGoals: true,
  enableLocket: true,
  enableAiFunnyTone: true,
  soundAndVibration: true,
  quietHoursStart: '22:30',
  quietHoursEnd: '07:00',
  hideLockScreenContent: false,
};

const DEFAULT_SOCIAL_PREFS: SocialMessengerPrefs = {
  activeStatusOnline: true,
  readReceipts: true,
  typingIndicator: true,
  autoPlayVideos: true,
  hdMediaUpload: true,
  quickReactionEmoji: '❤️',
  heartBoxSkin: '❤️',
  heartAnimationStyle: 'FLOAT_UP',
  heartTapHaptics: true,
};

function mergeProfilePreservingData(
    base: PersonProfile,
    incoming?: Partial<PersonProfile> | null,
    fallback?: Partial<PersonProfile> | null,
): PersonProfile {
  let inc: Partial<PersonProfile> = incoming || {};
  let fb: Partial<PersonProfile> = fallback || {};

  if (parseTs(fb.updatedAt) > parseTs(inc.updatedAt)) {
    const tmp = inc;
    inc = fb;
    fb = tmp;
  }

  const incomingNick = inc.nickname?.trim();
  const baseNick = base.nickname?.trim();
  const fbNick = fb.nickname?.trim();
  const isGenericNick = (n?: string) =>
      !n || n === 'Bạn' || n === 'Người ấy' || n === 'Bạn Đời' || n === 'User';

  const finalNickname = !isGenericNick(incomingNick)
      ? incomingNick!
      : !isGenericNick(baseNick)
          ? baseNick!
          : !isGenericNick(fbNick)
              ? fbNick!
              : incomingNick || baseNick || fbNick || base.nickname;

  let bestAvatar: { uri: string; ts: number; at: string | null } | null = null;
  for (const p of [inc, base, fb]) {
    const uri = cleanAvatarUri(p?.avatarUri);
    if (!uri) continue;
    const ts = parseTs(p?.avatarUpdatedAt);
    if (!bestAvatar || ts > bestAvatar.ts) {
      bestAvatar = { uri, ts, at: p?.avatarUpdatedAt || null };
    }
  }

  return {
    ...base,
    ...fb,
    ...inc,
    nickname: finalNickname,
    birthDate: inc.birthDate || base.birthDate || fb.birthDate || null,
    avatarUri: bestAvatar ? bestAvatar.uri : null,
    avatarUpdatedAt: bestAvatar ? bestAvatar.at : null,
    moodEmoji: inc.moodEmoji || base.moodEmoji || fb.moodEmoji || '😊',
    customStatusText:
        inc.customStatusText || base.customStatusText || fb.customStatusText || 'Trực tuyến',
    lastActiveAt: inc.lastActiveAt || base.lastActiveAt || fb.lastActiveAt || 'Đang hoạt động',
    updatedAt: inc.updatedAt || fb.updatedAt || base.updatedAt || null,
  };
}

function safeFallbackForUser(
    candidate: Partial<PersonProfile> | null | undefined,
    expectedUserId: string | null | undefined,
    currentViewerUserId?: string | null,
): Partial<PersonProfile> | undefined {
  if (!candidate) return undefined;

  if (
      currentViewerUserId &&
      expectedUserId &&
      String(expectedUserId) !== String(currentViewerUserId) &&
      candidate.userId &&
      String(candidate.userId) === String(currentViewerUserId)
  ) {
    return undefined;
  }

  if (
      candidate.userId &&
      expectedUserId &&
      !isPlaceholderUid(candidate.userId) &&
      !isPlaceholderUid(expectedUserId) &&
      String(candidate.userId) !== String(expectedUserId)
  ) {
    return undefined;
  }
  return candidate;
}

function resolveProfilesForViewer(
    membersById: Record<string, PersonProfile>,
    currentUserId: string | null,
    fallbackMy?: PersonProfile,
    fallbackPartner?: PersonProfile,
): { myProfile: PersonProfile; partnerProfile: PersonProfile } {
  const allEntries = Object.entries(membersById || {});

  if (!currentUserId) {
    return {
      myProfile: mergeProfilePreservingData(DEFAULT_MY_PROFILE, fallbackMy),
      partnerProfile: mergeProfilePreservingData(DEFAULT_PARTNER_PROFILE, fallbackPartner),
    };
  }

  const myEntry = membersById[currentUserId];
  const validFallbackMy = safeFallbackForUser(fallbackMy, currentUserId, currentUserId);

  const resolvedMy: PersonProfile = {
    ...mergeProfilePreservingData(DEFAULT_MY_PROFILE, myEntry, validFallbackMy),
    userId: currentUserId,
  };

  const partnerEntries = allEntries.filter(
      ([uid, prof]) =>
          String(uid) !== String(currentUserId) &&
          (!prof?.userId || String(prof.userId) !== String(currentUserId)),
  );

  const realPartnerPair = partnerEntries.find(([uid]) => !isPlaceholderUid(uid));
  const primaryPartnerPair = realPartnerPair || partnerEntries[0];

  const resolvedPartnerId = primaryPartnerPair
      ? primaryPartnerPair[0]
      : fallbackPartner?.userId && String(fallbackPartner.userId) !== String(currentUserId)
          ? fallbackPartner.userId
          : null;

  const validFallbackPartner = safeFallbackForUser(
      fallbackPartner,
      resolvedPartnerId,
      currentUserId,
  );

  let aggregatedPartner: Partial<PersonProfile> = { ...(validFallbackPartner || {}) };
  for (const [, prof] of partnerEntries) {
    aggregatedPartner = mergeProfilePreservingData(
        DEFAULT_PARTNER_PROFILE,
        prof,
        aggregatedPartner,
    );
  }

  const resolvedPartner: PersonProfile = {
    ...mergeProfilePreservingData(
        DEFAULT_PARTNER_PROFILE,
        primaryPartnerPair ? primaryPartnerPair[1] : undefined,
        aggregatedPartner,
    ),
    userId: resolvedPartnerId,
  };

  return { myProfile: resolvedMy, partnerProfile: resolvedPartner };
}

function normalizeCouponsForRoom(
    rawCoupons: any[],
    myUserId: string | null,
    partnerUserId: string | null,
): LoveCouponItem[] {
  const list = Array.isArray(rawCoupons) ? rawCoupons : DEFAULT_COUPONS;
  const sortedUserIds = [myUserId, partnerUserId]
      .filter((id): id is string => Boolean(id && !isPlaceholderUid(id)))
      .map(String)
      .sort();
  const user1Id = sortedUserIds[0] || myUserId || null;
  const user2Id = sortedUserIds[1] || partnerUserId || null;

  return list.map((cp, index) => {
    const status: CouponApprovalStatus =
        cp.status === 'PENDING_APPROVAL' || cp.status === 'USED' || cp.status === 'AVAILABLE'
            ? cp.status
            : cp.used
                ? 'USED'
                : 'AVAILABLE';

    let ownerUserId = cp.ownerUserId || null;
    const slot: 'USER_1' | 'USER_2' =
        cp.ownerSlot || (index % 2 === 0 ? 'USER_1' : 'USER_2');

    if (!ownerUserId || isPlaceholderUid(ownerUserId)) {
      ownerUserId = slot === 'USER_1' ? user1Id : user2Id;
    }

    return {
      ...cp,
      icon: cp.icon || '🎟',
      ownerSlot: slot,
      ownerUserId,
      status,
      used: status === 'USED',
    };
  });
}

export const useSettingsStore = create<SettingsState>((set, get) => {
  const runSharedWrite = async (task: () => Promise<void>) => {
    pendingLocalWrites += 1;
    localWriteVersion += 1;
    try {
      await task();
    } finally {
      pendingLocalWrites = Math.max(0, pendingLocalWrites - 1);
    }
  };

  const persistSharedRoomState = async (syncServer = true) => {
    const s = get();
    const roomKey = getSharedRoomStorageKey(s.activeCoupleId, s.activeUserId);

    const cleanMembersById: Record<string, PersonProfile> = { ...s.membersById };
    if (s.activeUserId) {
      cleanMembersById[s.activeUserId] = {
        ...s.myProfile,
        userId: s.activeUserId,
      };
    }
    const partnerUid =
        s.activePartnerId && String(s.activePartnerId) !== String(s.activeUserId)
            ? s.activePartnerId
            : s.partnerProfile.userId && String(s.partnerProfile.userId) !== String(s.activeUserId)
                ? s.partnerProfile.userId
                : Object.keys(cleanMembersById).find((k) => String(k) !== String(s.activeUserId));
    if (partnerUid) {
      cleanMembersById[partnerUid] = {
        ...s.partnerProfile,
        userId: partnerUid,
      };
    }

    const localPayload = {
      coupleId: s.activeCoupleId,
      viewerUserId: s.activeUserId,
      membersById: cleanMembersById,
      profiles: cleanMembersById,
      myProfile: s.myProfile,
      partnerProfile: s.partnerProfile,
      counterStyle: s.counterStyle,
      countFromOne: s.countFromOne,
      enableHeroParticles: s.enableHeroParticles,
      heroWallpaperUri: s.heroWallpaperUri,
      heroWallpaperUpdatedAt: s.heroWallpaperUpdatedAt,
      socialPrefs: s.socialPrefs,
      loveCoupons: s.loveCoupons,
      streakDays: s.streakDays,
      heartTapTotal: s.heartTapTotal,
      lastMissYouSentAt: s.lastMissYouSentAt,
      momoFund: s.momoFund,
      updatedAt: new Date().toISOString(),
    };
    await storage.setItem(roomKey, JSON.stringify(localPayload));

    if (syncServer && s.activeCoupleId) {
      const serverMembers: Record<string, PersonProfile> = {};
      for (const [uid, prof] of Object.entries(cleanMembersById)) {
        if (!isPlaceholderUid(uid)) serverMembers[uid] = prof;
      }

      const {
        myProfile: _omitMy,
        partnerProfile: _omitPartner,
        ...serverSafePayload
      } = localPayload;

      try {
        await api.patch('/api/v1/couples/shared-settings', {
          coupleId: s.activeCoupleId,
          ...serverSafePayload,
          membersById: serverMembers,
          profiles: serverMembers,
          sharedSettings: {
            ...serverSafePayload,
            membersById: serverMembers,
            profiles: serverMembers,
          },
        });
        onSharedSettingsSynced?.({ updatedAt: localPayload.updatedAt });
      } catch (err: any) {
        console.warn(
            '[settings] Đồng bộ shared-settings thất bại:',
            err?.response?.status || err?.message || err,
        );
      }
    }
  };

  const persistPrivateUserState = async () => {
    const s = get();
    const userKey = getUserPrivateStorageKey(s.activeUserId);
    const privatePayload = {
      userId: s.activeUserId,
      appPinCode: s.appPinCode,
      themePreset: s.themePreset,
      colorMode: s.colorMode,
      heartTapHaptics: s.socialPrefs.heartTapHaptics,
      geminiApiKey: s.geminiApiKey,
      notificationPrefs: s.notificationPrefs,
      myPrivateNote: s.myPrivateNote,
    };
    await storage.setItem(userKey, JSON.stringify(privatePayload));
  };

  return {
    activeUserId: null,
    activeCoupleId: null,
    activePartnerId: null,
    membersById: {},
    themePreset: 'ROSE',
    colorMode: 'LIGHT',
    counterStyle: 'DAYS_ONLY',
    countFromOne: true,
    enableHeroParticles: true,
    systemReduceMotion: false,
    heroWallpaperUri: null,
    heroWallpaperUpdatedAt: null,
    appPinCode: null,
    isAppLocked: false,
    geminiApiKey: '',
    notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
    socialPrefs: { ...DEFAULT_SOCIAL_PREFS },
    myProfile: { ...DEFAULT_MY_PROFILE },
    partnerProfile: { ...DEFAULT_PARTNER_PROFILE },
    myPrivateNote: { ...DEFAULT_PRIVATE_NOTE },
    loveCoupons: DEFAULT_COUPONS,
    streakDays: 1,
    heartTapTotal: 0,
    lastMissYouSentAt: null,
    momoFund: { ...DEFAULT_MOMO_FUND },

    hydrateSettings: async (explicitUserId?: string | null, explicitCoupleId?: string | null) => {
      try {
        const reduceMotion = await AccessibilityInfo.isReduceMotionEnabled();
        const prevUserId = get().activeUserId;
        let targetUserId = explicitUserId !== undefined ? explicitUserId : prevUserId;
        let targetCoupleId =
            explicitCoupleId !== undefined ? explicitCoupleId : get().activeCoupleId;

        const needUserFallback = explicitUserId === undefined && !targetUserId;
        const needCoupleFallback = explicitCoupleId === undefined && !targetCoupleId;

        if (needUserFallback || needCoupleFallback) {
          const [savedUserRaw, savedCoupleId] = await Promise.all([
            storage.getItem('user_info'),
            storage.getItem('couple_id'),
          ]);
          const cleanSavedCoupleId =
              savedCoupleId && savedCoupleId !== 'paired_active' ? savedCoupleId : null;
          if (savedUserRaw) {
            const parsedUser = JSON.parse(savedUserRaw);
            if (needUserFallback) targetUserId = parsedUser?.id || null;
            if (needCoupleFallback) {
              const userCoupleId =
                  parsedUser?.coupleId && parsedUser.coupleId !== 'paired_active'
                      ? parsedUser.coupleId
                      : null;
              targetCoupleId = userCoupleId || cleanSavedCoupleId;
            }
          } else if (needCoupleFallback) {
            targetCoupleId = cleanSavedCoupleId;
          }
        }

        const roomKey = getSharedRoomStorageKey(targetCoupleId, targetUserId);
        const legacyV6RoomKey = getLegacyV6RoomStorageKey(targetCoupleId);
        const userKey = getUserPrivateStorageKey(targetUserId);

        const [rawRoom, rawLegacyV6Room, rawPrivate] = await Promise.all([
          storage.getItem(roomKey),
          storage.getItem(legacyV6RoomKey),
          storage.getItem(userKey),
        ]);

        const parsedRoom = rawRoom
            ? JSON.parse(rawRoom)
            : rawLegacyV6Room
                ? JSON.parse(rawLegacyV6Room)
                : {};

        const parsedPrivate = rawPrivate ? JSON.parse(rawPrivate) : {};

        const nextMembersById: Record<string, PersonProfile> = {};
        const rawMembers = parsedRoom.membersById || parsedRoom.profiles || {};
        for (const [uid, prof] of Object.entries(rawMembers)) {
          if (prof && typeof prof === 'object') {
            nextMembersById[uid] = {
              ...(prof as PersonProfile),
              userId: uid,
              avatarUri: cleanAvatarUri((prof as PersonProfile).avatarUri),
            };
          }
        }

        const isSameViewer =
            !parsedRoom.viewerUserId ||
            String(parsedRoom.viewerUserId) === String(targetUserId);

        const cachedMy =
            isSameViewer &&
            parsedRoom.myProfile &&
            (!parsedRoom.myProfile.userId ||
                String(parsedRoom.myProfile.userId) === String(targetUserId))
                ? parsedRoom.myProfile
                : undefined;

        const cachedPartner =
            isSameViewer &&
            parsedRoom.partnerProfile &&
            (!parsedRoom.partnerProfile.userId ||
                String(parsedRoom.partnerProfile.userId) !== String(targetUserId))
                ? parsedRoom.partnerProfile
                : undefined;

        if (targetUserId && cachedMy) {
          nextMembersById[targetUserId] = {
            ...mergeProfilePreservingData(
                DEFAULT_MY_PROFILE,
                nextMembersById[targetUserId],
                cachedMy,
            ),
            userId: targetUserId,
          };
        }

        if (cachedPartner) {
          const existingPartnerKey =
              cachedPartner.userId ||
              Object.keys(nextMembersById).find((k) => String(k) !== String(targetUserId)) ||
              `partner_in_${targetCoupleId || 'room'}`;

          if (String(existingPartnerKey) !== String(targetUserId)) {
            nextMembersById[existingPartnerKey] = {
              ...mergeProfilePreservingData(
                  DEFAULT_PARTNER_PROFILE,
                  nextMembersById[existingPartnerKey],
                  cachedPartner,
              ),
              userId: existingPartnerKey,
            };
          }
        }

        const { myProfile, partnerProfile } = resolveProfilesForViewer(
            nextMembersById,
            targetUserId || null,
            cachedMy,
            cachedPartner,
        );

        const normalizedCoupons = normalizeCouponsForRoom(
            parsedRoom.loveCoupons,
            targetUserId || null,
            partnerProfile.userId || null,
        );

        const hydratedPartnerId =
            partnerProfile.userId && !isPlaceholderUid(partnerProfile.userId)
                ? String(partnerProfile.userId)
                : get().activePartnerId;

        const isNewOrSwitchedUser = !prevUserId || String(prevUserId) !== String(targetUserId);

        set((state) => ({
          ...state,
          activeUserId: targetUserId || null,
          activeCoupleId: targetCoupleId || null,
          activePartnerId: hydratedPartnerId || null,
          membersById: nextMembersById,
          themePreset: parsedPrivate.themePreset || parsedRoom.themePreset || 'ROSE',
          colorMode: parsedPrivate.colorMode || parsedRoom.colorMode || 'LIGHT',
          counterStyle: parsedRoom.counterStyle || 'DAYS_ONLY',
          countFromOne: parsedRoom.countFromOne ?? true,
          enableHeroParticles: parsedRoom.enableHeroParticles ?? true,
          heroWallpaperUri: parsedRoom.heroWallpaperUri ?? null,
          heroWallpaperUpdatedAt: parsedRoom.heroWallpaperUpdatedAt ?? null,
          socialPrefs: {
            ...DEFAULT_SOCIAL_PREFS,
            ...(parsedRoom.socialPrefs || {}),
            heartTapHaptics:
                typeof parsedPrivate.heartTapHaptics === 'boolean'
                    ? parsedPrivate.heartTapHaptics
                    : parsedRoom.socialPrefs?.heartTapHaptics ?? DEFAULT_SOCIAL_PREFS.heartTapHaptics,
          },
          myProfile,
          partnerProfile,
          loveCoupons: normalizedCoupons,
          streakDays: parsedRoom.streakDays ?? 1,
          heartTapTotal: parsedRoom.heartTapTotal ?? 0,
          lastMissYouSentAt: parsedRoom.lastMissYouSentAt ?? null,
          momoFund: {
            ...DEFAULT_MOMO_FUND,
            ...(parsedRoom.momoFund || {}),
            quickAmounts: Array.isArray(parsedRoom.momoFund?.quickAmounts)
                ? parsedRoom.momoFund.quickAmounts
                : DEFAULT_MOMO_FUND.quickAmounts,
            contributions: Array.isArray(parsedRoom.momoFund?.contributions)
                ? parsedRoom.momoFund.contributions
                : [],
          },
          appPinCode: parsedPrivate.appPinCode ?? null,
          geminiApiKey: parsedPrivate.geminiApiKey || '',
          notificationPrefs: {
            ...DEFAULT_NOTIFICATION_PREFS,
            ...(parsedPrivate.notificationPrefs || {}),
          },
          myPrivateNote: {
            ...DEFAULT_PRIVATE_NOTE,
            ...(parsedPrivate.myPrivateNote || {}),
          },
          systemReduceMotion: Boolean(reduceMotion),
          // Chỉ khóa app khi mở mới hoặc đổi user, không tự khóa lại giữa chừng khi user đã mở khóa
          isAppLocked: isNewOrSwitchedUser
              ? Boolean(parsedPrivate.appPinCode)
              : Boolean(parsedPrivate.appPinCode) && state.isAppLocked,
        }));
      } catch {
        // Giữ mặc định nếu lỗi parse
      }
    },

    syncIdentityFromAuth: async ({
                                   userId,
                                   coupleId,
                                   myFullName,
                                   myAvatarUrl,
                                   partnerId,
                                   partnerName,
                                   partnerAvatarUrl,
                                   sharedRoomPayload,
                                 }) => {
      if (!userId) return;

      const currentState = get();
      const targetCoupleId: string | null =
          coupleId !== undefined ? coupleId : currentState.activeCoupleId;

      const isSwitchingUser =
          Boolean(currentState.activeUserId) && String(currentState.activeUserId) !== String(userId);

      if (
          currentState.activeUserId !== userId ||
          currentState.activeCoupleId !== targetCoupleId
      ) {
        await get().hydrateSettings(userId, targetCoupleId);
      }

      set((state) => {
        const mergedMembers: Record<string, PersonProfile> = {};
        for (const [k, v] of Object.entries(state.membersById)) {
          if (!isSwitchingUser || !isPlaceholderUid(k)) {
            mergedMembers[k] = v;
          }
        }

        const remoteMembers =
            sharedRoomPayload?.membersById || sharedRoomPayload?.profiles || {};

        for (const [uid, remoteProf] of Object.entries(remoteMembers)) {
          if (isPlaceholderUid(uid)) continue;

          if (remoteProf && typeof remoteProf === 'object') {
            const prevProf = mergedMembers[uid];
            const isMe = String(uid) === String(userId);
            const candidateFallback = isMe ? state.myProfile : state.partnerProfile;
            const validFallback = safeFallbackForUser(candidateFallback, uid, userId);

            mergedMembers[uid] = {
              ...mergeProfilePreservingData(
                  isMe ? DEFAULT_MY_PROFILE : DEFAULT_PARTNER_PROFILE,
                  remoteProf as Partial<PersonProfile>,
                  mergeProfilePreservingData(
                      isMe ? DEFAULT_MY_PROFILE : DEFAULT_PARTNER_PROFILE,
                      prevProf,
                      validFallback,
                  ),
              ),
              userId: uid,
            };
          }
        }

        const realPartnerKey = Object.keys(mergedMembers).find(
            (k) => String(k) !== String(userId) && !isPlaceholderUid(k),
        );
        const knownPartnerId =
            state.activePartnerId && String(state.activePartnerId) !== String(userId)
                ? state.activePartnerId
                : null;
        const finalPartnerKey =
            (partnerId && String(partnerId) !== String(userId) ? partnerId : null) ||
            knownPartnerId ||
            realPartnerKey ||
            `partner_in_${targetCoupleId || 'room'}`;

        let stashedPartnerData: Partial<PersonProfile> = {
          ...(safeFallbackForUser(state.partnerProfile, finalPartnerKey, userId) || {}),
        };
        Object.entries(mergedMembers).forEach(([k, prof]) => {
          if (String(k) !== String(userId)) {
            stashedPartnerData = mergeProfilePreservingData(
                DEFAULT_PARTNER_PROFILE,
                prof,
                stashedPartnerData,
            );
          }
        });

        Object.keys(mergedMembers).forEach((k) => {
          if (
              String(k) !== String(userId) &&
              String(k) !== String(finalPartnerKey) &&
              (isPlaceholderUid(k) || Boolean(partnerId))
          ) {
            delete mergedMembers[k];
          }
        });

        const validMyStateFallback = safeFallbackForUser(state.myProfile, userId, userId);
        const existingMe = mergeProfilePreservingData(
            DEFAULT_MY_PROFILE,
            mergedMembers[userId],
            validMyStateFallback,
        );
        const isGenericMyName =
            !existingMe.nickname ||
            existingMe.nickname === 'Bạn' ||
            existingMe.nickname === 'User';

        mergedMembers[userId] = {
          ...existingMe,
          userId,
          nickname:
              isGenericMyName && myFullName ? myFullName.trim() : existingMe.nickname || 'Bạn',
          avatarUri:
              cleanAvatarUri(existingMe.avatarUri) ||
              cleanAvatarUri(validMyStateFallback?.avatarUri) ||
              cleanAvatarUri(myAvatarUrl) ||
              null,
          birthDate: existingMe.birthDate || validMyStateFallback?.birthDate || null,
        };

        const existingPartner = mergeProfilePreservingData(
            DEFAULT_PARTNER_PROFILE,
            mergedMembers[finalPartnerKey],
            stashedPartnerData,
        );
        const isGenericPartnerName =
            !existingPartner.nickname ||
            existingPartner.nickname === 'Bạn Đời' ||
            existingPartner.nickname === 'Người ấy';

        const myFinalProfile = mergedMembers[userId];
        const trimmedPartnerName = partnerName ? partnerName.trim() : '';
        const cleanPartnerAvatarFromAuth = cleanAvatarUri(partnerAvatarUrl);

        const isClonedName =
            Boolean(trimmedPartnerName) &&
            existingPartner.nickname === myFinalProfile.nickname &&
            trimmedPartnerName !== myFinalProfile.nickname;

        const isClonedAvatar =
            Boolean(existingPartner.avatarUri) &&
            !existingPartner.avatarUpdatedAt &&
            existingPartner.avatarUri === myFinalProfile.avatarUri &&
            existingPartner.avatarUri !== cleanPartnerAvatarFromAuth;

        const isClonedBirth =
            Boolean(existingPartner.birthDate) &&
            existingPartner.birthDate === myFinalProfile.birthDate &&
            isClonedAvatar;

        mergedMembers[finalPartnerKey] = {
          ...existingPartner,
          userId: finalPartnerKey,
          nickname:
              (isGenericPartnerName || isClonedName) && trimmedPartnerName
                  ? trimmedPartnerName
                  : existingPartner.nickname || 'Người ấy',
          avatarUri: isClonedAvatar
              ? cleanPartnerAvatarFromAuth || null
              : cleanAvatarUri(existingPartner.avatarUri) ||
              cleanAvatarUri(stashedPartnerData.avatarUri) ||
              cleanPartnerAvatarFromAuth ||
              null,
          avatarUpdatedAt: isClonedAvatar ? null : existingPartner.avatarUpdatedAt || null,
          birthDate: isClonedBirth
              ? null
              : existingPartner.birthDate || stashedPartnerData.birthDate || null,
        };

        const { myProfile, partnerProfile } = resolveProfilesForViewer(
            mergedMembers,
            userId,
            mergedMembers[userId],
            mergedMembers[finalPartnerKey],
        );

        const nextCoupons = normalizeCouponsForRoom(
            sharedRoomPayload?.loveCoupons || state.loveCoupons,
            userId,
            finalPartnerKey,
        );

        // Xử lý ảnh nền chung: tôn trọng cả việc đặt ảnh mới lẫn xóa ảnh (null) theo timestamp mới nhất
        let nextHeroWallpaperUri = state.heroWallpaperUri;
        let nextHeroWallpaperUpdatedAt = state.heroWallpaperUpdatedAt;
        if (sharedRoomPayload && 'heroWallpaperUri' in sharedRoomPayload) {
          const remoteWp = sharedRoomPayload.heroWallpaperUri;
          const remoteWpTs = parseTs(sharedRoomPayload.heroWallpaperUpdatedAt);
          const localWpTs = parseTs(state.heroWallpaperUpdatedAt);

          if (remoteWp === null) {
            if (remoteWpTs >= localWpTs) {
              nextHeroWallpaperUri = null;
              nextHeroWallpaperUpdatedAt =
                  sharedRoomPayload.heroWallpaperUpdatedAt || state.heroWallpaperUpdatedAt;
            }
          } else if (isSyncableMediaUri(remoteWp)) {
            if (remoteWpTs >= localWpTs || !state.heroWallpaperUri) {
              nextHeroWallpaperUri = remoteWp;
              nextHeroWallpaperUpdatedAt =
                  sharedRoomPayload.heroWallpaperUpdatedAt || state.heroWallpaperUpdatedAt;
            }
          }
        }

        // Gộp biểu tượng tương tác chung từ server, giữ lại cài đặt rung cục bộ của từng máy
        const remoteSocial = sharedRoomPayload?.socialPrefs;
        const nextSocialPrefs: SocialMessengerPrefs = remoteSocial
            ? {
              ...state.socialPrefs,
              heartBoxSkin: remoteSocial.heartBoxSkin || state.socialPrefs.heartBoxSkin,
              heartAnimationStyle:
                  remoteSocial.heartAnimationStyle || state.socialPrefs.heartAnimationStyle,
              quickReactionEmoji:
                  remoteSocial.quickReactionEmoji || state.socialPrefs.quickReactionEmoji,
            }
            : state.socialPrefs;

        const remoteMomo = sharedRoomPayload?.momoFund;
        const nextMomoFund: MomoFundConfig = remoteMomo
            ? {
              ...DEFAULT_MOMO_FUND,
              ...state.momoFund,
              ...remoteMomo,
              quickAmounts: Array.isArray(remoteMomo.quickAmounts)
                  ? remoteMomo.quickAmounts
                  : state.momoFund.quickAmounts,
              contributions: Array.isArray(remoteMomo.contributions)
                  ? remoteMomo.contributions
                  : state.momoFund.contributions,
              // Giữ ảnh QR mới hơn, tránh bản cũ trên cloud ghi đè ảnh vừa tải
              ...((state.momoFund.qrImageUpdatedAt || '') > (remoteMomo.qrImageUpdatedAt || '')
                  ? {
                    qrImageUri: state.momoFund.qrImageUri,
                    qrImageUpdatedAt: state.momoFund.qrImageUpdatedAt,
                  }
                  : {}),
            }
            : state.momoFund;

        return {
          activeUserId: userId,
          activeCoupleId: targetCoupleId,
          activePartnerId: isPlaceholderUid(finalPartnerKey) ? null : String(finalPartnerKey),
          membersById: mergedMembers,
          heroWallpaperUri: nextHeroWallpaperUri,
          heroWallpaperUpdatedAt: nextHeroWallpaperUpdatedAt,
          counterStyle: sharedRoomPayload?.counterStyle || state.counterStyle,
          countFromOne:
              typeof sharedRoomPayload?.countFromOne === 'boolean'
                  ? sharedRoomPayload.countFromOne
                  : state.countFromOne,
          enableHeroParticles:
              typeof sharedRoomPayload?.enableHeroParticles === 'boolean'
                  ? sharedRoomPayload.enableHeroParticles
                  : state.enableHeroParticles,
          socialPrefs: nextSocialPrefs,
          momoFund: nextMomoFund,
          streakDays: sharedRoomPayload?.streakDays ?? state.streakDays,
          heartTapTotal: Math.max(
              Number(state.heartTapTotal) || 0,
              Number(sharedRoomPayload?.heartTapTotal) || 0,
          ),
          myProfile,
          partnerProfile,
          loveCoupons: nextCoupons,
        };
      });

      await persistSharedRoomState(false);
    },

    pullSharedRoomSettingsFromServer: async () => {
      const { activeCoupleId, activeUserId, activePartnerId } = get();
      if (!activeCoupleId || !activeUserId || pendingLocalWrites > 0) return;

      const versionAtStart = localWriteVersion;
      try {
        const res = await api.get('/api/v1/couples/shared-settings', {
          params: { coupleId: activeCoupleId },
        });

        // Nếu trong lúc gọi GET người dùng vừa bấm đổi cài đặt, bỏ qua gói dữ liệu cũ này
        if (pendingLocalWrites > 0 || localWriteVersion !== versionAtStart) return;

        const remote = res.data?.sharedSettings || res.data?.settings || res.data;
        if (remote && typeof remote === 'object') {
          await get().syncIdentityFromAuth({
            userId: activeUserId,
            coupleId: activeCoupleId,
            partnerId: activePartnerId,
            sharedRoomPayload: sanitizeRemoteRoomPayload(remote),
          });
        }
      } catch {
        // Không ghi đè state cục bộ khi rớt mạng
      }
    },

    resetMemoryOnLogout: () => {
      localWriteVersion += 1;
      set({
        activeUserId: null,
        activeCoupleId: null,
        activePartnerId: null,
        membersById: {},
        themePreset: 'ROSE',
        colorMode: 'LIGHT',
        counterStyle: 'DAYS_ONLY',
        countFromOne: true,
        enableHeroParticles: true,
        heroWallpaperUri: null,
        heroWallpaperUpdatedAt: null,
        appPinCode: null,
        geminiApiKey: '',
        notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
        socialPrefs: { ...DEFAULT_SOCIAL_PREFS },
        myProfile: { ...DEFAULT_MY_PROFILE },
        partnerProfile: { ...DEFAULT_PARTNER_PROFILE },
        myPrivateNote: { ...DEFAULT_PRIVATE_NOTE },
        loveCoupons: normalizeCouponsForRoom([], null, null),
        streakDays: 1,
        heartTapTotal: 0,
        lastMissYouSentAt: null,
        momoFund: {
          ...DEFAULT_MOMO_FUND,
          quickAmounts: [...DEFAULT_MOMO_FUND.quickAmounts],
          contributions: [],
        },
        isAppLocked: false,
      });
    },

    setGeminiApiKey: async (key: string) => {
      set({ geminiApiKey: key.trim() });
      await persistPrivateUserState();
    },

    updateAppearance: async (patch) => {
      const hasWallpaperPatch = 'heroWallpaperUri' in patch;
      const patchKeys = Object.keys(patch);
      const localOnlyKeys = new Set(['colorMode', 'themePreset']);
      const onlyPrivateAppearance =
          patchKeys.length > 0 && patchKeys.every((k) => localOnlyKeys.has(k));

      if (onlyPrivateAppearance) {
        set((state) => ({ ...state, ...patch }));
        await persistPrivateUserState();
        return;
      }

      await runSharedWrite(async () => {
        const nowIso = new Date().toISOString();
        set((state) => ({
          ...state,
          ...patch,
          ...(hasWallpaperPatch ? { heroWallpaperUpdatedAt: nowIso } : {}),
        }));

        if ('colorMode' in patch || 'themePreset' in patch) {
          await persistPrivateUserState();
        }

        const pickedWallpaper = patch.heroWallpaperUri;
        if (pickedWallpaper && !isCloudHttpUrl(pickedWallpaper)) {
          await persistSharedRoomState(false);
          try {
            const cloudUrl = await uploadHeroWallpaperToCloud(pickedWallpaper);
            if (cloudUrl && get().heroWallpaperUri === pickedWallpaper) {
              set({ heroWallpaperUri: cloudUrl });
            }
          } catch {
            // Mất mạng: giữ Base64 cục bộ để đồng bộ sau
          }
        }

        await persistSharedRoomState(true);
      });
    },

    updateNotificationPrefs: async (patch) => {
      set((state) => ({
        notificationPrefs: { ...state.notificationPrefs, ...patch },
      }));
      await persistPrivateUserState();
    },

    updateSocialPrefs: async (patch) => {
      const onlyDeviceLocal = Object.keys(patch).every(
          (k) => k === 'heartTapHaptics' || k === 'hdMediaUpload' || k === 'autoPlayVideos',
      );

      if (onlyDeviceLocal) {
        set((state) => ({
          socialPrefs: { ...state.socialPrefs, ...patch },
        }));
        await persistPrivateUserState();
        await persistSharedRoomState(false);
        return;
      }

      await runSharedWrite(async () => {
        set((state) => ({
          socialPrefs: { ...state.socialPrefs, ...patch },
        }));
        if ('heartTapHaptics' in patch) {
          await persistPrivateUserState();
        }
        await persistSharedRoomState(true);
      });
    },

    updateProfiles: async (myPatch, partnerPatch) => {
      await runSharedWrite(async () => {
        let resolvedPartnerUid = '';

        const avatarChanged = (before: PersonProfile, patch?: Partial<PersonProfile>): boolean => {
          if (!patch || patch.avatarUri === undefined) return false;
          const cleaned = cleanAvatarUri(patch.avatarUri);
          return Boolean(cleaned) && cleaned !== cleanAvatarUri(before.avatarUri);
        };

        const resolveNextAvatar = (
            before: PersonProfile,
            patch?: Partial<PersonProfile>,
        ): string | null => {
          const cleaned =
              patch && patch.avatarUri !== undefined ? cleanAvatarUri(patch.avatarUri) : null;
          return cleaned || cleanAvatarUri(before.avatarUri);
        };

        const hasProfileChange = (
            before: PersonProfile,
            patch?: Partial<PersonProfile>,
        ): boolean => {
          if (!patch) return false;
          return (
              (patch.nickname !== undefined && patch.nickname !== before.nickname) ||
              (patch.birthDate !== undefined &&
                  (patch.birthDate || null) !== (before.birthDate || null)) ||
              (patch.moodEmoji !== undefined && patch.moodEmoji !== before.moodEmoji) ||
              (patch.customStatusText !== undefined &&
                  patch.customStatusText !== before.customStatusText) ||
              avatarChanged(before, patch)
          );
        };

        set((state) => {
          const myUid = state.activeUserId || 'local_me';

          const partnerKeyFromMembers = Object.keys(state.membersById).find(
              (k) => String(k) !== String(myUid) && !isPlaceholderUid(k),
          );
          const existingPartnerUid =
              (state.activePartnerId && String(state.activePartnerId) !== String(myUid)
                  ? state.activePartnerId
                  : null) ||
              (state.partnerProfile.userId &&
              String(state.partnerProfile.userId) !== String(myUid) &&
              !isPlaceholderUid(state.partnerProfile.userId)
                  ? state.partnerProfile.userId
                  : null) ||
              partnerKeyFromMembers ||
              (state.partnerProfile.userId && String(state.partnerProfile.userId) !== String(myUid)
                  ? state.partnerProfile.userId
                  : null) ||
              Object.keys(state.membersById).find((k) => String(k) !== String(myUid)) ||
              `partner_in_${state.activeCoupleId || 'room'}`;

          resolvedPartnerUid = existingPartnerUid;

          const baseMy = state.membersById[myUid] || state.myProfile;
          const basePartner = state.membersById[existingPartnerUid] || state.partnerProfile;

          const nowIso = new Date().toISOString();

          const myChanged = hasProfileChange(state.myProfile, myPatch);
          const partnerChanged = hasProfileChange(state.partnerProfile, partnerPatch);
          const myAvatarChanged = avatarChanged(state.myProfile, myPatch);
          const partnerAvatarChanged = avatarChanged(state.partnerProfile, partnerPatch);

          const updatedMy: PersonProfile = myPatch
              ? {
                ...baseMy,
                ...state.myProfile,
                ...myPatch,
                avatarUri: resolveNextAvatar(state.myProfile, myPatch),
                avatarUpdatedAt: myAvatarChanged
                    ? nowIso
                    : state.myProfile.avatarUpdatedAt || null,
                userId: myUid,
                updatedAt: myChanged ? nowIso : state.myProfile.updatedAt || null,
              }
              : {
                ...baseMy,
                ...state.myProfile,
                avatarUri: cleanAvatarUri(state.myProfile.avatarUri),
                userId: myUid,
              };

          const updatedPartner: PersonProfile = partnerPatch
              ? {
                ...basePartner,
                ...state.partnerProfile,
                ...partnerPatch,
                avatarUri: resolveNextAvatar(state.partnerProfile, partnerPatch),
                avatarUpdatedAt: partnerAvatarChanged
                    ? nowIso
                    : state.partnerProfile.avatarUpdatedAt || null,
                userId: existingPartnerUid,
                updatedAt: partnerChanged ? nowIso : state.partnerProfile.updatedAt || null,
              }
              : {
                ...basePartner,
                ...state.partnerProfile,
                avatarUri: cleanAvatarUri(state.partnerProfile.avatarUri),
                userId: existingPartnerUid,
              };

          const nextMembersById: Record<string, PersonProfile> = {
            ...state.membersById,
            [myUid]: updatedMy,
            [existingPartnerUid]: updatedPartner,
          };

          Object.keys(nextMembersById).forEach((k) => {
            if (
                String(k) !== String(myUid) &&
                String(k) !== String(existingPartnerUid) &&
                isPlaceholderUid(k)
            ) {
              delete nextMembersById[k];
            }
          });

          return {
            membersById: nextMembersById,
            myProfile: updatedMy,
            partnerProfile: updatedPartner,
          };
        });

        await persistSharedRoomState(false);

        const pickedMyAvatar = cleanAvatarUri(myPatch?.avatarUri);
        if (pickedMyAvatar && !isCloudHttpUrl(pickedMyAvatar)) {
          const cloudUrl = await uploadAvatarDirectlyToCloud(pickedMyAvatar);
          if (cloudUrl && get().myProfile.avatarUri === pickedMyAvatar) {
            set((state) => {
              const myUid = state.activeUserId || 'local_me';
              const nextMy: PersonProfile = {
                ...state.myProfile,
                avatarUri: cloudUrl,
                userId: myUid,
              };
              return {
                myProfile: nextMy,
                membersById: {
                  ...state.membersById,
                  [myUid]: {
                    ...(state.membersById[myUid] || nextMy),
                    avatarUri: cloudUrl,
                    userId: myUid,
                  },
                },
              };
            });
          }
        }

        const pickedPartnerAvatar = cleanAvatarUri(partnerPatch?.avatarUri);
        if (pickedPartnerAvatar && !isCloudHttpUrl(pickedPartnerAvatar)) {
          const cloudPartnerUrl = await uploadAvatarDirectlyToCloud(pickedPartnerAvatar);
          if (cloudPartnerUrl && get().partnerProfile.avatarUri === pickedPartnerAvatar) {
            set((state) => {
              const pUid =
                  resolvedPartnerUid ||
                  state.partnerProfile.userId ||
                  `partner_in_${state.activeCoupleId || 'room'}`;
              const nextPartner: PersonProfile = {
                ...state.partnerProfile,
                avatarUri: cloudPartnerUrl,
                userId: pUid,
              };
              return {
                partnerProfile: nextPartner,
                membersById: {
                  ...state.membersById,
                  [pUid]: {
                    ...(state.membersById[pUid] || nextPartner),
                    avatarUri: cloudPartnerUrl,
                    userId: pUid,
                  },
                },
              };
            });
          }
        }

        await persistSharedRoomState(true);
      });
    },

    updateMyPrivateNote: async (patch) => {
      set((state) => ({
        myPrivateNote: {
          ...state.myPrivateNote,
          ...patch,
          updatedAt: new Date().toISOString(),
        },
      }));
      await persistPrivateUserState();
    },

    addLoveCoupon: async (title, desc, icon = '🎟', targetOwner = 'ME') => {
      await runSharedWrite(async () => {
        const s = get();
        const myUid = s.activeUserId || 'user_1';
        const partnerUid =
            s.activePartnerId ||
            s.partnerProfile.userId ||
            Object.keys(s.membersById).find((k) => String(k) !== String(myUid)) ||
            'user_2';

        const assignedOwnerId = targetOwner === 'PARTNER' ? partnerUid : myUid;

        const newCoupon: LoveCouponItem = {
          id: `cp_${Date.now()}`,
          title: title.trim(),
          desc: desc.trim(),
          icon,
          ownerUserId: assignedOwnerId,
          createdByUserId: myUid,
          status: 'AVAILABLE',
          used: false,
        };
        set((state) => ({ loveCoupons: [newCoupon, ...state.loveCoupons] }));
        await persistSharedRoomState(true);
      });
    },

    updateLoveCoupon: async (id, title, desc, icon = '🎟', targetOwner) => {
      await runSharedWrite(async () => {
        const s = get();
        const myUid = s.activeUserId || 'user_1';
        const partnerUid =
            s.activePartnerId ||
            s.partnerProfile.userId ||
            Object.keys(s.membersById).find((k) => String(k) !== String(myUid)) ||
            'user_2';

        set((state) => ({
          loveCoupons: state.loveCoupons.map((cp) => {
            if (cp.id !== id) return cp;
            const nextOwnerId =
                targetOwner === 'PARTNER'
                    ? partnerUid
                    : targetOwner === 'ME'
                        ? myUid
                        : cp.ownerUserId;
            return {
              ...cp,
              title: title.trim(),
              desc: desc.trim(),
              icon,
              ownerUserId: nextOwnerId,
            };
          }),
        }));
        await persistSharedRoomState(true);
      });
    },

    requestUseLoveCoupon: async (id) => {
      const s = get();
      const currentUid = s.activeUserId || 'local_me';
      const target = s.loveCoupons.find((c) => c.id === id);
      if (!target) return { ok: false, reason: 'Không tìm thấy phiếu hẹn.' };

      if (target.ownerUserId && String(target.ownerUserId) !== String(currentUid)) {
        return {
          ok: false,
          reason: `Phiếu này thuộc phần của ${s.partnerProfile.nickname}, chỉ ${s.partnerProfile.nickname} mới có thể bấm yêu cầu sử dụng.`,
        };
      }

      await runSharedWrite(async () => {
        set((state) => ({
          loveCoupons: state.loveCoupons.map((cp) =>
              cp.id === id
                  ? {
                    ...cp,
                    status: 'PENDING_APPROVAL',
                    used: false,
                    requestedByUserId: currentUid,
                    requestedAt: new Date().toISOString(),
                  }
                  : cp,
          ),
        }));
        await persistSharedRoomState(true);
      });
      return { ok: true };
    },

    respondLoveCouponRequest: async (id, approve) => {
      const s = get();
      const currentUid = s.activeUserId || 'local_me';
      const target = s.loveCoupons.find((c) => c.id === id);
      if (!target) return { ok: false, reason: 'Không tìm thấy phiếu hẹn.' };

      if (
          target.requestedByUserId &&
          String(target.requestedByUserId) === String(currentUid) &&
          approve
      ) {
        return {
          ok: false,
          reason: `Bạn là người gửi yêu cầu dùng phiếu này. Hãy chờ ${s.partnerProfile.nickname} bấm "Cho phép" nhé!`,
        };
      }

      await runSharedWrite(async () => {
        set((state) => ({
          loveCoupons: state.loveCoupons.map((cp) => {
            if (cp.id !== id) return cp;
            if (approve) {
              return {
                ...cp,
                status: 'USED',
                used: true,
                approvedByUserId: currentUid,
                approvedAt: new Date().toISOString(),
              };
            }
            return {
              ...cp,
              status: 'AVAILABLE',
              used: false,
              requestedByUserId: null,
              requestedAt: null,
            };
          }),
        }));
        await persistSharedRoomState(true);
      });
      return { ok: true };
    },

    toggleLoveCouponUsed: async (id) => {
      await runSharedWrite(async () => {
        set((state) => ({
          loveCoupons: state.loveCoupons.map((cp) => {
            if (cp.id !== id) return cp;
            return {
              ...cp,
              status: 'AVAILABLE',
              used: false,
              requestedByUserId: null,
              requestedAt: null,
              approvedByUserId: null,
              approvedAt: null,
            };
          }),
        }));
        await persistSharedRoomState(true);
      });
    },

    deleteLoveCoupon: async (id) => {
      await runSharedWrite(async () => {
        set((state) => ({
          loveCoupons: state.loveCoupons.filter((cp) => cp.id !== id),
        }));
        await persistSharedRoomState(true);
      });
    },

    incrementHeartTap: async (count = 1) => {
      await runSharedWrite(async () => {
        set((state) => ({ heartTapTotal: state.heartTapTotal + count }));
        await persistSharedRoomState(true);
      });
    },

    setPinCode: async (pin) => {
      set({ appPinCode: pin, isAppLocked: false });
      await persistPrivateUserState();
    },

    unlockAppWithPin: (inputPin) => {
      const currentPin = get().appPinCode;
      if (!currentPin || inputPin === currentPin) {
        set({ isAppLocked: false });
        return true;
      }
      return false;
    },

    lockAppNow: () => {
      if (get().appPinCode) {
        set({ isAppLocked: true });
      }
    },

    recordInteractionStreak: async () => {
      await runSharedWrite(async () => {
        const todayIso = new Date().toISOString().split('T')[0];
        const lastIso = get().lastMissYouSentAt?.split('T')[0];
        if (lastIso !== todayIso) {
          set((state) => ({
            streakDays: state.streakDays + 1,
            lastMissYouSentAt: new Date().toISOString(),
          }));
        } else {
          set({ lastMissYouSentAt: new Date().toISOString() });
        }
        await persistSharedRoomState(true);
      });
    },

    updateMomoFund: async (patch) => {
      await runSharedWrite(async () => {
        set((state) => ({
          momoFund: { ...state.momoFund, ...patch },
        }));
        await persistSharedRoomState(true);
      });
    },

    setMomoQrImage: async (localUri) => {
      // Upload lỗi sẽ ném ra ngoài để màn hình báo cho người dùng, không lưu Base64 lên DB
      const remoteUrl = await uploadHeroWallpaperToCloud(localUri, 'HERO_WALLPAPER');
      await get().updateMomoFund({
        qrImageUri: remoteUrl,
        qrImageUpdatedAt: new Date().toISOString(),
        enabled: true,
      });
    },

    recordMomoContribution: async (contributorName, amount, goalTitle) => {
      await runSharedWrite(async () => {
        const newLog: MomoContributionLog = {
          id: `momo_${Date.now()}`,
          contributorId: get().activeUserId || undefined,
          contributorName,
          amount,
          goalTitle,
          createdAt: new Date().toISOString().split('T')[0],
        };
        set((state) => ({
          momoFund: {
            ...state.momoFund,
            contributions: [newLog, ...(state.momoFund.contributions || []).slice(0, 19)],
          },
        }));
        await persistSharedRoomState(true);
      });
    },
  };
});