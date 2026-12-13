// src/screens/HomeScreen.tsx
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useRealtimeLocket } from '../hooks/useRealtimeLocket';
import { RedesignedAlbumSection } from '../components/home/RedesignedAlbumSection';
import { DatePlanTicketCard } from '../components/home/DatePlanTicketCard';
import { useRealtimeDailyQA } from '../hooks/useRealtimeDailyQA';
import { DailyQASection } from '../components/home/DailyQASection';
import { LocketSnapCard, LocketCommentItem } from '../components/home/LocketSnapCard';
import { LocketCommentSheet } from '../components/home/LocketCommentSheet';
import { useProfiles } from '../store/useAliasStore';
import {
    buildDynamicMomoQrUrl,
    decodeQrImageOnWeb,
    ParsedQrRecipient,
} from '../utils/momoVietQr';
import { pickImageAsBase64 } from '../utils/imageUtils';
import {
    View,
    Text,
    StyleSheet,
    StatusBar,
    ScrollView,
    Pressable,
    TextInput,
    Modal,
    Platform,
    RefreshControl,
    Alert,
    Image,
    ActivityIndicator,
    NativeSyntheticEvent,
    NativeScrollEvent,
    Animated,
    LayoutChangeEvent,
    useColorScheme,
    useWindowDimensions,
    Linking,
    AppState,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image as ExpoImage } from 'expo-image';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library/legacy';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { storage } from '../services/storage';
import {
    flushPendingCloudMediaQueue,
    fetchCloudWorkspaceMedia,
} from '../services/cloudMediaService';
import { useAuthStore } from '../store/useAuthStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { getThemeColors, METRICS } from '../constants/theme';
import { LocketCameraCard, LocketStampItem } from '../components/home/LocketCameraCard';
import { LocketReactionSheet } from '../components/home/LocketReactionSheet';
import {
    LocketReactionObject,
    LocketSnapView,
    parseReactionEntry,
} from '../components/home/locketReactions';
import {
    useCoupleWorkspace,
    ImportantEvent,
    CoupleGoalItem,
    CoupleMediaItem,
    computeDaysUntilNextOccurrence,
    parseMomoTransactionText,
} from '../hooks/useCoupleWorkspace';
import { CoupleHeroCard } from '../components/home/CoupleHeroCard';
import {
    ProfileModal,
    SettingsModal,
    EventAndGoalFormModal,
} from '../components/home/ModalsAndSheets';

type DashboardSection = 'EVENTS' | 'GOALS' | 'DAILY_QA' | 'MEDIA';

export type AlbumMediaWithCategory = CoupleMediaItem & {
    albumCategory?: string;
};

const CONTENT_MAX_WIDTH = 680;

const toLocalIsoDate = (date: Date) => {
    const safe = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
    return `${safe.getFullYear()}-${String(safe.getMonth() + 1).padStart(2, '0')}-${String(
        safe.getDate(),
    ).padStart(2, '0')}`;
};

const normalizeIsoDate = (value?: string | null): string | null => {
    if (!value || typeof value !== 'string') return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
};

const isValidDate = (d: unknown): d is Date =>
    d instanceof Date && !Number.isNaN(d.getTime());

const getAnniversaryCacheKey = (coupleId?: string | null, userId?: string | null) =>
    `lovevault_anniversary_override_v2_${coupleId || userId || 'guest'}`;

const ALBUM_CATEGORIES_STORAGE_KEY = (coupleId?: string | null, userId?: string | null) =>
    `lovevault_album_categories_v1_${coupleId || userId || 'guest'}`;

const ALBUM_ITEM_CATEGORY_MAP_KEY = (coupleId?: string | null, userId?: string | null) =>
    `lovevault_album_item_cat_map_v1_${coupleId || userId || 'guest'}`;

const sanitizeCloudReactions = (raw: unknown): LocketReactionObject[] => {
    if (!Array.isArray(raw)) return [];
    const out: LocketReactionObject[] = [];
    for (const r of raw) {
        const parsed = parseReactionEntry(r);
        if (parsed) out.push(parsed);
    }
    return out;
};

const COUPLE_LOCKET_STAMPS: LocketStampItem[] = [
    { id: '1', icon: '💕', label: 'Đang nhớ đằng ấy' },
    { id: '2', icon: '🍕', label: 'Báo cáo bữa ăn' },
    { id: '3', icon: '👀', label: 'Góc nhìn hiện tại' },
    { id: '4', icon: '🧋', label: 'Thèm trà sữa' },
    { id: '5', icon: '💻', label: 'Đang làm việc' },
    { id: '6', icon: '😴', label: 'Chuẩn bị đi ngủ' },
];

const PAGE_LABELS = ['Locket', 'Không gian'] as const;
const PAGE_SWITCH_PADDING = 3;

const EMPTY_LIST: never[] = [];

const isIosStandalonePwa = () =>
    typeof window !== 'undefined' &&
    Boolean((window.navigator as any).standalone);

const fetchMediaAsFile = async (mediaItem: CoupleMediaItem): Promise<File> => {
    const url = mediaItem.remoteUrl || mediaItem.uri;
    const isVideo = mediaItem.mediaType === 'VIDEO';
    const ext = isVideo ? 'mp4' : 'jpg';
    const fallbackMime = isVideo ? 'video/mp4' : 'image/jpeg';

    const res = await fetch(url, url.startsWith('http') ? { mode: 'cors' } : undefined);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const mime =
        blob.type && blob.type !== 'application/octet-stream' ? blob.type : fallbackMime;

    return new File([blob], `lovevault_${Date.now()}.${ext}`, { type: mime });
};

const downloadMediaOnWeb = async (
    mediaItem: CoupleMediaItem,
    prefetchedFile?: File | null,
): Promise<'DONE' | 'TAP_AGAIN' | 'FAILED'> => {
    const url = mediaItem.remoteUrl || mediaItem.uri;
    const nav = navigator as any;

    try {
        const file = prefetchedFile || (await fetchMediaAsFile(mediaItem));

        if (nav.canShare?.({ files: [file] })) {
            try {
                await nav.share({ files: [file] });
                return 'DONE';
            } catch (shareErr: any) {
                if (shareErr?.name === 'AbortError') return 'DONE';
                if (shareErr?.name === 'NotAllowedError') {
                    return 'TAP_AGAIN';
                }
                console.warn('[album] share thất bại, chuyển sang tải link:', shareErr);
            }
        }

        if (!isIosStandalonePwa()) {
            const objectUrl = URL.createObjectURL(file);
            const link = document.createElement('a');
            link.href = objectUrl;
            link.download = file.name;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
            return 'DONE';
        }

        return 'FAILED';
    } catch (error) {
        console.warn('[album] tải trực tiếp thất bại (thường do CORS):', error);
        if (!isIosStandalonePwa()) {
            window.open(url, '_blank', 'noopener');
            return 'DONE';
        }
        return 'FAILED';
    }
};

const handleDownloadMedia = async (mediaItem: CoupleMediaItem) => {
    if (Platform.OS === 'web') {
        await downloadMediaOnWeb(mediaItem);
        return;
    }
    try {
        const { status } = await MediaLibrary.requestPermissionsAsync(true);
        if (status !== 'granted') {
            Alert.alert(
                'Quyền truy cập bị từ chối',
                'Vui lòng cấp quyền truy cập Thư viện ảnh trong Cài đặt hệ thống để lưu tệp.',
            );
            return;
        }

        let targetUri = mediaItem.remoteUrl || mediaItem.uri;

        if (targetUri.startsWith('http://') || targetUri.startsWith('https://')) {
            const ext = mediaItem.mediaType === 'VIDEO' ? 'mp4' : 'jpg';
            const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
            const fileUri = `${baseDir}lovevault_media_${Date.now()}.${ext}`;
            const downloadRes = await FileSystem.downloadAsync(targetUri, fileUri);
            targetUri = downloadRes.uri;
        }

        await MediaLibrary.createAssetAsync(targetUri);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert('Thành công', 'Đã lưu ảnh/video vào bộ sưu tập của bạn!');
    } catch (error: any) {
        console.error('Lỗi khi tải về:', error);
        Alert.alert('Không thể lưu tệp', 'Có lỗi xảy ra khi lưu tệp về thiết bị. Hãy thử lại.');
    }
};

// Ảnh QR: trên web dùng thẻ <img> thật để có thể nhấn giữ -> "Lưu hình ảnh"
const QrImage = ({ uri, width, height }: { uri: string; width: number; height: number }) => {
    const style = { width, height, borderRadius: 12, backgroundColor: '#FFFFFF' };
    return Platform.OS === 'web' ? (
        React.createElement('img', { src: uri, alt: 'Mã QR', style: { ...style, objectFit: 'contain' } })
    ) : (
        <Image source={{ uri }} style={style} resizeMode="contain" />
    );
};

const saveQrImage = async (uri: string) => {
    if (Platform.OS !== 'web') {
        await handleDownloadMedia({ uri, mediaType: 'IMAGE' } as CoupleMediaItem);
        return;
    }
    try {
        // Lấy ảnh qua chính domain của web (rewrite trong vercel.json) để không bị chặn CORS
        const res = await fetch(uri.replace('https://img.vietqr.io/', '/vietqr-img/'));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        if (!blob.type.startsWith('image/')) throw new Error(`Không phải ảnh: ${blob.type}`);
        const file = new File([blob], `lovevault_qr_${Date.now()}.png`, { type: blob.type });
        const nav = navigator as any;
        // Điện thoại: mở bảng chia sẻ; chia sẻ lỗi thì chuyển sang tải xuống
        if (nav.canShare?.({ files: [file] })) {
            try {
                await nav.share({ files: [file] });
                return;
            } catch (shareError: any) {
                if (shareError?.name === 'AbortError') return; // người dùng tự đóng
                console.warn('[qr] share thất bại:', shareError);
            }
        }
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = file.name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
    } catch (error: any) {
        console.warn('[qr] tải ảnh thất bại:', error);
        window.alert('Trình duyệt không cho tải trực tiếp. Hãy nhấn giữ vào mã QR rồi chọn "Lưu hình ảnh".');
    }
};

const InlineVideoPlayer: React.FC<{ uri: string; height: number }> = ({ uri, height }) => {
    const player = useVideoPlayer(uri, (p) => {
        p.loop = false;
        p.play();
    });

    return (
        <VideoView
            player={player}
            style={[styles.inlineVideoBox, { height }]}
            nativeControls
            contentFit="contain"
            allowsFullscreen
        />
    );
};
const copyTextSafely = async (text: string): Promise<boolean> => {
    if (!text) return false;
    try {
        await Clipboard.setStringAsync(text);
        return true;
    } catch {
        if (Platform.OS === 'web' && typeof document !== 'undefined') {
            try {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.focus();
                ta.select();
                const ok = document.execCommand('copy');
                ta.remove();
                return ok;
            } catch {
                return false;
            }
        }
        return false;
    }
};
const QUICK_BANK_APPS = [
    { id: 'momo', label: 'Mở ví MoMo', bg: '#A50064', color: '#FFFFFF' },
] as const;

