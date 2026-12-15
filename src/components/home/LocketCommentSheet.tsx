// src/components/home/LocketCommentSheet.tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Image,
    Keyboard,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
    useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { io, Socket } from 'socket.io-client';
import { ThemeColors } from '../../constants/theme';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/useAuthStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import {
    LoveGifIntent,
    LoveGifThumb,
    analyzeLoveGifIntent,
    encodeGifComment,
    fetchGiphySuggestions,
    getGiphyHealth,
    learnLoveGif,
    parseGifComment,
    searchGiphy,
} from '../../utils/loveGifSuggest';
import { LocketSnapView, formatReactionTime } from './locketReactions';
import { LocketCommentItem } from './LocketSnapCard';

interface LocketCommentSheetProps {
    visible: boolean;
    snap: LocketSnapView | null;
    colors: ThemeColors;
    onClose: () => void;
    qaSocket?: Socket | null;
    onCommentAdded?: (mediaId: string, comment: LocketCommentItem) => void;
    unreadCommentIds?: string[];
    onMarkSnapCommentsRead?: (snapId: string, commentIds: string[]) => void;
}

export const LocketCommentSheet: React.FC<LocketCommentSheetProps> = ({
                                                                          visible,
                                                                          snap,
                                                                          colors,
                                                                          onClose,
                                                                          qaSocket,
                                                                          onCommentAdded,
                                                                          unreadCommentIds,
                                                                          onMarkSnapCommentsRead,
                                                                      }) => {
    const insets = useSafeAreaInsets();
    const { width: screenWidth, height: screenHeight } = useWindowDimensions();
    const isLargeScreen = screenWidth >= 600;

    const { user, token } = useAuthStore();
    const { myProfile, partnerProfile } = useSettingsStore();

    const [comments, setComments] = useState<LocketCommentItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [draft, setDraft] = useState('');
    const [partnerTyping, setPartnerTyping] = useState(false);
    const [keyboardHeight, setKeyboardHeight] = useState(0);
    const [webViewport, setWebViewport] = useState<{ height: number; top: number } | null>(null);
    const [sessionUnreadIds, setSessionUnreadIds] = useState<string[]>([]);
    const sessionUnreadIdsRef = useRef<string[]>([]);
    const capturedInitialUnreadSnapRef = useRef<string | null>(null);
    const hasInitialScrolledRef = useRef<string | null>(null);

    const [gifOpen, setGifOpen] = useState(false);
    const [gifQuery, setGifQuery] = useState('');
    const [gifResults, setGifResults] = useState<LoveGifThumb[]>([]);
    const [gifStatus, setGifStatus] = useState<'loading' | 'done' | 'error'>('loading');

    const [suggestState, setSuggestState] = useState<{
        intent: LoveGifIntent | null;
        items: LoveGifThumb[];
        loading: boolean;
        error?: string;
    }>({ intent: null, items: [], loading: false });
    const [dismissedDraft, setDismissedDraft] = useState('');

    const listRef = useRef<FlatList<LocketCommentItem> | null>(null);
    const inputRef = useRef<TextInput | null>(null);
    const activeSocketRef = useRef<Socket | null>(null);
    const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const onCommentAddedRef = useRef(onCommentAdded);
    const onMarkSnapCommentsReadRef = useRef(onMarkSnapCommentsRead);
    const baseHeightRef = useRef(screenHeight);
    const webBaseHeightRef = useRef(0);

    onCommentAddedRef.current = onCommentAdded;
    onMarkSnapCommentsReadRef.current = onMarkSnapCommentsRead;

    const mediaId = snap?.id ?? null;
    const myId = user?.id ? String(user.id).trim() : '';

    useEffect(() => {
        if (!visible) {
            setComments([]);
            setSessionUnreadIds([]);
            sessionUnreadIdsRef.current = [];
            capturedInitialUnreadSnapRef.current = null;
            hasInitialScrolledRef.current = null;
        }
    }, [visible]);

    useEffect(() => {
        if (!visible || !mediaId) return;

        if (
            capturedInitialUnreadSnapRef.current !== mediaId &&
            Array.isArray(unreadCommentIds) &&
            unreadCommentIds.length > 0
        ) {
            capturedInitialUnreadSnapRef.current = mediaId;
            sessionUnreadIdsRef.current = unreadCommentIds;
            setSessionUnreadIds(unreadCommentIds);
        }

        if (Array.isArray(unreadCommentIds) && unreadCommentIds.length > 0) {
            onMarkSnapCommentsReadRef.current?.(mediaId, unreadCommentIds);
        }
    }, [visible, mediaId, unreadCommentIds]);

    useEffect(() => {
        if (!visible || !mediaId) return;
        const idsToMark = new Set<string>(unreadCommentIds || []);
        for (const c of comments) {
            if (c?.id) idsToMark.add(c.id);
        }
        if (idsToMark.size > 0) {
            onMarkSnapCommentsReadRef.current?.(mediaId, Array.from(idsToMark));
        }
    }, [visible, mediaId, comments, unreadCommentIds]);

    const sessionUnreadSet = useMemo(() => new Set(sessionUnreadIds), [sessionUnreadIds]);

    const firstUnreadIndex = useMemo(
        () => comments.findIndex((c) => sessionUnreadSet.has(c.id)),
        [comments, sessionUnreadSet],
    );

    const partnerContextTexts = useMemo(() => {
        const out: string[] = [];
        for (let i = comments.length - 1; i >= 0 && out.length < 3; i -= 1) {
            const c = comments[i];
            const isMine = myId && String(c.senderId).trim() === myId;
            const parsed = parseGifComment(c.content);
            if (!isMine && !parsed.isGif && parsed.text) {
                out.unshift(parsed.text);
            }
        }
        return out;
    }, [comments, myId]);

    const partnerContextRef = useRef<string[]>([]);
    partnerContextRef.current = partnerContextTexts;

    useEffect(() => {
        if (keyboardHeight === 0 && screenHeight > 0) {
            baseHeightRef.current = screenHeight;
        }
    }, [keyboardHeight, screenHeight]);

    useEffect(() => {
        if (!visible || Platform.OS === 'web') {
            setKeyboardHeight(0);
            return;
        }

        const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

        const showSub = Keyboard.addListener(showEvent, (e) => {
            const h = e?.endCoordinates?.height ?? 0;
            setKeyboardHeight(h);
            setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 140);
        });

        const hideSub = Keyboard.addListener(hideEvent, () => {
            setKeyboardHeight(0);
        });

        return () => {
            showSub.remove();
            hideSub.remove();
        };
    }, [visible]);

    useEffect(() => {
        if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') {
            setWebViewport(null);
            webBaseHeightRef.current = 0;
            return;
        }
        const vv = window.visualViewport;
        if (!vv) return;

        const syncViewport = () => {
            const height = Math.round(vv.height);
            const top = Math.round(vv.offsetTop);
            webBaseHeightRef.current = Math.max(webBaseHeightRef.current, height);
            setWebViewport((prev) =>
                prev && prev.height === height && prev.top === top ? prev : { height, top },
            );
        };
        syncViewport();

        vv.addEventListener('resize', syncViewport);
        vv.addEventListener('scroll', syncViewport);
        return () => {
            vv.removeEventListener('resize', syncViewport);
            vv.removeEventListener('scroll', syncViewport);
        };
    }, [visible]);

    useEffect(() => {
        if (!visible) {
            setSuggestState({ intent: null, items: [], loading: false });
            setDismissedDraft('');
            return;
        }

        const clean = draft.trim();
        if (clean.length < 2) {
            setSuggestState((prev) =>
                prev.intent || prev.items.length > 0
                    ? { intent: null, items: [], loading: false }
                    : prev,
            );
            if (!clean) setDismissedDraft('');
            return;
        }

        if (dismissedDraft && clean.toLowerCase() === dismissedDraft) {
            return;
        }

        let cancelled = false;
        const timer = setTimeout(() => {
            const intent = analyzeLoveGifIntent(clean, {
                context: partnerContextRef.current,
            });

            if (!intent) {
                setSuggestState({ intent: null, items: [], loading: false });
                return;
            }

            setSuggestState((prev) => ({
                intent,
                items: prev.intent?.query === intent.query ? prev.items : [],
                loading: true,
            }));

            void fetchGiphySuggestions(intent).then((items) => {
                if (cancelled) return;
                const health = getGiphyHealth();
                setSuggestState({
                    intent,
                    items,
                    loading: false,
                    error: items.length === 0 && !health.ok ? health.message : '',
                });
            });
        }, 420);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [visible, draft, dismissedDraft]);

    useEffect(() => {
        if (visible) return;
        setGifOpen(false);
        setGifQuery('');
        setGifResults([]);
    }, [visible]);

    useEffect(() => {
        if (!visible || !gifOpen) return;
        let cancelled = false;
        setGifStatus('loading');

        const timer = setTimeout(
            () => {
                searchGiphy(gifQuery)
                    .then((items) => {
                        if (cancelled) return;
                        setGifResults(items);
                        setGifStatus('done');
                    })
                    .catch(() => {
                        if (cancelled) return;
                        setGifResults([]);
                        setGifStatus('error');
                    });
            },
            gifQuery.trim() ? 400 : 0,
        );

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [visible, gifOpen, gifQuery]);

    useEffect(() => {
        if (!visible && typingTimerRef.current) {
            clearTimeout(typingTimerRef.current);
            typingTimerRef.current = null;
        }
        return () => {
            if (typingTimerRef.current) {
                clearTimeout(typingTimerRef.current);
                typingTimerRef.current = null;
            }
        };
    }, [visible]);

    useEffect(() => {
        if (!visible || !mediaId) return;
        let alive = true;
        setLoading(true);
        setPartnerTyping(false);

        api
            .get(`/api/v1/media/${mediaId}/comments`)
            .then((res) => {
                if (!alive) return;
                const rows: LocketCommentItem[] = Array.isArray(res.data?.comments)
                    ? res.data.comments
                    : [];
                setComments(rows);

                if (rows.length > 0) {
                    onMarkSnapCommentsReadRef.current?.(
                        mediaId,
                        rows.map((r) => r.id),
                    );
                }

                if (hasInitialScrolledRef.current !== mediaId) {
                    hasInitialScrolledRef.current = mediaId;
                    const unreadSet = new Set(sessionUnreadIdsRef.current);
                    const targetIdx = rows.findIndex((r) => unreadSet.has(r.id));
                    setTimeout(() => {
                        if (targetIdx >= 0) {
                            listRef.current?.scrollToIndex({
                                index: targetIdx,
                                animated: false,
                                viewPosition: 0.25,
                            });
                        } else {
                            listRef.current?.scrollToEnd({ animated: false });
                        }
                    }, 90);
                }
            })
            .catch(() => null)
            .finally(() => {
                if (alive) setLoading(false);
            });

        return () => {
            alive = false;
        };
    }, [visible, mediaId]);

    useEffect(() => {
        if (!visible || !mediaId) return;

        let createdOwnSocket = false;
        let sock = qaSocket ?? null;

        if (!sock && token) {
            const base =
                (api.defaults.baseURL as string) ||
                process.env.EXPO_PUBLIC_API_URL ||
                '';
            const cleanBase = base.replace(/\/api\/v1\/?$/, '').replace(/\/$/, '');
            sock = io(`${cleanBase}/qa`, {
                auth: { token },
                transports: ['websocket', 'polling'],
            });
            createdOwnSocket = true;
        }

        activeSocketRef.current = sock;
        if (!sock) return;

        const onSnapCommented = (payload: {
            snapId?: string;
            comment?: LocketCommentItem;
        }) => {
            if (payload?.snapId !== mediaId || !payload?.comment) return;
            const incoming = payload.comment;
            const isFromPartner = myId ? String(incoming.senderId).trim() !== myId : true;

            setComments((prev) =>
                prev.some((c) => c.id === incoming.id) ? prev : [...prev, incoming],
            );

            if (isFromPartner) {
                setSessionUnreadIds((prev) =>
                    prev.includes(incoming.id) ? prev : [...prev, incoming.id],
                );
            }

            setPartnerTyping(false);
            onCommentAddedRef.current?.(mediaId, incoming);
            onMarkSnapCommentsReadRef.current?.(mediaId, [incoming.id]);
            setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
        };

        const onPartnerTyping = (payload: {
            snapId?: string;
            userId?: string;
            isTyping?: boolean;
        }) => {
            if (payload?.snapId && payload.snapId !== mediaId) return;
            if (payload?.userId && String(payload.userId) === myId) return;
            setPartnerTyping(Boolean(payload?.isTyping));
        };

        sock.on('locket:snap_commented', onSnapCommented);
        sock.on('locket:partner_comment_typing', onPartnerTyping);

        return () => {
            sock?.off('locket:snap_commented', onSnapCommented);
            sock?.off('locket:partner_comment_typing', onPartnerTyping);
            if (createdOwnSocket && sock) {
                sock.disconnect();
            }
            activeSocketRef.current = null;
        };
    }, [visible, mediaId, qaSocket, token, myId]);

    const handleChangeDraft = useCallback(
        (text: string) => {
            setDraft(text);
            if (dismissedDraft && text.trim().toLowerCase() !== dismissedDraft) {
                setDismissedDraft('');
            }

            const sock = activeSocketRef.current;
            if (!sock || !mediaId) return;

            sock.emit('locket:comment_typing', {
                snapId: mediaId,
                isTyping: text.trim().length > 0,
                nickname: myProfile.nickname,
            });

            if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
            typingTimerRef.current = setTimeout(() => {
                sock.emit('locket:comment_typing', {
                    snapId: mediaId,
                    isTyping: false,
                    nickname: myProfile.nickname,
                });
            }, 2500);
        },
        [mediaId, myProfile.nickname, dismissedDraft],
    );

    const sendCommentPayload = useCallback(
        async (rawContent: string, clearInputAfter = true) => {
            const clean = rawContent.trim();
            if (!clean || !mediaId || sending) return false;
            setSending(true);
            try {
                const res = await api.post(`/api/v1/media/${mediaId}/comments`, {
                    content: clean,
                });
                const created: LocketCommentItem = res.data;

                setComments((prev) =>
                    prev.some((c) => c.id === created.id) ? prev : [...prev, created],
                );
                onCommentAddedRef.current?.(mediaId, created);
                onMarkSnapCommentsReadRef.current?.(mediaId, [created.id]);

                activeSocketRef.current?.emit('locket:comment_snap', {
                    snapId: mediaId,
                    comment: created,
                });
                activeSocketRef.current?.emit('locket:comment_typing', {
                    snapId: mediaId,
                    isTyping: false,
                    nickname: myProfile.nickname,
                });

                if (clearInputAfter) {
                    setDraft('');
                    setSuggestState({ intent: null, items: [], loading: false });
                    setDismissedDraft('');
                }
                setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
                return true;
            } catch {
                return false;
            } finally {
                setSending(false);
            }
        },
        [mediaId, sending, myProfile.nickname],
    );

    const handleSend = useCallback(() => {
        void sendCommentPayload(draft, true);
    }, [draft, sendCommentPayload]);

    const handleSelectSuggestedGif = useCallback(
        async (gif: LoveGifThumb) => {
            if (sending) return;
            const topic = suggestState.intent?.topic;
            const ok = await sendCommentPayload(encodeGifComment(gif.url), true);
            if (ok) {
                void learnLoveGif(topic, gif);
            }
        },
        [sending, suggestState.intent?.topic, sendCommentPayload],
    );

    const handleSelectSearchedGif = useCallback(
        async (gif: LoveGifThumb) => {
            const ok = await sendCommentPayload(encodeGifComment(gif.url), false);
            if (ok) setGifOpen(false);
        },
        [sendCommentPayload],
    );

    const androidAutoResized =
        Platform.OS === 'android' &&
        keyboardHeight > 0 &&
        baseHeightRef.current - screenHeight > 80;

    const keyboardInset = androidAutoResized ? 0 : keyboardHeight;

    const availableHeight = Math.max(
        240,
        Platform.OS === 'web'
            ? webViewport?.height ?? screenHeight
            : screenHeight - keyboardInset,
    );

    const isKeyboardOpen =
        keyboardHeight > 0 ||
        (webViewport !== null && webBaseHeightRef.current - webViewport.height > 100);

    const maxSheetHeight = Math.max(
        220,
        availableHeight - (isLargeScreen ? 32 : insets.top + 12),
    );
    const sheetHeight = Math.min(
        isKeyboardOpen ? maxSheetHeight : Math.round(availableHeight * 0.78),
        isLargeScreen ? 580 : maxSheetHeight,
        maxSheetHeight,
    );

    const showSuggestBar =
        !gifOpen &&
        Boolean(suggestState.intent) &&
        draft.trim().length >= 2 &&
        dismissedDraft !== draft.trim().toLowerCase() &&
        (suggestState.loading || suggestState.items.length > 0 || Boolean(suggestState.error));

    return (
        <Modal
            visible={visible}
            transparent
            statusBarTranslucent={Platform.OS === 'android'}
            animationType="slide"
            onRequestClose={onClose}
        >
            <View
                style={[
                    styles.backdrop,
                    { backgroundColor: colors.backdrop },
                    Platform.OS === 'web' && webViewport
                        ? {
                            flex: 0,
                            flexBasis: 'auto',
                            height: webViewport.height,
                            marginTop: webViewport.top,
                        }
                        : null,
                    isLargeScreen && { justifyContent: 'center', padding: 16 },
                    keyboardInset > 0 && { paddingBottom: keyboardInset },
                ]}
            >
                <View
                    style={[
                        styles.sheet,
                        {
                            backgroundColor: colors.surface,
                            height: sheetHeight,
                            maxHeight: maxSheetHeight,
                            paddingBottom:
                                isLargeScreen || isKeyboardOpen ? 10 : Math.max(insets.bottom, 10),
                            borderBottomLeftRadius: isLargeScreen ? 22 : 0,
                            borderBottomRightRadius: isLargeScreen ? 22 : 0,
                        },
                    ]}
                >
                    {/* HEADER */}
                    <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
                        {snap ? <Image source={{ uri: snap.uri }} style={styles.thumb} /> : null}
                        <View style={{ flex: 1 }}>
                            <Text
                                style={{ fontSize: 14, fontWeight: '700', color: colors.textPrimary }}
                                numberOfLines={1}
                            >
                                Bình luận ảnh của {snap?.senderName}
                            </Text>
                            <Text
                                style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}
                                numberOfLines={1}
                            >
                                {snap?.caption || `${comments.length} bình luận`}
                            </Text>
                        </View>
                        <Pressable
                            onPress={() => {
                                Keyboard.dismiss();
                                onClose();
                            }}
                            hitSlop={10}
                            style={styles.closeBtn}
                        >
                            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.primary }}>
                                Đóng
                            </Text>
                        </Pressable>
                    </View>

                    {/* DANH SÁCH BÌNH LUẬN */}
                    {loading && comments.length === 0 ? (
                        <View style={styles.center}>
                            <ActivityIndicator color={colors.primary} />
                        </View>
                    ) : (
                        <FlatList
                            ref={listRef}
                            style={styles.list}
                            data={comments}
                            keyExtractor={(item) => item.id}
                            contentContainerStyle={styles.listContent}
                            keyboardShouldPersistTaps="handled"
                            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
                            onScrollToIndexFailed={() => {
                                setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 60);
                            }}
                            ListEmptyComponent={
                                <View style={styles.center}>
                                    <Text
                                        style={{
                                            fontSize: 13,
                                            color: colors.textSecondary,
                                            textAlign: 'center',
                                        }}
                                    >
                                        Chưa có bình luận nào
                                    </Text>
                                </View>
                            }
                            renderItem={({ item, index }) => {
                                const isMe = myId && String(item.senderId).trim() === myId;
                                const name = isMe ? myProfile.nickname : partnerProfile.nickname;
                                const avatarUri = isMe ? myProfile.avatarUri : partnerProfile.avatarUri;
                                const initialLetter = (name || '?').slice(0, 1).toUpperCase();
                                const parsedContent = parseGifComment(item.content);
                                const isNewComment = !isMe && sessionUnreadSet.has(item.id);
                                const isFirstNewComment = index === firstUnreadIndex;

                                return (
                                    <View>
                                        {isFirstNewComment ? (
                                            <View style={styles.unreadDividerRow}>
                                                <View
                                                    style={[
                                                        styles.unreadDividerLine,
                                                        { backgroundColor: colors.borderSubtle },
                                                    ]}
                                                />
                                                <Text
                                                    style={{
                                                        fontSize: 11,
                                                        fontWeight: '600',
                                                        color: colors.primary,
                                                        letterSpacing: 0.2,
                                                    }}
                                                >
                                                    Chưa đọc
                                                </Text>
                                                <View
                                                    style={[
                                                        styles.unreadDividerLine,
                                                        { backgroundColor: colors.borderSubtle },
                                                    ]}
                                                />
                                            </View>
                                        ) : null}

                                        <View style={styles.commentRow}>
                                            <View
                                                style={[
                                                    styles.avatar,
                                                    {
                                                        backgroundColor: isMe
                                                            ? colors.primaryContainer
                                                            : colors.surfaceVariant,
                                                    },
                                                ]}
                                            >
                                                {avatarUri ? (
                                                    <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
                                                ) : (
                                                    <Text
                                                        style={{
                                                            fontSize: 12,
                                                            fontWeight: '700',
                                                            color: isMe
                                                                ? colors.onPrimaryContainer
                                                                : colors.textPrimary,
                                                        }}
                                                    >
                                                        {initialLetter}
                                                    </Text>
                                                )}
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                {parsedContent.isGif && parsedContent.gifUrl ? (
                                                    <View style={styles.gifCommentWrap}>
                                                        <View style={styles.commentAuthorRow}>
                                                            <Text
                                                                style={{
                                                                    fontSize: 11,
                                                                    fontWeight: '700',
                                                                    color: colors.textSecondary,
                                                                    marginLeft: 2,
                                                                }}
                                                            >
                                                                {name}
                                                            </Text>
                                                            {isNewComment ? (
                                                                <View style={styles.newTagWrap}>
                                                                    <View
                                                                        style={[
                                                                            styles.newDot,
                                                                            { backgroundColor: colors.primary },
                                                                        ]}
                                                                    />
                                                                    <Text
                                                                        style={{
                                                                            fontSize: 10,
                                                                            fontWeight: '700',
                                                                            color: colors.primary,
                                                                        }}
                                                                    >
                                                                        Mới
                                                                    </Text>
                                                                </View>
                                                            ) : null}
                                                        </View>
                                                        <Image
                                                            source={{ uri: parsedContent.gifUrl }}
                                                            style={[
                                                                styles.gifMessageImg,
                                                                { backgroundColor: colors.surfaceVariant },
                                                            ]}
                                                            resizeMode="cover"
                                                        />
                                                    </View>
                                                ) : (
                                                    <View
                                                        style={[
                                                            styles.commentBubble,
                                                            {
                                                                backgroundColor: isMe
                                                                    ? colors.primaryContainer
                                                                    : isNewComment
                                                                        ? colors.primaryContainer
                                                                        : colors.surfaceVariant,
                                                            },
                                                        ]}
                                                    >
                                                        <View style={styles.commentAuthorRow}>
                                                            <Text
                                                                style={{
                                                                    fontSize: 12,
                                                                    fontWeight: '700',
                                                                    color:
                                                                        isMe || isNewComment
                                                                            ? colors.onPrimaryContainer
                                                                            : colors.textPrimary,
                                                                }}
                                                            >
                                                                {name}
                                                            </Text>
                                                            {isNewComment ? (
                                                                <View style={styles.newTagWrap}>
                                                                    <View
                                                                        style={[
                                                                            styles.newDot,
                                                                            { backgroundColor: colors.primary },
                                                                        ]}
                                                                    />
                                                                    <Text
                                                                        style={{
                                                                            fontSize: 10,
                                                                            fontWeight: '700',
                                                                            color: colors.primary,
                                                                        }}
                                                                    >
                                                                        Mới
                                                                    </Text>
                                                                </View>
                                                            ) : null}
                                                        </View>
                                                        <Text
                                                            style={{
                                                                fontSize: 13,
                                                                lineHeight: 19,
                                                                color:
                                                                    isMe || isNewComment
                                                                        ? colors.onPrimaryContainer
                                                                        : colors.textPrimary,
                                                            }}
                                                        >
                                                            {parsedContent.text}
                                                        </Text>
                                                    </View>
                                                )}
                                                <Text
                                                    style={{
                                                        fontSize: 10,
                                                        color: isNewComment
                                                            ? colors.primary
                                                            : colors.textSecondary,
                                                        fontWeight: isNewComment ? '600' : '400',
                                                        marginTop: 3,
                                                        marginLeft: 8,
                                                    }}
                                                >
                                                    {formatReactionTime(item.createdAt)}
                                                </Text>
                                            </View>
                                        </View>
                                    </View>
                                );
                            }}
                        />
                    )}

                    {partnerTyping ? (
                        <Text
                            style={{
                                fontSize: 11,
                                color: colors.textSecondary,
                                paddingHorizontal: 16,
                                paddingBottom: 4,
                            }}
                        >
                            {partnerProfile.nickname} đang nhập...
                        </Text>
                    ) : null}

                    {/* DẢI GỢI Ý GIF */}
                    {showSuggestBar ? (
                        <View
                            style={[
                                styles.gifSuggestBar,
                                {
                                    backgroundColor: colors.surface,
                                    borderTopColor: colors.borderSubtle,
                                },
                            ]}
                        >
                            <View style={styles.gifSuggestHead}>
                                <Text
                                    style={{ fontSize: 11, fontWeight: '600', color: colors.textSecondary }}
                                    numberOfLines={1}
                                >
                                    {suggestState.intent?.headline}
                                </Text>
                                <Pressable
                                    hitSlop={8}
                                    onPress={() => setDismissedDraft(draft.trim().toLowerCase())}
                                >
                                    <Text
                                        style={{
                                            fontSize: 12,
                                            fontWeight: '600',
                                            color: colors.textSecondary,
                                            paddingHorizontal: 4,
                                        }}
                                    >
                                        Ẩn
                                    </Text>
                                </Pressable>
                            </View>

                            {!suggestState.loading && suggestState.items.length === 0 && suggestState.error ? (
                                <Text style={{ fontSize: 12, color: colors.textSecondary, paddingVertical: 6 }}>
                                    {suggestState.error}
                                </Text>
                            ) : suggestState.loading && suggestState.items.length === 0 ? (
                                <View style={styles.gifLoadingRow}>
                                    <ActivityIndicator size="small" color={colors.primary} />
                                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                        Đang tải GIF...
                                    </Text>
                                </View>
                            ) : (
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    keyboardShouldPersistTaps="always"
                                    contentContainerStyle={styles.gifSuggestRow}
                                >
                                    {suggestState.items.map((g) => (
                                        <Pressable
                                            key={g.id}
                                            disabled={sending}
                                            onPress={() => void handleSelectSuggestedGif(g)}
                                            style={({ pressed }) => [
                                                styles.gifSuggestItem,
                                                {
                                                    backgroundColor: colors.surfaceVariant,
                                                    borderColor: g.fav ? colors.primary : colors.borderSubtle,
                                                    opacity: pressed ? 0.8 : 1,
                                                },
                                            ]}
                                        >
                                            <Image
                                                source={{ uri: g.preview }}
                                                style={styles.gifSuggestImg}
                                                resizeMode="cover"
                                            />
                                        </Pressable>
                                    ))}
                                </ScrollView>
                            )}
                        </View>
                    ) : null}

                    {/* BẢNG TÌM GIF */}
                    {gifOpen ? (
                        <View style={[styles.gifSuggestBar, { borderTopColor: colors.borderSubtle }]}>
                            <TextInput
                                style={[
                                    styles.gifSearchInput,
                                    { backgroundColor: colors.surfaceVariant, color: colors.textPrimary },
                                ]}
                                value={gifQuery}
                                onChangeText={setGifQuery}
                                placeholder="Tìm GIF..."
                                placeholderTextColor={colors.textSecondary}
                                returnKeyType="search"
                                autoCorrect={false}
                                maxLength={50}
                            />

                            {gifStatus !== 'done' || gifResults.length === 0 ? (
                                <View style={styles.gifPanelState}>
                                    {gifStatus === 'loading' ? (
                                        <ActivityIndicator size="small" color={colors.primary} />
                                    ) : (
                                        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                            {gifStatus === 'error'
                                                ? 'Không tải được GIF'
                                                : 'Không tìm thấy GIF nào'}
                                        </Text>
                                    )}
                                </View>
                            ) : (
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    keyboardShouldPersistTaps="always"
                                    contentContainerStyle={styles.gifSuggestRow}
                                >
                                    {gifResults.map((g) => (
                                        <Pressable
                                            key={g.id}
                                            disabled={sending}
                                            onPress={() => void handleSelectSearchedGif(g)}
                                            style={[
                                                styles.gifResultItem,
                                                {
                                                    backgroundColor: colors.surfaceVariant,
                                                    opacity: sending ? 0.5 : 1,
                                                },
                                            ]}
                                        >
                                            <Image
                                                source={{ uri: g.preview }}
                                                style={styles.gifSuggestImg}
                                                resizeMode="cover"
                                            />
                                        </Pressable>
                                    ))}
                                </ScrollView>
                            )}
                            <Text style={[styles.gifCredit, { color: colors.textSecondary }]}>
                                Powered by GIPHY
                            </Text>
                        </View>
                    ) : null}

                    {/* Ô NHẬP BÌNH LUẬN */}
                    <View style={[styles.inputBar, { borderTopColor: colors.borderSubtle }]}>
                        <Pressable
                            onPress={() => setGifOpen((open) => !open)}
                            accessibilityRole="button"
                            accessibilityLabel={gifOpen ? 'Đóng tìm GIF' : 'Tìm GIF'}
                            style={[
                                styles.gifBtn,
                                { backgroundColor: gifOpen ? colors.primary : colors.surfaceVariant },
                            ]}
                        >
                            <Text
                                style={{
                                    fontSize: 12,
                                    fontWeight: '800',
                                    color: gifOpen ? '#FFFFFF' : colors.textSecondary,
                                }}
                            >
                                GIF
                            </Text>
                        </Pressable>
                        <TextInput
                            ref={inputRef}
                            style={[
                                styles.input,
                                { backgroundColor: colors.surfaceVariant, color: colors.textPrimary },
                            ]}
                            value={draft}
                            onChangeText={handleChangeDraft}
                            placeholder="Viết bình luận..."
                            placeholderTextColor={colors.textSecondary}
                            multiline
                            numberOfLines={1}
                            textAlignVertical="center"
                            blurOnSubmit={false}
                            maxLength={500}
                            onSubmitEditing={() => {
                                if (Platform.OS === 'web') handleSend();
                            }}
                        />
                        <Pressable
                            disabled={!draft.trim() || sending}
                            onPress={handleSend}
                            style={[
                                styles.sendBtn,
                                { backgroundColor: draft.trim() ? colors.primary : colors.surfaceVariant },
                            ]}
                        >
                            {sending ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                                <Text
                                    style={{
                                        color: draft.trim() ? '#FFFFFF' : colors.textSecondary,
                                        fontSize: 13,
                                        fontWeight: '700',
                                    }}
                                >
                                    Gửi
                                </Text>
                            )}
                        </Pressable>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    backdrop: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
    sheet: {
        width: '100%',
        maxWidth: 540,
        borderTopLeftRadius: 22,
        borderTopRightRadius: 22,
        overflow: 'hidden',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    thumb: { width: 42, height: 42, borderRadius: 10, backgroundColor: '#0F172A' },
    closeBtn: {
        minWidth: 48,
        minHeight: 40,
        justifyContent: 'center',
        alignItems: 'flex-end',
    },
    list: { flex: 1 },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    listContent: { padding: 14, gap: 12, flexGrow: 1 },
    unreadDividerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 10,
        marginTop: 2,
    },
    unreadDividerLine: {
        flex: 1,
        height: StyleSheet.hairlineWidth,
    },
    commentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    avatar: {
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
        marginTop: 2,
    },
    avatarImg: { width: 32, height: 32, borderRadius: 16 },
    commentAuthorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 2,
    },
    newTagWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    newDot: {
        width: 5,
        height: 5,
        borderRadius: 2.5,
    },
    commentBubble: {
        borderRadius: 16,
        paddingHorizontal: 12,
        paddingVertical: 8,
        alignSelf: 'flex-start',
        maxWidth: '100%',
    },
    gifCommentWrap: {
        alignSelf: 'flex-start',
        maxWidth: '100%',
    },
    gifMessageImg: {
        width: 184,
        height: 144,
        borderRadius: 16,
    },
    gifSuggestBar: {
        paddingTop: 6,
        paddingBottom: 6,
        paddingHorizontal: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    gifSuggestHead: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 5,
    },
    gifLoadingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        height: 68,
        paddingHorizontal: 4,
    },
    gifSuggestRow: {
        gap: 8,
        paddingRight: 8,
    },
    gifSuggestItem: {
        position: 'relative',
        width: 82,
        height: 68,
        borderRadius: 12,
        borderWidth: 1,
        overflow: 'hidden',
    },
    gifSuggestImg: {
        width: '100%',
        height: '100%',
    },
    gifSearchInput: {
        height: 38,
        borderRadius: 19,
        paddingHorizontal: 14,
        paddingVertical: 0,
        fontSize: 16,
        marginBottom: 6,
    },
    gifPanelState: {
        height: 90,
        justifyContent: 'center',
        alignItems: 'center',
    },
    gifResultItem: {
        width: 110,
        height: 90,
        borderRadius: 12,
        overflow: 'hidden',
    },
    gifCredit: { fontSize: 9, textAlign: 'right', marginTop: 3 },
    gifBtn: {
        height: 36,
        width: 42,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        flexShrink: 0,
    },
    inputBar: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 6,
        paddingHorizontal: 10,
        paddingTop: 8,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    input: {
        flex: 1,
        minWidth: 0,
        minHeight: 36,
        maxHeight: 84,
        borderRadius: 18,
        paddingHorizontal: 12,
        paddingTop: Platform.OS === 'ios' ? 9 : Platform.OS === 'web' ? 8 : 6,
        paddingBottom: Platform.OS === 'ios' ? 9 : Platform.OS === 'web' ? 8 : 6,
        fontSize: Platform.OS === 'web' ? 16 : 14,
        lineHeight: Platform.OS === 'web' ? 20 : 18,
    },
    sendBtn: {
        height: 36,
        paddingHorizontal: 14,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        flexShrink: 0,
    },
});