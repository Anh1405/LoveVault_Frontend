// src/hooks/useRealtimeLocket.ts
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { AppState, Alert, Linking } from 'react-native';
import { io, Socket } from 'socket.io-client';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { storage } from '../services/storage';
import {
    uploadMediaToCloudAndSaveDb,
    deleteCloudMediaById,
    fetchCloudWorkspaceMedia,
    flushPendingCloudMediaQueue,
} from '../services/cloudMediaService';
import { useAuthStore } from '../store/useAuthStore';
import { useSettingsStore } from '../store/useSettingsStore';
import {
    LocketReactionObject,
    LocketSnapView,
    parseReactionEntry,
} from '../components/home/locketReactions';
import type { LocketCommentItem } from '../components/home/LocketSnapCard';

const RAW_BASE_URL =
    process.env.EXPO_PUBLIC_API_URL || 'https://lovevault-appmoblie.onrender.com';
const SOCKET_BASE_URL = RAW_BASE_URL.replace(/\/api\/v1\/?$/, '').replace(
    /\/+$/,
    '',
);

// Giữ nguyên object { id, userId, senderName, emoji, createdAt } để LocketReactionSheet
// hiển thị đúng ai thả cảm xúc nào lúc mấy giờ, đồng thời vẫn chấp nhận dữ liệu string cũ.
const sanitizeReactions = (raw: unknown): LocketReactionObject[] => {
    if (!Array.isArray(raw)) return [];
    const result: LocketReactionObject[] = [];
    for (const item of raw as any[]) {
        const parsed = parseReactionEntry(item);
        if (parsed) {
            result.push(parsed);
            continue;
        }
        if (item && typeof item === 'object') {
            const fallbackEmoji = item.reaction ?? item.type;
            if (typeof fallbackEmoji === 'string' && fallbackEmoji.trim()) {
                result.push({
                    id: typeof item.id === 'string' ? item.id : undefined,
                    userId: item.userId ? String(item.userId).trim() : undefined,
                    senderName:
                        typeof item.senderName === 'string' ? item.senderName : undefined,
                    emoji: fallbackEmoji.trim(),
                    createdAt:
                        typeof item.createdAt === 'string' ? item.createdAt : undefined,
                });
            }
        }
    }
    return result;
};

const reactionSignature = (list: unknown): string => {
    if (!Array.isArray(list) || list.length === 0) return '0';
    const first = parseReactionEntry(list[0]);
    const last = parseReactionEntry(list[list.length - 1]);
    return `${list.length}:${first?.userId || ''}:${first?.id || ''}:${last?.userId || ''}:${last?.id || ''}:${last?.emoji || ''}:${last?.createdAt || ''}`;
};

const sameSnapList = (a: LocketSnapView[], b: LocketSnapView[]) => {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
        if (
            a[i].id !== b[i].id ||
            a[i].uri !== b[i].uri ||
            reactionSignature(a[i]?.reactions) !== reactionSignature(b[i]?.reactions)
        ) {
            return false;
        }
    }
    return true;
};

const mergeCommentLists = (
    base: LocketCommentItem[],
    incoming: LocketCommentItem[],
): LocketCommentItem[] => {
    const byId = new Map<string, LocketCommentItem>();
    for (const c of base) {
        if (c?.id) byId.set(c.id, c);
    }
    for (const c of incoming) {
        if (c?.id) byId.set(c.id, c);
    }
    return Array.from(byId.values()).sort((a, b) =>
        String(a.createdAt || '').localeCompare(String(b.createdAt || '')),
    );
};

