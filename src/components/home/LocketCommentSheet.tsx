// src/components/home/LocketCommentSheet.tsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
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

    const listRef = useRef<FlatList<LocketCommentItem> | null>(null);
    const activeSocketRef = useRef<Socket | null>(null);
    const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const mediaId = snap?.id ?? null;
    const myId = user?.id ? String(user.id).trim() : '';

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
            onCommentAdded?.(mediaId, incoming);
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
    }, [visible, mediaId, qaSocket, token, myId, onCommentAdded]);

    const handleChangeDraft = useCallback(
        (text: string) => {
            setDraft(text);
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
        [mediaId, myProfile.nickname],
    );

    const handleSend = useCallback(async () => {
        const clean = draft.trim();
        if (!clean || !mediaId || sending) return;
        setSending(true);
        try {
            const res = await api.post(`/api/v1/media/${mediaId}/comments`, {
                content: clean,
            });
            const created: LocketCommentItem = res.data;

            setComments((prev) =>
                prev.some((c) => c.id === created.id) ? prev : [...prev, created],
            );
            onCommentAdded?.(mediaId, created);

            // Bắn tức thì qua socket `/qa` sang màn hình người kia
            activeSocketRef.current?.emit('locket:comment_snap', {
                snapId: mediaId,
                comment: created,
            });
            activeSocketRef.current?.emit('locket:comment_typing', {
                snapId: mediaId,
                isTyping: false,
                nickname: myProfile.nickname,
            });

            setDraft('');
            setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
        } finally {
            setSending(false);
        }
    }, [draft, mediaId, sending, myProfile.nickname, onCommentAdded]);

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
            <KeyboardAvoidingView
                style={[
                    styles.backdrop,
                    { backgroundColor: colors.backdrop },
                    isLargeScreen && { justifyContent: 'center', padding: 16 },
                ]}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <View
                    style={[
                        styles.sheet,
                        {
                            backgroundColor: colors.surface,
                            maxHeight: Math.round(screenHeight * 0.84),
                            paddingBottom: isLargeScreen ? 12 : Math.max(insets.bottom, 10),
                            borderBottomLeftRadius: isLargeScreen ? 22 : 0,
                            borderBottomRightRadius: isLargeScreen ? 22 : 0,
                        },
                    ]}
                >
                    {/* HEADER */}
                    <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
                        {snap ? <Image source={{ uri: snap.uri }} style={styles.thumb} /> : null}
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.textPrimary }} numberOfLines={1}>
                                Bình luận ảnh của {snap?.senderName}
                            </Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }} numberOfLines={1}>
                                {snap?.caption || snap?.stampBadge || `${comments.length} bình luận`}
                            </Text>
                        </View>
                        <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
                            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.primary }}>Đóng</Text>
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
                            data={comments}
                            keyExtractor={(item) => item.id}
                            contentContainerStyle={styles.listContent}
                            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
                            ListEmptyComponent={
                                <View style={styles.center}>
                                    <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center' }}>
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

                                return (
                                    <View style={styles.commentRow}>
                                        <View
                                            style={[
                                                styles.avatar,
                                                { backgroundColor: isMe ? colors.primaryContainer : colors.surfaceVariant },
                                            ]}
                                        >
                                            {avatarUri ? (
                                                <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
                                            ) : (
                                                <Text style={{ fontSize: 13 }}>{fallbackEmoji}</Text>
                                            )}
                                        </View>
                                        <View style={{ flex: 1 }}>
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
                                                    {item.content}
                                                </Text>
                                            </View>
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
                        <Text style={{ fontSize: 11, color: colors.primary, paddingHorizontal: 16, paddingBottom: 4 }}>
                            {partnerProfile.nickname} đang viết bình luận...
                        </Text>
                    ) : null}

                    {/* Ô NHẬP BÌNH LUẬN */}
                    <View style={[styles.inputBar, { borderTopColor: colors.borderSubtle }]}>
                        <TextInput
                            style={[
                                styles.input,
                                { backgroundColor: colors.surfaceVariant, color: colors.textPrimary },
                            ]}
                            value={draft}
                            onChangeText={handleChangeDraft}
                            placeholder="Viết bình luận cho ảnh này..."
                            placeholderTextColor={colors.textSecondary}
                            multiline
                            maxLength={500}
                            onSubmitEditing={() => {
                                if (Platform.OS === 'web') void handleSend();
                            }}
                        />
                        <Pressable
                            disabled={!draft.trim() || sending}
                            onPress={() => void handleSend()}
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
            </KeyboardAvoidingView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    backdrop: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
    sheet: {
        width: '100%',
        maxWidth: 540,
        minHeight: 420,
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
    closeBtn: { minWidth: 48, minHeight: 40, justifyContent: 'center', alignItems: 'flex-end' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, minHeight: 160 },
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
    inputBar: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 8,
        paddingHorizontal: 12,
        paddingTop: 8,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    input: {
        flex: 1,
        minHeight: 40,
        maxHeight: 100,
        borderRadius: 20,
        paddingHorizontal: 14,
        paddingVertical: 9,
        fontSize: 13,
    },
    sendBtn: {
        height: 40,
        paddingHorizontal: 16,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
});