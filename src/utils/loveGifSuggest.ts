// src/utils/loveGifSuggest.ts
import { Platform } from 'react-native';

const GIPHY_API_KEY =
    process.env.EXPO_PUBLIC_GIPHY_KEY ||
    process.env.EXPO_PUBLIC_GIPHY_API_KEY ||
    'skn3VZk0otl1zBSGDvJUs2nkPlZjsUei';

const GIPHY_SEARCH_ENDPOINT = 'https://api.giphy.com/v1/gifs/search';
const GIPHY_TRENDING_ENDPOINT = 'https://api.giphy.com/v1/gifs/trending';

// Chỉ hiển thị GIF đến từ Giphy để tránh ảnh/tracker lạ
export const GIPHY_HOST = /^https:\/\/([a-z0-9-]+\.)*giphy\.com\//i;

export interface LoveGifThumb {
    id: string;
    title: string;
    url: string;
    preview: string;
    fav?: boolean;
}

export interface LoveGifIntent {
    topic: string;
    query: string;
    headline: string;
}

interface TopicRule {
    topic: string;
    headline: string;
    query: string;
    triggers: string[];
    fallbackIds: string[];
}

const COUPLE_TOPICS: TopicRule[] = [
    {
        topic: 'love',
        headline: 'Tâm trạng: Thả tim & Yêu thương 💕',
        query: 'cute couple love heart hug',
        triggers: [
            'yeu',
            'iu',
            'thuong',
            'tim',
            'love',
            'thich',
            'crush',
            'vo oi',
            'chong oi',
            'be oi',
            'cung qua',
        ],
        fallbackIds: ['MDJ9IbxxvDUQM', '26BRv0ThflsHCqDrG', 'l4pTdcifPZLpDjL1e', 'M90mJvfWfd5mbUuULX'],
    },
    {
        topic: 'miss',
        headline: 'Tâm trạng: Nhớ nhung 🥺',
        query: 'miss you cute cat love',
        triggers: ['nho', 'mong', 'miss', 'co don', 've chua', 'dau roi', 'muon gap'],
        fallbackIds: ['9Y5BbDSkSTiY8', 'L95W4wv8nnb9K', 'ISOckXUybVfQ4'],
    },
    {
        topic: 'hug',
        headline: 'Tâm trạng: Muốn ôm một cái 🫂',
        query: 'cute warm hug couple cuddle',
        triggers: ['om', 'hug', 'vo ve', 'an ui', 'met qua', 'met moi', 'ap luc', 'duoi qua'],
        fallbackIds: ['3ZnBrkqoaI2hq', 'od5H3PmEG5EVq', 'lrr9rHuoJOE0w'],
    },
    {
        topic: 'kiss',
        headline: 'Tâm trạng: Hôn gió 😘',
        query: 'cute blow kiss love',
        triggers: ['hon', 'chut', 'kiss', 'moah', 'hun', 'chụt'],
        fallbackIds: ['G3va31oEEnIkM', 'bGm9FuBCGg4SY', 'zkppEMFvRX5FC'],
    },
    {
        topic: 'pout',
        headline: 'Tâm trạng: Hơi dỗi rồi nha 😤',
        query: 'cute pout angry cat couple',
        triggers: ['doi', 'gian', 'tuc', 'ghet', 'khong them', 'bo di', 'xi', 'ke anh', 'ke em'],
        fallbackIds: ['11tTNkNy1SdXGg', 'VbnUQpnihPSIgIXuZv', '3o7TKMt1VVNkHV2PaE'],
    },
    {
        topic: 'sorry',
        headline: 'Tâm trạng: Xin lỗi & Năn nỉ 🙏',
        query: 'cute sorry puppy eyes please',
        triggers: ['xin loi', 'sorry', 'nan ni', 'tha loi', 'dung gian', 'biet loi', 'huhu xin'],
        fallbackIds: ['abZ5exGrse0W4', 'CT5Ye7uWthfdP', 'kI2hsFQVe0vN6'],
    },
    {
        topic: 'laugh',
        headline: 'Tâm trạng: Cười xỉu 😂',
        query: 'laughing funny cute meme',
        triggers: ['haha', 'hihi', 'hehe', 'cuoi', 'mac cuoi', 'hai qua', 'xiu', 'lol', 'vui qua'],
        fallbackIds: ['10JhviFuU2gWD6', 'ZqlvCTNHpqrio', '3oEjI6SIIHBdRxXI40'],
    },
    {
        topic: 'cry',
        headline: 'Tâm trạng: Tủi thân & Khóc nhè 😭',
        query: 'crying sad cute cat',
        triggers: ['khoc', 'huhu', 'hic', 'buon', 'tui than', 'oan', 'dau long'],
        fallbackIds: ['OPU6wzx8JrHna', 'd2lcHJTG5Tscg', 'L95W4wv8nnb9K'],
    },
    {
        topic: 'sleep',
        headline: 'Lời chúc: Ngủ ngon nhé 🌙',
        query: 'cute good night sleepy',
        triggers: ['ngu ngon', 'buon ngu', 'di ngu', 'kho', 'good night', 'g9', 'ngu day'],
        fallbackIds: ['mguPrVJAnEHIY', '3o6fJ5LANL0x31R1Ic', 'l3M7smiKhkOcw'],
    },
    {
        topic: 'morning',
        headline: 'Lời chào: Buổi sáng tốt lành ☀️',
        query: 'cute good morning wave',
        triggers: ['chao', 'buoi sang', 'good morning', 'hello', 'day chua', 'thuc day'],
        fallbackIds: ['3oriO0OEd9QIDdllqo', 'C23cMUqoZdqMg', 'xT9IgG50Fb7Mi0prBC'],
    },
    {
        topic: 'food',
        headline: 'Chủ đề: Đói bụng & Ăn uống 🍜',
        query: 'hungry food cute eating',
        triggers: ['doi', 'an gi', 'an com', 'tra sua', 'uong', 'them', 'ngon', 'bun', 'pho', 'ga ran', 'di an'],
        fallbackIds: ['12uXi1GXBibALC', 'mlvseq9yvZhba', 'K4x1ZL36xWCf6'],
    },
    {
        topic: 'date',
        headline: 'Chủ đề: Hẹn hò & Đi chơi ✨',
        query: 'excited date night couple',
        triggers: ['di choi', 'hen ho', 'xem phim', 'di dao', 'qua don', 'gap nhau', 'cuoi tuan'],
        fallbackIds: ['26BRv0ThflsHCqDrG', 'l4pTdcifPZLpDjL1e', '3oEduSbSGpGaRX2Vri'],
    },
    {
        topic: 'shy',
        headline: 'Tâm trạng: Ngại ngùng & Đáng yêu 😳',
        query: 'cute shy blush love',
        triggers: ['ngai', 'xau ho', 'do mat', 'dang yeu', 'cute', 'xinh', 'dep trai', 'khen'],
        fallbackIds: ['eJT738HFSQDVS', '3oEduSbSGpGaRX2Vri', 'c76IJLufpNwSULPk77'],
    },
    {
        topic: 'cheer',
        headline: 'Cổ vũ: Cố lên & Okela 👍',
        query: 'thumbs up approve cute cat',
        triggers: ['co len', 'cam on', 'thank', 'ok', 'oki', 'duoc', 'tuyet', 'gioi qua', 'chuc mung', 'uy tin'],
        fallbackIds: ['111ebonMs90YLu', '3oz8xIsloV7zOmt81G', 'l49JHLpRSLhecYEmI'],
    },
];