export function useRealtimeLocket() {
    const queryClient = useQueryClient();
    const { user, coupleId: storeCoupleId } = useAuthStore();
    const currentUserId = user?.id || (user as any)?.sub || 'local_me';
    const { myProfile, partnerProfile, socialPrefs } = useSettingsStore();

    const [resolvedCoupleId, setResolvedCoupleId] = useState<string | null>(
        storeCoupleId || (user as any)?.coupleId || null,
    );

    useEffect(() => {
        if (storeCoupleId) {
            setResolvedCoupleId(storeCoupleId);
        } else if ((user as any)?.coupleId) {
            setResolvedCoupleId((user as any).coupleId);
        }
    }, [storeCoupleId, user]);

    const cacheKey = useMemo(
        () => `lovevault_rt_locket_v6_${resolvedCoupleId || currentUserId}`,
        [resolvedCoupleId, currentUserId],
    );

    const [locketSnaps, setLocketSnaps] = useState<LocketSnapView[]>([]);
    const [commentsBySnapId, setCommentsBySnapId] = useState<
        Record<string, LocketCommentItem[]>
    >({});
    const [locketLive, setLocketLive] = useState<boolean>(true);
    const [qaSocket, setQaSocket] = useState<Socket | null>(null);

    const snapsRef = useRef<LocketSnapView[]>(locketSnaps);
    snapsRef.current = locketSnaps;

    const currentUserIdRef = useRef<string>(currentUserId);
    currentUserIdRef.current = currentUserId;

    const deletedIdsTombstoneRef = useRef<Set<string>>(new Set());
    const mutationInFlightRef = useRef<number>(0);
    const socketRef = useRef<Socket | null>(null);
    const prevTopSnapIdRef = useRef<string | null>(null);

    const addLocalComment = useCallback(
        (snapId: string, comment: LocketCommentItem) => {
            if (!snapId || !comment?.id) return;
            setCommentsBySnapId((prev) => {
                const current = prev[snapId] || [];
                if (current.some((c) => c.id === comment.id)) return prev;
                return {
                    ...prev,
                    [snapId]: mergeCommentLists(current, [comment]),
                };
            });
        },
        [],
    );

    const mapCloudSnapToView = useCallback(
        (s: any): LocketSnapView => {
            const uploaderId = s.uploaderId || s.ownerId || s.senderId || '';
            const isMine = String(uploaderId) === String(currentUserId);
            const dt = s.createdAt ? new Date(s.createdAt) : new Date();
            const createdAtTime =
                s.createdAtTime ||
                (!Number.isNaN(dt.getTime())
                    ? dt.toLocaleString('vi-VN')
                    : new Date().toLocaleString('vi-VN'));

            return {
                id: s.id,
                uri: s.remoteUrl || s.uri,
                remoteUrl: s.remoteUrl || s.uri,
                ownerId: String(uploaderId),
                senderId: String(uploaderId),
                senderName: isMine ? myProfile.nickname : partnerProfile.nickname,
                isMine,
                stampBadge: s.stamp || s.stampBadge || '💕 Đang nhớ đằng ấy',
                caption: s.caption || '',
                createdAtTime,
                reactions: sanitizeReactions(s.reactions),
            } as unknown as LocketSnapView;
        },
        [currentUserId, myProfile.nickname, partnerProfile.nickname],
    );

    const syncLocketsFromCloud = useCallback(
        async (silent = false) => {
            if (mutationInFlightRef.current > 0) return;

            if (!silent) {
                const rawCache = await storage.getItem(cacheKey);
                if (rawCache) {
                    try {
                        const parsed = JSON.parse(rawCache);
                        if (Array.isArray(parsed)) {
                            const hydrated = parsed.map(mapCloudSnapToView);
                            setLocketSnaps(hydrated);
                            prevTopSnapIdRef.current = hydrated[0]?.id || null;
                        }
                    } catch {}
                }
            }

            try {
                let targetCoupleId = resolvedCoupleId;
                if (!targetCoupleId) {
                    const counterRes = await api.get('/api/v1/couples/day-counter');
                    if (counterRes.data?.coupleId) {
                        targetCoupleId = counterRes.data.coupleId;
                        setResolvedCoupleId(targetCoupleId);
                    }
                }

                await flushPendingCloudMediaQueue().catch(() => null);
                const workspaceData = await fetchCloudWorkspaceMedia(150);
                setLocketLive(true);

                if (targetCoupleId) {
                    queryClient.setQueryData(
                        ['cloudWorkspaceMedia', targetCoupleId, currentUserId],
                        workspaceData,
                    );
                }

                const rawCloudSnaps = Array.isArray(workspaceData?.locketSnaps)
                    ? workspaceData.locketSnaps
                    : [];

                const incomingCommentsMap: Record<string, LocketCommentItem[]> = {};
                let hasIncomingComments = false;
                for (const s of rawCloudSnaps as any[]) {
                    if (s?.id && Array.isArray(s.comments) && s.comments.length > 0) {
                        incomingCommentsMap[s.id] = s.comments;
                        hasIncomingComments = true;
                    }
                }
                if (hasIncomingComments) {
                    setCommentsBySnapId((prev) => {
                        let changed = false;
                        const next = { ...prev };
                        for (const [snapId, serverList] of Object.entries(
                            incomingCommentsMap,
                        )) {
                            const prevList = prev[snapId] || [];
                            const merged = mergeCommentLists(prevList, serverList);
                            if (
                                merged.length !== prevList.length ||
                                merged.some((c, idx) => c.id !== prevList[idx]?.id)
                            ) {
                                next[snapId] = merged;
                                changed = true;
                            }
                        }
                        return changed ? next : prev;
                    });
                }

                const cloudMapped = rawCloudSnaps
                    .filter(
                        (s) =>
                            !deletedIdsTombstoneRef.current.has(s.id) &&
                            (!s.remoteUrl || !deletedIdsTombstoneRef.current.has(s.remoteUrl)),
                    )
                    .map(mapCloudSnapToView);

                const cloudIds = new Set(cloudMapped.map((s) => s.id));
                const cloudUrls = new Set(
                    cloudMapped.map((s: any) => s.remoteUrl || s.uri),
                );

                const pendingLocalOnly = snapsRef.current.filter(
                    (loc: any) =>
                        String(loc.id).startsWith('locket_') &&
                        !loc.remoteUrl &&
                        !cloudIds.has(loc.id) &&
                        !cloudUrls.has(loc.uri) &&
                        !deletedIdsTombstoneRef.current.has(loc.id),
                );

                const nextSnaps = [...pendingLocalOnly, ...cloudMapped];

                const newestSnap = nextSnaps[0];
                if (
                    newestSnap &&
                    prevTopSnapIdRef.current &&
                    newestSnap.id !== prevTopSnapIdRef.current &&
                    String((newestSnap as any).ownerId) !== String(currentUserId)
                ) {
                    void Haptics.notificationAsync(
                        Haptics.NotificationFeedbackType.Success,
                    );
                }
                prevTopSnapIdRef.current = newestSnap?.id || null;

                if (!sameSnapList(nextSnaps, snapsRef.current)) {
                    setLocketSnaps(nextSnaps);
                    await storage.setItem(cacheKey, JSON.stringify(nextSnaps));
                }
            } catch {
                setLocketLive(false);
            }
        },
        [resolvedCoupleId, currentUserId, cacheKey, queryClient, mapCloudSnapToView],
    );

    useEffect(() => {
        void syncLocketsFromCloud(false);

        let isMounted = true;

        const connectSocket = async () => {
            const token =
                typeof (storage as any).getToken === 'function'
                    ? await (storage as any).getToken()
                    : await storage.getItem('access_token');

            if (!token || !isMounted) return;

            const socket = io(`${SOCKET_BASE_URL}/qa`, {
                transports: ['polling', 'websocket'],
                auth: { token },
                query: { token },
                reconnection: true,
                reconnectionAttempts: 5,
                reconnectionDelay: 2000,
            });

            socketRef.current = socket;
            setQaSocket(socket);

            socket.on('connect', () => {
                if (isMounted) setLocketLive(true);
            });

            socket.on('locket:snap_created', (incomingSnap: any) => {
                if (!isMounted || !incomingSnap?.id) return;
                const formatted = mapCloudSnapToView(incomingSnap);
                void Haptics.notificationAsync(
                    Haptics.NotificationFeedbackType.Success,
                );

                setLocketSnaps((prev) => {
                    if (prev.some((s) => s.id === formatted.id)) return prev;
                    const next = [formatted, ...prev];
                    void storage.setItem(cacheKey, JSON.stringify(next));
                    return next;
                });
            });

            socket.on(
                'locket:snap_deleted',
                (payload: { snapId: string; remoteUrl?: string }) => {
                    if (!isMounted || !payload?.snapId) return;
                    deletedIdsTombstoneRef.current.add(payload.snapId);
                    if (payload.remoteUrl) {
                        deletedIdsTombstoneRef.current.add(payload.remoteUrl);
                    }

                    setLocketSnaps((prev) => {
                        const next = prev.filter(
                            (s: any) =>
                                s.id !== payload.snapId &&
                                (!payload.remoteUrl || s.remoteUrl !== payload.remoteUrl),
                        );
                        void storage.setItem(cacheKey, JSON.stringify(next));
                        return next;
                    });

                    setCommentsBySnapId((prev) => {
                        if (!prev[payload.snapId]) return prev;
                        const next = { ...prev };
                        delete next[payload.snapId];
                        return next;
                    });
                },
            );

            // Cập nhật cảm xúc Realtime từ đối phương, giữ nguyên userId + createdAt
            socket.on(
                'locket:snap_reacted',
                (payload: {
                    snapId: string;
                    userId: string;
                    emoji: string;
                    createdAt?: string;
                    reactions?: any[];
                }) => {
                    if (!isMounted || !payload?.snapId) return;
                    void Haptics.selectionAsync().catch(() => null);

                    setLocketSnaps((prev) => {
                        const next = prev.map((s) => {
                            if (s.id !== payload.snapId) return s;
                            const updatedReactions = Array.isArray(payload.reactions)
                                ? sanitizeReactions(payload.reactions)
                                : [
                                    ...sanitizeReactions(s.reactions),
                                    {
                                        id: `${payload.userId || 'partner'}_${Date.now()}`,
                                        userId: payload.userId
                                            ? String(payload.userId).trim()
                                            : undefined,
                                        emoji: String(payload.emoji || '').trim(),
                                        createdAt: payload.createdAt || new Date().toISOString(),
                                    },
                                ].filter((r) => Boolean(r.emoji));
                            return { ...s, reactions: updatedReactions };
                        });
                        void storage.setItem(cacheKey, JSON.stringify(next));
                        return next;
                    });
                },
            );

            // Nhận bình luận mới dưới ảnh Locket ngay ngoài feed
            socket.on(
                'locket:snap_commented',
                (payload: { snapId?: string; comment?: LocketCommentItem }) => {
                    if (!isMounted || !payload?.snapId || !payload?.comment?.id) return;
                    const snapId = payload.snapId;
                    const incoming = payload.comment;

                    if (String(incoming.senderId) !== String(currentUserIdRef.current)) {
                        void Haptics.selectionAsync().catch(() => null);
                    }

                    setCommentsBySnapId((prev) => {
                        const current = prev[snapId] || [];
                        if (current.some((c) => c.id === incoming.id)) return prev;
                        return {
                            ...prev,
                            [snapId]: mergeCommentLists(current, [incoming]),
                        };
                    });
                },
            );
        };

        void connectSocket();

        const pollTimer = setInterval(() => {
            if (AppState.currentState === 'active') {
                void syncLocketsFromCloud(true);
            }
        }, 2000);

        const appStateSub = AppState.addEventListener('change', (state) => {
            if (state === 'active') {
                void syncLocketsFromCloud(true);
            }
        });

        return () => {
            isMounted = false;
            clearInterval(pollTimer);
            appStateSub.remove();
            if (socketRef.current) {
                socketRef.current.removeAllListeners();
                socketRef.current.disconnect();
                socketRef.current = null;
            }
            setQaSocket(null);
        };
    }, [cacheKey, syncLocketsFromCloud, mapCloudSnapToView]);

    const uploadAndBroadcastSnap = useCallback(
        async (localUri: string, stampBadge: string, captionText: string) => {
            const finalStamp = stampBadge || '💕 Đang nhớ đằng ấy';
            const finalCaption = captionText.trim();
            const tempId = `locket_${Date.now()}`;

            const optimisticSnap: LocketSnapView = mapCloudSnapToView({
                id: tempId,
                uri: localUri,
                remoteUrl: null,
                uploaderId: currentUserId,
                stamp: finalStamp,
                caption: finalCaption,
                createdAt: new Date().toISOString(),
                reactions: [],
            });

            prevTopSnapIdRef.current = tempId;
            setLocketSnaps((prev) => {
                const next = [optimisticSnap, ...prev];
                void storage.setItem(cacheKey, JSON.stringify(next));
                return next;
            });
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

            mutationInFlightRef.current += 1;
            try {
                const savedCloud = await uploadMediaToCloudAndSaveDb({
                    localUri,
                    category: 'LOCKET_SNAP',
                    mediaType: 'IMAGE',
                    stamp: finalStamp,
                    caption: finalCaption,
                    idempotencyKey: tempId,
                });

                const confirmedSnap = mapCloudSnapToView({
                    ...savedCloud,
                    uploaderId: currentUserId,
                    stamp: finalStamp,
                    caption: finalCaption,
                });

                prevTopSnapIdRef.current = confirmedSnap.id;
                setLocketSnaps((prev) => {
                    const next = prev.map((s) => (s.id === tempId ? confirmedSnap : s));
                    void storage.setItem(cacheKey, JSON.stringify(next));
                    return next;
                });

                if (socketRef.current?.connected) {
                    socketRef.current.emit('locket:new_snap', confirmedSnap);
                }
            } catch (err) {
                console.warn('Lỗi đẩy Locket lên Cloud:', err);
            } finally {
                mutationInFlightRef.current -= 1;
            }
        },
        [currentUserId, cacheKey, mapCloudSnapToView],
    );

    const captureFromCameraCard = useCallback(
        async (uri: string, stamp: string, caption: string) => {
            await uploadAndBroadcastSnap(uri, stamp, caption);
        },
        [uploadAndBroadcastSnap],
    );

    const pickLocketFromGallery = useCallback(
        async (stamp: string, caption: string) => {
            const libPerm = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (!libPerm.granted) {
                Alert.alert(
                    'Cần quyền Thư viện ảnh',
                    'Hãy cấp quyền Thư viện ảnh trong Cài đặt để chia sẻ ảnh Locket.',
                    [
                        { text: 'Đóng', style: 'cancel' },
                        { text: 'Mở Cài đặt', onPress: () => Linking.openSettings() },
                    ],
                );
                return;
            }

            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [1, 1],
                quality: socialPrefs.hdMediaUpload ? 0.92 : 0.75,
            });

            if (result.canceled || !result.assets?.[0]) return;
            await uploadAndBroadcastSnap(result.assets[0].uri, stamp, caption);
        },
        [socialPrefs.hdMediaUpload, uploadAndBroadcastSnap],
    );

    const deleteSnapRealtime = useCallback(
        async (snapId: string) => {
            const target = snapsRef.current.find((s) => s.id === snapId) as any;
            deletedIdsTombstoneRef.current.add(snapId);
            if (target?.remoteUrl) {
                deletedIdsTombstoneRef.current.add(target.remoteUrl);
            }

            setLocketSnaps((prev) => {
                const next = prev.filter((s) => s.id !== snapId);
                void storage.setItem(cacheKey, JSON.stringify(next));
                return next;
            });

            setCommentsBySnapId((prev) => {
                if (!prev[snapId]) return prev;
                const next = { ...prev };
                delete next[snapId];
                return next;
            });

            if (socketRef.current?.connected) {
                socketRef.current.emit('locket:delete_snap', {
                    snapId,
                    remoteUrl: target?.remoteUrl,
                });
            }

            if (!String(snapId).startsWith('locket_')) {
                mutationInFlightRef.current += 1;
                try {
                    await deleteCloudMediaById(snapId);
                } catch (err) {
                    console.warn('Không thể xóa Locket trên Cloud:', err);
                } finally {
                    mutationInFlightRef.current -= 1;
                }
            }
        },
        [cacheKey],
    );

    const reactSnapRealtime = useCallback(
        async (snapId: string, emoji: string) => {
            void Haptics.selectionAsync().catch(() => null);

            const cleanEmoji = emoji.trim();
            if (!cleanEmoji) return;

            const optimisticEntry: LocketReactionObject = {
                id: `${currentUserId}_${Date.now()}`,
                userId: String(currentUserId),
                senderName: myProfile.nickname,
                emoji: cleanEmoji,
                createdAt: new Date().toISOString(),
            };

            setLocketSnaps((prev) => {
                const next = prev.map((s) => {
                    if (s.id !== snapId) return s;
                    return {
                        ...s,
                        reactions: [...sanitizeReactions(s.reactions), optimisticEntry],
                    };
                });
                void storage.setItem(cacheKey, JSON.stringify(next));
                return next;
            });

            if (!String(snapId).startsWith('locket_')) {
                mutationInFlightRef.current += 1;
                try {
                    const res = await api.post(`/api/v1/media/${snapId}/reactions`, {
                        emoji: cleanEmoji,
                    });

                    const serverReactions = Array.isArray(res.data?.reactions)
                        ? sanitizeReactions(res.data.reactions)
                        : null;

                    if (serverReactions) {
                        setLocketSnaps((prev) => {
                            const next = prev.map((s) => {
                                if (s.id !== snapId) return s;
                                const current = sanitizeReactions(s.reactions);
                                return {
                                    ...s,
                                    reactions:
                                        serverReactions.length >= current.length
                                            ? serverReactions
                                            : current,
                                };
                            });
                            void storage.setItem(cacheKey, JSON.stringify(next));
                            return next;
                        });
                    }

                    if (socketRef.current?.connected) {
                        socketRef.current.emit('locket:react_snap', {
                            snapId,
                            emoji: cleanEmoji,
                            reactions: res.data?.reactions,
                        });
                    }
                } catch {
                    // Mất mạng: giữ lượt thả trên máy, vòng đồng bộ sau sẽ cập nhật lại theo server
                } finally {
                    mutationInFlightRef.current -= 1;
                }
            }
        },
        [currentUserId, myProfile.nickname, cacheKey],
    );

    return {
        locketSnaps,
        locketLive,
        qaSocket,
        commentsBySnapId,
        addLocalComment,
        captureFromCameraCard,
        pickLocketFromGallery,
        deleteSnapRealtime,
        reactSnapRealtime,
        refreshLockets: () => syncLocketsFromCloud(false),
    };
}