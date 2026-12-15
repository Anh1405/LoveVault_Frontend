// src/components/home/LocketSnapCard.tsx
import React, { memo, useEffect, useMemo, useState } from 'react';
import { View, Text, Image, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { ThemeColors } from '../../constants/theme';
import { useSettingsStore } from '../../store/useSettingsStore';
import {
  LOCKET_REACTION_EMOJIS,
  LocketSnapView,
  canDeleteSnap,
  formatReactionCount,
  getReactionLabel,
  getResponsiveMaxVisibleChips,
  summarizeReactions,
} from './locketReactions';

export interface LocketCommentItem {
  id: string;
  mediaId?: string;
  senderId: string;
  content: string;
  createdAt: string;
  sender?: { id: string; fullName?: string };
}

interface LocketSnapCardProps {
  snap: LocketSnapView;
  colors: ThemeColors;
  /** Mã người đang dùng app. Nút Xóa chỉ hiện khi trùng với snap.ownerId. */
  viewerId: string | null | undefined;
  comments?: LocketCommentItem[];
  onDelete: (id: string) => void;
  onReact: (id: string, emoji: string) => void;
  onOpenReactions: (id: string) => void;
  onOpenComments?: (snap: LocketSnapView) => void;
  unreadComments?: LocketCommentItem[];
}

const LocketSnapCardInner: React.FC<LocketSnapCardProps> = ({
                                                              snap,
                                                              colors,
                                                              viewerId,
                                                              comments = [],
                                                              unreadComments = [],
                                                              onDelete,
                                                              onReact,
                                                              onOpenReactions,
                                                              onOpenComments,
                                                            }) => {
  const { width: screenWidth } = useWindowDimensions();
  const { myProfile, partnerProfile, membersById } = useSettingsStore();
  const maxVisibleChips = getResponsiveMaxVisibleChips(screenWidth);
  const [avatarError, setAvatarError] = useState(false);
  const unreadCount = unreadComments?.length ?? 0;
  const latestUnread = unreadCount > 0 ? unreadComments![unreadCount - 1] : null;
  const total = snap.reactions.length;
  const canDelete = canDeleteSnap(snap, viewerId);
  const summary = useMemo(() => summarizeReactions(snap.reactions), [snap.reactions, total]);
  const visibleChips = summary.slice(0, maxVisibleChips);
  const hiddenKinds = summary.length - visibleChips.length;

  const cleanViewerId = viewerId ? String(viewerId).trim() : '';
  const cleanOwnerId = snap.ownerId ? String(snap.ownerId).trim() : '';

  // Lấy ảnh đại diện tương ứng từ HeroCard (myProfile / partnerProfile)
  const senderAvatarUri = useMemo(() => {
    if (cleanOwnerId && cleanViewerId) {
      if (cleanOwnerId === cleanViewerId) {
        return myProfile.avatarUri || null;
      }
      return (
          partnerProfile.avatarUri ||
          membersById?.[cleanOwnerId]?.avatarUri ||
          (snap as any).senderAvatarUri ||
          null
      );
    }

    const cleanSender = snap.senderName?.trim().toLowerCase() || '';
    const myNick = myProfile.nickname?.trim().toLowerCase() || '';
    const partnerNick = partnerProfile.nickname?.trim().toLowerCase() || '';

    if (cleanSender && myNick && cleanSender === myNick) {
      return myProfile.avatarUri || null;
    }
    if (cleanSender && partnerNick && cleanSender === partnerNick) {
      return partnerProfile.avatarUri || null;
    }

    return (
        (cleanOwnerId ? membersById?.[cleanOwnerId]?.avatarUri : null) ||
        (snap as any).senderAvatarUri ||
        null
    );
  }, [
    cleanOwnerId,
    cleanViewerId,
    myProfile.avatarUri,
    myProfile.nickname,
    partnerProfile.avatarUri,
    partnerProfile.nickname,
    membersById,
    snap,
  ]);

  useEffect(() => {
    setAvatarError(false);
  }, [senderAvatarUri]);

  return (
      <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
      >
        {/* HEADER: NGƯỜI ĐĂNG + TRẠNG THÁI */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View
                style={[
                  styles.senderBadge,
                  {
                    backgroundColor: colors.primaryContainer,
                    borderColor: colors.borderSubtle,
                  },
                ]}
            >
              {senderAvatarUri && !avatarError ? (
                  <Image
                      source={{ uri: senderAvatarUri }}
                      style={styles.senderAvatarImg}
                      onError={() => setAvatarError(true)}
                  />
              ) : (
                  <Text style={{ fontSize: 12, fontWeight: '800', color: colors.onPrimaryContainer }}>
                    {snap.senderName.slice(0, 1).toUpperCase()}
                  </Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text
                    style={{
                      fontSize: 14,
                      fontWeight: '700',
                      color: colors.textPrimary,
                      flexShrink: 1,
                    }}
                    numberOfLines={1}
                >
                  {snap.senderName}
                </Text>
                <View style={[styles.statusPill, { backgroundColor: colors.primaryContainer }]}>
                  <Text
                      style={{ fontSize: 11, fontWeight: '700', color: colors.onPrimaryContainer }}
                      numberOfLines={1}
                  >
                    {snap.stampBadge || 'Đang hoạt động'}
                  </Text>
                </View>
              </View>
              {Boolean(snap.createdAtTime) && (
                  <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                    {snap.createdAtTime}
                  </Text>
              )}
            </View>
          </View>

          {canDelete ? (
              <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Xóa ảnh Locket này"
                  onPress={() => {
                    if (canDeleteSnap(snap, viewerId)) onDelete(snap.id);
                  }}
                  hitSlop={12}
                  style={styles.deleteBtn}
              >
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.error }}>Xóa</Text>
              </Pressable>
          ) : null}
        </View>

        {/* ẢNH VUÔNG 1:1 */}
        <View style={styles.imageWrap}>
          <Image source={{ uri: snap.uri }} style={styles.image} />

          {Boolean(snap.stampBadge) && (
              <View style={styles.overlayStamp}>
                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>
                  {snap.stampBadge}
                </Text>
              </View>
          )}

          {Boolean(snap.caption) && (
              <View style={styles.overlayCaptionBar}>
                <Text style={styles.overlayCaptionText}>{snap.caption}</Text>
              </View>
          )}
        </View>

        {Boolean(snap.caption) && (
            <Text
                style={{
                  fontSize: 13,
                  fontWeight: '500',
                  color: colors.textPrimary,
                  marginTop: 10,
                  paddingHorizontal: 4,
                }}
            >
              "{snap.caption}"
            </Text>
        )}

        {/* KHỐI CẢM XÚC */}
        <View style={[styles.reactionPanel, { backgroundColor: colors.surfaceVariant }]}>
          <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                total === 0 ? 'Chưa có cảm xúc nào' : `${total} lượt cảm xúc, mở chi tiết`
              }
              disabled={total === 0}
              onPress={() => onOpenReactions(snap.id)}
              style={styles.summaryRow}
          >
            {total === 0 ? (
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>Chưa có cảm xúc nào</Text>
            ) : (
                <>
                  <View style={styles.chipRow}>
                    {visibleChips.map((item, idx) => {
                      const isNewest = idx === 0;
                      return (
                          <View
                              key={item.emoji}
                              style={[
                                styles.chip,
                                { backgroundColor: isNewest ? colors.primaryContainer : colors.surface },
                              ]}
                          >
                            <Text style={{ fontSize: 13 }}>{item.emoji}</Text>
                            <Text
                                style={{
                                  fontSize: 12,
                                  fontWeight: '800',
                                  color: isNewest ? colors.onPrimaryContainer : colors.textPrimary,
                                }}
                            >
                              {formatReactionCount(item.count)}
                            </Text>
                          </View>
                      );
                    })}
                    {hiddenKinds > 0 && (
                        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>
                          +{hiddenKinds}
                        </Text>
                    )}
                  </View>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                    Chi tiết
                  </Text>
                </>
            )}
          </Pressable>

          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />

          <View style={styles.reactRow}>
            {LOCKET_REACTION_EMOJIS.map((em) => (
                <Pressable
                    key={em}
                    accessibilityRole="button"
                    accessibilityLabel={`Thả cảm xúc ${getReactionLabel(em).toLowerCase()}`}
                    hitSlop={{ top: 4, bottom: 4 }}
                    onPress={() => onReact(snap.id, em)}
                    style={({ pressed }) => [
                      styles.reactBtn,
                      pressed && { backgroundColor: colors.surface, transform: [{ scale: 0.86 }] },
                    ]}
                >
                  <Text style={styles.reactEmoji}>{em}</Text>
                </Pressable>
            ))}
          </View>
        </View>

        {/* KHỐI BÌNH LUẬN TRỰC TIẾP TRÊN ẢNH (KIỂU FACEBOOK) */}
        {onOpenComments ? (
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="Mở bình luận cho ảnh Locket này"
                onPress={() => onOpenComments(snap)}
                style={[styles.commentBox, { backgroundColor: colors.surfaceVariant }]}
            >
              {comments.length > 0 ? (
                  <>
                    {comments.slice(-2).map((c) => {
                      const isMe = cleanViewerId && String(c.senderId).trim() === cleanViewerId;
                      const authorName = isMe
                          ? myProfile.nickname || 'Bạn'
                          : partnerProfile.nickname || c.sender?.fullName || 'Người ấy';

                      return (
                          <Text
                              key={c.id}
                              style={{ fontSize: 12, color: colors.textPrimary, lineHeight: 18 }}
                              numberOfLines={2}
                          >
                            <Text style={{ fontWeight: '700' }}>{authorName}: </Text>
                            {c.content?.startsWith('__GIF__') ? 'Đã gửi một GIF' : c.content}
                          </Text>
                      );
                    })}
                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary, marginTop: 2 }}>
                      {comments.length > 2
                          ? `Xem tất cả ${comments.length} bình luận & trả lời...`
                          : '💬 Trả lời bình luận...'}
                    </Text>
                  </>
              ) : (
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                    💬 Viết bình luận cho bức ảnh này...
                  </Text>
              )}
            </Pressable>
        ) : null}
        {unreadCount > 0 ? (
            <Pressable
                onPress={() => onOpenComments?.(snap)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  marginTop: 6,
                  paddingHorizontal: 2,
                }}
            >
              <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: colors.primary,
                  }}
              />
              <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    color: colors.textPrimary,
                    flex: 1,
                  }}
                  numberOfLines={1}
              >
                <Text style={{ color: colors.primary, fontWeight: '700' }}>
                  {unreadCount} mới ·{' '}
                </Text>
                {latestUnread?.content?.startsWith('__GIF__') ? 'Đã gửi một GIF' : latestUnread?.content}
              </Text>
            </Pressable>
        ) : null}
      </View>
  );
};

export const LocketSnapCard = memo(LocketSnapCardInner);

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  deleteBtn: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'flex-end' },
  nameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  senderBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  senderAvatarImg: {
    width: '100%',
    height: '100%',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    flexShrink: 1,
  },
  imageWrap: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    aspectRatio: 1,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    justifyContent: 'space-between',
  },
  image: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  overlayStamp: {
    alignSelf: 'flex-start',
    margin: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    zIndex: 10,
    elevation: 5,
  },
  overlayCaptionBar: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    zIndex: 10,
    elevation: 5,
  },
  overlayCaptionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  reactionPanel: {
    borderRadius: 14,
    marginTop: 10,
    paddingHorizontal: 8,
    paddingTop: 4,
    paddingBottom: 6,
  },
  summaryRow: {
    minHeight: 40,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chipRow: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 4,
    marginBottom: 4,
  },
  reactRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  reactBtn: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reactEmoji: { fontSize: 20 },
  commentBox: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    gap: 4,
  },
});