const stripVietnameseAccents = (str: string): string =>
    str
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .replace(/[^a-zA-Z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

const BANK_CODE_BY_BIN: Record<string, string> = {
    '971025': 'momo',
    '970422': 'mb',
    '970436': 'vcb',
    '970407': 'tcb',
    '970418': 'bidv',
    '970416': 'acb',
    '970423': 'tpb',
    '970432': 'vpb',
    '970415': 'icb',
    '970448': 'ocb',
};

const openVietQrBankingApp = async (params: {
    appCode: string;
    bankBin?: string;
    accountNo: string;
    amount: number;
    note?: string;
}) => {
    const bankCode = BANK_CODE_BY_BIN[(params.bankBin || '971025').trim()];
    const acc = params.accountNo.replace(/\s/g, '');
    const amount = Math.max(0, Math.round(Number(params.amount) || 0));
    const note = stripVietnameseAccents(params.note || 'Gop quy chung').slice(0, 50);

    const url =
        params.appCode === 'momo'
            ? 'momo://'
            : `https://dl.vietqr.io/pay?app=${params.appCode}` +
            (bankCode ? `&ba=${encodeURIComponent(acc)}@${bankCode}` : '') +
            `&am=${amount}&tn=${encodeURIComponent(note)}`;

    void copyTextSafely(acc); // không await, để không mất thao tác bấm

    if (Platform.OS === 'web') {
        window.location.assign(url); // mở ngay trên tab hiện tại, tab mới hay bị chặn mở app
        return;
    }

    try {
        await Linking.openURL(url);
    } catch {
        Alert.alert('Không mở được ứng dụng', `Số tài khoản ${acc}. Hãy mở app ngân hàng và chuyển thủ công.`);
    }
};
export const HomeScreen = () => {
    const insets = useSafeAreaInsets();
    const { width: rawScreenWidth, height: rawScreenHeight } = useWindowDimensions();
    // Trừ phần tai thỏ / safe area hai bên khi xoay ngang
    const usableWidth = Math.max(280, rawScreenWidth - insets.left - insets.right);
    const screenWidth = usableWidth;
    const isSmallScreen = screenWidth < 360;

    // Chiều cao xem trước ảnh/video tự thích ứng theo chiều cao thiết bị
    const previewImageHeight = Math.min(420, Math.max(200, Math.round(rawScreenHeight * 0.46)));
    const previewVideoHeight = Math.min(360, Math.max(180, Math.round(rawScreenHeight * 0.4)));

    const systemScheme = useColorScheme();
    const queryClient = useQueryClient();
    const { logout, coupleId, user, syncCoupleStatusFromServer } = useAuthStore();
    const currentUserId = user?.id || null;

    const {
        themePreset,
        colorMode,
        isAppLocked,
        hydrateSettings,
        pullSharedRoomSettingsFromServer,
        heroWallpaperUri,
        loveCoupons,
        streakDays,
        heartTapTotal,
        membersById,
        unlockAppWithPin,
        recordInteractionStreak,
        momoFund,
        recordMomoContribution,
    } = useSettingsStore();
    const { myProfile, partnerProfile } = useProfiles();
    const anniversaryCacheKey = React.useMemo(
        () => getAnniversaryCacheKey(coupleId, currentUserId),
        [coupleId, currentUserId],
    );

    const albumCategoriesKey = React.useMemo(
        () => ALBUM_CATEGORIES_STORAGE_KEY(coupleId, currentUserId),
        [coupleId, currentUserId],
    );

    const itemCategoryMapKey = React.useMemo(
        () => ALBUM_ITEM_CATEGORY_MAP_KEY(coupleId, currentUserId),
        [coupleId, currentUserId],
    );

    const isMomoFundEnabled = (momoFund as any)?.enabled !== false;

    const isDark =
        colorMode === 'DARK' || (colorMode === 'SYSTEM' && systemScheme === 'dark');
    const colors = React.useMemo(
        () => getThemeColors(themePreset, isDark),
        [themePreset, isDark],
    );

    const {
        events = EMPTY_LIST,
        goals = EMPTY_LIST,
        mediaList = EMPTY_LIST,
        uploadingMedia,
        saveEvent,
        deleteEvent,
        saveGoal,
        toggleGoalCompletion,
        updateGoalRecord,
        deleteGoal,
        pickAndSaveMedia,
        deleteMedia,
        retryPendingSync,
        forceTestGeminiOnEvent,
        recordGoalMomoTransaction,
        restoreWorkspaceBackup,
    } = useCoupleWorkspace();

    const {
        activeQA,
        qaFilter,
        qaHistory,
        socketConnected,
        partnerTypingName,
        totalQuestionsCount,
        completedBothCount,
        notifyTyping,
        submitAnswer,
        rollQuestion,
        selectQuestionFromHistory,
    } = useRealtimeDailyQA();

    const {
        locketSnaps: realtimeLocketSnaps = EMPTY_LIST,
        locketLive,
        qaSocket,
        commentsBySnapId: realtimeCommentsBySnapId,
        addLocalComment: handleCommentAdded,
        captureFromCameraCard: handleCapturePhotoUri,
        pickLocketFromGallery: handlePickFromGallery,
        deleteSnapRealtime: handleDeleteLocketSnap,
        reactSnapRealtime: handleReactLocketSnap,
        refreshLockets,
    } = useRealtimeLocket();

    const [albumCategories, setAlbumCategories] = useState<string[]>([
        'Kỷ niệm hẹn hò',
        'Du lịch cùng nhau',
        'Ẩm thực & Trà sữa',
    ]);
    const [itemCategoryMap, setItemCategoryMap] = useState<Record<string, string>>({});
    const [selectedAlbumCategory, setSelectedAlbumCategory] = useState<string>('ALL');
    const [createCategoryModalVisible, setCreateCategoryModalVisible] = useState(false);
    const [newCategoryNameInput, setNewCategoryNameInput] = useState('');
    const pendingTargetCategoryRef = useRef<string | null>(null);

    useEffect(() => {
        storage.getItem(albumCategoriesKey).then((raw) => {
            if (!raw) return;
            try {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    setAlbumCategories(parsed);
                }
            } catch {}
        });
        storage.getItem(itemCategoryMapKey).then((raw) => {
            if (!raw) return;
            try {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    setItemCategoryMap(parsed);
                }
            } catch {}
        });
    }, [albumCategoriesKey, itemCategoryMapKey]);

    const saveAlbumCategoriesList = useCallback(
        async (nextList: string[]) => {
            setAlbumCategories(nextList);
            await storage.setItem(albumCategoriesKey, JSON.stringify(nextList));
        },
        [albumCategoriesKey],
    );

    const assignMediaToCategory = useCallback(
        async (mediaId: string, categoryName: string, remoteUrl?: string) => {
            setItemCategoryMap((prev) => {
                const next = { ...prev };
                if (!categoryName || categoryName === 'ALL') {
                    delete next[mediaId];
                    if (remoteUrl) delete next[remoteUrl];
                } else {
                    next[mediaId] = categoryName;
                    if (remoteUrl) next[remoteUrl] = categoryName;
                }
                void storage.setItem(itemCategoryMapKey, JSON.stringify(next));
                return next;
            });
        },
        [itemCategoryMapKey],
    );

    const handleCreateAlbumCategory = useCallback(async () => {
        const trimmed = newCategoryNameInput.trim();
        if (!trimmed) {
            Alert.alert('Thiếu tên danh mục', 'Vui lòng nhập tên danh mục bạn muốn tạo.');
            return;
        }
        if (albumCategories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
            Alert.alert('Đã tồn tại', 'Danh mục này đã có trong Album của bạn.');
            return;
        }
        const next = [...albumCategories, trimmed];
        await saveAlbumCategoriesList(next);
        setSelectedAlbumCategory(trimmed);
        setNewCategoryNameInput('');
        setCreateCategoryModalVisible(false);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, [newCategoryNameInput, albumCategories, saveAlbumCategoriesList]);

    const handleDeleteAlbumCategory = useCallback(
        (categoryName: string) => {
            Alert.alert(
                'Xóa danh mục',
                `Bạn muốn xóa danh mục "${categoryName}"? (Các ảnh bên trong sẽ không bị mất mà chuyển về mục Tất cả).`,
                [
                    { text: 'Hủy', style: 'cancel' },
                    {
                        text: 'Xóa danh mục',
                        style: 'destructive',
                        onPress: async () => {
                            const next = albumCategories.filter((c) => c !== categoryName);
                            await saveAlbumCategoriesList(next);
                            if (selectedAlbumCategory === categoryName) {
                                setSelectedAlbumCategory('ALL');
                            }
                        },
                    },
                ],
            );
        },
        [albumCategories, selectedAlbumCategory, saveAlbumCategoriesList],
    );

    const { data: cloudMediaPayload, refetch: refetchCloudMedia } = useQuery({
        queryKey: ['cloudWorkspaceMedia', coupleId, currentUserId],
        enabled: Boolean(coupleId),
        queryFn: async () => {
            await flushPendingCloudMediaQueue().catch(() => null);
            return fetchCloudWorkspaceMedia(150);
        },
        staleTime: 1000 * 30,
        retry: 2,
    });

    useEffect(() => {
        const cloudAlbum = cloudMediaPayload?.albumMedia;
        if (!Array.isArray(cloudAlbum) || cloudAlbum.length === 0) return;
        const discoveredCategories = new Set(albumCategories);
        let hasNew = false;
        for (const m of cloudAlbum) {
            if (
                m.stamp &&
                m.caption !== 'thumbnail' &&
                m.caption !== 'Hero Wallpaper' &&
                !discoveredCategories.has(m.stamp)
            ) {
                discoveredCategories.add(m.stamp);
                hasNew = true;
            }
        }
        if (hasNew) {
            void saveAlbumCategoriesList(Array.from(discoveredCategories));
        }
    }, [cloudMediaPayload?.albumMedia, albumCategories, saveAlbumCategoriesList]);

    const mergedMediaList = React.useMemo<AlbumMediaWithCategory[]>(() => {
        const cloudItems: AlbumMediaWithCategory[] = (cloudMediaPayload?.albumMedia || [])
            .filter((m) => m.caption !== 'thumbnail' && m.caption !== 'Hero Wallpaper')
            .map((m) => ({
                id: m.id,
                uri: m.remoteUrl,
                remoteUrl: m.remoteUrl,
                thumbnailUri: m.thumbnailUrl || undefined,
                mediaType: m.mediaType,
                caption: m.caption || 'Kỷ niệm của hai đứa',
                createdAt: new Date(m.createdAt).toLocaleDateString('vi-VN'),
                durationSec: m.durationSec ?? undefined,
                albumCategory:
                    itemCategoryMap[m.id] ||
                    (m.remoteUrl ? itemCategoryMap[m.remoteUrl] : undefined) ||
                    m.stamp ||
                    undefined,
            }));

        const validLocalMedia: AlbumMediaWithCategory[] = mediaList
            .filter((loc) => loc.caption !== 'thumbnail' && loc.caption !== 'Hero Wallpaper')
            .map((loc) => ({
                ...loc,
                albumCategory:
                    itemCategoryMap[loc.id] ||
                    (loc.remoteUrl ? itemCategoryMap[loc.remoteUrl] : undefined) ||
                    (loc as AlbumMediaWithCategory).albumCategory,
            }));

        if (cloudItems.length === 0) return validLocalMedia;

        const seenUrls = new Set(cloudItems.map((i) => i.remoteUrl || i.uri));
        const seenIds = new Set(cloudItems.map((i) => i.id));
        const localOnly = validLocalMedia.filter(
            (loc) => !seenIds.has(loc.id) && !seenUrls.has(loc.remoteUrl || loc.uri),
        );
        return [...cloudItems, ...localOnly];
    }, [cloudMediaPayload?.albumMedia, mediaList, itemCategoryMap]);

    const mergedLocketSnaps = React.useMemo<LocketSnapView[]>(() => {
        const cloudSnaps = Array.isArray(cloudMediaPayload?.locketSnaps)
            ? cloudMediaPayload.locketSnaps
            : [];
        if (cloudSnaps.length === 0) return realtimeLocketSnaps;

        const seenIds = new Set(realtimeLocketSnaps.map((s) => s.id));
        const seenUris = new Set(
            realtimeLocketSnaps.map((s) => (s as any).remoteUrl || s.uri).filter(Boolean),
        );

        const extraFromCloud: LocketSnapView[] = [];
        for (const c of cloudSnaps as any[]) {
            if (!c) continue;
            const uri = c.remoteUrl || c.uri;
            if (!uri) continue;
            if (seenIds.has(c.id) || seenUris.has(uri)) continue;
            seenIds.add(c.id);
            seenUris.add(uri);
            const resolvedOwnerId = c.ownerId || c.uploaderId || c.senderId || c.userId || '';
            const isMine =
                Boolean(resolvedOwnerId) &&
                Boolean(currentUserId) &&
                String(resolvedOwnerId) === String(currentUserId);
            extraFromCloud.push({
                id: c.id,
                uri,
                ownerId: resolvedOwnerId || null,
                senderName: isMine
                    ? myProfile.nickname
                    : c.senderName || c.authorName || partnerProfile.nickname || 'Người thương',
                stampBadge: c.stampBadge || c.stamp || '💕 Đang nhớ đằng ấy',
                caption: c.caption || '',
                createdAtTime:
                    c.createdAtTime ||
                    (c.createdAt ? new Date(c.createdAt).toLocaleString('vi-VN') : ''),
                reactions: sanitizeCloudReactions(c.reactions),
            });
        }

        return extraFromCloud.length > 0
            ? [...realtimeLocketSnaps, ...extraFromCloud]
            : realtimeLocketSnaps;
    }, [
        realtimeLocketSnaps,
        cloudMediaPayload?.locketSnaps,
        currentUserId,
        myProfile.nickname,
        partnerProfile.nickname,
    ]);

    const lastBackupSignatureRef = useRef('');
    useEffect(() => {
        if (!cloudMediaPayload || uploadingMedia) return;
        const hasCloudAlbum =
            Array.isArray(cloudMediaPayload.albumMedia) && cloudMediaPayload.albumMedia.length > 0;
        const hasCloudLocket =
            Array.isArray(cloudMediaPayload.locketSnaps) && cloudMediaPayload.locketSnaps.length > 0;

        if (
            (hasCloudAlbum && mergedMediaList.length > mediaList.length) ||
            (hasCloudLocket && cloudMediaPayload.locketSnaps.length > mergedLocketSnaps.length)
        ) {
            const signature = `${mergedMediaList.length}:${mergedLocketSnaps.length}:${
                cloudMediaPayload.albumMedia?.length ?? 0
            }:${cloudMediaPayload.locketSnaps?.length ?? 0}`;
            if (lastBackupSignatureRef.current === signature) return;
            lastBackupSignatureRef.current = signature;
            void restoreWorkspaceBackup({
                mediaList: mergedMediaList,
                locketSnaps: mergedLocketSnaps,
            });
        }
    }, [
        cloudMediaPayload,
        uploadingMedia,
        mergedMediaList,
        mergedLocketSnaps,
        mediaList.length,
        restoreWorkspaceBackup,
    ]);

    const [momoTxModal, setMomoTxModal] = useState<{
        visible: boolean;
        goal: CoupleGoalItem | null;
        type: 'IN' | 'OUT';
    }>({ visible: false, goal: null, type: 'IN' });
    const [txAmountInput, setTxAmountInput] = useState('');
    const [txNoteInput, setTxNoteInput] = useState('');
    const [txError, setTxError] = useState('');
    const preCompleteStorageKey = React.useMemo(
        () => `lovevault_goal_pre_complete_v1_${coupleId || currentUserId || 'guest'}`,
        [coupleId, currentUserId],
    );
    const [preCompleteAmounts, setPreCompleteAmounts] = useState<Record<string, number>>({});
    const [lastUndoableTx, setLastUndoableTx] = useState<{
        goalId: string;
        goalTitle: string;
        txId: string;
        type: 'IN' | 'OUT';
        amount: number;
        note: string;
    } | null>(null);

    useEffect(() => {
        storage.getItem(preCompleteStorageKey).then((raw) => {
            if (!raw) return;
            try {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    setPreCompleteAmounts(parsed);
                }
            } catch {}
        });
    }, [preCompleteStorageKey]);

    const savePreCompleteMap = useCallback(
        async (nextMap: Record<string, number>) => {
            setPreCompleteAmounts(nextMap);
            await storage.setItem(preCompleteStorageKey, JSON.stringify(nextMap));
        },
        [preCompleteStorageKey],
    );

    // Sửa lỗi tích / bỏ tích hoàn thành mục tiêu không trả lại số tiền cũ
    const handleToggleGoalCheckbox = useCallback(
        async (goal: CoupleGoalItem) => {
            const wasCompleted = Boolean(goal.isCompleted);

            if (!wasCompleted) {
                // Trước khi tích hoàn thành: lưu lại số tiền hiện tại
                const nextMap = {
                    ...preCompleteAmounts,
                    [goal.id]: Number(goal.currentAmount) || 0,
                };
                await savePreCompleteMap(nextMap);
                await toggleGoalCompletion(goal.id);
                return;
            }

            // Khi bỏ tích: khôi phục số tiền trước khi tích (fallback tính từ lịch sử giao dịch)
            const hasSavedAmount = Object.prototype.hasOwnProperty.call(preCompleteAmounts, goal.id);
            const fallbackFromTx = Array.isArray(goal.momoTransactions)
                ? Math.max(
                    0,
                    goal.momoTransactions.reduce(
                        (sum, tx) =>
                            sum +
                            (tx.type === 'IN'
                                ? Number(tx.amount) || 0
                                : -(Number(tx.amount) || 0)),
                        0,
                    ),
                )
                : 0;
            const restoredAmount = hasSavedAmount
                ? Number(preCompleteAmounts[goal.id]) || 0
                : fallbackFromTx;

            const nextMap = { ...preCompleteAmounts };
            delete nextMap[goal.id];
            await savePreCompleteMap(nextMap);

            await toggleGoalCompletion(goal.id, restoredAmount);
        },
        [preCompleteAmounts, savePreCompleteMap, toggleGoalCompletion],
    );

    // Hoàn tác một giao dịch chuyển nhầm / rút nhầm
    const handleUndoGoalTransaction = useCallback(
        async (
            goal: CoupleGoalItem,
            tx: NonNullable<CoupleGoalItem['momoTransactions']>[number],
        ) => {
            const txAmount = Number(tx.amount) || 0;
            const delta = tx.type === 'IN' ? -txAmount : txAmount;
            const nextCurrent = Math.max(0, (Number(goal.currentAmount) || 0) + delta);
            const nextTxs = (goal.momoTransactions || []).filter((item) => item.id !== tx.id);
            const safeTarget = Math.max(1, Number(goal.targetAmount) || 1);

            updateGoalRecord(goal.id, {
                currentAmount: nextCurrent,
                isCompleted: nextCurrent >= safeTarget,
                momoTransactions: nextTxs,
            });
            if (
                lastUndoableTx &&
                lastUndoableTx.goalId === goal.id &&
                (lastUndoableTx.txId === tx.id ||
                    (lastUndoableTx.type === tx.type &&
                        Number(lastUndoableTx.amount) === txAmount))
            ) {
                setLastUndoableTx(null);
            }
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        },
        [updateGoalRecord, lastUndoableTx],
    );
    const [momoConfirmModal, setMomoConfirmModal] = useState<{
        visible: boolean;
        kind: 'SETUP_REQUIRED' | 'CONFIRM_CONTRIBUTE';
        amount: number;
        targetGoal?: CoupleGoalItem;
        transferNote: string;
        copiedPhone: boolean;
    }>({
        visible: false,
        kind: 'CONFIRM_CONTRIBUTE',
        amount: 0,
        transferNote: '',
        copiedPhone: false,
    });
    const [momoScanModal, setMomoScanModal] = useState<{
        visible: boolean;
        goal: CoupleGoalItem | null;
        rawText: string;
        clipboardBlocked: boolean;
        scannedQr: ParsedQrRecipient | null;
        qrAmountInput: string;
        scanningImage: boolean;
    }>({
        visible: false,
        goal: null,
        rawText: '',
        clipboardBlocked: false,
        scannedQr: null,
        qrAmountInput: '50000',
        scanningImage: false,
    });
    const [eventFilter, setEventFilter] = useState<'ALL' | 'DATE_PLAN' | 'MILESTONE'>('ALL');
    const [mediaFilter, setMediaFilter] = useState<'ALL' | 'IMAGE' | 'VIDEO'>('ALL');

    const filteredEvents = React.useMemo(() => {
        if (eventFilter === 'DATE_PLAN') {
            return events.filter((e) => e.category === 'DATE_PLAN');
        }
        if (eventFilter === 'MILESTONE') {
            return events.filter((e) => e.category !== 'DATE_PLAN');
        }
        return events;
    }, [events, eventFilter]);

    const horizontalPagerRef = useRef<ScrollView | null>(null);
    const [currentPage, setCurrentPage] = useState<0 | 1>(0);

    const [activeTab, setActiveTab] = useState<DashboardSection>('EVENTS');
    const [refreshing, setRefreshing] = useState(false);
    const [profileVisible, setProfileVisible] = useState(false);
    const [settingsVisible, setSettingsVisible] = useState(false);
    const [testingAiEventId, setTestingAiEventId] = useState<string | null>(null);

    const [formModal, setFormModal] = useState<{
        visible: boolean;
        mode: 'EVENT' | 'GOAL';
        initialEventCategory?: 'ANNIVERSARY' | 'BIRTHDAY' | 'DATE_PLAN';
        editingEvent?: ImportantEvent | null;
        editingGoal?: CoupleGoalItem | null;
    }>({ visible: false, mode: 'EVENT', initialEventCategory: 'ANNIVERSARY' });

    const [cachedAnniversaryIso, setCachedAnniversaryIso] = useState<string | null>(null);
    const [showAnnivPicker, setShowAnnivPicker] = useState(false);
    const [tempAnnivDate, setTempAnnivDate] = useState<Date>(new Date());

    const [selectedMedia, setSelectedMedia] = useState<AlbumMediaWithCategory | null>(null);
    const [readyDownloadFile, setReadyDownloadFile] = useState<{
        id: string;
        file: File;
    } | null>(null);
    const [downloadingMedia, setDownloadingMedia] = useState(false);
    const [downloadHint, setDownloadHint] = useState<string | null>(null);

    useEffect(() => {
        setDownloadHint(null);
        if (Platform.OS !== 'web' || !selectedMedia) {
            setReadyDownloadFile(null);
            return;
        }

        let cancelled = false;
        // Tự động preload ảnh (video lớn có thể tải khi bấm nút)
        if (selectedMedia.mediaType === 'IMAGE') {
            fetchMediaAsFile(selectedMedia)
                .then((file) => {
                    if (!cancelled) setReadyDownloadFile({ id: selectedMedia.id, file });
                })
                .catch(() => {
                    if (!cancelled) setReadyDownloadFile(null);
                });
        } else {
            setReadyDownloadFile(null);
        }

        return () => {
            cancelled = true;
        };
    }, [selectedMedia]);
    const [pinUnlockInput, setPinUnlockInput] = useState('');

    const handleAutoScanMomoClipboard = useCallback(
        async (targetGoal: CoupleGoalItem) => {
            let clipText = '';
            let clipboardBlocked = false;
            try {
                clipText = await Clipboard.getStringAsync();
            } catch {
                clipboardBlocked = true;
            }

            setMomoScanModal({
                visible: true,
                goal: targetGoal,
                rawText: clipText || '',
                clipboardBlocked,
                scannedQr: null,
                qrAmountInput: '50000',
                scanningImage: false,
            });
        },
        [],
    );

    const importBackupJson = useCallback(
        async (rawJson: string) => {
            const parsed = JSON.parse(rawJson);
            if (!parsed || typeof parsed !== 'object') {
                throw new Error('INVALID_BACKUP');
            }

            if (parsed.anniversaryDate && typeof parsed.anniversaryDate === 'string') {
                setCachedAnniversaryIso(parsed.anniversaryDate);
                await storage.setItem(anniversaryCacheKey, parsed.anniversaryDate);
            }

            if (Array.isArray(parsed.albumCategories)) {
                await saveAlbumCategoriesList(parsed.albumCategories);
            }

            if (parsed.itemCategoryMap && typeof parsed.itemCategoryMap === 'object') {
                setItemCategoryMap(parsed.itemCategoryMap);
                await storage.setItem(itemCategoryMapKey, JSON.stringify(parsed.itemCategoryMap));
            }

            const exportedByUserId = parsed.exportedByUserId || parsed.myProfile?.userId;
            const isExportedByPartner =
                Boolean(exportedByUserId) &&
                Boolean(currentUserId) &&
                String(exportedByUserId) !== String(currentUserId);

            if (parsed.myProfile || parsed.partnerProfile) {
                if (isExportedByPartner) {
                    await useSettingsStore
                        .getState()
                        .updateProfiles(
                            { ...(parsed.partnerProfile || {}), userId: currentUserId },
                            { ...(parsed.myProfile || {}), userId: String(exportedByUserId) },
                        );
                } else {
                    await useSettingsStore
                        .getState()
                        .updateProfiles(parsed.myProfile, parsed.partnerProfile);
                }
            }

            await useSettingsStore.getState().syncIdentityFromAuth({
                userId: currentUserId || 'local_me',
                coupleId,
                sharedRoomPayload: {
                    membersById: useSettingsStore.getState().membersById,
                    heroWallpaperUri: parsed.heroWallpaperUri,
                    loveCoupons: parsed.loveCoupons,
                    momoFund: parsed.momoFund,
                    streakDays: parsed.streakDays,
                    heartTapTotal: parsed.heartTapTotal,
                },
            });

            await restoreWorkspaceBackup({
                events: parsed.events,
                goals: parsed.goals,
                locketSnaps: parsed.locketSnaps,
                mediaList: parsed.mediaList,
            });
        },
        [
            anniversaryCacheKey,
            coupleId,
            currentUserId,
            itemCategoryMapKey,
            restoreWorkspaceBackup,
            saveAlbumCategoriesList,
        ],
    );

    const handleOpenMomoAndContribute = useCallback(
        async (amount: number, targetGoal?: CoupleGoalItem) => {
            if (!momoFund?.holderPhone && !momoFund?.momoPaymentLink) {
                setMomoConfirmModal({
                    visible: true,
                    kind: 'SETUP_REQUIRED',
                    amount,
                    targetGoal,
                    transferNote: '',
                    copiedPhone: false,
                });
                return;
            }

            const transferNote = targetGoal
                ? `Gop quy ${targetGoal.title}`
                : `Gop quy chung LoveVault`;

            const copiedPhone = momoFund.holderPhone
                ? await copyTextSafely(momoFund.holderPhone)
                : false;

            const rawLink = momoFund.momoPaymentLink?.trim() || '';
            const isPhoneOnly = /^[0-9]{9,11}$/.test(momoFund.holderPhone?.trim() || '');
            if (Platform.OS === 'web') {
                const webTargetUrl = /^https?:\/\//i.test(rawLink)
                    ? rawLink
                    : isPhoneOnly
                        ? `https://me.momo.vn/${encodeURIComponent(momoFund.holderPhone.trim())}`
                        : '';
                if (webTargetUrl && typeof window !== 'undefined') {
                    window.open(webTargetUrl, '_blank', 'noopener,noreferrer');
                }
            } else {
                const candidateUrl = rawLink || 'momo://';
                try {
                    const supported = await Linking.canOpenURL(candidateUrl);
                    if (supported) {
                        await Linking.openURL(candidateUrl);
                    } else if (momoFund.holderPhone) {
                        await Linking.openURL(`https://me.momo.vn/${momoFund.holderPhone}`);
                    }
                } catch {
                    // Bỏ qua nếu chưa cài App MoMo
                }
            }

            setMomoConfirmModal({
                visible: true,
                kind: 'CONFIRM_CONTRIBUTE',
                amount,
                targetGoal,
                transferNote,
                copiedPhone,
            });
        },
        [momoFund],
    );

    useEffect(() => {
        void hydrateSettings(currentUserId, coupleId).then(() => {
            if (coupleId) {
                void pullSharedRoomSettingsFromServer();
            }
        });
        storage.getItem(anniversaryCacheKey).then((saved) => {
            setCachedAnniversaryIso(saved || null);
        });
    }, [
        hydrateSettings,
        pullSharedRoomSettingsFromServer,
        currentUserId,
        coupleId,
        anniversaryCacheKey,
    ]);

    const { data: counterData, isLoading, refetch } = useQuery({
        queryKey: ['dayCounter', coupleId, currentUserId],
        queryFn: async () => {
            const res = await api.get('/api/v1/couples/day-counter');
            void syncCoupleStatusFromServer();
            return res.data;
        },
        retry: 1,
        refetchInterval: 30000,
    });

    const effectiveAnniversaryIso: string | null =
        normalizeIsoDate(cachedAnniversaryIso) ||
        normalizeIsoDate(counterData?.anniversaryDate) ||
        normalizeIsoDate(counterData?.startDate) ||
        null;

    useEffect(() => {
        const serverAnniv = normalizeIsoDate(
            counterData?.anniversaryDate || counterData?.startDate,
        );
        if (serverAnniv) {
            setCachedAnniversaryIso(serverAnniv);
            void storage.setItem(anniversaryCacheKey, serverAnniv);
        }
    }, [counterData?.anniversaryDate, counterData?.startDate, anniversaryCacheKey]);

    const handleSaveAnniversary = async (dateObj: Date) => {
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
        const d = String(dateObj.getDate()).padStart(2, '0');
        const iso = `${y}-${m}-${d}`;

        setCachedAnniversaryIso(iso);
        await storage.setItem(anniversaryCacheKey, iso);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        try {
            const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh';
            await api.patch('/api/v1/couples/anniversary', {
                anniversaryDate: iso,
                timezone: tz,
            });
            await queryClient.invalidateQueries({ queryKey: ['dayCounter'] });
        } catch {
            Alert.alert(
                'Chưa đồng bộ được',
                'Ngày kỷ niệm mới chỉ lưu trên máy này. Thiết bị còn lại sẽ chưa thấy ngày này cho đến khi lưu lại thành công.',
            );
        }
    };

    const onAnnivPickerChange = (ev: DateTimePickerEvent, selected?: Date) => {
        const valid = isValidDate(selected) ? selected : undefined;
        if (Platform.OS === 'android') {
            setShowAnnivPicker(false);
            if (ev.type === 'set' && valid) {
                void handleSaveAnniversary(valid);
            }
        } else if (valid) {
            setTempAnnivDate(valid);
        }
    };

    const handleTestAiOnEvent = async (item: ImportantEvent) => {
        if (testingAiEventId) return;
        try {
            setTestingAiEventId(item.id);
            const { freshMessage, elapsedMs } = await forceTestGeminiOnEvent(item);
            Alert.alert(`Đã làm mới lời nhắc (${elapsedMs}ms)`, freshMessage);
        } catch (err: any) {
            Alert.alert(
                'Không thể tạo lời nhắc mới',
                err?.message || 'Vui lòng kiểm tra lại kết nối mạng hoặc khóa Gemini API.',
            );
        } finally {
            setTestingAiEventId(null);
        }
    };

    const handleSendMissYou = async () => {
        await recordInteractionStreak();
        api
            .post('/api/v1/couples/miss-you', {
                senderId: currentUserId,
                senderNickname: myProfile.nickname,
                sentAt: new Date().toISOString(),
            })
            .catch(() => null);

        Alert.alert(
            'Đã gửi tín hiệu',
            `${partnerProfile.nickname} sẽ nhận được thông báo từ bạn.`,
        );
    };

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            await Promise.all([
                refetch(),
                refetchCloudMedia(),
                retryPendingSync(),
                refreshLockets(),
                syncCoupleStatusFromServer(),
                pullSharedRoomSettingsFromServer(),
            ]);
        } finally {
            setRefreshing(false);
        }
    }, [
        refetch,
        refetchCloudMedia,
        retryPendingSync,
        refreshLockets,
        syncCoupleStatusFromServer,
        pullSharedRoomSettingsFromServer,
    ]);

    useEffect(() => {
        if (!coupleId) return;

        const pullQuietly = () => {
            pullSharedRoomSettingsFromServer().catch(() => null);
        };

        pullQuietly();
        const timer = setInterval(() => {
            if (AppState.currentState === 'active') pullQuietly();
        }, 20000);
        const subscription = AppState.addEventListener('change', (state) => {
            if (state === 'active') pullQuietly();
        });

        return () => {
            clearInterval(timer);
            subscription.remove();
        };
    }, [coupleId, pullSharedRoomSettingsFromServer]);

    const exportBackupJson = async () => {
        const raw = useSettingsStore.getState();
        return JSON.stringify(
            {
                exportedAt: new Date().toISOString(),
                exportedByUserId: currentUserId,
                coupleId,
                anniversaryDate: effectiveAnniversaryIso,
                heroWallpaperUri,
                membersById,
                myProfile: { ...raw.myProfile, userId: currentUserId },
                partnerProfile: raw.partnerProfile,
                loveCoupons,
                momoFund,
                streakDays,
                heartTapTotal,
                events,
                goals,
                albumCategories,
                itemCategoryMap,
                locketSnaps: mergedLocketSnaps,
                mediaList: mergedMediaList,
                locketCount: mergedLocketSnaps.length,
                mediaCount: mergedMediaList.length,
            },
            null,
            2,
        );
    };

    const scrollX = useRef(new Animated.Value(0)).current;
    const tabThumbAnim = useRef(new Animated.Value(0)).current;
    const isProgrammaticScrollRef = useRef(false);

    const [switchWidth, setSwitchWidth] = useState(0);
    const [pagerScrollEnabled, setPagerScrollEnabled] = useState(true);
    const [pagerSize, setPagerSize] = useState({ width: 0, height: 0 });

    // Lấy chính xác chiều rộng thực tế của khung Pager (tránh sai số của Safari / Web scrollbar)
    const effectivePageWidth = pagerSize.width > 0 ? pagerSize.width : screenWidth;

    const handlePagerLayout = useCallback((e: LayoutChangeEvent) => {
        const w = Math.round(e.nativeEvent.layout.width);
        const h = Math.round(e.nativeEvent.layout.height);
        setPagerSize((prev) => {
            if (Math.abs(prev.width - w) <= 1 && Math.abs(prev.height - h) <= 1) return prev;
            return { width: w, height: h };
        });
    }, []);

    // Mỗi trang ép cứng chiều rộng = effectivePageWidth, không cho Safari tự co/giãn
    const pageStyle = React.useMemo(
        () => ({
            width: effectivePageWidth,
            minWidth: effectivePageWidth,
            maxWidth: effectivePageWidth,
            height: pagerSize.height > 0 ? pagerSize.height : ('100%' as const),
            flexShrink: 0,
            overflow: 'hidden' as const,
        }),
        [effectivePageWidth, pagerSize.height],
    );

    const [reactionSnapId, setReactionSnapId] = useState<string | null>(null);
    const [commentSnapId, setCommentSnapId] = useState<string | null>(null);

    // Gộp bình luận tải từ API workspace + bình luận realtime từ useRealtimeLocket
    const commentsBySnapId = React.useMemo(() => {
        const map: Record<string, LocketCommentItem[]> = {};
        const cloudSnaps = Array.isArray(cloudMediaPayload?.locketSnaps)
            ? cloudMediaPayload.locketSnaps
            : [];

        for (const s of cloudSnaps as any[]) {
            if (s?.id && Array.isArray(s.comments)) {
                map[s.id] = s.comments;
            }
        }

        for (const [mediaId, rtList] of Object.entries(realtimeCommentsBySnapId)) {
            const base = map[mediaId] || [];
            const byId = new Map<string, LocketCommentItem>();
            for (const c of base) {
                if (c?.id) byId.set(c.id, c);
            }
            for (const c of rtList) {
                if (c?.id) byId.set(c.id, c);
            }
            map[mediaId] = Array.from(byId.values()).sort((a, b) =>
                String(a.createdAt || '').localeCompare(String(b.createdAt || '')),
            );
        }

        return map;
    }, [cloudMediaPayload?.locketSnaps, realtimeCommentsBySnapId]);

    const commentSnap = React.useMemo(
        () => mergedLocketSnaps.find((s) => s.id === commentSnapId) ?? null,
        [mergedLocketSnaps, commentSnapId],
    );
    const closeCommentSheet = useCallback(() => setCommentSnapId(null), []);

    const switchSegWidth = Math.max(0, (switchWidth - PAGE_SWITCH_PADDING * 2) / 2);

    // Vị trí cục trượt trên thanh Locket | Không gian
    const thumbTranslateX = React.useMemo(
        () =>
            tabThumbAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0, switchSegWidth],
                extrapolate: 'clamp',
            }),
        [tabThumbAnim, switchSegWidth],
    );

    // Hàm bấm chuyển trang dứt khoát 100% hành trình
    const switchHorizontalPage = useCallback(
        (pageIndex: 0 | 1) => {
            void Haptics.selectionAsync().catch(() => {});
            setCurrentPage(pageIndex);
            isProgrammaticScrollRef.current = true;

            Animated.spring(tabThumbAnim, {
                toValue: pageIndex,
                speed: 20,
                bounciness: 0,
                useNativeDriver: Platform.OS !== 'web',
            }).start();

            const targetX = pageIndex * effectivePageWidth;
            horizontalPagerRef.current?.scrollTo({
                x: targetX,
                animated: true,
            });

            setTimeout(() => {
                isProgrammaticScrollRef.current = false;
                // Đảm bảo trên Safari Web luôn khớp tuyệt đối toạ độ đích
                horizontalPagerRef.current?.scrollTo({
                    x: targetX,
                    animated: false,
                });
            }, 320);
        },
        [effectivePageWidth, tabThumbAnim],
    );

    // Tự căn lại đúng vị trí khi xoay màn hình hoặc đổi kích thước khung nhìn
    useEffect(() => {
        if (effectivePageWidth <= 0) return;
        const targetX = currentPage * effectivePageWidth;
        horizontalPagerRef.current?.scrollTo({ x: targetX, animated: false });
        scrollX.setValue(targetX);
        tabThumbAnim.setValue(currentPage);
    }, [effectivePageWidth]); // eslint-disable-line react-hooks/exhaustive-deps

    const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(
        () => () => {
            if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
        },
        [],
    );

    const syncPageFromOffset = useCallback(
        (x: number) => {
            if (effectivePageWidth <= 0) return;
            const progress = Math.min(1, Math.max(0, x / effectivePageWidth));

            // Khi người dùng vuốt tay trực tiếp thì cập nhật vị trí thanh tab theo ngón tay
            if (!isProgrammaticScrollRef.current) {
                tabThumbAnim.setValue(progress);
            }

            const idx: 0 | 1 = progress >= 0.5 ? 1 : 0;
            setCurrentPage((prev) => (prev === idx ? prev : idx));

            // Trên Web: chỉ tự hút về trang gần nhất sau khi người dùng đã ngừng vuốt hẳn 220ms
            if (Platform.OS === 'web' && !isProgrammaticScrollRef.current) {
                if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
                settleTimerRef.current = setTimeout(() => {
                    const target = idx * effectivePageWidth;
                    Animated.spring(tabThumbAnim, {
                        toValue: idx,
                        speed: 20,
                        bounciness: 0,
                        useNativeDriver: false,
                    }).start();
                    if (Math.abs(x - target) > 2) {
                        horizontalPagerRef.current?.scrollTo({ x: target, animated: true });
                    }
                }, 220);
            }
        },
        [effectivePageWidth, tabThumbAnim],
    );

    const handleHorizontalMomentumEnd = useCallback(
        (e: NativeSyntheticEvent<NativeScrollEvent>) => {
            const offsetX = e.nativeEvent.contentOffset.x;
            const nextIndex: 0 | 1 =
                Math.round(offsetX / Math.max(1, effectivePageWidth)) >= 1 ? 1 : 0;
            setCurrentPage(nextIndex);
            Animated.spring(tabThumbAnim, {
                toValue: nextIndex,
                speed: 20,
                bounciness: 0,
                useNativeDriver: Platform.OS !== 'web',
            }).start();
        },
        [effectivePageWidth, tabThumbAnim],
    );

    const onPagerScroll = React.useMemo(
        () =>
            Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
                useNativeDriver: false,
                listener: (e: NativeSyntheticEvent<NativeScrollEvent>) =>
                    syncPageFromOffset(e.nativeEvent.contentOffset.x),
            }),
        [scrollX, syncPageFromOffset],
    );

    const handleSwitchLayout = useCallback((e: LayoutChangeEvent) => {
        setSwitchWidth(Math.round(e.nativeEvent.layout.width));
    }, []);

    useEffect(() => {
        if (isAppLocked) {
            scrollX.setValue(0);
            tabThumbAnim.setValue(0);
            setCurrentPage(0);
            horizontalPagerRef.current?.scrollTo({ x: 0, animated: false });
        }
    }, [isAppLocked, scrollX, tabThumbAnim]);

    const handlePagerLock = useCallback((locked: boolean) => {
        setPagerScrollEnabled(!locked);
    }, []);

    const handlePickAndSaveAlbumMedia = useCallback(
        async (type: 'IMAGE' | 'VIDEO', targetCategoryOverride?: string) => {
            const activeCat =
                targetCategoryOverride ??
                (selectedAlbumCategory !== 'ALL' && selectedAlbumCategory !== 'UNCATEGORIZED'
                    ? selectedAlbumCategory
                    : null);

            pendingTargetCategoryRef.current = activeCat;
            const prevIds = new Set(mergedMediaList.map((m) => m.id));

            await pickAndSaveMedia(type, activeCat || undefined);

            if (coupleId) {
                const refreshed = await refetchCloudMedia();
                const albumList = Array.isArray(refreshed.data?.albumMedia)
                    ? refreshed.data.albumMedia
                    : [];
                const newestCloud = albumList.find(
                    (m) => m && m.caption !== 'thumbnail' && m.caption !== 'Hero Wallpaper',
                );
                if (activeCat && newestCloud && !prevIds.has(newestCloud.id)) {
                    await assignMediaToCategory(newestCloud.id, activeCat, newestCloud.remoteUrl);
                }
            }
        },
        [
            selectedAlbumCategory,
            mergedMediaList,
            pickAndSaveMedia,
            coupleId,
            refetchCloudMedia,
            assignMediaToCategory,
        ],
    );

    useEffect(() => {
        const targetCat = pendingTargetCategoryRef.current;
        if (!targetCat || mediaList.length === 0) return;
        const newestLocal = mediaList.find(
            (m) => m.caption !== 'thumbnail' && m.caption !== 'Hero Wallpaper',
        );
        if (newestLocal && !itemCategoryMap[newestLocal.id]) {
            void assignMediaToCategory(newestLocal.id, targetCat, newestLocal.remoteUrl);
            pendingTargetCategoryRef.current = null;
        }
    }, [mediaList, itemCategoryMap, assignMediaToCategory]);

    const handleSwipeToDashboard = useCallback(() => {
        switchHorizontalPage(1);
    }, [switchHorizontalPage]);

    const handleDeleteAlbumMedia = useCallback(
        async (id: string) => {
            const targetItem = mergedMediaList.find((m) => m.id === id);

            queryClient.setQueryData(
                ['cloudWorkspaceMedia', coupleId, currentUserId],
                (oldData: any) => {
                    if (!oldData) return oldData;
                    return {
                        ...oldData,
                        albumMedia: Array.isArray(oldData.albumMedia)
                            ? oldData.albumMedia.filter(
                                (m: any) =>
                                    m.id !== id &&
                                    (!targetItem?.remoteUrl || m.remoteUrl !== targetItem.remoteUrl),
                            )
                            : [],
                    };
                },
            );

            const updatedMedia = mergedMediaList.filter((m) => m.id !== id);
            void restoreWorkspaceBackup({
                mediaList: updatedMedia,
            });

            try {
                await deleteMedia(id);
                if (coupleId) {
                    await queryClient.invalidateQueries({
                        queryKey: ['cloudWorkspaceMedia', coupleId],
                    });
                }
            } catch (err) {
                console.warn('Không thể xóa media trên Cloud:', err);
            }
        },
        [
            mergedMediaList,
            deleteMedia,
            queryClient,
            coupleId,
            currentUserId,
            restoreWorkspaceBackup,
        ],
    );

    const reactionSnap = React.useMemo(
        () => mergedLocketSnaps.find((s) => s.id === reactionSnapId) ?? null,
        [mergedLocketSnaps, reactionSnapId],
    );
    const closeReactionSheet = useCallback(() => setReactionSnapId(null), []);

    if (isAppLocked) {
        return (
            <View
                style={[
                    styles.lockScreen,
                    {
                        backgroundColor: colors.background,
                        paddingTop: insets.top,
                        paddingBottom: insets.bottom,
                    },
                ]}
            >
                <Text style={[styles.lockTitle, { color: colors.textPrimary }]}>
                    Khóa bảo mật
                </Text>
                <Text style={{ color: colors.textSecondary, marginBottom: 16 }}>
                    Nhập mã PIN 4 chữ số để mở
                </Text>
                <TextInput
                    style={[
                        styles.pinInputBox,
                        {
                            borderColor: colors.primary,
                            color: colors.textPrimary,
                            backgroundColor: colors.surface,
                        },
                    ]}
                    keyboardType="number-pad"
                    maxLength={4}
                    secureTextEntry
                    value={pinUnlockInput}
                    onChangeText={(txt) => {
                        setPinUnlockInput(txt);
                        if (txt.length === 4) {
                            const ok = unlockAppWithPin(txt);
                            if (!ok) {
                                Alert.alert('Mã PIN không đúng', 'Vui lòng thử lại.');
                                setPinUnlockInput('');
                            }
                        }
                    }}
                />
            </View>
        );
    }

    return (
        <View
            style={[
                styles.screen,
                {
                    backgroundColor: colors.background,
                    paddingTop: insets.top,
                    paddingBottom: insets.bottom,
                    paddingLeft: insets.left,
                    paddingRight: insets.right,
                },
            ]}
        >
            <StatusBar
                barStyle={isDark ? 'light-content' : 'dark-content'}
                backgroundColor={colors.surface}
            />

            {/* TOP BAR */}
            <View
                style={[
                    styles.topBar,
                    { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle },
                ]}
            >
                <View style={styles.topBarInner}>
                    <View style={styles.topBarRow}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Mở hồ sơ"
                            style={styles.topBarProfileBtn}
                            onPress={() => setProfileVisible(true)}
                        >
                            <View style={[styles.miniAvatar, { backgroundColor: colors.surfaceVariant }]}>
                                {myProfile.avatarUri ? (
                                    <Image source={{ uri: myProfile.avatarUri }} style={styles.miniAvatarImg} />
                                ) : (
                                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.textPrimary }}>
                                        {(myProfile?.nickname || '?').slice(0, 1).toUpperCase()}
                                    </Text>
                                )}
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.brandTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                                    LoveVault
                                </Text>
                                <Text style={{ fontSize: 11, color: colors.textSecondary }} numberOfLines={1}>
                                    {myProfile.nickname} & {partnerProfile.nickname}
                                </Text>
                            </View>
                        </Pressable>

                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Mở cài đặt"
                            hitSlop={6}
                            style={[styles.settingsBtn, { backgroundColor: colors.surfaceVariant }]}
                            onPress={() => setSettingsVisible(true)}
                        >
                            <Text style={[styles.settingsBtnText, { color: colors.textPrimary }]}>Tùy chỉnh</Text>
                        </Pressable>
                    </View>

                    <View
                        accessibilityRole="tablist"
                        style={[styles.pageSwitchTrack, { backgroundColor: colors.surfaceVariant }]}
                        onLayout={handleSwitchLayout}
                    >
                        {switchWidth > 0 && (
                            <Animated.View
                                pointerEvents="none"
                                style={[
                                    styles.pageSwitchThumb,
                                    {
                                        width: switchSegWidth,
                                        backgroundColor: colors.primary,
                                        transform: [{ translateX: thumbTranslateX }],
                                    },
                                ]}
                            />
                        )}
                        {PAGE_LABELS.map((label, idx) => {
                            const active = currentPage === idx;
                            return (
                                <Pressable
                                    key={label}
                                    accessibilityRole="tab"
                                    accessibilityState={{ selected: active }}
                                    style={styles.pageSwitchItem}
                                    onPress={() => switchHorizontalPage(idx as 0 | 1)}
                                >
                                    <Text
                                        style={{
                                            fontSize: 12,
                                            fontWeight: '700',
                                            color: active ? '#FFFFFF' : colors.textSecondary,
                                        }}
                                    >
                                        {label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>
            </View>

            {/* PAGER SWIPE TRÁI PHẢI */}
            <Animated.ScrollView
                ref={horizontalPagerRef}
                horizontal
                pagingEnabled
                scrollEnabled={pagerScrollEnabled}
                showsHorizontalScrollIndicator={false}
                bounces={false}
                decelerationRate="fast"
                disableIntervalMomentum
                snapToInterval={effectivePageWidth}
                snapToAlignment="start"
                onScroll={onPagerScroll}
                onMomentumScrollEnd={handleHorizontalMomentumEnd}
                scrollEventThrottle={16}
                onLayout={handlePagerLayout}
                directionalLockEnabled
                contentContainerStyle={{
                    width: effectivePageWidth * 2,
                }}
                style={[
                    { flex: 1, width: '100%' },
                    Platform.OS === 'web'
                        ? ({
                            scrollSnapType: 'x mandatory',
                            WebkitOverflowScrolling: 'touch',
                            overflowX: 'auto',
                        } as any)
                        : null,
                ]}
            >
                {/* PAGE 0: LOCKET */}
                <View style={pageStyle}>
                    <ScrollView
                        style={{ flex: 1 }}
                        nestedScrollEnabled
                        contentContainerStyle={[
                            styles.scrollContent,
                            isSmallScreen && { paddingHorizontal: 12 },
                        ]}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        // Web: "on-drag" tắt bàn phím ở MỌI sự kiện cuộn, kể cả khi trang tự co lại lúc bàn phím mở
                        keyboardDismissMode={Platform.OS === 'web' ? 'none' : 'on-drag'}
                        automaticallyAdjustKeyboardInsets
                        refreshControl={
                            <RefreshControl
                                refreshing={refreshing}
                                onRefresh={onRefresh}
                                tintColor={colors.primary}
                            />
                        }
                    >
                        <View style={styles.centeredSection}>
                            <LocketCameraCard
                                colors={colors}
                                isPageActive={currentPage === 0}
                                stamps={COUPLE_LOCKET_STAMPS}
                                onCapturePhotoUri={handleCapturePhotoUri}
                                onPickFromGallery={handlePickFromGallery}
                                onSwipeToDashboard={handleSwipeToDashboard}
                                onPagerLockChange={handlePagerLock}
                            />

                            <View style={styles.sectionHeaderRow}>
                                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                                    Nhật ký Locket ({mergedLocketSnaps.length})
                                </Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <View
                                        style={{
                                            width: 8,
                                            height: 8,
                                            borderRadius: 4,
                                            backgroundColor: locketLive ? '#10B981' : '#F59E0B',
                                        }}
                                    />
                                    <Text
                                        style={{
                                            fontSize: 12,
                                            fontWeight: '700',
                                            color: colors.textSecondary,
                                        }}
                                    >
                                        {locketLive ? 'Đồng bộ tức thì (Live)' : 'Đang kết nối...'}
                                    </Text>
                                </View>
                            </View>

                            {mergedLocketSnaps.length === 0 ? (
                                <View
                                    style={[
                                        styles.emptyCard,
                                        { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                                    ]}
                                >
                                    <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                                        Chưa có ảnh Locket
                                    </Text>
                                    <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center' }}>
                                        Chụp trực tiếp từ khung ngắm phía trên để gửi khoảnh khắc kèm trạng thái.
                                    </Text>
                                </View>
                            ) : (
                                mergedLocketSnaps.map((item) => (
                                    <LocketSnapCard
                                        key={item.id}
                                        snap={item}
                                        colors={colors}
                                        viewerId={currentUserId}
                                        comments={commentsBySnapId[item.id] || EMPTY_LIST}
                                        onDelete={handleDeleteLocketSnap}
                                        onReact={handleReactLocketSnap}
                                        onOpenReactions={setReactionSnapId}
                                        onOpenComments={(s) => setCommentSnapId(s.id)}
                                    />
                                ))
                            )}
                        </View>
                    </ScrollView>
                </View>

                {/* PAGE 1: KHÔNG GIAN CẶP ĐÔI */}
                <View style={pageStyle}>
                    <ScrollView
                        style={{ flex: 1 }}
                        nestedScrollEnabled
                        contentContainerStyle={[
                            styles.scrollContent,
                            isSmallScreen && { paddingHorizontal: 12 },
                        ]}
                        refreshControl={
                            <RefreshControl
                                refreshing={refreshing}
                                onRefresh={onRefresh}
                                tintColor={colors.primary}
                            />
                        }
                        showsVerticalScrollIndicator={false}
                    >
                        <View style={styles.centeredSection}>
                            <CoupleHeroCard
                                colors={colors}
                                anniversaryIso={effectiveAnniversaryIso}
                                isLoading={isLoading}
                                onPressEditAnniversary={() => {
                                    if (effectiveAnniversaryIso) {
                                        const [y, m, d] = effectiveAnniversaryIso.split('-').map(Number);
                                        if (y && m && d) {
                                            const parsedDate = new Date(y, m - 1, d);
                                            if (isValidDate(parsedDate)) setTempAnnivDate(parsedDate);
                                        }
                                    }
                                    setShowAnnivPicker(true);
                                }}
                                onPressOpenProfile={() => setProfileVisible(true)}
                                onSendMissYou={handleSendMissYou}
                            />

                            {/* THANH 4 TAB */}
                            <View style={[styles.gridTabBar, { backgroundColor: colors.surfaceVariant }]}>
                                {(
                                    [
                                        { key: 'EVENTS', label: 'Lịch hẹn' },
                                        { key: 'GOALS', label: 'Mục tiêu' },
                                        { key: 'DAILY_QA', label: 'Hỏi đáp' },
                                        { key: 'MEDIA', label: 'Album' },
                                    ] as const
                                ).map((tab) => {
                                    const active = activeTab === tab.key;
                                    return (
                                        <Pressable
                                            key={tab.key}
                                            style={[
                                                styles.gridTabItem,
                                                active && [styles.gridTabItemActive, { backgroundColor: colors.surface }],
                                            ]}
                                            onPress={() => setActiveTab(tab.key)}
                                        >
                                            <Text
                                                style={{
                                                    fontSize: isSmallScreen ? 12 : 13,
                                                    fontWeight: active ? '700' : '500',
                                                    color: active ? colors.textPrimary : colors.textSecondary,
                                                }}
                                                numberOfLines={1}
                                            >
                                                {tab.label}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>

                            {/* TAB 1: LỊCH HẸN & LẬP KẾ HOẠCH ĐI CHƠI */}
                            {activeTab === 'EVENTS' && (
                                <View style={styles.sectionWrap}>
                                    <View style={styles.sectionHeaderRow}>
                                        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                                            Lịch hẹn ({filteredEvents.length})
                                        </Text>
                                        <View style={styles.actionGroupWrap}>
                                            <Pressable
                                                style={[
                                                    styles.addBtn,
                                                    { backgroundColor: colors.primaryContainer, paddingHorizontal: 12 },
                                                ]}
                                                onPress={() =>
                                                    setFormModal({
                                                        visible: true,
                                                        mode: 'EVENT',
                                                        initialEventCategory: 'DATE_PLAN',
                                                        editingEvent: null,
                                                    })
                                                }
                                            >
                                                <Text
                                                    style={{
                                                        color: colors.onPrimaryContainer,
                                                        fontSize: 12,
                                                        fontWeight: '700',
                                                    }}
                                                >
                                                    🥂 + Lên kèo đi chơi
                                                </Text>
                                            </Pressable>

                                            <Pressable
                                                style={[
                                                    styles.addBtn,
                                                    { backgroundColor: colors.primary, paddingHorizontal: 12 },
                                                ]}
                                                onPress={() =>
                                                    setFormModal({
                                                        visible: true,
                                                        mode: 'EVENT',
                                                        initialEventCategory: 'ANNIVERSARY',
                                                        editingEvent: null,
                                                    })
                                                }
                                            >
                                                <Text style={styles.addBtnText}>+ Sự kiện</Text>
                                            </Pressable>
                                        </View>
                                    </View>

                                    <View style={styles.mediaFilterRow}>
                                        {(
                                            [
                                                { key: 'ALL', label: `Tất cả (${events.length})` },
                                                {
                                                    key: 'DATE_PLAN',
                                                    label: `🥂 Kế hoạch đi chơi (${events.filter((e) => e.category === 'DATE_PLAN').length})`,
                                                },
                                                {
                                                    key: 'MILESTONE',
                                                    label: `💍 Kỷ niệm & Sinh nhật (${events.filter((e) => e.category !== 'DATE_PLAN').length})`,
                                                },
                                            ] as const
                                        ).map((f) => {
                                            const active = eventFilter === f.key;
                                            return (
                                                <Pressable
                                                    key={f.key}
                                                    style={[
                                                        styles.mediaFilterChip,
                                                        { backgroundColor: active ? colors.primary : colors.surfaceVariant },
                                                    ]}
                                                    onPress={() => setEventFilter(f.key)}
                                                >
                                                    <Text
                                                        style={{
                                                            fontSize: 12,
                                                            fontWeight: '600',
                                                            color: active ? '#FFFFFF' : colors.textSecondary,
                                                        }}
                                                    >
                                                        {f.label}
                                                    </Text>
                                                </Pressable>
                                            );
                                        })}
                                    </View>

                                    {filteredEvents.length === 0 ? (
                                        <View
                                            style={[
                                                styles.emptyCard,
                                                { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                                            ]}
                                        >
                                            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                                                Chưa có lịch hẹn nào
                                            </Text>
                                            <Text
                                                style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center' }}
                                            >
                                                Bấm "+ Lên kèo đi chơi" để lập kế hoạch đi ăn, đi uống kèm địa chỉ Google Maps.
                                            </Text>
                                        </View>
                                    ) : (
                                        filteredEvents.map((item) => {
                                            const isDatePlan = item.category === 'DATE_PLAN';

                                            if (isDatePlan) {
                                                return (
                                                    <DatePlanTicketCard
                                                        key={item.id}
                                                        item={item}
                                                        colors={colors}
                                                        onEdit={(editedItem) =>
                                                            setFormModal({
                                                                visible: true,
                                                                mode: 'EVENT',
                                                                initialEventCategory: 'DATE_PLAN',
                                                                editingEvent: editedItem,
                                                            })
                                                        }
                                                        onDelete={(id) => deleteEvent(id)}
                                                    />
                                                );
                                            }

                                            const daysLeft = computeDaysUntilNextOccurrence(item.eventDate, true);
                                            const isTestingThis = testingAiEventId === item.id;

                                            return (
                                                <Pressable
                                                    key={item.id}
                                                    style={[
                                                        styles.itemCard,
                                                        { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                                                    ]}
                                                    onPress={() =>
                                                        setFormModal({
                                                            visible: true,
                                                            mode: 'EVENT',
                                                            initialEventCategory: item.category as any,
                                                            editingEvent: item,
                                                        })
                                                    }
                                                >
                                                    <View style={styles.eventMainRow}>
                                                        <View style={{ flex: 1, paddingRight: 10 }}>
                                                            <Text style={[styles.cardMainTitle, { color: colors.textPrimary }]}>
                                                                {item.category === 'BIRTHDAY' ? '🎂 ' : '💍 '}
                                                                {item.title}
                                                            </Text>
                                                            <Text
                                                                style={{ fontSize: 12, color: colors.textSecondary, marginTop: 3 }}
                                                            >
                                                                📅 {item.eventDate} • ⏰ Nhắc lúc {item.notifyAtTime}
                                                            </Text>
                                                        </View>

                                                        <View
                                                            style={[
                                                                styles.daysLeftBadge,
                                                                { backgroundColor: colors.primaryContainer },
                                                            ]}
                                                        >
                                                            <Text
                                                                style={{
                                                                    fontSize: 13,
                                                                    fontWeight: '800',
                                                                    color: colors.onPrimaryContainer,
                                                                }}
                                                            >
                                                                {daysLeft === 0 ? 'Hôm nay' : `${daysLeft} ngày`}
                                                            </Text>
                                                        </View>
                                                    </View>

                                                    {Boolean(item.customMessage) && (
                                                        <Text
                                                            style={[
                                                                styles.subtleReminderNote,
                                                                {
                                                                    color: colors.textSecondary,
                                                                    borderTopColor: colors.borderSubtle,
                                                                },
                                                            ]}
                                                        >
                                                            {item.customMessage}
                                                        </Text>
                                                    )}

                                                    <View style={styles.cardBottomActions}>
                                                        <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                                                            {item.category === 'BIRTHDAY' ? 'Sinh nhật hàng năm' : 'Kỷ niệm'}
                                                        </Text>
                                                        <View style={styles.eventActionBtnGroup}>
                                                            <Pressable
                                                                hitSlop={10}
                                                                disabled={isTestingThis}
                                                                onPress={() => void handleTestAiOnEvent(item)}
                                                            >
                                                                {isTestingThis ? (
                                                                    <ActivityIndicator size="small" color={colors.primary} />
                                                                ) : (
                                                                    <Text
                                                                        style={{
                                                                            color: colors.primary,
                                                                            fontSize: 12,
                                                                            fontWeight: '600',
                                                                        }}
                                                                    >
                                                                        Thử lời nhắc AI
                                                                    </Text>
                                                                )}
                                                            </Pressable>
                                                            <Pressable hitSlop={10} onPress={() => deleteEvent(item.id)}>
                                                                <Text
                                                                    style={{ color: colors.error, fontSize: 12, fontWeight: '600' }}
                                                                >
                                                                    Xóa
                                                                </Text>
                                                            </Pressable>
                                                        </View>
                                                    </View>
                                                </Pressable>
                                            );
                                        })
                                    )}
                                </View>
                            )}

                            {/* TAB 2: MỤC TIÊU & QUỸ CHUNG MOMO */}
                            {activeTab === 'GOALS' && (
                                <View style={styles.sectionWrap}>
                                    {isMomoFundEnabled && (
                                        <View
                                            style={[
                                                styles.itemCard,
                                                {
                                                    backgroundColor: '#FFF0F6',
                                                    borderColor: '#F472B6',
                                                    marginBottom: 16,
                                                },
                                            ]}
                                        >
                                            {lastUndoableTx && (
                                                <View
                                                    style={{
                                                        flexDirection: 'row',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        backgroundColor: '#FEF3C7',
                                                        borderWidth: 1,
                                                        borderColor: '#F59E0B',
                                                        borderRadius: 12,
                                                        paddingHorizontal: 12,
                                                        paddingVertical: 10,
                                                        marginBottom: 12,
                                                        gap: 8,
                                                    }}
                                                >
                                                    <Text style={{ flex: 1, fontSize: 12, color: '#92400E', fontWeight: '600' }}>
                                                        Vừa {lastUndoableTx.type === 'IN' ? '+' : '-'}
                                                        {lastUndoableTx.amount.toLocaleString('vi-VN')}đ ({lastUndoableTx.goalTitle})
                                                    </Text>
                                                    <Pressable
                                                        style={{
                                                            backgroundColor: '#D97706',
                                                            paddingHorizontal: 10,
                                                            paddingVertical: 6,
                                                            borderRadius: 8,
                                                        }}
                                                        onPress={() => {
                                                            const targetGoal = goals.find((g) => g.id === lastUndoableTx.goalId);
                                                            const targetTx =
                                                                targetGoal?.momoTransactions?.find((t) => t.id === lastUndoableTx.txId) ||
                                                                targetGoal?.momoTransactions?.find(
                                                                    (t) =>
                                                                        t.type === lastUndoableTx.type &&
                                                                        Number(t.amount) === Number(lastUndoableTx.amount),
                                                                );
                                                            if (targetGoal && targetTx) {
                                                                void handleUndoGoalTransaction(targetGoal, targetTx);
                                                            } else {
                                                                setLastUndoableTx(null);
                                                            }
                                                        }}
                                                    >
                                                        <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
                                                            ↩ Hoàn tác
                                                        </Text>
                                                    </Pressable>
                                                </View>
                                            )}
                                            <View style={styles.cardTopRow}>
                                                <View style={{ flex: 1, paddingRight: 8 }}>
                                                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#A50064' }}>
                                                        QUỸ CHUNG MOMO CẶP ĐÔI
                                                    </Text>
                                                    <Text
                                                        style={{
                                                            fontSize: 16,
                                                            fontWeight: '800',
                                                            color: '#1E293B',
                                                            marginTop: 2,
                                                        }}
                                                    >
                                                        {momoFund?.holderName || 'Quỹ chung hai đứa'}
                                                    </Text>
                                                    <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                                                        {momoFund?.holderPhone
                                                            ? `Chủ quỹ: ${momoFund.holderPhone}`
                                                            : 'Chưa gắn SĐT MoMo • Bấm Cấu hình để liên kết'}
                                                    </Text>
                                                </View>

                                                <Pressable
                                                    style={{
                                                        backgroundColor: '#A50064',
                                                        paddingHorizontal: 12,
                                                        paddingVertical: 7,
                                                        borderRadius: 14,
                                                    }}
                                                    onPress={() => setSettingsVisible(true)}
                                                >
                                                    <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>
                                                        Cấu hình / Tắt
                                                    </Text>
                                                </Pressable>
                                            </View>

                                            <Text
                                                style={{
                                                    fontSize: 11,
                                                    fontWeight: '600',
                                                    color: '#831843',
                                                    marginTop: 8,
                                                    marginBottom: 6,
                                                }}
                                            >
                                                Nạp nhanh vào mục tiêu đầu tiên qua App MoMo:
                                            </Text>
                                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                                {(momoFund?.quickAmounts || [50000, 100000, 200000, 500000]).map((amt) => (
                                                    <Pressable
                                                        key={amt}
                                                        style={{
                                                            backgroundColor: '#FFFFFF',
                                                            borderWidth: 1,
                                                            borderColor: '#F472B6',
                                                            paddingHorizontal: 10,
                                                            paddingVertical: 6,
                                                            borderRadius: 10,
                                                        }}
                                                        onPress={() => void handleOpenMomoAndContribute(amt, goals[0])}
                                                    >
                                                        <Text style={{ color: '#A50064', fontSize: 12, fontWeight: '700' }}>
                                                            +{amt / 1000}k MoMo
                                                        </Text>
                                                    </Pressable>
                                                ))}
                                            </View>
                                        </View>
                                    )}

                                    <View style={styles.sectionHeaderRow}>
                                        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                                            Kế hoạch chung ({goals.length})
                                        </Text>
                                        <Pressable
                                            style={[styles.addBtn, { backgroundColor: colors.primary }]}
                                            onPress={() =>
                                                setFormModal({ visible: true, mode: 'GOAL', editingGoal: null })
                                            }
                                        >
                                            <Text style={styles.addBtnText}>Thêm mục tiêu</Text>
                                        </Pressable>
                                    </View>

                                    {goals.length === 0 ? (
                                        <View
                                            style={[
                                                styles.emptyCard,
                                                { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                                            ]}
                                        >
                                            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                                                Chưa có mục tiêu nào
                                            </Text>
                                            <Text
                                                style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center' }}
                                            >
                                                Đặt mục tiêu tiết kiệm hoặc chuyến đi sắp tới của hai bạn.
                                            </Text>
                                        </View>
                                    ) : (
                                        goals.map((goal) => {
                                            const goalTarget = Number(goal.targetAmount) || 0;
                                            const goalCurrent = Number(goal.currentAmount) || 0;
                                            const safeTarget = Math.max(1, goalTarget);
                                            const rawPercent = (goalCurrent / safeTarget) * 100;
                                            const clampedPercent = Math.min(100, Math.max(0, rawPercent));
                                            const remainingAmount = Math.max(0, goalTarget - goalCurrent);
                                            const isMomoGoal = isMomoFundEnabled && goal.isMomoLinked !== false;

                                            return (
                                                <View
                                                    key={goal.id}
                                                    style={[
                                                        styles.itemCard,
                                                        { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                                                        goal.isCompleted && { opacity: 0.72 },
                                                    ]}
                                                >
                                                    <View style={styles.cardTopRow}>
                                                        <Pressable
                                                            style={styles.goalCheckRow}
                                                            onPress={() => void handleToggleGoalCheckbox(goal)}
                                                        >
                                                            <View
                                                                style={[
                                                                    styles.checkbox,
                                                                    { borderColor: isMomoGoal ? '#A50064' : colors.primary },
                                                                    goal.isCompleted && {
                                                                        backgroundColor: isMomoGoal ? '#A50064' : colors.primary,
                                                                    },
                                                                ]}
                                                            >
                                                                {goal.isCompleted && (
                                                                    <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '800' }}>
                                                                        ✓
                                                                    </Text>
                                                                )}
                                                            </View>
                                                            <View style={{ flex: 1 }}>
                                                                <Text
                                                                    style={[
                                                                        styles.cardMainTitle,
                                                                        { color: colors.textPrimary },
                                                                        goal.isCompleted && { textDecorationLine: 'line-through' },
                                                                    ]}
                                                                >
                                                                    {goal.title}
                                                                </Text>
                                                                {isMomoGoal && (
                                                                    <Text
                                                                        style={{
                                                                            fontSize: 11,
                                                                            fontWeight: '700',
                                                                            color: '#A50064',
                                                                            marginTop: 2,
                                                                        }}
                                                                    >
                                                                        Quỹ tiết kiệm MoMo • Còn thiếu{' '}
                                                                        {remainingAmount.toLocaleString('vi-VN')}đ
                                                                    </Text>
                                                                )}
                                                            </View>
                                                        </Pressable>

                                                        <View style={{ flexDirection: 'row', gap: 14 }}>
                                                            <Pressable
                                                                hitSlop={8}
                                                                onPress={() =>
                                                                    setFormModal({
                                                                        visible: true,
                                                                        mode: 'GOAL',
                                                                        editingGoal: goal,
                                                                    })
                                                                }
                                                            >
                                                                <Text
                                                                    style={{ color: colors.primary, fontSize: 12, fontWeight: '600' }}
                                                                >
                                                                    Sửa
                                                                </Text>
                                                            </Pressable>

                                                            <Pressable hitSlop={8} onPress={() => deleteGoal(goal.id)}>
                                                                <Text
                                                                    style={{ color: colors.error, fontSize: 12, fontWeight: '600' }}
                                                                >
                                                                    Xóa
                                                                </Text>
                                                            </Pressable>
                                                        </View>
                                                    </View>

                                                    <View style={styles.goalProgressSection}>
                                                        <View style={styles.cardTopRow}>
                                                            <Text
                                                                style={{
                                                                    fontSize: 12,
                                                                    fontWeight: '600',
                                                                    color: colors.textSecondary,
                                                                }}
                                                            >
                                                                {(goal.currentAmount ?? 0).toLocaleString('vi-VN')} /{' '}
                                                                {(goal.targetAmount ?? 0).toLocaleString('vi-VN')} {goal.unitLabel}
                                                            </Text>
                                                            <Text
                                                                style={{
                                                                    fontSize: 13,
                                                                    fontWeight: '800',
                                                                    color: isMomoGoal ? '#A50064' : colors.textPrimary,
                                                                }}
                                                            >
                                                                {clampedPercent.toFixed(1)}%
                                                            </Text>
                                                        </View>
                                                        <View
                                                            style={[
                                                                styles.progressBarBg,
                                                                {
                                                                    backgroundColor: colors.surfaceVariant,
                                                                    height: 8,
                                                                    borderRadius: 4,
                                                                },
                                                            ]}
                                                        >
                                                            <View
                                                                style={[
                                                                    styles.progressBarFill,
                                                                    {
                                                                        backgroundColor: goal.isCompleted
                                                                            ? colors.success
                                                                            : isMomoGoal
                                                                                ? '#A50064'
                                                                                : colors.primary,
                                                                        width: `${clampedPercent}%`,
                                                                    },
                                                                ]}
                                                            />
                                                        </View>
                                                    </View>

                                                    {isMomoGoal && (
                                                        <View style={styles.momoActionsRow}>
                                                            <Pressable
                                                                style={styles.momoActionBtnIn}
                                                                onPress={() => {
                                                                    setTxAmountInput('');
                                                                    setTxNoteInput('');
                                                                    setMomoTxModal({ visible: true, goal, type: 'IN' });
                                                                }}
                                                            >
                                                                <Text style={{ fontSize: 12, fontWeight: '700', color: '#15803D' }}>
                                                                    + Chuyển vào
                                                                </Text>
                                                            </Pressable>

                                                            <Pressable
                                                                style={styles.momoActionBtnOut}
                                                                onPress={() => {
                                                                    setTxAmountInput('');
                                                                    setTxNoteInput('');
                                                                    setMomoTxModal({ visible: true, goal, type: 'OUT' });
                                                                }}
                                                            >
                                                                <Text style={{ fontSize: 12, fontWeight: '700', color: '#B91C1C' }}>
                                                                    - Rút chi tiêu
                                                                </Text>
                                                            </Pressable>

                                                            <Pressable
                                                                style={styles.momoActionBtnScan}
                                                                onPress={() => void handleAutoScanMomoClipboard(goal)}
                                                            >
                                                                <Text style={{ fontSize: 11, fontWeight: '700', color: '#A50064' }}>
                                                                    Quét GD MoMo
                                                                </Text>
                                                            </Pressable>
                                                        </View>
                                                    )}

                                                    {isMomoGoal &&
                                                        goal.momoTransactions &&
                                                        goal.momoTransactions.length > 0 && (
                                                            <View
                                                                style={{
                                                                    marginTop: 10,
                                                                    paddingTop: 8,
                                                                    borderTopWidth: StyleSheet.hairlineWidth,
                                                                    borderTopColor: colors.borderSubtle,
                                                                }}
                                                            >
                                                                {goal.momoTransactions.slice(0, 3).map((tx) => (
                                                                    <View
                                                                        key={tx.id}
                                                                        style={{
                                                                            flexDirection: 'row',
                                                                            alignItems: 'center',
                                                                            justifyContent: 'space-between',
                                                                            gap: 8,
                                                                            marginTop: 6,
                                                                        }}
                                                                    >
                                                                        <Text
                                                                            style={{
                                                                                fontSize: 11,
                                                                                color: colors.textSecondary,
                                                                                flex: 1,
                                                                            }}
                                                                            numberOfLines={1}
                                                                        >
                                                                            {tx.actor}: {tx.note}
                                                                        </Text>
                                                                        <Text
                                                                            style={{
                                                                                fontSize: 11,
                                                                                fontWeight: '700',
                                                                                color: tx.type === 'IN' ? '#16A34A' : '#DC2626',
                                                                            }}
                                                                        >
                                                                            {tx.type === 'IN' ? '+' : '-'}
                                                                            {(tx.amount ?? 0).toLocaleString('vi-VN')}đ
                                                                        </Text>
                                                                        <Pressable
                                                                            hitSlop={6}
                                                                            style={{
                                                                                backgroundColor: colors.surfaceVariant,
                                                                                paddingHorizontal: 7,
                                                                                paddingVertical: 2,
                                                                                borderRadius: 6,
                                                                            }}
                                                                            onPress={() => void handleUndoGoalTransaction(goal, tx)}
                                                                        >
                                                                            <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textPrimary }}>
                                                                                Hoàn tác
                                                                            </Text>
                                                                        </Pressable>
                                                                    </View>
                                                                ))}
                                                            </View>
                                                        )}

                                                    <Text
                                                        style={{ fontSize: 11, color: colors.textSecondary, marginTop: 8 }}
                                                    >
                                                        Hạn định: {goal.targetDate}
                                                    </Text>

                                                    {isMomoGoal && !goal.isCompleted && (
                                                        <View
                                                            style={{
                                                                flexDirection: 'row',
                                                                flexWrap: 'wrap',
                                                                alignItems: 'center',
                                                                gap: 6,
                                                                marginTop: 10,
                                                            }}
                                                        >
                                                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#A50064' }}>
                                                                Nạp MoMo:
                                                            </Text>
                                                            {(momoFund?.quickAmounts || [50000, 100000, 200000, 500000])
                                                                .slice(0, 4)
                                                                .map((amt) => (
                                                                    <Pressable
                                                                        key={`${goal.id}_${amt}`}
                                                                        style={{
                                                                            backgroundColor: '#FFF0F6',
                                                                            borderWidth: 1,
                                                                            borderColor: '#F472B6',
                                                                            paddingHorizontal: 9,
                                                                            paddingVertical: 4,
                                                                            borderRadius: 10,
                                                                        }}
                                                                        onPress={() => void handleOpenMomoAndContribute(amt, goal)}
                                                                    >
                                                                        <Text
                                                                            style={{ color: '#A50064', fontSize: 11, fontWeight: '700' }}
                                                                        >
                                                                            +{amt / 1000}k
                                                                        </Text>
                                                                    </Pressable>
                                                                ))}
                                                        </View>
                                                    )}
                                                </View>
                                            );
                                        })
                                    )}
                                </View>
                            )}

                            {/* TAB 3: HỎI ĐÁP REALTIME WEBSOCKET */}
                            {activeTab === 'DAILY_QA' && (
                                <DailyQASection
                                    colors={colors}
                                    myNickname={myProfile.nickname}
                                    partnerNickname={partnerProfile.nickname}
                                    activeQA={activeQA}
                                    qaFilter={qaFilter}
                                    qaHistory={qaHistory}
                                    socketConnected={socketConnected}
                                    partnerTypingName={partnerTypingName}
                                    totalQuestionsCount={totalQuestionsCount}
                                    completedBothCount={completedBothCount}
                                    onTyping={notifyTyping}
                                    onSubmitAnswer={submitAnswer}
                                    onRollQuestion={rollQuestion}
                                    onSelectHistoryItem={selectQuestionFromHistory}
                                />
                            )}

                            {/* TAB 4: ALBUM ẢNH & VIDEO */}
                            {activeTab === 'MEDIA' && (
                                <RedesignedAlbumSection
                                    colors={colors}
                                    mediaList={mergedMediaList}
                                    categories={albumCategories}
                                    selectedCategory={selectedAlbumCategory}
                                    mediaFilter={mediaFilter}
                                    uploading={uploadingMedia}
                                    onSelectCategory={setSelectedAlbumCategory}
                                    onChangeFilter={setMediaFilter}
                                    onCreateCategory={() => setCreateCategoryModalVisible(true)}
                                    onPickMedia={(type) => void handlePickAndSaveAlbumMedia(type)}
                                    onOpenMedia={setSelectedMedia}
                                    onDeleteCategory={handleDeleteAlbumCategory}
                                />
                            )}
                        </View>
                    </ScrollView>
                </View>
            </Animated.ScrollView>

            {Platform.OS === 'android' && showAnnivPicker && (
                <DateTimePicker
                    value={tempAnnivDate}
                    mode="date"
                    maximumDate={new Date()}
                    onChange={onAnnivPickerChange}
                />
            )}

            {Platform.OS === 'ios' && (
                <Modal visible={showAnnivPicker} transparent animationType="slide">
                    <View style={[styles.iosSheetBackdrop, { backgroundColor: colors.backdrop }]}>
                        <View style={[styles.iosSheetBox, { backgroundColor: colors.surface }]}>
                            <View style={styles.iosSheetHeader}>
                                <Pressable onPress={() => setShowAnnivPicker(false)}>
                                    <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Hủy</Text>
                                </Pressable>
                                <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>
                                    Ngày bắt đầu
                                </Text>
                                <Pressable
                                    onPress={() => {
                                        setShowAnnivPicker(false);
                                        void handleSaveAnniversary(tempAnnivDate);
                                    }}
                                >
                                    <Text style={{ color: colors.primary, fontWeight: '700' }}>Lưu</Text>
                                </Pressable>
                            </View>
                            <DateTimePicker
                                value={tempAnnivDate}
                                mode="date"
                                display="spinner"
                                maximumDate={new Date()}
                                onChange={onAnnivPickerChange}
                            />
                        </View>
                    </View>
                </Modal>
            )}

            {Platform.OS === 'web' && (
                <Modal
                    visible={showAnnivPicker}
                    transparent
                    animationType="fade"
                    onRequestClose={() => setShowAnnivPicker(false)}
                >
                    <View style={[styles.iosSheetBackdrop, { backgroundColor: colors.backdrop }]}>
                        <View
                            style={[
                                styles.iosSheetBox,
                                { backgroundColor: colors.surface, maxWidth: 460, width: '100%', alignSelf: 'center' },
                            ]}
                        >
                            <View style={styles.iosSheetHeader}>
                                <Pressable onPress={() => setShowAnnivPicker(false)}>
                                    <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Hủy</Text>
                                </Pressable>
                                <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>
                                    Ngày bắt đầu
                                </Text>
                                <Pressable
                                    onPress={() => {
                                        setShowAnnivPicker(false);
                                        void handleSaveAnniversary(tempAnnivDate);
                                    }}
                                >
                                    <Text style={{ color: colors.primary, fontWeight: '700' }}>Lưu</Text>
                                </Pressable>
                            </View>
                            {React.createElement('input', {
                                type: 'date',
                                value: toLocalIsoDate(tempAnnivDate),
                                max: toLocalIsoDate(new Date()),
                                onChange: (e: any) => {
                                    const value: string = e?.target?.value || '';
                                    if (!value) return;
                                    const [y, m, d] = value.split('-').map(Number);
                                    if (y && m && d) {
                                        const parsedDate = new Date(y, m - 1, d);
                                        if (isValidDate(parsedDate)) setTempAnnivDate(parsedDate);
                                    }
                                },
                                style: {
                                    margin: 16,
                                    padding: 12,
                                    fontSize: 18,
                                    borderRadius: 12,
                                    border: `1px solid ${colors.textSecondary}`,
                                    backgroundColor: 'transparent',
                                    color: colors.textPrimary,
                                },
                            })}
                        </View>
                    </View>
                </Modal>
            )}

            <ProfileModal
                visible={profileVisible}
                colors={colors}
                coupleId={coupleId}
                onClose={() => setProfileVisible(false)}
            />

            <SettingsModal
                visible={settingsVisible}
                colors={colors}
                onClose={() => setSettingsVisible(false)}
                onOpenFullProfile={() => setProfileVisible(true)}
                onLogout={logout}
                onExportBackup={exportBackupJson}
                onImportBackup={importBackupJson}
            />
            {/* MODAL GHI NHẬN CHUYỂN VÀO / RÚT RA QUỸ MỤC TIÊU MOMO */}
            <Modal
                visible={momoTxModal.visible}
                transparent
                animationType="fade"
                onRequestClose={() => {
                    setTxError('');
                    setMomoTxModal({ visible: false, goal: null, type: 'IN' });
                }}
            >
                <View style={[styles.mediaModalBackdrop, { backgroundColor: colors.backdrop }]}>
                    <View style={[styles.mediaModalCard, { backgroundColor: colors.surface }]}>
                        <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
                            <Text style={[styles.cardMainTitle, { color: colors.textPrimary, marginBottom: 4 }]}>
                                {momoTxModal.type === 'IN'
                                    ? 'Chuyển tiền vào Quỹ mục tiêu'
                                    : 'Rút tiền từ Quỹ mục tiêu'}
                            </Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 12 }}>
                                Mục tiêu: {momoTxModal.goal?.title}
                            </Text>

                            <TextInput
                                style={[
                                    styles.qaInput,
                                    { borderColor: colors.outline, color: colors.textPrimary, marginBottom: 10 },
                                ]}
                                keyboardType="numeric"
                                placeholder="Nhập số tiền (VD: 200000)"
                                placeholderTextColor={colors.textSecondary}
                                value={txAmountInput}
                                onChangeText={(t) => {
                                    setTxError('');
                                    setTxAmountInput(t.replace(/[^0-9]/g, ''));
                                }}
                            />

                            <TextInput
                                style={[styles.qaInput, { borderColor: colors.outline, color: colors.textPrimary }]}
                                placeholder="Nội dung giao dịch (VD: Góp quỹ tháng 10)"
                                placeholderTextColor={colors.textSecondary}
                                value={txNoteInput}
                                onChangeText={setTxNoteInput}
                            />

                            {momoTxModal.type === 'IN' &&
                                Number(txAmountInput) > 0 &&
                                Boolean(momoFund?.holderPhone?.trim()) && (
                                    <View style={{ alignItems: 'center', marginTop: 12 }}>
                                        <QrImage
                                            uri={buildDynamicMomoQrUrl({
                                                bankBin: momoFund?.qrBankBin || '971025',
                                                accountNo: momoFund!.holderPhone.trim(),
                                                accountName:
                                                    momoFund?.qrAccountName || momoFund?.holderName,
                                                amount: Number(txAmountInput),
                                                note:
                                                    txNoteInput.trim() ||
                                                    `Gop quy ${momoTxModal.goal?.title || ''}`,
                                            })}
                                            width={200}
                                            height={230}
                                        />
                                        <Pressable
                                            style={[styles.addBtn, { backgroundColor: '#A50064', marginTop: 8 }]}
                                            onPress={() =>
                                                void saveQrImage(buildDynamicMomoQrUrl({
                                                    bankBin: momoFund?.qrBankBin || '971025',
                                                    accountNo: momoFund!.holderPhone.trim(),
                                                    accountName: momoFund?.qrAccountName || momoFund?.holderName,
                                                    amount: Number(txAmountInput),
                                                    note: txNoteInput.trim() || `Gop quy ${momoTxModal.goal?.title || ''}`,
                                                }))
                                            }
                                        >
                                            <Text style={styles.addBtnText}>⬇ Lưu ảnh QR</Text>
                                        </Pressable>
                                        <Text
                                            style={{
                                                fontSize: 11,
                                                color: '#A50064',
                                                fontWeight: '700',
                                                marginTop: 6,
                                                textAlign: 'center',
                                            }}
                                        >
                                            Lưu ảnh QR rồi quét trong MoMo để có sẵn số tiền:
                                        </Text>
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                flexWrap: 'wrap',
                                                justifyContent: 'center',
                                                gap: 6,
                                                marginTop: 8,
                                            }}
                                        >
                                            {QUICK_BANK_APPS.map((b) => (
                                                <Pressable
                                                    key={b.id}
                                                    style={{
                                                        backgroundColor: b.bg,
                                                        paddingHorizontal: 9,
                                                        paddingVertical: 5,
                                                        borderRadius: 8,
                                                    }}
                                                    onPress={() =>
                                                        void openVietQrBankingApp({
                                                            appCode: b.id,
                                                            bankBin: momoFund?.qrBankBin || '971025',
                                                            accountNo: momoFund!.holderPhone.trim(),
                                                            amount: Number(txAmountInput),
                                                            note:
                                                                txNoteInput.trim() ||
                                                                `Gop quy ${momoTxModal.goal?.title || ''}`,
                                                        })
                                                    }
                                                >
                                                    <Text
                                                        style={{
                                                            color: b.color,
                                                            fontSize: 11,
                                                            fontWeight: '700',
                                                        }}
                                                    >
                                                        {b.label}
                                                    </Text>
                                                </Pressable>
                                            ))}
                                        </View>
                                    </View>
                                )}

                            {Boolean(txError) && (
                                <Text style={{ color: colors.error, fontSize: 12, marginTop: 8 }}>
                                    {txError}
                                </Text>
                            )}

                            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
                                <Pressable
                                    style={[styles.addBtn, { backgroundColor: colors.surfaceVariant, flex: 1 }]}
                                    onPress={() => {
                                        setTxError('');
                                        setMomoTxModal({ visible: false, goal: null, type: 'IN' });
                                    }}
                                >
                                    <Text style={{ color: colors.textPrimary, fontWeight: '600', fontSize: 12 }}>
                                        Hủy
                                    </Text>
                                </Pressable>

                                <Pressable
                                    style={[
                                        styles.addBtn,
                                        {
                                            backgroundColor:
                                                momoTxModal.type === 'IN' ? '#A50064' : colors.error,
                                            flex: 1.5,
                                        },
                                    ]}
                                    onPress={async () => {
                                        const num = Number(txAmountInput);
                                        if (!momoTxModal.goal || !num || num <= 0) {
                                            setTxError('Vui lòng nhập số tiền lớn hơn 0.');
                                            return;
                                        }
                                        const targetGoal = momoTxModal.goal;
                                        const txType = momoTxModal.type;
                                        const noteVal =
                                            txNoteInput.trim() ||
                                            (txType === 'IN' ? 'Chuyển vào quỹ' : 'Rút chi tiêu');

                                        await recordGoalMomoTransaction(
                                            targetGoal.id,
                                            txType,
                                            num,
                                            noteVal,
                                        );

                                        setLastUndoableTx({
                                            goalId: targetGoal.id,
                                            goalTitle: targetGoal.title,
                                            txId: `undo_${Date.now()}`,
                                            type: txType,
                                            amount: num,
                                            note: noteVal,
                                        });

                                        setTxError('');
                                        setMomoTxModal({ visible: false, goal: null, type: 'IN' });
                                    }}
                                >
                                    <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12 }}>
                                        {momoTxModal.type === 'IN'
                                            ? 'Cộng vào mục tiêu'
                                            : 'Trừ khỏi mục tiêu'}
                                    </Text>
                                </Pressable>
                            </View>
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* MODAL XÁC NHẬN NẠP QUỸ MOMO + MỞ APP NGÂN HÀNG / MOMO */}
            <Modal
                visible={momoConfirmModal.visible}
                transparent
                animationType="fade"
                onRequestClose={() => setMomoConfirmModal((prev) => ({ ...prev, visible: false }))}
            >
                <View style={[styles.mediaModalBackdrop, { backgroundColor: colors.backdrop }]}>
                    <View style={[styles.mediaModalCard, { backgroundColor: colors.surface }]}>
                        <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
                            <Text style={[styles.cardMainTitle, { color: colors.textPrimary, marginBottom: 6 }]}>
                                {momoConfirmModal.kind === 'SETUP_REQUIRED'
                                    ? 'Chưa thiết lập Quỹ MoMo'
                                    : 'Chuyển tiền vào Quỹ chung MoMo'}
                            </Text>

                            {momoConfirmModal.kind === 'SETUP_REQUIRED' ? (
                                <>
                                    <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19 }}>
                                        Hãy vào mục Tùy chỉnh để tải ảnh QR MoMo hoặc nhập SĐT MoMo giữ quỹ của hai bạn.
                                    </Text>
                                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
                                        <Pressable
                                            style={[styles.addBtn, { backgroundColor: colors.surfaceVariant, flex: 1 }]}
                                            onPress={() =>
                                                setMomoConfirmModal((prev) => ({ ...prev, visible: false }))
                                            }
                                        >
                                            <Text style={{ color: colors.textPrimary, fontWeight: '600', fontSize: 12 }}>
                                                Đóng
                                            </Text>
                                        </Pressable>
                                        <Pressable
                                            style={[styles.addBtn, { backgroundColor: '#A50064', flex: 1.4 }]}
                                            onPress={() => {
                                                setMomoConfirmModal((prev) => ({ ...prev, visible: false }));
                                                setSettingsVisible(true);
                                            }}
                                        >
                                            <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12 }}>
                                                Mở Tùy chỉnh
                                            </Text>
                                        </Pressable>
                                    </View>
                                </>
                            ) : (
                                (() => {
                                    const accountNo = momoFund?.holderPhone?.trim() || '';
                                    const bankBin = momoFund?.qrBankBin || '971025';
                                    const dynamicQrUrl = accountNo
                                        ? buildDynamicMomoQrUrl({
                                            bankBin,
                                            accountNo,
                                            accountName:
                                                momoFund?.qrAccountName || momoFund?.holderName,
                                            amount: momoConfirmModal.amount,
                                            note: momoConfirmModal.transferNote,
                                        })
                                        : null;

                                    return (
                                        <>
                                            {dynamicQrUrl && (
                                                <View style={{ alignItems: 'center', marginVertical: 8 }}>
                                                    <QrImage uri={dynamicQrUrl} width={215} height={245} />
                                                    <Pressable
                                                        style={[styles.addBtn, { backgroundColor: '#A50064', marginTop: 8 }]}
                                                        onPress={() =>
                                                            void saveQrImage(dynamicQrUrl)
                                                        }
                                                    >
                                                        <Text style={styles.addBtnText}>⬇ Lưu ảnh QR</Text>
                                                    </Pressable>
                                                    <Text
                                                        style={{
                                                            fontSize: 11,
                                                            color: '#A50064',
                                                            fontWeight: '700',
                                                            marginTop: 6,
                                                            textAlign: 'center',
                                                        }}
                                                    >
                                                        Lưu ảnh QR rồi quét trong MoMo để có sẵn số tiền:
                                                    </Text>

                                                    <View
                                                        style={{
                                                            flexDirection: 'row',
                                                            flexWrap: 'wrap',
                                                            justifyContent: 'center',
                                                            gap: 6,
                                                            marginTop: 8,
                                                        }}
                                                    >
                                                        {QUICK_BANK_APPS.map((b) => (
                                                            <Pressable
                                                                key={b.id}
                                                                style={{
                                                                    backgroundColor: b.bg,
                                                                    paddingHorizontal: 10,
                                                                    paddingVertical: 6,
                                                                    borderRadius: 8,
                                                                }}
                                                                onPress={() =>
                                                                    void openVietQrBankingApp({
                                                                        appCode: b.id,
                                                                        bankBin,
                                                                        accountNo,
                                                                        amount: momoConfirmModal.amount,
                                                                        note: momoConfirmModal.transferNote,
                                                                    })
                                                                }
                                                            >
                                                                <Text
                                                                    style={{
                                                                        color: b.color,
                                                                        fontSize: 11,
                                                                        fontWeight: '700',
                                                                    }}
                                                                >
                                                                    {b.label}
                                                                </Text>
                                                            </Pressable>
                                                        ))}
                                                    </View>
                                                </View>
                                            )}

                                            <Text
                                                style={{
                                                    fontSize: 12,
                                                    color: colors.textSecondary,
                                                    lineHeight: 18,
                                                    marginTop: 6,
                                                }}
                                            >
                                                {momoConfirmModal.copiedPhone
                                                    ? `Đã sao chép mã nhận quỹ (${accountNo}). `
                                                    : ''}
                                                Sau khi hoàn tất chuyển{' '}
                                                <Text style={{ fontWeight: '700', color: colors.textPrimary }}>
                                                    {momoConfirmModal.amount.toLocaleString('vi-VN')}đ
                                                </Text>
                                                , bấm{' '}
                                                <Text style={{ fontWeight: '700', color: '#A50064' }}>
                                                    Đã chuyển xong
                                                </Text>{' '}
                                                để cộng vào mục tiêu.
                                            </Text>

                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    flexWrap: 'wrap',
                                                    gap: 8,
                                                    marginTop: 14,
                                                }}
                                            >
                                                <Pressable
                                                    style={[
                                                        styles.addBtn,
                                                        { backgroundColor: colors.surfaceVariant, flex: 1 },
                                                    ]}
                                                    onPress={() =>
                                                        setMomoConfirmModal((prev) => ({
                                                            ...prev,
                                                            visible: false,
                                                        }))
                                                    }
                                                >
                                                    <Text
                                                        style={{
                                                            color: colors.textPrimary,
                                                            fontWeight: '600',
                                                            fontSize: 12,
                                                        }}
                                                    >
                                                        Để sau
                                                    </Text>
                                                </Pressable>

                                                <Pressable
                                                    style={[
                                                        styles.addBtn,
                                                        { backgroundColor: '#A50064', flex: 1.5 },
                                                    ]}
                                                    onPress={async () => {
                                                        const { amount, targetGoal } = momoConfirmModal;
                                                        setMomoConfirmModal((prev) => ({
                                                            ...prev,
                                                            visible: false,
                                                        }));
                                                        await recordMomoContribution(
                                                            myProfile.nickname,
                                                            amount,
                                                            targetGoal?.title ||
                                                            momoFund?.holderName ||
                                                            'Quỹ chung',
                                                        );
                                                        if (targetGoal) {
                                                            await recordGoalMomoTransaction(
                                                                targetGoal.id,
                                                                'IN',
                                                                amount,
                                                                'Nạp nhanh qua MoMo',
                                                            );
                                                            setLastUndoableTx({
                                                                goalId: targetGoal.id,
                                                                goalTitle: targetGoal.title,
                                                                txId: `undo_${Date.now()}`,
                                                                type: 'IN',
                                                                amount,
                                                                note: 'Nạp nhanh qua MoMo',
                                                            });
                                                        }
                                                    }}
                                                >
                                                    <Text
                                                        style={{
                                                            color: '#FFFFFF',
                                                            fontWeight: '700',
                                                            fontSize: 12,
                                                        }}
                                                    >
                                                        Đã chuyển xong
                                                    </Text>
                                                </Pressable>
                                            </View>
                                        </>
                                    );
                                })()
                            )}
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* MODAL QUÉT ẢNH QR / DÁN GIAO DỊCH MOMO & MỞ APP NGÂN HÀNG */}
            <Modal
                visible={momoScanModal.visible}
                transparent
                animationType="fade"
                onRequestClose={() =>
                    setMomoScanModal((prev) => ({ ...prev, visible: false }))
                }
            >
                {(() => {
                    const scannedTx = parseMomoTransactionText(momoScanModal.rawText);
                    const qrRecipient = momoScanModal.scannedQr;
                    const qrAmountNum = Math.max(0, Number(momoScanModal.qrAmountInput) || 0);

                    return (
                        <View style={[styles.mediaModalBackdrop, { backgroundColor: colors.backdrop }]}>
                            <View style={[styles.mediaModalCard, { backgroundColor: colors.surface }]}>
                                <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
                                    <Text style={[styles.cardMainTitle, { color: colors.textPrimary, marginBottom: 4 }]}>
                                        Quét QR chuyển khoản / Cập nhật GD
                                    </Text>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                                        Mục tiêu: {momoScanModal.goal?.title}
                                    </Text>

                                    {/* NÚT QUÉT ẢNH QR ĐỂ MỞ THẲNG APP NGÂN HÀNG / MOMO */}
                                    <Pressable
                                        style={[
                                            styles.addBtn,
                                            {
                                                backgroundColor: '#FFF0F6',
                                                borderWidth: 1,
                                                borderColor: '#F472B6',
                                                marginBottom: 10,
                                            },
                                        ]}
                                        disabled={momoScanModal.scanningImage}
                                        onPress={async () => {
                                            setMomoScanModal((prev) => ({ ...prev, scanningImage: true }));
                                            try {
                                                const uri = await pickImageAsBase64(800);
                                                if (!uri) return;
                                                const parsed = await decodeQrImageOnWeb(uri);
                                                if (!parsed) {
                                                    Alert.alert(
                                                        'Không nhận diện được QR',
                                                        'Ảnh chưa rõ mã QR VietQR/MoMo. Vui lòng chọn ảnh rõ nét hơn.',
                                                    );
                                                    return;
                                                }
                                                setMomoScanModal((prev) => ({
                                                    ...prev,
                                                    scannedQr: parsed,
                                                }));
                                            } finally {
                                                setMomoScanModal((prev) => ({
                                                    ...prev,
                                                    scanningImage: false,
                                                }));
                                            }
                                        }}
                                    >
                                        {momoScanModal.scanningImage ? (
                                            <ActivityIndicator size="small" color="#A50064" />
                                        ) : (
                                            <Text style={{ color: '#A50064', fontWeight: '700', fontSize: 12 }}>
                                                📷 Chọn ảnh QR MoMo / Ngân hàng để chuyển ngay
                                            </Text>
                                        )}
                                    </Pressable>

                                    {qrRecipient && (
                                        <View
                                            style={{
                                                padding: 10,
                                                borderRadius: 12,
                                                backgroundColor: '#FFF0F6',
                                                marginBottom: 12,
                                            }}
                                        >
                                            <Text style={{ fontSize: 12, fontWeight: '800', color: '#A50064' }}>
                                                Người nhận: {qrRecipient.accountName || 'Tài khoản nhận quỹ'} (
                                                {qrRecipient.accountNo})
                                            </Text>
                                            <TextInput
                                                style={[
                                                    styles.qaInput,
                                                    {
                                                        borderColor: '#F472B6',
                                                        backgroundColor: '#FFFFFF',
                                                        color: '#1E293B',
                                                        marginTop: 8,
                                                        height: 38,
                                                    },
                                                ]}
                                                keyboardType="numeric"
                                                placeholder="Nhập số tiền muốn chuyển"
                                                value={momoScanModal.qrAmountInput}
                                                onChangeText={(t) =>
                                                    setMomoScanModal((prev) => ({
                                                        ...prev,
                                                        qrAmountInput: t.replace(/[^0-9]/g, ''),
                                                    }))
                                                }
                                            />
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    flexWrap: 'wrap',
                                                    gap: 6,
                                                    marginTop: 8,
                                                }}
                                            >
                                                {QUICK_BANK_APPS.map((b) => (
                                                    <Pressable
                                                        key={b.id}
                                                        style={{
                                                            backgroundColor: b.bg,
                                                            paddingHorizontal: 9,
                                                            paddingVertical: 5,
                                                            borderRadius: 8,
                                                        }}
                                                        onPress={() =>
                                                            void openVietQrBankingApp({
                                                                appCode: b.id,
                                                                bankBin: qrRecipient.bankBin,
                                                                accountNo: qrRecipient.accountNo,
                                                                amount: qrAmountNum,
                                                                note: `Gop quy ${momoScanModal.goal?.title || ''}`,
                                                            })
                                                        }
                                                    >
                                                        <Text
                                                            style={{
                                                                color: b.color,
                                                                fontSize: 11,
                                                                fontWeight: '700',
                                                            }}
                                                        >
                                                            Mở {b.label}
                                                        </Text>
                                                    </Pressable>
                                                ))}
                                            </View>
                                        </View>
                                    )}

                                    <Text
                                        style={{
                                            fontSize: 11,
                                            fontWeight: '600',
                                            color: colors.textSecondary,
                                            marginBottom: 6,
                                        }}
                                    >
                                        Hoặc dán thông báo biến động số dư MoMo để tự cộng/trừ quỹ:
                                    </Text>
                                    <TextInput
                                        style={[
                                            styles.qaInput,
                                            {
                                                borderColor: colors.outline,
                                                color: colors.textPrimary,
                                                height: 68,
                                                paddingTop: 10,
                                                textAlignVertical: 'top',
                                            },
                                        ]}
                                        multiline
                                        placeholder='VD: "+500.000đ" hoặc "Chuyển 200.000đ"'
                                        placeholderTextColor={colors.textSecondary}
                                        value={momoScanModal.rawText}
                                        onChangeText={(txt) =>
                                            setMomoScanModal((prev) => ({ ...prev, rawText: txt }))
                                        }
                                    />

                                    {scannedTx && (
                                        <View
                                            style={{
                                                marginTop: 8,
                                                padding: 10,
                                                borderRadius: 10,
                                                backgroundColor: '#DCFCE7',
                                            }}
                                        >
                                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#15803D' }}>
                                                Nhận diện: {scannedTx.type === 'IN' ? 'CỘNG VÀO (+)' : 'TRỪ RA (-)'}{' '}
                                                {scannedTx.amount.toLocaleString('vi-VN')}đ
                                            </Text>
                                        </View>
                                    )}

                                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
                                        <Pressable
                                            style={[styles.addBtn, { backgroundColor: colors.surfaceVariant, flex: 1 }]}
                                            onPress={() =>
                                                setMomoScanModal((prev) => ({ ...prev, visible: false }))
                                            }
                                        >
                                            <Text style={{ color: colors.textPrimary, fontWeight: '600', fontSize: 12 }}>
                                                Đóng
                                            </Text>
                                        </Pressable>

                                        <Pressable
                                            disabled={!scannedTx}
                                            style={[
                                                styles.addBtn,
                                                {
                                                    backgroundColor: scannedTx ? '#A50064' : colors.surfaceVariant,
                                                    flex: 1.5,
                                                    opacity: scannedTx ? 1 : 0.6,
                                                },
                                            ]}
                                            onPress={async () => {
                                                if (!scannedTx || !momoScanModal.goal) return;
                                                const goalObj = momoScanModal.goal;
                                                setMomoScanModal((prev) => ({ ...prev, visible: false }));
                                                await recordGoalMomoTransaction(
                                                    goalObj.id,
                                                    scannedTx.type,
                                                    scannedTx.amount,
                                                    scannedTx.rawSummary,
                                                );
                                                setLastUndoableTx({
                                                    goalId: goalObj.id,
                                                    goalTitle: goalObj.title,
                                                    txId: `undo_${Date.now()}`,
                                                    type: scannedTx.type,
                                                    amount: scannedTx.amount,
                                                    note: scannedTx.rawSummary,
                                                });
                                            }}
                                        >
                                            <Text
                                                style={{
                                                    color: scannedTx ? '#FFFFFF' : colors.textSecondary,
                                                    fontWeight: '700',
                                                    fontSize: 12,
                                                }}
                                            >
                                                Cập nhật số dư
                                            </Text>
                                        </Pressable>
                                    </View>
                                </ScrollView>
                            </View>
                        </View>
                    );
                })()}
            </Modal>

            <EventAndGoalFormModal
                visible={formModal.visible}
                mode={formModal.mode}
                initialEventCategory={formModal.initialEventCategory}
                colors={colors}
                editingEvent={formModal.editingEvent}
                editingGoal={formModal.editingGoal}
                onClose={() => setFormModal((prev) => ({ ...prev, visible: false }))}
                onSaveEvent={saveEvent}
                onSaveGoal={saveGoal}
            />

            <LocketReactionSheet
                visible={Boolean(reactionSnap)}
                snap={reactionSnap}
                colors={colors}
                viewerId={currentUserId}
                onDeleteSnap={handleDeleteLocketSnap}
                onClose={closeReactionSheet}
            />

            <LocketCommentSheet
                visible={Boolean(commentSnap)}
                snap={commentSnap}
                colors={colors}
                qaSocket={qaSocket}
                onClose={closeCommentSheet}
                onCommentAdded={handleCommentAdded}
            />

            {/* MODAL TẠO DANH MỤC ALBUM MỚI */}
            <Modal
                visible={createCategoryModalVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setCreateCategoryModalVisible(false)}
            >
                <View style={[styles.mediaModalBackdrop, { backgroundColor: colors.backdrop }]}>
                    <View style={[styles.mediaModalCard, { backgroundColor: colors.surface }]}>
                        <Text style={[styles.cardMainTitle, { color: colors.textPrimary, marginBottom: 4 }]}>
                            📁 Tạo danh mục Album mới
                        </Text>
                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 12 }}>
                            Đặt tên danh mục để phân loại ảnh & video kỷ niệm (VD: Đi Đà Lạt, Kỷ niệm 1 năm...).
                        </Text>

                        <TextInput
                            style={[
                                styles.qaInput,
                                { borderColor: colors.outline, color: colors.textPrimary },
                            ]}
                            placeholder="Nhập tên danh mục..."
                            placeholderTextColor={colors.textSecondary}
                            value={newCategoryNameInput}
                            onChangeText={setNewCategoryNameInput}
                            autoFocus
                        />

                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
                            <Pressable
                                style={[styles.addBtn, { backgroundColor: colors.surfaceVariant, flex: 1 }]}
                                onPress={() => {
                                    setNewCategoryNameInput('');
                                    setCreateCategoryModalVisible(false);
                                }}
                            >
                                <Text style={{ color: colors.textPrimary, fontWeight: '600', fontSize: 12 }}>
                                    Hủy
                                </Text>
                            </Pressable>

                            <Pressable
                                style={[styles.addBtn, { backgroundColor: colors.primary, flex: 1.5 }]}
                                onPress={() => void handleCreateAlbumCategory()}
                            >
                                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12 }}>
                                    Tạo danh mục
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* MODAL XEM CHI TIẾT ẢNH / VIDEO & CHUYỂN DANH MỤC */}
            <Modal
                visible={!!selectedMedia}
                transparent
                animationType="fade"
                onRequestClose={() => setSelectedMedia(null)}
            >
                <View style={[styles.mediaModalBackdrop, { backgroundColor: colors.backdrop }]}>
                    <View
                        style={[
                            styles.mediaModalCard,
                            { backgroundColor: colors.surface, maxHeight: rawScreenHeight * 0.9 },
                        ]}
                    >
                        <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
                            {selectedMedia?.mediaType === 'IMAGE' &&
                                (Platform.OS === 'web' ? (
                                    React.createElement('img', {
                                        src: selectedMedia.remoteUrl || selectedMedia.uri,
                                        alt: selectedMedia.caption || 'Ảnh kỷ niệm',
                                        style: {
                                            width: '100%',
                                            height: previewImageHeight,
                                            objectFit: 'contain',
                                            borderRadius: 12,
                                            backgroundColor: '#0F172A',
                                            display: 'block',
                                        },
                                    })
                                ) : (
                                    <ExpoImage
                                        source={{ uri: selectedMedia.remoteUrl || selectedMedia.uri }}
                                        style={[styles.fullPreviewImage, { height: previewImageHeight }]}
                                        contentFit="contain"
                                        allowDownscaling={false}
                                        transition={200}
                                        cachePolicy="memory-disk"
                                    />
                                ))}

                            {selectedMedia?.mediaType === 'VIDEO' && (
                                <InlineVideoPlayer
                                    uri={selectedMedia.remoteUrl || selectedMedia.uri}
                                    height={previewVideoHeight}
                                />
                            )}

                            <Text
                                style={[
                                    styles.cardMainTitle,
                                    { color: colors.textPrimary, textAlign: 'center', marginTop: 12 },
                                ]}
                            >
                                {selectedMedia?.caption}
                            </Text>
                            <Text
                                style={{
                                    color: colors.textSecondary,
                                    fontSize: 12,
                                    textAlign: 'center',
                                    marginTop: 4,
                                }}
                            >
                                {selectedMedia?.createdAt}
                            </Text>

                            <View style={{ marginTop: 12 }}>
                                <Text
                                    style={{
                                        fontSize: 11,
                                        fontWeight: '700',
                                        color: colors.textSecondary,
                                        marginBottom: 6,
                                    }}
                                >
                                    📁 Chuyển vào danh mục:
                                </Text>
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    contentContainerStyle={{ gap: 6 }}
                                >
                                    {albumCategories.map((cat) => {
                                        const currentCat = selectedMedia
                                            ? itemCategoryMap[selectedMedia.id] ||
                                            (selectedMedia.remoteUrl
                                                ? itemCategoryMap[selectedMedia.remoteUrl]
                                                : undefined) ||
                                            selectedMedia.albumCategory
                                            : undefined;
                                        const isAssigned = currentCat === cat;
                                        return (
                                            <Pressable
                                                key={cat}
                                                style={{
                                                    paddingHorizontal: 10,
                                                    paddingVertical: 5,
                                                    borderRadius: 12,
                                                    backgroundColor: isAssigned ? colors.primary : colors.surfaceVariant,
                                                }}
                                                onPress={() => {
                                                    if (selectedMedia) {
                                                        const nextCat = isAssigned ? 'ALL' : cat;
                                                        void assignMediaToCategory(
                                                            selectedMedia.id,
                                                            nextCat,
                                                            selectedMedia.remoteUrl,
                                                        );
                                                        setSelectedMedia((prev) =>
                                                            prev
                                                                ? {
                                                                    ...prev,
                                                                    albumCategory: nextCat === 'ALL' ? undefined : nextCat,
                                                                }
                                                                : null,
                                                        );
                                                    }
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        fontSize: 11,
                                                        fontWeight: '700',
                                                        color: isAssigned ? '#FFFFFF' : colors.textPrimary,
                                                    }}
                                                >
                                                    {isAssigned ? `✓ ${cat}` : cat}
                                                </Text>
                                            </Pressable>
                                        );
                                    })}
                                </ScrollView>
                            </View>
                            {Boolean(downloadHint) && (
                                <Text
                                    style={{
                                        color: colors.primary,
                                        fontSize: 12,
                                        fontWeight: '600',
                                        textAlign: 'center',
                                        marginTop: 10,
                                    }}
                                >
                                    {downloadHint}
                                </Text>
                            )}
                            <View style={styles.modalBottomButtons}>
                                <Pressable
                                    disabled={downloadingMedia}
                                    style={[styles.addBtn, { backgroundColor: colors.primary, flex: 1, minWidth: 90 }]}
                                    onPress={async () => {
                                        if (!selectedMedia) return;
                                        if (Platform.OS !== 'web') {
                                            await handleDownloadMedia(selectedMedia);
                                            return;
                                        }

                                        setDownloadingMedia(true);
                                        setDownloadHint(null);
                                        try {
                                            const cached =
                                                readyDownloadFile?.id === selectedMedia.id ? readyDownloadFile.file : null;
                                            let fileToUse = cached;

                                            if (!fileToUse) {
                                                // Nếu chưa có sẵn (vd video), tải về lưu vào state trước
                                                fileToUse = await fetchMediaAsFile(selectedMedia);
                                                setReadyDownloadFile({ id: selectedMedia.id, file: fileToUse });
                                            }

                                            const result = await downloadMediaOnWeb(selectedMedia, fileToUse);
                                            if (result === 'TAP_AGAIN') {
                                                setDownloadHint('Đã tải xong dữ liệu — bấm nút "⬇ Tải về" thêm 1 lần nữa để lưu.');
                                            } else if (result === 'FAILED') {
                                                setDownloadHint('Hãy nhấn giữ trực tiếp vào ảnh rồi chọn "Lưu hình ảnh".');
                                            }
                                        } catch {
                                            setDownloadHint('Không tải được tự động (do CORS). Hãy nhấn giữ vào ảnh để lưu.');
                                        } finally {
                                            setDownloadingMedia(false);
                                        }
                                    }}
                                >
                                    <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 12 }}>
                                        {downloadingMedia ? 'Đang chuẩn bị...' : '⬇ Tải về'}
                                    </Text>
                                </Pressable>

                                <Pressable
                                    style={[
                                        styles.addBtn,
                                        { backgroundColor: colors.errorContainer, flex: 1, minWidth: 100 },
                                    ]}
                                    onPress={() => {
                                        if (selectedMedia) {
                                            void handleDeleteAlbumMedia(selectedMedia.id);
                                            setSelectedMedia(null);
                                        }
                                    }}
                                >
                                    <Text style={{ color: colors.error, fontWeight: '600', fontSize: 12 }}>
                                        Xóa vĩnh viễn
                                    </Text>
                                </Pressable>

                                <Pressable
                                    style={[
                                        styles.addBtn,
                                        { backgroundColor: colors.surfaceVariant, flex: 1, minWidth: 80 },
                                    ]}
                                    onPress={() => setSelectedMedia(null)}
                                >
                                    <Text style={{ color: colors.textPrimary, fontWeight: '600', fontSize: 12 }}>
                                        Đóng
                                    </Text>
                                </Pressable>
                            </View>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    screen: { flex: 1 },
    centeredSection: {
        width: '100%',
        maxWidth: CONTENT_MAX_WIDTH,
        alignSelf: 'center',
        overflow: 'hidden',
    },
    lockScreen: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
    lockTitle: { fontSize: 19, fontWeight: '700', marginBottom: 6 },
    pinInputBox: {
        width: 170,
        height: 52,
        borderWidth: 1.5,
        borderRadius: 12,
        fontSize: 26,
        textAlign: 'center',
        letterSpacing: 12,
        fontWeight: '700',
    },
    topBar: {
        paddingHorizontal: METRICS.paddingHorizontal,
        paddingTop: 8,
        paddingBottom: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    topBarInner: {
        width: '100%',
        maxWidth: CONTENT_MAX_WIDTH,
        alignSelf: 'center',
        gap: 8,
    },
    topBarRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    topBarProfileBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
    miniAvatar: {
        width: 34,
        height: 34,
        borderRadius: 17,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
    },
    miniAvatarImg: { width: '100%', height: '100%' },
    brandTitle: { fontSize: 16, fontWeight: '700', letterSpacing: -0.3 },
    pageSwitchTrack: {
        flexDirection: 'row',
        height: 34,
        borderRadius: 14,
        padding: PAGE_SWITCH_PADDING,
    },
    pageSwitchThumb: {
        position: 'absolute',
        top: PAGE_SWITCH_PADDING,
        bottom: PAGE_SWITCH_PADDING,
        left: PAGE_SWITCH_PADDING,
        borderRadius: 11,
    },
    pageSwitchItem: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 11,
    },
    settingsBtn: {
        minHeight: 34,
        paddingHorizontal: 10,
        borderRadius: 17,
        justifyContent: 'center',
        alignItems: 'center',
    },
    settingsBtnText: { fontSize: 12, fontWeight: '600' },
    scrollContent: {
        width: '100%',
        paddingHorizontal: METRICS.paddingHorizontal,
        paddingTop: 12,
        paddingBottom: 32,
    },
    gridTabBar: {
        flexDirection: 'row',
        borderRadius: 12,
        padding: 3,
        marginBottom: 18,
    },
    gridTabItem: {
        flex: 1,
        minHeight: 38,
        paddingHorizontal: 4,
        borderRadius: 9,
        justifyContent: 'center',
        alignItems: 'center',
    },
    gridTabItemActive: {
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.08,
                shadowRadius: 2,
            },
            android: { elevation: 1 },
        }),
    },
    sectionWrap: { marginBottom: 28 },
    sectionHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 12,
    },
    actionGroupWrap: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        alignItems: 'center',
    },
    sectionTitle: { fontSize: 16, fontWeight: '700' },
    addBtn: {
        minHeight: 36,
        paddingHorizontal: 14,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
    },
    addBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
    emptyCard: {
        borderRadius: METRICS.radiusMd,
        padding: 24,
        alignItems: 'center',
        borderWidth: 1,
    },
    emptyTitle: { fontSize: 14, fontWeight: '600', marginBottom: 4 },
    itemCard: {
        borderRadius: METRICS.radiusMd,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
    },
    eventMainRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 8,
    },
    daysLeftBadge: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 10,
        maxWidth: 100,
    },
    subtleReminderNote: {
        fontSize: 13,
        lineHeight: 19,
        marginTop: 10,
        paddingTop: 10,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    cardBottomActions: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 10,
    },
    eventActionBtnGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        flexShrink: 0,
    },
    cardTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 6,
    },
    cardMainTitle: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
    goalCheckRow: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 },
    checkbox: {
        width: 20,
        height: 20,
        borderRadius: 6,
        borderWidth: 1.5,
        marginRight: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    goalProgressSection: { marginTop: 10 },
    progressBarBg: { height: 6, borderRadius: 3, overflow: 'hidden', width: '100%' },
    progressBarFill: { height: '100%', borderRadius: 3 },
    momoActionsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 12,
    },
    momoActionBtnIn: {
        flexGrow: 1,
        minWidth: 100,
        minHeight: 36,
        borderRadius: 10,
        backgroundColor: '#DCFCE7',
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 8,
    },
    momoActionBtnOut: {
        flexGrow: 1,
        minWidth: 100,
        minHeight: 36,
        borderRadius: 10,
        backgroundColor: '#FEE2E2',
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 8,
    },
    momoActionBtnScan: {
        flexGrow: 1.2,
        minWidth: 110,
        minHeight: 36,
        borderRadius: 10,
        backgroundColor: '#FCE7F3',
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 8,
    },
    qaInput: {
        height: 44,
        borderWidth: 1,
        borderRadius: 10,
        paddingHorizontal: 12,
        fontSize: 14,
    },
    iosSheetBackdrop: { flex: 1, justifyContent: 'flex-end' },
    iosSheetBox: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 24 },
    iosSheetHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        padding: 16,
    },
    mediaModalBackdrop: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 16,
    },
    mediaModalCard: {
        width: '100%',
        maxWidth: 520,
        borderRadius: 18,
        padding: 16,
    },
    fullPreviewImage: {
        width: '100%',
        borderRadius: 12,
        backgroundColor: '#0F172A',
    },
    inlineVideoBox: {
        width: '100%',
        borderRadius: 12,
        backgroundColor: '#000000',
    },
    modalBottomButtons: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 16,
    },
    mediaFilterRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 12,
    },
    mediaFilterChip: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 14,
    },
});