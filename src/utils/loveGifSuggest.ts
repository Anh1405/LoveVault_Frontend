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
        triggers: ['yêu', 'iu', 'iu quá', 'iu dợ', 'yêu ghê', 'thương', 'thw', 'tim', 'love', 'luv', 'thích', 'crush', 'mãi iu', 'vợ ơi', 'chồng ơi', 'bé ơi', 'bồ ơi', 'cưng', 'cưng quá', 'cưng xỉu', 'moa moa', 'saranghae', 'ny'],
        fallbackIds: ['MDJ9IbxxvDUQM', '26BRv0ThflsHCqDrG', 'l4pTdcifPZLpDjL1e', 'M90mJvfWfd5mbUuULX'],
    },
    {
        topic: 'miss',
        headline: 'Tâm trạng: Nhớ nhung 🥺',
        query: 'miss you cute cat love',
        triggers: ['nhớ', 'nhớ quá', 'nhớ qué', 'nhớ ghê', 'nhung nhớ', 'mong', 'miss', 'miss u', 'cô đơn', 'về chưa', 'đâu rồi', 'đâu gòi', 'đâu òi', 'muốn gặp', 'trống vắng'],
        fallbackIds: ['9Y5BbDSkSTiY8', 'L95W4wv8nnb9K', 'ISOckXUybVfQ4'],
    },
    {
        topic: 'hug',
        headline: 'Tâm trạng: Muốn ôm một cái 🫂',
        query: 'cute warm hug couple cuddle',
        triggers: ['ôm', 'ôm ôm', 'hug', 'vỗ về', 'an ủi', 'dỗ', 'dỗ đi', 'mệt quá', 'mệt mỏi', 'mệt xỉu', 'áp lực', 'đuối', 'đuối quá', 'ốm', 'bệnh rồi', 'stress'],
        fallbackIds: ['3ZnBrkqoaI2hq', 'od5H3PmEG5EVq', 'lrr9rHuoJOE0w'],
    },
    {
        topic: 'kiss',
        headline: 'Tâm trạng: Hôn gió 😘',
        query: 'cute blow kiss love',
        triggers: ['hôn', 'hun', 'chụt', 'chụt chụt', 'kiss', 'moah', 'muah', 'mlem môi', 'thơm cái'],
        fallbackIds: ['G3va31oEEnIkM', 'bGm9FuBCGg4SY', 'zkppEMFvRX5FC'],
    },
    {
        topic: 'pout',
        headline: 'Tâm trạng: Hơi dỗi rồi nha 😤',
        query: 'cute pout angry cat couple',
        triggers: ['dỗi', 'giận', 'giận rồi', 'tức', 'tức á', 'ghét', 'ghéc', 'ghét ghê', 'ghét ghê á', 'hong thèm', 'không thèm', 'khum thèm', 'hong chịu', 'không chịu', 'bo xì', 'nghỉ chơi', 'xí', 'hứ', 'hứ hứ', 'kệ anh', 'kệ em', 'bơ', 'seen không rep', 'ơ kìa', 'quạu', 'cọc'],
        fallbackIds: ['11tTNkNy1SdXGg', 'VbnUQpnihPSIgIXuZv', '3o7TKMt1VVNkHV2PaE'],
    },
    {
        topic: 'sorry',
        headline: 'Tâm trạng: Xin lỗi & Năn nỉ 🙏',
        query: 'cute sorry puppy eyes please',
        triggers: ['xin lỗi', 'xin lũi', 'xin nhỗi', 'sorry', 'sr', 'sory', 'năn nỉ', 'tha lỗi', 'đừng giận', 'đừng dỗi', 'hết giận chưa', 'biết lỗi', 'biết lũi'],
        fallbackIds: ['abZ5exGrse0W4', 'CT5Ye7uWthfdP', 'kI2hsFQVe0vN6'],
    },
    {
        topic: 'laugh',
        headline: 'Tâm trạng: Cười xỉu 😂',
        query: 'laughing funny cute meme',
        triggers: ['haha', 'hihi', 'hehe', 'hêhê', 'hí hí', 'kaka', 'cười', 'cười ẻ', 'cười xỉu', 'cười bò', 'mắc cười', 'hài', 'hài quá', 'xỉu', 'xỉu ngang', 'xỉu up xỉu down', 'lol', 'lmao', 'vui quá', 'vui ghê', 'há há', 'ké ké'],
        fallbackIds: ['10JhviFuU2gWD6', 'ZqlvCTNHpqrio', '3oEjI6SIIHBdRxXI40'],
    },
    {
        topic: 'cry',
        headline: 'Tâm trạng: Tủi thân & Khóc nhè 😭',
        query: 'crying sad cute cat',
        triggers: ['khóc', 'huhu', 'hu hu', 'hic', 'hix', 'buồn', 'bùn', 'bùn quá', 'tủi', 'tủi thân', 'oan', 'đau lòng', 'rớt nước mắt', 'sad', 'tổn thương'],
        fallbackIds: ['OPU6wzx8JrHna', 'd2lcHJTG5Tscg', 'L95W4wv8nnb9K'],
    },
    {
        topic: 'sleep',
        headline: 'Lời chúc: Ngủ ngon nhé 🌙',
        query: 'cute good night sleepy',
        triggers: ['ngủ', 'ngủ ngon', 'ngủ ngoan', 'buồn ngủ', 'bùn ngủ', 'đi ngủ', 'khò', 'khò khò', 'good night', 'g9', 'oáp', 'mơ đẹp'],
        fallbackIds: ['mguPrVJAnEHIY', '3o6fJ5LANL0x31R1Ic', 'l3M7smiKhkOcw'],
    },
    {
        topic: 'morning',
        headline: 'Lời chào: Buổi sáng tốt lành ☀️',
        query: 'cute good morning wave',
        triggers: ['chào', 'chào buổi sáng', 'buổi sáng', 'good morning', 'hello', 'hí lô', 'hí anh', 'hí em', 'dậy chưa', 'thức dậy', 'dậy đi'],
        fallbackIds: ['3oriO0OEd9QIDdllqo', 'C23cMUqoZdqMg', 'xT9IgG50Fb7Mi0prBC'],
    },
    {
        topic: 'food',
        headline: 'Chủ đề: Đói bụng & Ăn uống 🍜',
        query: 'hungry food cute eating',
        triggers: ['đói', 'đói quá', 'đói xỉu', 'đói bụng', 'ăn gì', 'ăn cơm', 'ăn hong', 'măm', 'măm măm', 'mlem', 'trà sữa', 'uống', 'thèm', 'ngon', 'bún', 'phở', 'gà rán', 'đi ăn', 'lẩu'],
        fallbackIds: ['12uXi1GXBibALC', 'mlvseq9yvZhba', 'K4x1ZL36xWCf6'],
    },
    {
        topic: 'date',
        headline: 'Chủ đề: Hẹn hò & Đi chơi ✨',
        query: 'excited date night couple',
        triggers: ['đi chơi', 'đi chơi hong', 'hẹn hò', 'hẹn hông', 'xem phim', 'đi dạo', 'qua đón', 'đón em', 'đón anh', 'gặp nhau', 'cuối tuần'],
        fallbackIds: ['26BRv0ThflsHCqDrG', 'l4pTdcifPZLpDjL1e', '3oEduSbSGpGaRX2Vri'],
    },
    {
        topic: 'shy',
        headline: 'Tâm trạng: Ngại ngùng & Đáng yêu 😳',
        query: 'cute shy blush love',
        triggers: ['ngại', 'ngại quá', 'xấu hổ', 'đỏ mặt', 'đáng yêu', 'đáng iu', 'dễ thương', 'dễ thưn', 'cute', 'xinh', 'xinh quá', 'xinh xỉu', 'đẹp trai', 'khen', 'simp'],
        fallbackIds: ['eJT738HFSQDVS', '3oEduSbSGpGaRX2Vri', 'c76IJLufpNwSULPk77'],
    },
    {
        topic: 'cheer',
        headline: 'Cổ vũ: Cố lên & Okela 👍',
        query: 'thumbs up approve cute cat',
        triggers: ['cố lên', 'cố lênn', 'cảm ơn', 'cám ơn', 'camon', 'thank', 'thanks', 'tks', 'ok', 'oke', 'oki', 'okie', 'okela', 'oce', 'được', 'tuyệt', 'giỏi', 'giỏi quá', 'chúc mừng', 'uy tín', 'đỉnh', 'đỉnh nóc', 'kịch trần', 'slay', 'xịn', 'mãi đỉnh', 'chốt'],
        fallbackIds: ['111ebonMs90YLu', '3oz8xIsloV7zOmt81G', 'l49JHLpRSLhecYEmI'],
    },
    {
        topic: 'sigh',
        headline: 'Tâm trạng: Thở dài 😮‍💨',
        query: 'tired sigh cute cat',
        triggers: ['haiz', 'haizz', 'hazz', 'haz', 'hầy', 'hầy da', 'thở dài', 'chán', 'chán quá', 'chán ghê', 'nản', 'hết cứu', 'toang', 'xu cà na', 'ét ô ét', 'bất lực', 'hmm', 'mệt'],
        fallbackIds: [],
    },
    {
        topic: 'wow',
        headline: 'Cảm xúc: Ủa gì dạ 😳',
        query: 'shocked surprised cute cat',
        triggers: ['ủa', 'ủa alo', 'alo', 'hả', 'gì dạ', 'gì dợ', 'gì zậy', 'trời ơi', 'trời đất', 'u là trời', 'omg', 'wow', 'hết hồn', 'giật mình', 'thiệt hả', 'thật á', 'sốc'],
        fallbackIds: [],
    },
    {
        topic: 'bye',
        headline: 'Lời chào: Bai bai 👋',
        query: 'cute bye bye wave',
        triggers: ['bye', 'bai', 'bai bai', 'bái bai', 'tạm biệt', 'pp', 'đi đây', 'gặp sau'],
        fallbackIds: [],
    },
];