const normalizeVi = (text: string): string =>
    text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

const buildFallbackThumbs = (rule: TopicRule): LoveGifThumb[] =>
    rule.fallbackIds.map((mediaId, idx) => ({
        id: `${rule.topic}-fb-${idx}`,
        title: rule.headline,
        url: `https://media.giphy.com/media/${mediaId}/giphy.gif`,
        preview: `https://media.giphy.com/media/${mediaId}/200w.gif`,
    }));

const toThumb = (g: any): LoveGifThumb | null => {
    const url = g?.images?.fixed_height?.url || g?.images?.original?.url;
    if (!url || !GIPHY_HOST.test(url)) return null;
    const preview = g?.images?.fixed_height_small?.url || url;
    return {
        id: String(g.id),
        title: g.title || 'GIF',
        url,
        preview: GIPHY_HOST.test(preview) ? preview : url,
    };
};

// --- ĐÓNG GÓI & ĐỌC TIN NHẮN GIF ---
const GIF_MARKDOWN_RE = /^\[GIF\]\((https?:\/\/[^\s)]+)\)$/i;
const DIRECT_GIF_RE = /^https?:\/\/[^\s]+\.(?:gif|webp)(?:\?[^\s]*)?$/i;

export const encodeGifComment = (gifUrl: string): string => `[GIF](${gifUrl.trim()})`;

