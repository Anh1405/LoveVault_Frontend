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
    /** Truyền trực tiếp instance socket `/qa` đang có ở màn hình cha */
    qaSocket?: Socket | null;
    onCommentAdded?: (mediaId: string, comment: LocketCommentItem) => void;
}

export const LocketCommentSheet: React.FC<LocketCommentSheetProps> = ({
                                                                          visible,
                                                                          snap,
                                                                          colors,
                                                                          onClose,
                                                                          qaSocket,
                                                                          onCommentAdded,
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

    // State bảng tìm GIF (mở bằng nút GIF)
    const [gifOpen, setGifOpen] = useState(false);
    const [gifQuery, setGifQuery] = useState('');
    const [gifResults, setGifResults] = useState<LoveGifThumb[]>([]);
    const [gifStatus, setGifStatus] = useState<'loading' | 'done' | 'error'>('loading');

    // State gợi ý GIF tự động kiểu TikTok (dùng GIPHY API + học thói quen)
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
    const baseHeightRef = useRef(screenHeight);
    const webBaseHeightRef = useRef(0);

    onCommentAddedRef.current = onCommentAdded;

    // TẠM THỜI để tìm lỗi bàn phím: xóa sau khi kiểm tra xong
    useEffect(() => {
        console.log('[CommentSheet] mount');
        return () => console.log('[CommentSheet] unmount');
    }, []);

    const mediaId = snap?.id ?? null;
    const myId = user?.id ? String(user.id).trim() : '';

    // 3 bình luận chữ gần nhất của người thương (làm ngữ cảnh gợi ý GIF)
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

    // Lưu chiều cao gốc lúc chưa mở bàn phím để phát hiện Android đã tự resize hay chưa
    useEffect(() => {
        if (keyboardHeight === 0 && screenHeight > 0) {
            baseHeightRef.current = screenHeight;
        }
    }, [keyboardHeight, screenHeight]);

    // Theo dõi chiều cao bàn phím trên iOS / Android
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

    // Theo dõi visualViewport trên trình duyệt điện thoại (Safari iOS / Chrome Android PWA)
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
            // Chỉ render lại khi kích thước thật sự đổi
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

    // Tự nhận diện văn bản đang gõ -> gọi GIPHY API gợi ý GIF (không cần icon)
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

    // Đóng sheet thì đóng luôn bảng GIF
    useEffect(() => {
        if (visible) return;
        setGifOpen(false);
        setGifQuery('');
        setGifResults([]);
    }, [visible]);

    // Tìm GIF theo từ khóa (để trống = GIF thịnh hành), chờ ngừng gõ rồi mới gọi API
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

    // Dọn timer gõ chữ khi đóng modal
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

    // Tải lịch sử bình luận của đúng bức ảnh này
    useEffect(() => {
        if (!visible || !mediaId) return;
        let alive = true;
        setLoading(true);
        setPartnerTyping(false);

        api
            .get(`/api/v1/media/${mediaId}/comments`)
            .then((res) => {
                if (!alive) return;
                const rows = Array.isArray(res.data?.comments) ? res.data.comments : [];
                setComments(rows);
                setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 80);
            })
            .catch(() => null)
            .finally(() => {
                if (alive) setLoading(false);
            });

        return () => {
            alive = false;
        };
    }, [visible, mediaId]);

    // Nối thẳng vào socket `/qa` có sẵn (hoặc fallback về `/qa` nếu chưa truyền prop)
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
            setComments((prev) =>
                prev.some((c) => c.id === incoming.id) ? prev : [...prev, incoming],
            );
            setPartnerTyping(false);
            onCommentAddedRef.current?.(mediaId, incoming);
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
            // false: giữ nguyên chữ đang gõ dở trong ô bình luận
            const ok = await sendCommentPayload(encodeGifComment(gif.url), false);
            if (ok) setGifOpen(false);
        },
        [sendCommentPayload],
    );

    const androidAutoResized =
        Platform.OS === 'android' &&
        keyboardHeight > 0 &&
        baseHeightRef.current - screenHeight > 80;

    // Chỉ MỘT cơ chế đẩy sheet lên trên bàn phím (web đã tính bằng visualViewport)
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
                                {snap?.caption || snap?.stampBadge || `${comments.length} bình luận`}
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
                            ListEmptyComponent={
                                <View style={styles.center}>
                                    <Text
                                        style={{
                                            fontSize: 13,
                                            color: colors.textSecondary,
                                            textAlign: 'center',
                                        }}
                                    >
                                        Chưa có bình luận nào trên ảnh này. Hãy trả lời khoảnh khắc này nhé 💬
                                    </Text>
                                </View>
                            }
                            renderItem={({ item }) => {
                                const isMe = myId && String(item.senderId).trim() === myId;
                                const name = isMe ? myProfile.nickname : partnerProfile.nickname;
                                const avatarUri = isMe ? myProfile.avatarUri : partnerProfile.avatarUri;
                                const fallbackEmoji = isMe
                                    ? myProfile.moodEmoji || '😊'
                                    : partnerProfile.moodEmoji || '💕';
                                const parsedContent = parseGifComment(item.content);

                                return (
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
                                                <Text style={{ fontSize: 13 }}>{fallbackEmoji}</Text>
                                            )}
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            {parsedContent.isGif && parsedContent.gifUrl ? (
                                                <View style={styles.gifCommentWrap}>
                                                    <Text
                                                        style={{
                                                            fontSize: 11,
                                                            fontWeight: '700',
                                                            color: colors.textSecondary,
                                                            marginBottom: 4,
                                                            marginLeft: 2,
                                                        }}
                                                    >
                                                        {name}
                                                    </Text>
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
                                                                : colors.surfaceVariant,
                                                        },
                                                    ]}
                                                >
                                                    <Text
                                                        style={{
                                                            fontSize: 12,
                                                            fontWeight: '700',
                                                            color: isMe ? colors.onPrimaryContainer : colors.textPrimary,
                                                            marginBottom: 2,
                                                        }}
                                                    >
                                                        {name}
                                                    </Text>
                                                    <Text
                                                        style={{
                                                            fontSize: 13,
                                                            lineHeight: 19,
                                                            color: isMe ? colors.onPrimaryContainer : colors.textPrimary,
                                                        }}
                                                    >
                                                        {parsedContent.text}
                                                    </Text>
                                                </View>
                                            )}
                                            <Text
                                                style={{
                                                    fontSize: 10,
                                                    color: colors.textSecondary,
                                                    marginTop: 3,
                                                    marginLeft: 8,
                                                }}
                                            >
                                                {formatReactionTime(item.createdAt)}
                                            </Text>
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
                                color: colors.primary,
                                paddingHorizontal: 16,
                                paddingBottom: 4,
                            }}
                        >
                            {partnerProfile.nickname} đang viết bình luận...
                        </Text>
                    ) : null}

                    {/* DẢI GỢI Ý GIF TỰ ĐỘNG KIỂU TIKTOK (TỪ GIPHY, KHÔNG CẦN ICON) */}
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
                                    style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}
                                    numberOfLines={1}
                                >
                                    ✨ {suggestState.intent?.headline}
                                </Text>
                                <Pressable
                                    hitSlop={8}
                                    onPress={() => setDismissedDraft(draft.trim().toLowerCase())}
                                >
                                    <Text
                                        style={{
                                            fontSize: 12,
                                            fontWeight: '700',
                                            color: colors.textSecondary,
                                            paddingHorizontal: 4,
                                        }}
                                    >
                                        ✕
                                    </Text>
                                </Pressable>
                            </View>

                            {!suggestState.loading && suggestState.items.length === 0 && suggestState.error ? (
                                <Text style={{ fontSize: 12, color: colors.textSecondary, paddingVertical: 6 }}>
                                    ⚠️ {suggestState.error}
                                </Text>
                            ) : suggestState.loading && suggestState.items.length === 0 ? (
                                <View style={styles.gifLoadingRow}>
                                    <ActivityIndicator size="small" color={colors.primary} />
                                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                        Đang chọn GIF hợp tâm trạng...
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
                                            {g.fav ? (
                                                <View style={styles.gifFavBadge}>
                                                    <Text style={{ fontSize: 9 }}>⭐</Text>
                                                </View>
                                            ) : null}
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
                                                ? 'Không tải được GIF, bạn thử lại sau nhé'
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
        borderWidth: 1.5,
        overflow: 'hidden',
    },
    gifSuggestImg: {
        width: '100%',
        height: '100%',
    },
    gifFavBadge: {
        position: 'absolute',
        top: 3,
        right: 3,
        borderRadius: 999,
        paddingHorizontal: 4,
        paddingVertical: 1,
        backgroundColor: 'rgba(16, 26, 53, 0.72)',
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