const stripMarks = (text: string): string =>
    text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

// Gộp chữ kéo dài: "haizzzzz" -> "haiz", "xỉuuuu" -> "xỉu"
const squash = (word: string): string => word.replace(/(.)\1+/g, '$1');

const splitWords = (text: string): string[] =>
    text
        .toLowerCase()
        .normalize('NFC')
        .split(/[^a-z0-9\u00c0-\u1ef9]+/)
        .filter(Boolean);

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

// --- PHÂN TÍCH Ý ĐỊNH GIF ---
// Tiếng cười / khóc gõ liền, dài bao nhiêu cũng nhận
const STRETCHY: [RegExp, string][] = [
    [/^(k{2,}|(ha|hi|he|hê|hí|há|ka){2,}h?)$/, 'laugh'],
    [/^(hu){2,}$/, 'cry'],
];

// Mặt cười và emoji (bị mất khi tách từ nên phải dò trên chuỗi gốc)
const EMOTICONS: [RegExp, string][] = [
    [/[:=]\){2,}|😂|🤣/, 'laugh'],
    [/[:=]\({1,}|😭|😢|🥲/, 'cry'],
    [/<3|🥰|😍|❤|💕/, 'love'],
    [/😘|😚/, 'kiss'],
    [/🥺/, 'miss'],
    [/😤|😠|😡/, 'pout'],
    [/😴|🥱/, 'sleep'],
];