export const parseGifComment = (
    rawContent: string,
): { isGif: boolean; gifUrl?: string; text: string } => {
    const trimmed = (rawContent || '').trim();
    const mdMatch = trimmed.match(GIF_MARKDOWN_RE);
    if (mdMatch?.[1] && GIPHY_HOST.test(mdMatch[1])) {
        return { isGif: true, gifUrl: mdMatch[1], text: trimmed };
    }
    if (DIRECT_GIF_RE.test(trimmed) && GIPHY_HOST.test(trimmed)) {
        return { isGif: true, gifUrl: trimmed, text: trimmed };
    }
    return { isGif: false, text: rawContent };
};

export const formatCommentPreviewText = (rawContent: string): string => {
    const parsed = parseGifComment(rawContent);
    return parsed.isGif ? '🎞️ Đã gửi một ảnh GIF' : parsed.text;
};

// --- PHÂN TÍCH Ý ĐỊNH GIF (TƯƠNG TỰ analyzeGifIntent TRONG GlobalChatRoom.jsx) ---
const matchRuleForText = (normText: string): TopicRule | null => {
    if (!normText) return null;
    const words = normText.split(' ');
    const recentPhrase = words.slice(-4).join(' ');

    let bestRule: TopicRule | null = null;
    let bestScore = 0;

    for (const rule of COUPLE_TOPICS) {
        let score = 0;
        for (const trigger of rule.triggers) {
            if (recentPhrase.includes(trigger)) {
                score += trigger.length + 5;
            } else if (normText.includes(trigger)) {
                score += trigger.length;
            }
        }
        if (score > bestScore) {
            bestScore = score;
            bestRule = rule;
        }
    }

    return bestRule;
};

export const analyzeLoveGifIntent = (
    rawInput: string,
    opts?: { context?: string[] },
): LoveGifIntent | null => {
    const norm = normalizeVi(rawInput);
    if (norm.length < 2) return null;

    const directRule = matchRuleForText(norm);
    if (directRule) {
        return {
            topic: directRule.topic,
            query: directRule.query,
            headline: directRule.headline,
        };
    }

    // Nếu đang gõ câu trả lời ngắn (<= 3 từ) mà chưa rõ từ khóa, tham khảo câu người thương vừa nhắn
    const contextList = opts?.context || [];
    if (norm.split(' ').length <= 3 && contextList.length > 0) {
        for (let i = contextList.length - 1; i >= 0; i -= 1) {
            const ctxNorm = normalizeVi(contextList[i]);
            const ctxRule = matchRuleForText(ctxNorm);
            if (ctxRule) {
                return {
                    topic: ctxRule.topic,
                    query: ctxRule.query,
                    headline: `Trả lời · ${ctxRule.headline.replace(/^[^:]+:\s*/, '')}`,
                };
            }
        }
    }

    return null;
};

// --- HỌC THÓI QUEN CHỌN GIF (learnGif & personalizeGifs) ---
const LEARN_STORAGE_KEY = 'lovevault_gif_prefs_v1';
type LearnedMap = Record<string, Record<string, { item: LoveGifThumb; count: number; lastUsed: number }>>;
let memoryLearned: LearnedMap | null = null;

const getStorage = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        return {
            getItem: async (k: string) => window.localStorage.getItem(k),
            setItem: async (k: string, v: string) => window.localStorage.setItem(k, v),
        };
    }
    try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const asyncStorage = require('@react-native-async-storage/async-storage').default;
        if (asyncStorage?.getItem && asyncStorage?.setItem) {
            return asyncStorage;
        }
    } catch {
        // Fallback sang bộ nhớ RAM
    }
    return null;
};

