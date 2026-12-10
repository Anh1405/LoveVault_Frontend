// src/components/home/locketReactions.ts

export const LOCKET_REACTION_EMOJIS = ['❤️', '😍', '😂', '🔥', '🥺', '😡'] as const;

export interface LocketReactionObject {
  id?: string;
  userId?: string;
  senderName?: string;
  emoji: string;
  createdAt?: string;
}

export type LocketReactionEntry = string | LocketReactionObject;

export interface LocketSnapView {
  id: string;
  ownerId: string;
  uri: string;
  senderName: string;
  stampBadge?: string;
  createdAtTime?: string;
  caption?: string;
  /** Chấp nhận cả object { userId, emoji, createdAt } từ server lẫn string cũ. */
  reactions: LocketReactionEntry[];
}

export function canDeleteSnap(
    snap: Pick<LocketSnapView, 'ownerId'> | null | undefined,
    viewerId: string | null | undefined,
): boolean {
  const owner = snap?.ownerId ? String(snap.ownerId).trim() : '';
  const viewer = viewerId ? String(viewerId).trim() : '';
  if (!owner || !viewer) return false;
  return owner === viewer;
}

export function getResponsiveMaxVisibleChips(screenWidth: number): number {
  if (screenWidth < 350) return 3;
  if (screenWidth >= 520) return 6;
  return 4;
}

export function parseReactionEntry(value: unknown): LocketReactionObject | null {
  if (typeof value === 'string') {
    const clean = value.trim();
    return clean ? { emoji: clean } : null;
  }
  if (value && typeof value === 'object') {
    const raw = value as Record<string, unknown>;
    const emoji = typeof raw.emoji === 'string' ? raw.emoji.trim() : '';
    if (!emoji) return null;
    return {
      id: typeof raw.id === 'string' ? raw.id : undefined,
      userId: raw.userId ? String(raw.userId).trim() : undefined,
      senderName: typeof raw.senderName === 'string' ? raw.senderName : undefined,
      emoji,
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : undefined,
    };
  }
  return null;
}

export function toEmojiString(value: unknown): string {
  return parseReactionEntry(value)?.emoji ?? '';
}

export const normalizeEmoji = (emoji: unknown): string =>
    toEmojiString(emoji).replace(/\uFE0F/g, '');

const REACTION_LABELS: Record<string, string> = {
  '❤': 'Yêu thích',
  '😍': 'Mê tít',
  '😂': 'Buồn cười',
  '🔥': 'Quá đỉnh',
  '🥺': 'Cảm động',
  '😡': 'Tức giận',
};

export const getReactionLabel = (emoji: unknown): string =>
    REACTION_LABELS[normalizeEmoji(emoji)] ?? 'Cảm xúc khác';

export const formatReactionCount = (count: number): string =>
    count > 99 ? '99+' : String(count);

export function formatReactionTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const now = new Date();
  const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
  return isToday ? `${hh}:${mm}` : `${hh}:${mm} · ${dd}/${mo}`;
}

export interface ReactionSummaryItem {
  emoji: string;
  count: number;
  lastIndex: number;
  /** Đếm số lượt theo từng userId để hiển thị ai thả bao nhiêu lượt */
  byUser: Record<string, number>;
}

export function summarizeReactions(reactions: readonly unknown[]): ReactionSummaryItem[] {
  const byKey = new Map<string, ReactionSummaryItem>();
  (Array.isArray(reactions) ? reactions : []).forEach((raw, index) => {
    const parsed = parseReactionEntry(raw);
    if (!parsed) return;
    const key = normalizeEmoji(parsed.emoji);
    const uid = parsed.userId || '__unknown__';
    const prev = byKey.get(key);
    if (prev) {
      prev.count += 1;
      prev.lastIndex = index;
      prev.emoji = parsed.emoji;
      prev.byUser[uid] = (prev.byUser[uid] || 0) + 1;
    } else {
      byKey.set(key, {
        emoji: parsed.emoji,
        count: 1,
        lastIndex: index,
        byUser: { [uid]: 1 },
      });
    }
  });
  return Array.from(byKey.values()).sort((a, b) => b.lastIndex - a.lastIndex);
}

export interface ReactionRun {
  key: string;
  emoji: string;
  count: number;
  userId?: string;
  senderName?: string;
  latestAt?: string;
}

/** Lịch sử mới nhất trước; chỉ gộp các lượt thả liên tiếp của CÙNG MỘT NGƯỜI & CÙNG EMOJI. */
export function buildReactionRuns(reactions: readonly unknown[]): ReactionRun[] {
  const runs: ReactionRun[] = [];
  const list = Array.isArray(reactions) ? reactions : [];
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const parsed = parseReactionEntry(list[i]);
    if (!parsed) continue;
    const last = runs[runs.length - 1];
    const sameEmoji = last && normalizeEmoji(last.emoji) === normalizeEmoji(parsed.emoji);
    const sameUser = (last?.userId ?? '') === (parsed.userId ?? '');

    if (sameEmoji && sameUser) {
      last.count += 1;
    } else {
      runs.push({
        key: parsed.id ? `run_${parsed.id}_${i}` : `run_${i}`,
        emoji: parsed.emoji,
        count: 1,
        userId: parsed.userId,
        senderName: parsed.senderName,
        latestAt: parsed.createdAt,
      });
    }
  }
  return runs;
}