// Mỗi từ khóa được tách sẵn một lần; từ khóa dài xét trước ("buồn ngủ" thắng "buồn")
const TRIGGERS = COUPLE_TOPICS.flatMap((rule) =>
    rule.triggers.map((trigger) => ({ rule, words: splitWords(trigger).map(squash) })),
).sort((a, b) => b.words.length - a.words.length);

// Gõ có dấu thì phải đúng dấu ("đói" khác "dỗi"); gõ không dấu thì so bản không dấu
const sameWord = (typed: string, trigger: string): boolean =>
    typed === trigger ||
    (typed === stripMarks(typed) && squash(typed) === squash(stripMarks(trigger)));

const findRule = (topic: string) => COUPLE_TOPICS.find((r) => r.topic === topic) || null;

const matchRuleForText = (rawText: string): TopicRule | null => {
    const words = splitWords(rawText);
    const scores = new Map<TopicRule, number>();
    const add = (rule: TopicRule | null, points: number) => {
        if (rule) scores.set(rule, (scores.get(rule) || 0) + points);
    };

    for (let i = 0; i < words.length; ) {
        // Từ vừa gõ gần cuối câu được ưu tiên hơn
        const recent = i >= words.length - 4 ? 5 : 0;

        const stretchy = STRETCHY.find(([re]) => re.test(words[i]));
        if (stretchy) {
            add(findRule(stretchy[1]), 4 + recent);
            i += 1;
            continue;
        }

        const hit = TRIGGERS.find((t) =>
            t.words.every((w, k) => i + k < words.length && sameWord(squash(words[i + k]), w)),
        );
        if (hit) {
            add(hit.rule, hit.words.join(' ').length + recent);
            i += hit.words.length;
        } else {
            i += 1;
        }
    }

    for (const [re, topic] of EMOTICONS) {
        if (re.test(rawText)) add(findRule(topic), 6);
    }

    let best: TopicRule | null = null;
    let bestScore = 0;
    scores.forEach((score, rule) => {
        if (score > bestScore) {
            best = rule;
            bestScore = score;
        }
    });
    return best;
};

export const analyzeLoveGifIntent = (
    rawInput: string,
    opts?: { context?: string[] },
): LoveGifIntent | null => {
    const clean = rawInput.trim();
    if (clean.length < 2) return null;

    const directRule = matchRuleForText(clean);
    if (directRule) {
        return {
            topic: directRule.topic,
            query: directRule.query,
            headline: directRule.headline,
        };
    }

    const words = splitWords(clean);

    // Câu trả lời ngắn chưa rõ từ khóa: tham khảo câu người thương vừa nhắn
    const contextList = opts?.context || [];
    if (words.length <= 3) {
        for (let i = contextList.length - 1; i >= 0; i -= 1) {
            const ctxRule = matchRuleForText(contextList[i]);
            if (ctxRule) {
                return {
                    topic: ctxRule.topic,
                    query: ctxRule.query,
                    headline: `Trả lời · ${ctxRule.headline.replace(/^[^:]+:\s*/, '')}`,
                };
            }
        }
    }

    // Câu ngắn lạ (từ lóng mới...): tìm thẳng bằng chính câu đó trên GIPHY
    if (words.length >= 1 && words.length <= 4 && clean.length >= 3 && clean.length <= 30) {
        return { topic: 'free', query: clean, headline: `GIF cho "${clean}"` };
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
    // 'free' gom đủ loại câu khác nhau nên không học, tránh gợi ý lạc đề
    if (!topic || topic === 'free' || !gif?.url) return;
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