const loadLearned = async (): Promise<LearnedMap> => {
    if (memoryLearned) return memoryLearned;
    try {
        const store = getStorage();
        if (!store) return {};
        const raw = await store.getItem(LEARN_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        memoryLearned = parsed && typeof parsed === 'object' ? parsed : {};
        return memoryLearned!;
    } catch {
        return {};
    }
};

export const learnLoveGif = async (
    topic: string | undefined,
    gif: LoveGifThumb,
): Promise<void> => {
    if (!topic || !gif?.url) return;
    try {
        const map = await loadLearned();
        const bucket = { ...(map[topic] || {}) };
        const prev = bucket[gif.id];
        bucket[gif.id] = {
            item: { ...gif, fav: true },
            count: (prev?.count || 0) + 1,
            lastUsed: Date.now(),
        };
        map[topic] = bucket;
        memoryLearned = map;

        const store = getStorage();
        if (store) {
            await store.setItem(LEARN_STORAGE_KEY, JSON.stringify(map));
        }
    } catch {
        // Bỏ qua lỗi lưu local
    }
};

export const personalizeLoveGifs = async (
    topic: string,
    items: LoveGifThumb[],
): Promise<LoveGifThumb[]> => {
    const map = await loadLearned();
    const bucket = map[topic];
    if (!bucket) return items;

    const learnedEntries = Object.values(bucket).sort(
        (a, b) => b.count - a.count || b.lastUsed - a.lastUsed,
    );
    const favIds = new Set(learnedEntries.map((e) => e.item.id));
    const favUrls = new Set(learnedEntries.map((e) => e.item.url));

    const favList: LoveGifThumb[] = learnedEntries.slice(0, 4).map((e) => ({
        ...e.item,
        fav: true,
    }));

    const rest = items
        .filter((it) => !favIds.has(it.id) && !favUrls.has(it.url))
        .map((it) => ({ ...it, fav: false }));

    return [...favList, ...rest].slice(0, 12);
};

// --- GỌI GIPHY API CÓ CACHE ---
const giphyQueryCache = new Map<string, LoveGifThumb[]>();

export const fetchGiphySuggestions = async (
    intent: LoveGifIntent,
): Promise<LoveGifThumb[]> => {
    const cacheKey = intent.query.toLowerCase();
    const cached = giphyQueryCache.get(cacheKey);
    if (cached && cached.length > 0) {
        return personalizeLoveGifs(intent.topic, cached);
    }

    const rule = COUPLE_TOPICS.find((r) => r.topic === intent.topic);
    const fallbackList = rule ? buildFallbackThumbs(rule) : [];

    try {
        const url = `${GIPHY_SEARCH_ENDPOINT}?api_key=${encodeURIComponent(
            GIPHY_API_KEY,
        )}&q=${encodeURIComponent(intent.query)}&limit=12&rating=pg&lang=vi`;

        const res = await fetch(url);
        if (!res.ok) {
            throw new Error(`Giphy HTTP ${res.status}`);
        }
        const json = await res.json();
        const rows = Array.isArray(json?.data) ? json.data : [];
        const mapped = rows.map(toThumb).filter((x): x is LoveGifThumb => Boolean(x));

        const finalBase = mapped.length > 0 ? mapped : fallbackList;
        if (finalBase.length > 0) {
            giphyQueryCache.set(cacheKey, finalBase);
        }
        return personalizeLoveGifs(intent.topic, finalBase);
    } catch {
        return personalizeLoveGifs(intent.topic, fallbackList);
    }
};

// --- TÌM GIF THỦ CÔNG (NÚT GIF) ---
/** Từ khóa rỗng -> trả về GIF thịnh hành. Ném lỗi nếu GIPHY không phản hồi thành công. */
export const searchGiphy = async (query: string): Promise<LoveGifThumb[]> => {
    const q = query.trim().slice(0, 50);
    const base = `api_key=${encodeURIComponent(GIPHY_API_KEY)}&limit=24&rating=pg`;
    const url = q
        ? `${GIPHY_SEARCH_ENDPOINT}?${base}&q=${encodeURIComponent(q)}&lang=vi`
        : `${GIPHY_TRENDING_ENDPOINT}?${base}`;

    const res = await fetch(url);
    if (!res.ok) {
        throw new Error(`Giphy HTTP ${res.status}`);
    }
    const json = await res.json();
    const rows: unknown[] = Array.isArray(json?.data) ? json.data : [];
    return rows.map(toThumb).filter((x): x is LoveGifThumb => Boolean(x));
};