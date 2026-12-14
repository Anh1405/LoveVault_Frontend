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

type TopicTier = 'exclamation' | 'emotion' | 'activity';

interface TopicRule {
    topic: string;
    tier: TopicTier;
    headline: string;
    /** Query đầu là sát vibe GenZ nhất; các query sau dùng dự phòng khi kết quả ít. */
    queries: string[];
    triggers: string[];
    fallbackIds: string[];
}

const TIER_BONUS: Record<TopicTier, number> = {
    exclamation: 8,
    emotion: 4,
    activity: 0,
};

/**
 * QUY ƯỚC TỪ KHÓA:
 * - Gõ không dấu vẫn khớp bản có dấu (trừ khi thêm tiền tố '=' -> bắt buộc đúng dấu).
 * - Cụm nhiều từ luôn được xét TRƯỚC từ đơn (vd: "trời mưa" thắng "trời", "ăn no" thắng "no").
 * - Tiền tố '=' dùng cho từ dễ trùng khi bỏ dấu ('=mưa'/'mua', '=cấm'/'cam', '=cháy'/'chạy'...).
 */
const COUPLE_TOPICS: TopicRule[] = [
    // ═══════════════════════════════════════════════════════════════
    // TẦNG 1: CẢM THÁN, LA HÉT, CẤM ĐOÁN, PHẢN ỨNG MẠNH (ƯU TIÊN CAO NHẤT)
    // ═══════════════════════════════════════════════════════════════
    {
        topic: 'rage',
        tier: 'exclamation',
        headline: 'Tức điên: Aaaaaaa gào thét 🤬',
        queries: ['angry screaming rage', 'flipping table angry', 'angry cat screaming', 'frustrated rage meme'],
        triggers: [
            'tức điên', 'tức chết', 'tức muốn chết', 'tức vãi', 'tức vl', 'tức quá', 'tức ghê', 'tức á', 'tức thật',
            'tức nổ đom đóm', 'điên tiết', 'điên mất', 'điên rồi', 'phát điên', 'điên máu', '=điên',
            '=cay', 'cay cú', 'cay quá', 'cay vãi', 'cay vl', 'cay điên', 'cay thế', 'cay thật',
            'cọc điên', 'cọc ngang', 'cọc vãi', 'cọc quá', 'quạu điên', 'quạo điên', 'quạu vãi', 'quạo vãi',
            'cáu điên', 'cáu vãi', 'cáu quá', 'bực điên', 'bực vãi', 'bực quá', 'bực mình quá', 'bực bội',
            'ức chế', 'ức quá', 'ức vãi', 'nổ não', 'nổ tung', 'bốc hỏa', 'sôi máu', 'nóng máu',
            'đập bàn', 'muốn đập', 'muốn đấm', 'đấm cho', 'hết chịu nổi', 'chịu hết nổi', 'phát cáu',
            'má nó', 'đệt', 'đm', 'dm', 'vãi đạn', 'argh', 'ugh', 'grr', 'grừ', 'angry', 'rage', 'furious',
        ],
        fallbackIds: ['11tTNkNy1SdXGg', 'l1J9u3TZfpmeDLkD6', 'WoF3yfYupTt8mHc7va'],
    },
    {
        topic: 'forbid',
        tier: 'exclamation',
        headline: 'Cấm tuyệt đối: Nooooooo 🚫',
        queries: ['michael scott no', 'no stop forbidden', 'wagging finger no', 'cat saying no meme'],
        triggers: [
            '=cấm', 'cấm nha', 'cấm đó', 'cấm luôn', 'cấm tiệt', 'cấm tuyệt đối', 'nghiêm cấm', 'cấm được',
            'không được', 'hong được', 'khum được', 'ko được', 'k được', 'hông được', 'đâu có được',
            'không nha', 'hong nha', 'khum nha', 'hông nha', 'không cho', 'hong cho', 'khum cho',
            'không bao giờ', 'không đời nào', 'đời nào', 'miễn bàn', 'dẹp đi', 'dẹp luôn', 'dẹp nha',
            'đừng', 'đừng nha', 'đừng mà', 'đừng có', 'đừng làm vậy', 'xin đừng', 'đừng đi', 'đừng mơ',
            'dừng lại', 'dừng ngay', 'ngưng', 'ngưng ngay', 'thôi ngay', 'thôi đi nha', 'bỏ ngay',
            'khoan', 'khoan đã', 'khoan dừng lại', 'từ từ đã', 'chờ đã', 'chặn luôn', 'block luôn',
            '=cút', 'cút đi', 'cút ngay', 'biến đi', 'né ra', 'tránh ra', 'xê ra',
            'mơ đi', 'nằm mơ đi', 'còn lâu', 'còn khuya', 'hết cửa', 'red flag',
            'no way', 'hell no', 'oh no', 'say no', 'no no', 'nope', 'nah', 'never', 'stop', 'stop it', 'forbidden',
        ],
        fallbackIds: ['ToMjGpx9F5ktZw8bPUQ', 'vyTnNTrs3wqQ0UIvwE', '3o7TKwmnDgQb5jemjK'],
    },
    {
        topic: 'omg',
        tier: 'exclamation',
        headline: 'Cảm thán: Trời ơi chấn động 😱',
        queries: ['omg shocked reaction', 'dramatic shock meme', 'cat shocked omg', 'mind blown reaction'],
        triggers: [
            'trời', 'trời ơi', 'trời ạ', 'trời đất', 'trời đất ơi', 'trời ơi đất hỡi', 'trời má', 'trời ơi là trời',
            'ôi trời', 'ôi trời ơi', 'ôi dồi ôi', 'ối giời', 'ối giời ơi', 'giời ơi', 'u là trời',
            'chời', 'chời ơi', 'chời má', 'trùi ui', 'chùi ui', 'má ơi', 'mẹ ơi', 'cha mẹ ơi', 'ba má ơi',
            'ủa', 'ủa alo', 'ủa gì dạ', 'ủa gì dợ', 'ủa gì zợ', 'ủa gì vậy', 'ủa gì thế', 'ủa là sao',
            'hả', 'hở', 'gì dạ', 'gì dợ', 'gì zậy', 'gì vậy', 'gì thế', 'gì cơ', 'sao cơ', 'cái gì', 'cái gì vậy',
            'cái quái gì', 'thiệt hả', 'thật á', 'thật hả', 'thiệt luôn', 'thật luôn', 'thiệt không', 'thật không',
            '=sốc', 'sốc ngang', 'sốc quá', 'sốc vãi', 'sốc toàn tập', 'sốc tận óc', 'chấn động', 'bất ngờ',
            'ngã ngửa', 'rớt hàm', 'hết hồn', 'hú hồn', 'giật mình', 'hú vía', 'tá hỏa',
            'dữ chưa', 'dữ vậy', 'dữ thần', 'ghê chưa', 'ghê vậy', 'kinh vậy', 'ảo ma', 'ảo ma canada',
            'ảo thật', 'ảo thật đấy', 'vãi ò', 'vãi nhái', 'ối dồi ôi', 'ái chà', 'úi giời', 'ôi thôi',
            'omg', 'oh my god', 'wtf', 'wth', 'what', 'wait what', 'wow', 'excuse me', 'shook',
        ],
        fallbackIds: ['5VKbvrjxpVJCM', 'l3q2K5jinAlChoCLS', 'PUBxelwT57jsQ'],
    },
    {
        topic: 'panic',
        tier: 'exclamation',
        headline: 'Báo động: Ét ô ét cứu tui 🚨',
        queries: ['elmo fire panic', 'panic screaming meme', 'panicking running', 'sweating nervous meme'],
        triggers: [
            'cứu', 'cứu tui', 'cứu em', 'cứu anh', 'cứu với', 'cứu mạng', 'ét ô ét', 'sos',
            'toang', 'toang rồi', 'toang hẳn', 'toang thật', 'chết rồi', 'chết tui', 'chết em', 'chết anh',
            'chết chắc', 'chết dở', 'chết mẹ', 'chết cha', 'xong phim', 'xong đời', 'tiêu rồi', 'tiêu đời',
            'hết cứu', 'hết thuốc chữa', 'khỏi cứu', 'chạy ngay đi', 'chạy lẹ', 'chạy đi', 'chuồn lẹ',
            'hoảng', 'hoảng loạn', 'sợ quá', 'sợ vãi', 'sợ vl', 'sợ ma', 'sợ xỉu', '=sợ',
            'run quá', 'run cầm cập', 'đứng tim', 'đau tim', 'rớt tim', 'cháy nhà', 'khẩn cấp', 'báo động',
            'xu cà na', 'xui quá', 'xui vãi', 'đen quá', 'đen vãi', 'số nhọ', 'nhọ quá', 'panic',
        ],
        fallbackIds: ['1EghTrigJJhq8', 'HUkOv6BNWc1HO', 'nrXif9YExO9EI'],
    },
    {
        topic: 'dead',
        tier: 'exclamation',
        headline: 'Phản ứng: Cười muốn xỉu 💀',
        queries: ['dying laughing meme', 'cant breathe laughing', 'rolling on floor laughing'],
        triggers: [
            'vãi', 'vãi chưởng', 'vãi lúa', 'vãi nồi', 'vãi cả', 'vãi l', 'vcl', 'vkl', 'vl', 'vler',
            'xỉu', 'xỉu ngang', 'xỉu dọc', 'xỉu tại chỗ', 'xỉu up xỉu down',
            'cười xỉu', 'cười bò', 'cười ẻ', 'cười ỉa', 'cười sml', 'cười sảng', 'cười nội thương',
            'cười bể bụng', 'cười ná thở', 'ná thở', 'chết cười', 'tắt thở', 'ngừng thở', 'cười ngất',
            'cười không nhặt được mồm', 'mắc cười muốn xỉu', 'hài vãi', 'hài vl', 'hài vcl', 'hài xỉu',
            'hài quá trời', 'hài cốt', 'tấu hài', 'cây hài', 'rạp xiếc', 'chú hề',
            'lmao', 'lmfao', 'rofl', 'dead', 'sml',
        ],
        fallbackIds: ['10JhviFuU2gWD6', 'ZqlvCTNHpqrio', '3oEjI6SIIHBdRxXI40'],
    },

    // ═══════════════════════════════════════════════════════════════
    // TẦNG 2: CẢM XÚC CỐT LÕI & SLANG GENZ
    // ═══════════════════════════════════════════════════════════════
    {
        topic: 'savage',
        tier: 'emotion',
        headline: 'Vibe: Mỏ hỗn & Khịa cực gắt 🔥',
        queries: ['sassy attitude meme', 'side eye sassy', 'mic drop savage', 'dramatic hair flip'],
        triggers: [
            'khịa', 'cà khịa', 'mỏ hỗn', 'hỗn', 'hỗn nha', '=gắt', 'gắt quá', 'gắt vãi', 'gắt ghê', 'gắt thế',
            '=phũ', 'phũ quá', 'phũ phàng', 'phũ vãi', 'đá xéo', 'xéo sắc', 'căng đét', 'căng cực', 'căng quá',
            'tới công chuyện', 'chiến quá', 'chặt chém', 'láo', 'láo toét', 'bố láo', 'mất dạy',
            'báo thủ', 'báo đời', 'báo quá', 'đồ báo', 'quậy đục nước', 'tác động vật lý', 'đấm nhau',
            'ra chuồng gà', 'kệ xác', 'mặc kệ', 'tùy bạn', 'tùy anh', 'tùy em', 'sao cũng được', 'thích thì chiều',
            'savage', 'roast', 'attitude', 'sassy',
        ],
        fallbackIds: ['15BuyagtKucHm', '3o7qDSOvfaCO9b3MlO'],
    },
    {
        topic: 'drama',
        tier: 'emotion',
        headline: 'Hóng hớt: Ăn bắp hít drama 🍿',
        queries: ['eating popcorn drama', 'spilling tea gossip', 'michael jackson popcorn', 'curious peeking meme'],
        triggers: [
            'hóng biến', 'hóng drama', 'hóng quá', 'hóng ghê', 'hóng hớt', 'drama', 'có biến', 'biến lớn',
            'hít drama', 'hít hà', 'kể lẹ', 'kể nghe coi', 'kể chi tiết', 'bóc phốt', '=phốt', 'check var',
            'buôn dưa', 'tám chuyện', 'bà tám', 'nhiều chuyện', 'thám tử', 'conan', 'spill the tea', 'gossip',
        ],
        fallbackIds: ['tFK8urY6XHj2w', 'pUeXcg80cO8I8'],
    },
    {
        topic: 'lie',
        tier: 'emotion',
        headline: 'Phản ứng: Xạo ke quá nha 🧢',
        queries: ['why you always lying', 'cap lying meme', 'doubt press x', 'suspicious side eye'],
        triggers: [
            '=xạo', 'xạo ke', 'xạo chó', 'xạo quá', 'xạo vãi', 'xạo vừa thôi', 'điêu', 'điêu toa', 'điêu quá',
            'bốc phét', 'chém gió', 'nói phét', 'lươn lẹo', 'con lươn', 'chúa lươn', '=lươn',
            'văn vở', 'văn mẫu', 'lại văn', 'tin được không', 'tin nổi không', 'ai tin', 'có mà tin',
            'bịa chuyện', 'bịa đặt', 'đùa à', 'đùa nhau à', 'giỡn mặt', 'giỡn hả', 'dối trá', 'lừa đảo',
            'scam', 'cap', 'no cap', 'lying', 'liar',
        ],
        fallbackIds: ['AssqAJR8ib5WmCNGOU', 'ANbD1CCdA3iI8'],
    },
    {
        topic: 'delulu',
        tier: 'emotion',
        headline: 'Tâm trạng: Lú não & Vô tri 🌀',
        queries: ['math lady confused', 'brain loading confused', 'staring blankly meme', 'cat loading brain'],
        triggers: [
            'delulu', 'ảo tưởng', 'tỉnh lại đi', 'tỉnh mộng', 'overthinking', 'suy diễn',
            '=suy', 'suy quá', 'suy ghê', 'suy vãi', 'suy vl', 'đang suy', 'suy ngang', 'suy sụp',
            'rối não', '=lú', 'lú rồi', 'lú quá', 'lú cái đầu', 'lú não', 'lag não', 'bị lag', 'lag quá',
            'mất não', 'rớt não', 'hết não', 'vô tri', 'mất kết nối', 'loading',
            '=đơ', 'đơ người', 'đơ luôn', 'đơ rồi', 'bị đơ', 'ngơ ngác', 'tối cổ', 'bật ngửa',
            'tẩu hỏa nhập ma', 'không hiểu gì luôn', 'khó ở',
        ],
        fallbackIds: ['3o7btPCcdNniyf0ArS', 'WRQBXSCnEFJIuxktnw'],
    },
    {
        topic: 'hype',
        tier: 'emotion',
        headline: 'Khen tới nóc: Đỉnh của chóp 🤩',
        queries: ['absolute cinema', 'chef kiss perfection', 'applause impressed meme', 'slay queen'],
        triggers: [
            'đỉnh nóc', 'kịch trần', 'bay phấp phới', 'đỉnh chóp', 'đỉnh của chóp', 'mãi đỉnh', 'đỉnh quá', 'đỉnh vãi',
            '10 điểm', 'mười điểm', '10 điểm không có nhưng', 'keo lì', 'keo lỳ', 'mãi keo', 'keo quá', 'keo đét',
            '=cháy', 'cháy quá', 'cháy phố', 'cháy máy', 'slay', 'quá slay', 'out trình', 'xịn xò', 'xịn đét', 'xịn quá',
            'u mê', 'mê chữ ê', 'mê quá', 'mê xỉu', 'đổ đứ đừ', 'cực phẩm', 'chân ái',
            'cuốn quá', 'cuốn vãi', 'cuốn điên', 'dính quá', 'dính cứng ngắc', 'đúng gu', 'hợp gu',
            'tuyệt đối điện ảnh', 'absolute cinema', 'masterpiece', 'goat', 'nhất bạn', 'nhất em', 'nhất anh',
        ],
        fallbackIds: ['3o72FcJmgiAuqwgDXq', 'AiF8ZsTESrDwRjEcIU'],
    },
    {
        topic: 'manifest',
        tier: 'emotion',
        headline: 'Hệ tâm linh: Xin vía & Manifest ✨',
        queries: ['praying fingers crossed', 'manifesting sparkles', 'good luck cute'],
        triggers: [
            'xin vía', 'nhả vía', 'trộm vía', 'manifest', 'hệ tâm linh', 'tâm linh', 'cầu nguyện',
            'thắp nhang', 'tổ độ', 'ông bà gánh', 'gánh còng lưng', 'qua môn', 'trúng tủ',
            'chúc may mắn', 'may mắn', 'good luck', 'đậu rồi', 'đỗ rồi',
        ],
        fallbackIds: [],
    },
    {
        topic: 'broke',
        tier: 'emotion',
        headline: 'Cảnh báo ví: Cháy túi rồi 💸',
        queries: ['empty wallet broke meme', 'no money crying', 'broke sad meme'],
        triggers: [
            'hết tiền', 'hết tiền rồi', 'cháy túi', 'cháy ví', 'viêm màng túi', 'khô máu', 'cạn ví',
            'hết lúa', '=nghèo', 'nghèo quá', 'nghèo rớt mồng tơi', 'ăn mì gói', 'gặm mì tôm',
            'túng quá', 'nợ nần', 'trả nợ', 'broke',
        ],
        fallbackIds: [],
    },
    {
        topic: 'rich',
        tier: 'emotion',
        headline: 'Tinh tinh: Giàu sang phú quý 🤑',
        queries: ['make it rain money', 'rich money dance', 'shut up and take my money'],
        triggers: [
            'ting ting', 'tinh tinh', 'có lương', 'nhận lương', 'lương về', '=lương', 'tiền lương',
            'được thưởng', 'thưởng tết', 'lì xì', 'trúng số', 'đại gia', 'giàu quá', 'giàu rồi', '=tiền',
        ],
        fallbackIds: [],
    },
    {
        topic: 'hurry',
        tier: 'emotion',
        headline: 'Hối thúc: Nhanh lên gấp lắm ⏳',
        queries: ['waiting impatiently meme', 'hurry up clock', 'skeleton waiting meme'],
        triggers: [
            'nhanh lên', 'nhanh đi', 'lẹ lên', 'lẹ đi', 'lẹ coi', 'mau lên', 'gấp lắm', 'gấp quá', '=gấp',
            'khẩn trương', 'lâu quá', 'lâu vãi', 'lâu thế', 'lâu dữ', 'mọc rễ', 'hóa đá', 'chờ mòn mỏi', 'đợi mòn mỏi',
        ],
        fallbackIds: [],
    },

    // ───────── NHÓM CƯỜI (hihi < haha < dead) ─────────
    {
        topic: 'giggle',
        tier: 'emotion',
        headline: 'Tâm trạng: Cười tủm tỉm hihi 🤭',
        queries: ['giggle hehe', 'cute giggle cat', 'shy smile cute'],
        triggers: [
            'hihi', 'hehe', 'hêhê', 'hí hí', 'hi hi', 'he he', 'hê hê', 'hì hì', 'híp híp',
            'ahihi', 'ahehe', 'cười nhẹ', 'cười mỉm', 'cười tủm', 'tủm tỉm', 'cười hì hì', 'cười hí hí',
        ],
        fallbackIds: [],
    },
    {
        topic: 'laugh',
        tier: 'emotion',
        headline: 'Tâm trạng: Cười lớn haha 😂',
        queries: ['haha laughing meme', 'laughing cat', 'laughing'],
        triggers: [
            'haha', 'ha ha', 'há há', 'kaka', 'ka ka', 'kha kha', 'khà khà', 'ahaha',
            'cười', 'cười lớn', 'cười to', 'buồn cười', 'mắc cười', 'mắc cười quá', 'hài', 'hài quá',
            'lol', 'ké ké', 'tếu', 'tếu táo', 'ngộ quá', 'ngộ ghê',
        ],
        fallbackIds: ['10JhviFuU2gWD6', 'ZqlvCTNHpqrio', '3oEjI6SIIHBdRxXI40'],
    },
    {
        topic: 'tease',
        tier: 'emotion',
        headline: 'Tâm trạng: Trêu một chút 😝',
        queries: ['teasing tongue out', 'playful teasing cute', 'smirk teasing meme'],
        triggers: [
            'lêu lêu', 'lêu', 'trêu', 'trêu ghẹo', 'trêu chút', 'chọc', 'chọc ghẹo', 'nhây', 'nhây quá',
            'đểu', 'cười đểu', 'tinh nghịch', 'bày trò', 'á à', 'bắt quả tang', 'bắt gặp',
        ],
        fallbackIds: [],
    },

    // ───────── YÊU THƯƠNG & THẢ THÍNH ─────────
    {
        topic: 'love',
        tier: 'emotion',
        headline: 'Tâm trạng: Thả tim & Yêu thương 💕',
        queries: ['love you cute couple', 'bubu dudu love', 'cute love heart'],
        triggers: [
            'yêu', 'iu', 'iu quá', 'iu dợ', 'iu điên', 'iu xỉu', 'yêu ghê', 'thương', 'thw', 'tim', 'love', 'luv',
            'thích', 'crush', 'mãi iu', 'vợ ơi', 'chồng ơi', 'bé ơi', 'bồ ơi', 'cưng', 'cưng quá', 'cưng xỉu',
            'cưng muốn xỉu', 'moa moa', 'saranghae', 'ny', 'iu bé', 'iu nhiều', 'yêu nhiều', 'iu em', 'iu anh',
            'thương lắm', 'thương nhất', 'bé cưng', 'cục cưng', 'bé yêu', 'bé iu', 'em bé', 'baby', 'babe', 'bae',
            'honey', 'người yêu', 'thả tim', 'mãi bên nhau', 'thương thương', 'thả thính', 'dính thính',
            'tan chảy', 'rụng tim', 'đốn tim', 'cơm chó', 'ngọt quá', 'sâu răng', 'tình bể bình',
        ],
        fallbackIds: ['MDJ9IbxxvDUQM', '26BRv0ThflsHCqDrG', 'l4pTdcifPZLpDjL1e', 'M90mJvfWfd5mbUuULX'],
    },
    {
        topic: 'miss',
        tier: 'emotion',
        headline: 'Tâm trạng: Nhớ nhung 🥺',
        queries: ['miss you', 'missing you cute', 'miss you bubu dudu'],
        triggers: [
            'nhớ', 'nhớ quá', 'nhớ qué', 'nhớ ghê', 'nhớ dữ', 'nhớ ơi là nhớ', 'nhớ muốn xỉu', 'nhớ muốn chết',
            'nhớ điên', 'nhung nhớ', 'mong', 'miss', 'miss u', 'cô đơn', 'về chưa', 'đâu rồi', 'đâu gòi', 'đâu òi',
            'muốn gặp', 'thèm gặp', 'bao giờ gặp', 'trống vắng', 'quắn quéo', 'tương tư',
        ],
        fallbackIds: ['9Y5BbDSkSTiY8', 'L95W4wv8nnb9K', 'ISOckXUybVfQ4'],
    },
    {
        topic: 'hug',
        tier: 'emotion',
        headline: 'Tâm trạng: Muốn ôm một cái 🫂',
        queries: ['hug cute', 'bubu dudu hug', 'cuddle couple'],
        triggers: [
            'ôm', 'ôm ôm', 'ôm miếng', 'hug', 'vỗ về', 'an ủi', 'dỗ', 'dỗ đi', 'dỗ em đi', 'dỗ anh đi',
            'mệt quá', 'mệt mỏi', 'mệt xỉu', 'áp lực', 'đuối', 'đuối quá', 'stress',
        ],
        fallbackIds: ['3ZnBrkqoaI2hq', 'od5H3PmEG5EVq', 'lrr9rHuoJOE0w'],
    },
    {
        topic: 'kiss',
        tier: 'emotion',
        headline: 'Tâm trạng: Hôn gió 😘',
        queries: ['blow kiss', 'kiss cute', 'bubu dudu kiss'],
        triggers: ['hôn', 'hun', 'hun miếng', 'chụt', 'chụt chụt', 'kiss', 'moah', 'muah', 'mlem môi', 'thơm cái'],
        fallbackIds: ['G3va31oEEnIkM', 'bGm9FuBCGg4SY', 'zkppEMFvRX5FC'],
    },
    {
        topic: 'beg',
        tier: 'emotion',
        headline: 'Tâm trạng: Làm nũng nè 🥹',
        queries: ['please puppy eyes', 'begging please cute', 'cat begging cute'],
        triggers: [
            'nũng', 'nũng nịu', 'làm nũng', 'đi mà', 'đi mờ', 'đi nhoa', 'nha nha', 'pls', 'plz', 'please',
            'xin xỏ', 'xin đó', 'cho xin', 'cho em xin', 'cho anh xin', 'cầu xin', 'làm ơn',
            'chiều em', 'chiều anh', 'thương em đi', 'thương anh đi', 'thương tui đi', 'mua cho', 'bao đi', 'khao đi',
        ],
        fallbackIds: [],
    },
    {
        topic: 'shy',
        tier: 'emotion',
        headline: 'Tâm trạng: Ngại ngùng & Đáng yêu 😳',
        queries: ['blushing shy', 'cute shy love', 'shy cat blushing'],
        triggers: [
            'ngại', 'ngại quá', 'xấu hổ', 'đỏ mặt', 'đáng yêu', 'đáng iu', 'dễ thương', 'dễ thưn', 'cute',
            'xinh', 'xinh quá', 'xinh xỉu', 'xinh điên', 'đẹp điên', 'đẹp trai', 'khen', 'simp',
            'thẹn', 'thẹn thùng', 'mắc cỡ', 'tim đập', 'tim loạn nhịp', 'rung rinh', 'rung động', 'xao xuyến',
        ],
        fallbackIds: ['eJT738HFSQDVS', '3oEduSbSGpGaRX2Vri', 'c76IJLufpNwSULPk77'],
    },

    // ───────── DỖI / XIN LỖI / GHEN ─────────
    {
        topic: 'pout',
        tier: 'emotion',
        headline: 'Tâm trạng: Hơi dỗi rồi nha 😤',
        queries: ['pout angry cute', 'sulking', 'bubu dudu angry'],
        triggers: [
            'dỗi', 'dỗi rồi', 'dỗi ngang', 'dỗi nhẹ', 'dỗi nha', 'giận', 'giận rồi', 'ghét', 'ghéc', 'ghét ghê',
            'ghét ghê á', 'ghét dễ sợ', 'đồ đáng ghét', 'đồ tồi', 'đồ xấu xa',
            'hong thèm', 'hông thèm', 'không thèm', 'khum thèm', 'k thèm', 'ko thèm', 'ứ thèm',
            'hong chịu', 'hông chịu', 'không chịu', 'ứ chịu', 'bo xì', 'nghỉ chơi', 'cạch mặt', 'từ mặt',
            'xí', 'hứ', 'hứ hứ', 'hừ', 'kệ anh', 'kệ em', 'kệ tui', 'kệ đi',
            '=bơ', 'bơ luôn', 'seen không rep', 'rep chậm', 'ơ kìa', 'kỳ cục', 'kì cục', 'quá đáng',
            'quạu', 'quạo', 'cọc', 'hờn', 'hờn dỗi', 'cáu', 'bực', 'bực mình', 'khó chịu',
        ],
        fallbackIds: ['11tTNkNy1SdXGg', 'VbnUQpnihPSIgIXuZv', '3o7TKMt1VVNkHV2PaE'],
    },
    {
        topic: 'jealous',
        tier: 'emotion',
        headline: 'Tâm trạng: Ghen nha 😒',
        queries: ['jealous side eye', 'jealous cute', 'glaring jealous cat'],
        triggers: [
            'ghen', 'ghen tuông', 'ghen rồi', 'ghen ghê', 'ghen tị', 'ai vậy', 'ai dạ', 'ai đấy',
            'đi với ai', 'nhắn với ai', 'với ai', 'con nào', 'thằng nào',
        ],
        fallbackIds: [],
    },
    {
        topic: 'sorry',
        tier: 'emotion',
        headline: 'Tâm trạng: Xin lỗi & Năn nỉ 🙏',
        queries: ['sorry cute', 'apologize puppy eyes', 'sorry bubu dudu'],
        triggers: [
            'xin lỗi', 'xin lũi', 'xin nhỗi', 'sorry', 'sr', 'sory', 'năn nỉ', 'năn nỉ mà', 'tha lỗi', 'tha thứ',
            'đừng giận', 'đừng dỗi', 'hết giận chưa', 'hết dỗi chưa', 'biết lỗi', 'biết lũi',
            'em sai rồi', 'anh sai rồi', 'tui sai', 'em xin lỗi', 'anh xin lỗi', 'mình xin lỗi',
            'lỗi của em', 'lỗi của anh', 'chừa rồi',
        ],
        fallbackIds: ['abZ5exGrse0W4', 'CT5Ye7uWthfdP', 'kI2hsFQVe0vN6'],
    },

    // ───────── BUỒN / THỞ DÀI / CẠN LỜI / QUÊ ─────────
    {
        topic: 'cry',
        tier: 'emotion',
        headline: 'Tâm trạng: Tủi thân & Khóc nhè 😭',
        queries: ['crying cute', 'sad crying cat', 'crying bubu dudu'],
        triggers: [
            'khóc', 'khóc ròng', 'khóc lóc', 'khóc thét', 'khóc mất', 'muốn khóc', 'oa oa',
            'huhu', 'hu hu', 'hic', 'hix', 'hức', 'hức hức', 'buồn', 'bùn', 'bùn quá', 'bùn thiu',
            'buồn quá', 'buồn ghê', 'buồn hiu', 'tủi', 'tủi thân', 'oan', 'oan ức', 'bất công',
            'đau lòng', 'tan vỡ', 'rớt nước mắt', 'sad', 'tổn thương', 'chạnh lòng', 'nghẹn', 'rưng rưng',
        ],
        fallbackIds: ['OPU6wzx8JrHna', 'd2lcHJTG5Tscg', 'L95W4wv8nnb9K'],
    },
    {
        topic: 'sigh',
        tier: 'emotion',
        headline: 'Tâm trạng: Hết pin & Thở dài 😮‍💨',
        queries: ['sigh exhausted meme', 'tired cat sigh', 'sigh'],
        triggers: [
            'haiz', 'haizz', 'hazz', 'haz', 'hầy', 'hầy da', 'thở dài', 'chán', 'chán quá', 'chán ghê',
            'chán đời', 'chán phèo', 'chán ngắt', 'nản', 'nản quá', 'nản vãi', 'bất lực', 'mệt', 'oải', 'oải quá',
            'oải chè đậu', 'uể oải', 'lười', 'lười quá', 'lười chảy thây', 'hết pin', 'cạn pin', 'xuống pin',
            'sập nguồn', 'cạn năng lượng', 'hết năng lượng', 'tụt mood', 'mất mood', 'tụt huyết áp',
            'nằm ườn', 'nằm lì', 'kiệt sức', 'burnout', 'muốn nghỉ',
        ],
        fallbackIds: [],
    },
    {
        topic: 'speechless',
        tier: 'emotion',
        headline: 'Phản ứng: Cạn lời thật sự 😑',
        queries: ['speechless bruh meme', 'facepalm disappointed', 'staring blankly'],
        triggers: [
            'bruh', 'cạn lời', 'cạn ngôn', 'hết nói nổi', 'hết nói', 'bó tay', 'bó chân', 'đứng hình',
            'nhạt', 'nhạt quá', 'nhạt nhẽo', 'nhạt toẹt', 'xàm', 'xàm xí', 'xàm quá', 'tào lao',
            'xin thua', 'chịu luôn', 'chịu thua', 'thua luôn', 'ngán', 'ngán ngẩm', 'ngán tận cổ',
            'thôi rồi', 'thôi xong', 'quỳ luôn', 'lạy luôn', 'lạy hồn', 'chấm hết', 'tắt nụ cười',
        ],
        fallbackIds: [],
    },
    {
        topic: 'awkward',
        tier: 'emotion',
        headline: 'Tâm trạng: Quê xệ muốn độn thổ 😅',
        queries: ['awkward monkey puppet', 'awkward cringe meme', 'embarrassed hiding'],
        triggers: [
            'quê xệ', 'quê quá', 'quê ghê', 'quê vãi', 'quê một cục', 'quê chữ ê', 'bị quê', 'quê nha',
            'sượng', 'sượng trân', 'sượng chín', 'ngượng', 'ngượng quá', 'ngượng chín mặt',
            'cringe', 'cringey', 'độn thổ', 'đào hố chôn', 'tự hủy', 'tự vả', 'vả mặt', 'hố hàng', 'lỡ lời', 'lỡ miệng',
        ],
        fallbackIds: [],
    },
    {
        topic: 'sus',
        tier: 'emotion',
        headline: 'Tâm trạng: Nghi nghi nha 🤨',
        queries: ['suspicious side eye meme', 'rock eyebrow raise', 'sus meme'],
        triggers: [
            'hmm', 'hừm', 'sus', 'khả nghi', 'nghi quá', 'nghi lắm', 'nghi nghi',
            'sai sai', 'có gì đó sai sai', 'thấy sai sai', 'có mùi', 'lạ lắm', 'lạ à nha', 'chắc chưa',
        ],
        fallbackIds: [],
    },
    {
        topic: 'excited',
        tier: 'emotion',
        headline: 'Tâm trạng: Phấn khích quẩy lên 🎉',
        queries: ['excited happy dance', 'lets go celebrate', 'hyped excited meme'],
        triggers: [
            'phấn khích', 'yeah', 'yay', 'lét gô', 'lets go', 'đi thôi', 'quẩy', 'quẩy lên', 'hú hú',
            'vui quá', 'vui ghê', 'vui vẻ', 'vui điên', 'sướng quá', 'sướng ghê', 'sướng điên',
            'đã quá', 'đã ghê', 'đã cái nư', 'party', 'ăn mừng', 'nhảy múa', 'nhảy nhót', 'mừng quá', 'mừng ghê',
        ],
        fallbackIds: [],
    },
    {
        topic: 'cheer',
        tier: 'emotion',
        headline: 'Cổ vũ: Okela & Uy tín 👍',
        queries: ['thumbs up cat meme', 'good job approve', 'nodding yes approve'],
        triggers: [
            'cố lên', 'cố lênn', 'cảm ơn', 'cám ơn', 'camon', 'thank', 'thanks', 'tks', 'tks nha',
            'ok', 'oke', 'oki', 'okie', 'okela', 'oce', 'ô kê', 'ô kê la', 'oke luôn', 'ok luôn', 'okay',
            'được', 'tuyệt', 'giỏi', 'giỏi quá', 'giỏi ghê', 'chúc mừng', 'uy tín', 'đỉnh', 'chốt', 'chốt kèo',
            'ổn áp', 'chuẩn', 'chuẩn rồi', 'chuẩn luôn', 'chuẩn cmnr', 'đúng rồi', 'đúng á', 'đúng luôn',
            'bá đạo', 'yes', 'respect', 'chắc chắn', 'tất nhiên', 'duyệt', 'quá ổn',
        ],
        fallbackIds: ['111ebonMs90YLu', '3oz8xIsloV7zOmt81G', 'l49JHLpRSLhecYEmI'],
    },
    {
        topic: 'flex',
        tier: 'emotion',
        headline: 'Tâm trạng: Khoe nhẹ cực ngầu 😎',
        queries: ['cool sunglasses flex', 'smug confident meme', 'flex confident'],
        triggers: [
            'khoe', 'flex', 'tự hào', 'đỉnh chưa', '=chất', 'ngầu', 'ngầu quá', 'ngầu đét', 'cool', 'bảnh',
            'lên level', 'pro', 'pro quá', 'đỉnh cao', 'vip', 'trùm', 'bá chủ', 'tầm này',
        ],
        fallbackIds: [],
    },

    // ═══════════════════════════════════════════════════════════════
    // TẦNG 3: ĐỜI THƯỜNG, THỜI TIẾT & HOẠT ĐỘNG
    // ═══════════════════════════════════════════════════════════════
    {
        topic: 'busy',
        tier: 'activity',
        headline: 'Tâm trạng: Bận tối mặt 💻',
        queries: ['typing fast cat', 'overwhelmed working', 'busy working'],
        triggers: [
            'bận quá', 'bận lắm', 'bận rộn', 'đang bận', 'đang họp', 'họp hành', 'tăng ca', 'deadline',
            'dí deadline', 'ngập deadline', 'ngập việc', 'nhiều việc quá', 'bù đầu', 'đi làm', 'làm việc',
        ],
        fallbackIds: [],
    },
    {
        topic: 'omw',
        tier: 'activity',
        headline: 'Lời nhắn: Đang tới liền 🏃',
        queries: ['on my way running', 'running hurry funny'],
        triggers: [
            'omw', 'on my way', 'đang tới', 'sắp tới', 'tới liền', 'tới rồi', 'tới đây', 'chờ xíu',
            'đợi xíu', 'chờ chút', 'đợi chút', 'chờ tui', 'đợi tui', 'đợi em', 'đợi anh', 'chạy liền',
            'chạy đây', 'đang đi', 'đang qua', 'đang chạy', '5 phút nữa',
        ],
        fallbackIds: [],
    },
    {
        topic: 'sleep',
        tier: 'activity',
        headline: 'Lời chúc: Ngủ ngon nhé 🌙',
        queries: ['good night cute', 'sleepy cat cute', 'good night bubu dudu'],
        triggers: [
            'ngủ', 'ngủ ngon', 'ngủ ngoan', 'buồn ngủ', 'bùn ngủ', 'đi ngủ', 'khò', 'khò khò', 'good night',
            'g9', 'oáp', 'mơ đẹp', 'ngủ nhé', 'ngủ đi', 'ngủ sớm', 'ngủ thôi', 'zzz',
        ],
        fallbackIds: ['mguPrVJAnEHIY', '3o6fJ5LANL0x31R1Ic', 'l3M7smiKhkOcw'],
    },
    {
        topic: 'morning',
        tier: 'activity',
        headline: 'Lời chào: Buổi sáng tốt lành ☀️',
        queries: ['good morning cute', 'good morning cat', 'good morning'],
        triggers: [
            'chào', 'chào buổi sáng', 'buổi sáng', 'good morning', 'hello', 'hi', 'hí lô', 'hế lô',
            'hí anh', 'hí em', 'dậy chưa', 'thức dậy', 'dậy đi', 'sáng rồi', 'trời đẹp',
        ],
        fallbackIds: ['3oriO0OEd9QIDdllqo', 'C23cMUqoZdqMg', 'xT9IgG50Fb7Mi0prBC'],
    },
    {
        topic: 'food',
        tier: 'activity',
        headline: 'Chủ đề: Đói bụng & Ăn uống 🍜',
        queries: ['hungry cat meme', 'yummy eating cute', 'food craving'],
        triggers: [
            'đói', 'đói quá', 'đói xỉu', 'đói bụng', 'ăn no', 'no quá', 'no bụng', 'no căng', 'no rồi', 'no nê',
            'ăn gì', 'ăn cơm', 'ăn hong', 'ăn chưa', 'ăn cơm chưa', 'ăn vặt', 'măm', 'măm măm', 'mlem',
            'trà sữa', 'uống', 'thèm', 'ngon', 'ngon điên', 'ngon xỉu', 'bún', 'phở', 'gà rán',
            'đi ăn', 'lẩu', 'bánh tráng', 'bánh mì', 'cơm tấm', 'trà đào', 'cà phê', 'cafe', 'matcha',
            'pizza', 'chè', 'kem', 'nhậu',
        ],
        fallbackIds: ['12uXi1GXBibALC', 'mlvseq9yvZhba', 'K4x1ZL36xWCf6'],
    },
    {
        topic: 'date',
        tier: 'activity',
        headline: 'Chủ đề: Hẹn hò & Đi chơi ✨',
        queries: ['date night couple', 'going out excited'],
        triggers: [
            'đi chơi', 'đi chơi hong', 'hẹn hò', 'hẹn hông', 'xem phim', 'đi xem phim', 'đi dạo', 'qua đón',
            'đón em', 'đón anh', 'gặp nhau', 'cuối tuần', 'đi biển', 'đi du lịch', 'đi đà lạt', 'chở em',
            'chở anh', 'rủ đi', 'đi kèo', 'lên kèo',
        ],
        fallbackIds: ['26BRv0ThflsHCqDrG', 'l4pTdcifPZLpDjL1e', '3oEduSbSGpGaRX2Vri'],
    },
    {
        topic: 'bye',
        tier: 'activity',
        headline: 'Lời chào: Bai bai 👋',
        queries: ['bye bye wave cute', 'peace out disappearing meme', 'bye cute'],
        triggers: [
            'bye', 'bai', 'bai bai', 'bái bai', 'tạm biệt', 'pp', 'đi đây', 'gặp sau', 'off đây', 'off nha',
            'out đây', 'về đây', 'về nha', 'về thôi',
        ],
        fallbackIds: [],
    },
    {
        topic: 'study',
        tier: 'activity',
        headline: 'Chủ đề: Cày bài, cố lên! 📚',
        queries: ['studying tired cat', 'studying', 'homework'],
        triggers: [
            'học bài', 'học', 'đi học', 'học thi', 'ôn bài', 'ôn thi', 'làm bài', 'làm bài tập', 'bài tập',
            'bài kiểm tra', 'kiểm tra', 'đi thi', 'sắp thi', 'thi cuối kỳ', 'thi giữa kỳ', 'đồ án', 'luận văn',
            'thuyết trình', 'nộp bài', 'nộp đồ án', 'giờ học', 'tan học', 'lớp học', 'đi lớp', 'cô giáo',
            'thầy giáo',
        ],
        fallbackIds: [],
    },
    {
        topic: 'game',
        tier: 'activity',
        headline: 'Chủ đề: Cày game 🎮',
        queries: ['gaming cat meme', 'video games excited', 'gamer rage'],
        triggers: [
            'chơi game', 'game', 'cày game', 'lên game', 'vào game', 'đánh game', 'liên quân', 'liên minh',
            'lmht', 'pubg', 'free fire', 'valorant', 'genshin', 'roblox', 'minecraft', 'tft', 'leo rank',
            'đánh rank', 'rank', 'tổ đội',
        ],
        fallbackIds: [],
    },
    {
        topic: 'gym',
        tier: 'activity',
        headline: 'Chủ đề: Tập thể dục 💪',
        queries: ['workout gym meme', 'gym flex', 'exercise tired'],
        triggers: [
            'tập gym', 'gym', 'đi gym', 'tập thể dục', 'chạy bộ', 'đi bộ', 'yoga', 'tập luyện', 'đá bóng',
            'đá banh', 'đi bơi', 'cầu lông', 'pickleball', 'tập tạ',
        ],
        fallbackIds: [],
    },
    {
        topic: 'shower',
        tier: 'activity',
        headline: 'Chủ đề: Đi tắm 🛁',
        queries: ['shower duck', 'bath time cat', 'taking a bath'],
        triggers: ['đi tắm', 'đang tắm', 'tắm rửa', 'gội đầu', 'tắm xong', '=tắm'],
        fallbackIds: [],
    },
    {
        topic: 'cook',
        tier: 'activity',
        headline: 'Chủ đề: Vào bếp 🍳',
        queries: ['cooking funny', 'chef kitchen', 'cooking'],
        triggers: [
            'nấu ăn', 'nấu cơm', 'vào bếp', 'làm bánh', 'nướng bánh', 'nấu mì', 'nấu bữa', '=nấu', 'nấu nướng',
            'rửa chén', 'rửa bát',
        ],
        fallbackIds: [],
    },
    {
        topic: 'rain',
        tier: 'activity',
        headline: 'Thời tiết: Trời mưa ☔',
        queries: ['rainy day cozy', 'rain meme', 'umbrella rain'],
        triggers: [
            '=mưa', 'trời mưa', 'mưa rồi', 'mưa to', 'mưa quá', 'đang mưa', 'dầm mưa', 'đội mưa', 'mưa lớn',
            'mưa gió', '=bão', '=ướt',
        ],
        fallbackIds: [],
    },
    {
        topic: 'hot',
        tier: 'activity',
        headline: 'Thời tiết: Nóng chảy mỡ 🥵',
        queries: ['so hot melting meme', 'heat sweating', 'too hot fan'],
        triggers: [
            'nóng quá', 'nắng nóng', 'nóng chảy mỡ', 'nóng muốn xỉu', 'nắng quá', 'oi bức', 'nóng nực', '=nóng',
            'nóng ghê', 'nóng dữ', 'trời nóng', 'trời nắng',
        ],
        fallbackIds: [],
    },
    {
        topic: 'cold',
        tier: 'activity',
        headline: 'Thời tiết: Lạnh run cầm cập 🥶',
        queries: ['freezing cold meme', 'shivering cold', 'cold blanket'],
        triggers: [
            'lạnh quá', 'lạnh run', 'trời lạnh', 'rét run', 'lạnh cóng', 'lạnh ghê', '=lạnh', '=rét', 'lạnh dữ',
            'gió mùa',
        ],
        fallbackIds: [],
    },
    {
        topic: 'birthday',
        tier: 'activity',
        headline: 'Chủ đề: Sinh nhật 🎂',
        queries: ['happy birthday meme', 'birthday celebrate', 'birthday cake'],
        triggers: [
            'sinh nhật', '=sn', 'happy birthday', 'hpbd', 'chúc mừng sinh nhật', 'tiệc sinh nhật', 'bánh kem',
            'thổi nến', 'tuổi mới',
        ],
        fallbackIds: [],
    },
    {
        topic: 'gift',
        tier: 'activity',
        headline: 'Chủ đề: Quà tặng 🎁',
        queries: ['gift surprise', 'present box'],
        triggers: [
            '=quà', 'tặng quà', 'quà tặng', 'món quà', 'bó hoa', 'tặng hoa', 'surprise', 'mua quà', 'quà gì', 'hộp quà',
        ],
        fallbackIds: [],
    },
    {
        topic: 'shopping',
        tier: 'activity',
        headline: 'Chủ đề: Chốt đơn thôi 🛍️',
        queries: ['take my money shopping', 'shopping bags', 'shopping'],
        triggers: [
            'mua sắm', 'đi shopping', 'shopping', 'chốt đơn', 'săn sale', 'sale', 'order', 'mua đồ', 'mua giày',
            'mua áo', 'giỏ hàng', 'freeship', 'lên đơn', 'thanh toán', 'shopee', 'tiktok shop', 'đi mua', 'mua gì',
            'muốn mua',
        ],
        fallbackIds: [],
    },
    {
        topic: 'movie',
        tier: 'activity',
        headline: 'Chủ đề: Cày phim 🍿',
        queries: ['watching movie popcorn', 'movie night', 'netflix binge'],
        triggers: [
            'netflix', 'phim', 'cày phim', 'xem netflix', 'phim hay', 'rạp phim', 'đi rạp', 'coi phim', 'phim ma',
            'phim hàn',
        ],
        fallbackIds: [],
    },
    {
        topic: 'music',
        tier: 'activity',
        headline: 'Chủ đề: Nghe nhạc 🎧',
        queries: ['vibing cat headphones', 'listening to music', 'karaoke singing'],
        triggers: [
            'nghe nhạc', '=nhạc', 'bài hát', '=hát', 'karaoke', 'đi karaoke', 'tai nghe', 'playlist', 'spotify',
            '=nhảy', 'nhạc buồn', 'nhạc chill', 'hát hò',
        ],
        fallbackIds: [],
    },
    {
        topic: 'traffic',
        tier: 'activity',
        headline: 'Chủ đề: Kẹt xe muốn khóc 🛵',
        queries: ['traffic jam angry', 'stuck in traffic', 'driving angry'],
        triggers: [
            'kẹt xe', 'tắc đường', 'tắc xe', 'ùn tắc', 'lái xe', 'chạy xe', 'xe hư', 'hết xăng', 'thủng lốp',
            'đi xe', 'tắc nghẽn', '=kẹt', 'xe buýt', 'đi xe buýt', 'trễ xe',
        ],
        fallbackIds: [],
    },
    {
        topic: 'late',
        tier: 'activity',
        headline: 'Báo động: Trễ rồi, chạy! ⏰',
        queries: ['running late panic', 'late panic', 'hurry running'],
        triggers: [
            '=trễ', 'trễ rồi', '=muộn rồi', 'muộn giờ', 'trễ giờ', 'trễ học', 'trễ làm', 'đi trễ', 'dậy trễ',
            'ngủ quên', 'lỡ giờ', '=muộn',
        ],
        fallbackIds: [],
    },
    {
        topic: 'pets',
        tier: 'activity',
        headline: 'Chủ đề: Boss mèo, bé cún 🐾',
        queries: ['funny cat meme', 'cute dog', 'funny pets'],
        triggers: [
            'mèo', 'con mèo', 'boss', 'cún', '=chó', 'con chó', 'cún con', 'mèo con', 'thú cưng', 'pet', 'chó con',
            'hamster',
        ],
        fallbackIds: [],
    },
    {
        topic: 'sick',
        tier: 'activity',
        headline: 'Tâm trạng: Ốm yếu, cần được chăm 🤒',
        queries: ['feeling sick bed', 'get well soon', 'sick in bed'],
        triggers: [
            'bị ốm', 'bị bệnh', 'bệnh rồi', '=ốm', 'đau đầu', 'đau bụng', 'bị sốt', '=sốt', 'cảm cúm', 'cảm rồi',
            'bị cảm', 'sổ mũi', 'nhức đầu', 'đau họng', 'bị ho', 'ho quá', 'mệt rã rời', 'không khỏe', 'không khoẻ',
            'mới ốm', 'đi khám', 'đi bác sĩ', 'uống thuốc', 'chóng mặt', 'buồn nôn',
        ],
        fallbackIds: [],
    },
    {
        topic: 'chill',
        tier: 'activity',
        headline: 'Tâm trạng: Nằm nhà chill 🛋️',
        queries: ['chilling relax cat', 'lazy day', 'vibing chill'],
        triggers: [
            'ở nhà', 'nằm nhà', 'chill', 'chill chill', 'thư giãn', 'nghỉ ngơi', 'được nghỉ', 'nghỉ lễ', 'nghỉ phép',
            'lướt tiktok', 'lướt facebook', 'lướt điện thoại', 'lướt mạng', 'nằm dài', 'nằm lướt', '=rảnh',
            'rảnh rỗi', 'rảnh quá', 'rảnh ghê',
        ],
        fallbackIds: [],
    },
    {
        topic: 'think',
        tier: 'activity',
        headline: 'Tâm trạng: Đang suy nghĩ... 🤔',
        queries: ['thinking meme', 'confused thinking', 'hmm pondering'],
        triggers: [
            'suy nghĩ', 'nghĩ gì', 'đang nghĩ', 'không biết', 'hong biết', 'không hiểu', 'hong hiểu', 'khó hiểu',
            'bối rối', 'phân vân', 'lăn tăn', 'ko biết', 'k biết', 'khum biết', 'chả biết', 'chẳng biết',
            'biết sao', 'biết làm sao', 'sao giờ', 'làm sao đây', 'tính sao', 'tính sao đây', 'khó quá', 'khó ghê',
        ],
        fallbackIds: [],
    },
    {
        topic: 'ask',
        tier: 'activity',
        headline: 'Hỏi thăm: Đang làm gì đó? 👀',
        queries: ['curious peeking', 'whats up', 'hello cute'],
        triggers: [
            'đang làm gì', 'làm gì đó', 'làm gì vậy', 'làm gì dợ', 'làm gì đấy', 'đang đâu', 'ở đâu', 'đi đâu',
            'đang ở đâu', 'sao rồi', 'khỏe không', 'khoẻ không', 'thế nào rồi', 'dạo này sao', 'dạo này thế nào',
            'có nhớ không', 'có rảnh không', 'rảnh không', 'online chưa', 'sao vậy', 'sao dạ', 'sao thế',
            'có chuyện gì', 'chuyện gì', 'kể nghe', 'kể đi', 'kể em nghe', 'kể anh nghe',
        ],
        fallbackIds: [],
    },
];

const stripMarks = (text: string): string =>
    text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

// Gộp chữ kéo dài: "haizzzzz" -> "haiz", "xỉuuuu" -> "xỉu", "nooooo" -> "no"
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

// --- PHÂN TÍCH CẢM XÚC TỪ CHỮ KÉO DÀI, DẤU CÂU & IN HOA ---
const GIGGLE_UNIT = '(?:hi|hì|hí|he|hê|hề|hé|hế)';
const LAUGH_UNIT = '(?:ha|há|hà|kha|khà|ka|kà)';
const GIGGLE_RE = new RegExp(`^a?(${GIGGLE_UNIT}{2,})h?$`);
const LAUGH_RE = new RegExp(`^a?(${LAUGH_UNIT}{2,})h?$`);
const LAUGH_UNIT_G = new RegExp(LAUGH_UNIT, 'g');
const KEK_RE = /^k{2,}$/;
const HU_CRY_RE = /^(?:hu){2,}u*$/;

// Bắt tiếng hét, cấm đoán, cảm thán kéo dài (trước khi bị squash gộp chữ)
const STRETCHY_RULES: [RegExp, string, number][] = [
    // Aaaaaaa / Áaaaaa / Grrrrr / Arghhh -> Tức giận / Gào thét
    [/^(?:a{3,}|[aá]{2,}a+|á{2,})h*$/, 'rage', 13],
    [/^(?:ar+g+h*|ug+h+|gr{2,}ừ*|grừ{2,}|tứ+c{2,}|tứ{2,}c|ca+y{2,}|cọ+c{2,}|điên{2,})$/, 'rage', 12],

    // Nooooooo / Khônggggg / Khummmm / Đừnggggg / Cấmmmm / Stoooop -> Cấm / Dừng lại
    [/^(?:no{2,}|nô{2,}|no+p+e{2,}|khô+n+g{2,}|khô{2,}ng|khon+g{2,}|khu+m{2,}|đừ+n+g{2,}|đừ{2,}ng|cấ+m{2,}|sto{2,}p+|dừ+n+g{2,}|khoa{2,}n+|khoan{2,})$/, 'forbid', 13],

    // Trờiiiii / Ủaaaaa / Hảaaaa / Ốiiiii / OMG / Wow -> Cảm thán
    [/^(?:trờ+i{2,}|tro+i{2,}|chờ+i{2,}|giờ+i{2,}|ủ+a{2,}|u+a{2,}|hả+a+|hở+o+|ố+i{2,}|á+i{2,}|ú+i{2,}|wo+w{2,}|w+o{2,}w+|o+m+g{2,}|wt+f+)$/, 'omg', 12],

    // Cứuuuuu / Chạyyyy -> Hoảng loạn
    [/^(?:cứ+u{2,}|cu+u{2,}|chạ+y{2,}|toan+g{2,})$/, 'panic', 12],

    // Xỉuuuuu / Vãiiii -> Cười xỉu
    [/^(?:xỉ+u{2,}|xi+u{2,}|vã+i{2,})$/, 'dead', 11],

    // Hứuuu / Xíiii -> Dỗi
    [/^(?:hứ{2,}|hư{2,}|xí{2,}|dỗ+i{2,})$/, 'pout', 10],

    // Khóc lóc kéo dài
    [/^(?:hi+c{2,}|hi+x{2,}|hứ+c{2,}|oa{2,}|buồ+n{2,}|bù+n{2,})$/, 'cry', 10],

    // Thở dài / Chán kéo dài
    [/^(?:ha+i+z{2,}|ha+z{2,}|hầ+y{2,}|mệ+t{2,}|chá+n{2,}|oả+i{2,}|lườ+i{2,})$/, 'sigh', 9],

    // Làm nũng / Yêu thương / Phấn khích / Ngủ / Nghi ngờ / Quê
    [/^(?:nha{2,}|plz{2,}|pls{2,}|plea+se+)$/, 'beg', 9],
    [/^(?:i+u{2,}|yê+u{2,}|aw{2,}|cư+n+g{2,}|mê{2,})$/, 'love', 9],
    [/^(?:nhớ{2,}|nho{2,})$/, 'miss', 9],
    [/^(?:ya+y{2,}|yea+h{2,}|hú{2,}|wo{2,}h*)$/, 'excited', 9],
    [/^(?:z{3,}|khò{2,}|ngủ{2,})$/, 'sleep', 9],
    [/^(?:h+m{2,}|hừ+m{2,})$/, 'sus', 9],
    [/^(?:quê{2,})$/, 'awkward', 9],
];

const stretchyTopic = (word: string): { topic: string; points: number } | null => {
    if (GIGGLE_RE.test(word)) return { topic: 'giggle', points: 5 };

    const laugh = word.match(LAUGH_RE);
    if (laugh) {
        const reps = (laugh[1].match(LAUGH_UNIT_G) || []).length;
        return reps >= 4 ? { topic: 'dead', points: 9 } : { topic: 'laugh', points: 5 };
    }

    if (KEK_RE.test(word)) {
        return word.length >= 6 ? { topic: 'dead', points: 9 } : { topic: 'laugh', points: 5 };
    }

    if (HU_CRY_RE.test(word)) return { topic: 'cry', points: 6 };

    for (const [re, topic, points] of STRETCHY_RULES) {
        if (re.test(word)) return { topic, points };
    }

    return null;
};

// Mặt cười và emoji (bị mất khi tách từ nên dò trực tiếp trên chuỗi gốc)
const EMOTICONS: [RegExp, string, number][] = [
    [/[:=]\){4,}|🤣|💀|☠/, 'dead', 8],
    [/[:=]\){2,3}(?!\))|:D|=D|😂|😆/, 'laugh', 6],
    [/[:=]\)(?!\))|\^[_.\-]?\^|😊|☺|🤭|😁|😄/, 'giggle', 5],
    [/😝|😜|😛|😏/, 'tease', 5],
    [/🤬|💢/, 'rage', 9],
    [/🚫|🙅|⛔|🛑/, 'forbid', 9],
    [/😭/, 'cry', 3], // GenZ hay dùng 😭 để cười, để điểm thấp cho chữ quyết định
    [/[:=]\(+|😢|🥲|😿/, 'cry', 6],
    [/<3|🥰|😍|❤|💕|💖|💗|💓|💞|😻/, 'love', 6],
    [/😘|😚|😙|💋/, 'kiss', 6],
    [/🥹/, 'beg', 5],
    [/🥺/, 'miss', 5],
    [/😤|😠|😡/, 'pout', 6],
    [/🙄|😑|😐|🤦/, 'speechless', 6],
    [/😴|🥱|💤/, 'sleep', 6],
    [/😳/, 'shy', 5],
    [/😱|🤯|😲/, 'omg', 7],
    [/🚨|🆘/, 'panic', 8],
    [/🤨|🧐|👀/, 'sus', 6],
    [/🍿/, 'drama', 6],
    [/🧢/, 'lie', 6],
    [/💅/, 'savage', 6],
    [/🎉|🥳|🙌/, 'excited', 5],
    [/👍|👏|🔥|💯/, 'cheer', 5],
    [/🫂|🤗/, 'hug', 5],
    [/😮‍💨|😩|😫|🫠/, 'sigh', 6],
    [/💸/, 'broke', 6],
    [/🤑/, 'rich', 6],
    [/🙏|✨/, 'manifest', 4],
];

// Kiểm tra câu có viết IN HOA nhiều (biểu thị cảm xúc mạnh/gào thét)
const isShouting = (rawText: string): boolean => {
    const letters = rawText.replace(/[^a-zA-Z\u00c0-\u1ef9]/g, '');
    if (letters.length < 3) return false;
    const upper = letters.replace(/[^A-Z\u00c0-\u00de\u0102\u0110\u0128\u0168\u01a0\u01af\u1ea0-\u1ef8]/g, '');
    return upper.length / letters.length >= 0.75;
};

// Mỗi từ khóa được tách sẵn một lần; cụm dài luôn xét trước từ ngắn
const compilePhrase = (raw: string) => {
    const strict = raw.startsWith('=');
    return { strict, words: splitWords(strict ? raw.slice(1) : raw).map(squash) };
};

const TRIGGERS = COUPLE_TOPICS.flatMap((rule) =>
    rule.triggers.map((trigger) => ({ rule, ...compilePhrase(trigger) })),
).sort((a, b) => b.words.length - a.words.length);

// Gõ có dấu thì phải đúng dấu ("đói" khác "dỗi", "trôi" khác "trời"); gõ không dấu mới so bản bỏ dấu.
const sameWord = (typed: string, trigger: string, strict = false): boolean =>
    typed === trigger ||
    (!strict && typed === stripMarks(typed) && squash(typed) === squash(stripMarks(trigger)));

// --- TỪ ĐIỂN VIỆT -> ANH cho câu lạ (GIPHY hiểu tiếng Anh + meme tốt hơn nhiều) ---
const VI_EN: [string, string][] = [
    ['đi làm', 'going to work'], ['tan làm', 'finally off work'], ['về nhà', 'going home'],
    ['về tới nhà', 'home sweet home'], ['tới nhà', 'arrived home'], ['về quê', 'going home road trip'],
    ['đi chợ', 'grocery shopping'], ['dọn nhà', 'cleaning house'], ['dọn dẹp', 'cleaning'],
    ['giặt đồ', 'doing laundry'], ['ngủ nướng', 'sleeping in'], ['thức khuya', 'staying up late'],
    ['dậy sớm', 'waking up early'], ['hôm nay', 'today'], ['ngày mai', 'tomorrow'], ['tối nay', 'tonight'],
    ['căng thẳng', 'stressed'], ['lo lắng', 'worried anxious'], ['hồi hộp', 'nervous excited'],
    ['tự tin', 'confident'], ['sếp', 'boss'], ['đồng nghiệp', 'coworker'], ['bạn thân', 'best friends'],
    ['gia đình', 'family'], ['=mẹ', 'mom'], ['=bố', 'dad'], ['=ba', 'dad'], ['hy vọng', 'hope'],
    ['mong là', 'hope'], ['hứa', 'promise'], ['đồng ý', 'agree yes'], ['từ chối', 'no way'],
    ['đang chờ', 'waiting'], ['đang đợi', 'waiting'], ['từ từ', 'slow down chill'],
    ['cẩn thận', 'be careful'], ['bình tĩnh', 'calm down'], ['im lặng', 'quiet silence'], ['im đi', 'shush quiet'],
    ['thôi nào', 'come on'], ['tuyệt vời', 'awesome'], ['hoàn hảo', 'perfect'], ['tệ quá', 'terrible'],
    ['kinh khủng', 'terrible'], ['kinh dị', 'scary'], ['xong rồi', 'done finished'],
    ['làm xong', 'done finished'], ['=xong', 'done finished'], ['hoàn thành', 'completed'],
    ['thành công', 'success'], ['thất bại', 'fail'], ['=trượt', 'fail'], ['rớt môn', 'failed exam'],
    ['bắt đầu', 'lets start'], ['chuẩn bị', 'getting ready'], ['trang điểm', 'makeup'],
    ['thay đồ', 'changing clothes'], ['uống nước', 'drinking water'], ['đi công viên', 'park walk'],
];

const EN_TERMS = VI_EN.map(([vi, en]) => ({ ...compilePhrase(vi), en })).sort(
    (a, b) => b.words.length - a.words.length,
);

const translateToEnglish = (words: string[]): string[] => {
    const out: string[] = [];
    for (let i = 0; i < words.length; ) {
        const hit = EN_TERMS.find((t) =>
            t.words.every((w, k) => i + k < words.length && sameWord(squash(words[i + k]), w, t.strict)),
        );
        if (hit) {
            if (!out.includes(hit.en)) out.push(hit.en);
            i += hit.words.length;
        } else {
            i += 1;
        }
    }
    return out;
};

// Từ đệm: câu chỉ gồm từ đệm mới bám theo tin nhắn của người kia
const FILLER = new Set(
    [
        'ừ', 'ờ', 'ừm', 'ờm', 'ừa', 'uh', 'um', 'vâng', 'dạ', 'nha', 'nhé', 'nhỉ', 'nè', 'nhen', 'đó', 'đấy',
        'vậy', 'thế', 'ơi', 'à', 'á', 'ạ', 'rồi', 'luôn', 'thôi', 'mà', 'thì', 'ha', 'hen', 'hén', 'thiệt',
        'em', 'anh', 'bé', 'cưng', 'nó', 'cũng',
    ].map((w) => squash(stripMarks(w))),
);
const isFiller = (word: string): boolean => FILLER.has(squash(stripMarks(word)));

const findRule = (topic: string) => COUPLE_TOPICS.find((r) => r.topic === topic) || null;
const primaryQuery = (rule: TopicRule): string => rule.queries[0] || '';

const matchRuleForText = (rawText: string): TopicRule | null => {
    const words = splitWords(rawText);
    const scores = new Map<TopicRule, number>();
    const add = (rule: TopicRule | null, points: number) => {
        if (!rule) return;
        const prev = scores.get(rule) || 0;
        // Cộng tier bonus một lần duy nhất cho mỗi topic để ưu tiên cảm thán/cảm xúc
        const baseBonus = prev === 0 ? TIER_BONUS[rule.tier] : 0;
        scores.set(rule, prev + baseBonus + points);
    };

    // Trường hợp gõ 1 từ duy nhất là "no" / "no!" -> Cấm (tránh nhầm "ăn no" trong câu dài)
    if (words.length === 1 && words[0] === 'no') {
        add(findRule('forbid'), 12);
    }

    for (let i = 0; i < words.length; ) {
        // Từ vừa gõ gần cuối câu được cộng nhẹ ưu tiên
        const recent = i >= words.length - 4 ? 4 : 0;

        // 1. Ưu tiên nhận diện chữ kéo dài (Aaaaaaa, Nooooooo, Trờiiiii, Cứuuuuu...)
        const stretchy = stretchyTopic(words[i]);
        if (stretchy) {
            add(findRule(stretchy.topic), stretchy.points + recent);
            i += 1;
            continue;
        }

        // 2. Khớp cụm từ (dài trước, đúng dấu trước rồi mới tới không dấu)
        const hit =
            TRIGGERS.find((t) =>
                t.words.every((w, k) => i + k < words.length && squash(words[i + k]) === w),
            ) ||
            TRIGGERS.find((t) =>
                t.words.every(
                    (w, k) => i + k < words.length && sameWord(squash(words[i + k]), w, t.strict),
                ),
            );
        if (hit) {
            const phraseScore = hit.words.join(' ').length + (hit.words.length > 1 ? 3 : 0);
            add(hit.rule, phraseScore + recent + (hit.rule.topic === 'dead' ? 4 : 0));
            i += hit.words.length;
        } else {
            i += 1;
        }
    }

    // 3. Emoji & emoticon
    for (const [re, topic, points] of EMOTICONS) {
        if (re.test(rawText)) add(findRule(topic), points);
    }

    // 4. Tín hiệu dấu câu & IN HOA để tăng lực cho câu cảm thán
    const hasExclaim = /!{1,}/.test(rawText);
    const hasMultiExclaim = /!{2,}/.test(rawText);
    const hasShockPunct = /\?!|!\?|\?{2,}/.test(rawText);
    const hasEllipsis = /\.{3,}|…/.test(rawText);
    const shouting = isShouting(rawText);

    if (scores.size > 0) {
        Array.from(scores.keys()).forEach((rule) => {
            if (rule.tier === 'exclamation') {
                if (shouting) scores.set(rule, (scores.get(rule) || 0) + 4);
                if (hasExclaim) scores.set(rule, (scores.get(rule) || 0) + (hasMultiExclaim ? 4 : 2));
            }
            if (hasShockPunct && (rule.topic === 'omg' || rule.topic === 'sus' || rule.topic === 'rage')) {
                scores.set(rule, (scores.get(rule) || 0) + 3);
            }
            if (hasEllipsis && (rule.topic === 'speechless' || rule.topic === 'sigh' || rule.topic === 'awkward')) {
                scores.set(rule, (scores.get(rule) || 0) + 3);
            }
        });
    } else {
        // Câu chỉ có dấu cảm thán đặc trưng kiểu "???", "?!", "..."
        if (hasShockPunct && words.length <= 2) add(findRule('omg'), 8);
        else if (hasEllipsis && words.length <= 2) add(findRule('speechless'), 7);
    }

    let best: TopicRule | null = null;
    let bestScore = 0;
    Array.from(scores.entries()).forEach(([rule, score]) => {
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
            query: primaryQuery(directRule),
            headline: directRule.headline,
        };
    }

    const words = splitWords(clean);

    // Chỉ khi trả lời cộc lốc bằng từ đệm ("ừ nha", "dạ", "rồi nè") mới bám ngữ cảnh người kia
    const contextList = opts?.context || [];
    if (words.length > 0 && words.length <= 3 && words.every(isFiller)) {
        for (let i = contextList.length - 1; i >= 0; i -= 1) {
            const ctxRule = matchRuleForText(contextList[i]);
            if (ctxRule) {
                return {
                    topic: ctxRule.topic,
                    query: primaryQuery(ctxRule),
                    headline: `Trả lời · ${ctxRule.headline.replace(/^[^:]+:\s*/, '')}`,
                };
            }
        }
    }

    // Câu lạ: dịch các cụm hiểu được sang tiếng Anh + gắn vibe reaction
    const en = translateToEnglish(words);
    if (en.length > 0 && words.length <= 10) {
        return {
            topic: 'free',
            query: `${en.slice(0, 3).join(' ')} reaction meme`,
            headline: `GIF cho "${clean.length > 24 ? `${clean.slice(0, 24)}…` : clean}"`,
        };
    }

    // Slang tiếng Anh ngắn mới nổi (rizz, aura, demure, sigma...) -> tìm kèm "meme" để ra đúng reaction
    const isPureAscii = /^[a-z0-9\s!?'.,-]+$/i.test(clean);
    if (isPureAscii && words.length >= 1 && words.length <= 3 && clean.length >= 3 && clean.length <= 24) {
        return {
            topic: 'free',
            query: `${words.join(' ')} meme`,
            headline: `GIF cho "${clean}"`,
        };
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

// --- KẾT NỐI GIPHY + CACHE BỀN ---
declare const __DEV__: boolean | undefined;
const dbg = (...args: unknown[]) => {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.log('[GIPHY]', ...args);
};

export interface GiphyHealth {
    ok: boolean;
    status: number;
    message: string;
}
let giphyHealth: GiphyHealth = { ok: true, status: 0, message: '' };

export const getGiphyHealth = (): GiphyHealth => giphyHealth;

const explainStatus = (status: number): string => {
    if (status === 429) return 'GIPHY hết lượt gọi (429). Key demo bị giới hạn, cần key riêng của bạn';
    if (status === 401 || status === 403) return `GIPHY từ chối API key (${status}). Cần tạo key riêng tại developers.giphy.com`;
    if (status >= 500) return `GIPHY đang lỗi tạm thời (${status})`;
    return `GIPHY trả lỗi ${status}`;
};

const requestGiphy = async (url: string): Promise<LoveGifThumb[]> => {
    let res: Response;
    try {
        res = await fetch(url);
    } catch (e) {
        giphyHealth = { ok: false, status: 0, message: 'Không kết nối được GIPHY (mất mạng hoặc bị chặn)' };
        dbg('network error', e);
        throw e;
    }
    if (!res.ok) {
        giphyHealth = { ok: false, status: res.status, message: explainStatus(res.status) };
        dbg('HTTP', res.status);
        throw new Error(`Giphy HTTP ${res.status}`);
    }
    const json = await res.json();
    giphyHealth = { ok: true, status: res.status, message: '' };
    const rows: unknown[] = Array.isArray(json?.data) ? json.data : [];
    return rows.map(toThumb).filter((x): x is LoveGifThumb => Boolean(x));
};

export const testGiphyConnection = async (
    query = 'omg shocked reaction',
): Promise<GiphyHealth & { count: number }> => {
    try {
        const items = await requestGiphy(
            `${GIPHY_SEARCH_ENDPOINT}?api_key=${encodeURIComponent(GIPHY_API_KEY)}&q=${encodeURIComponent(query)}&limit=5&rating=pg-13`,
        );
        return { ...giphyHealth, count: items.length };
    } catch {
        return { ...giphyHealth, count: 0 };
    }
};

// Tăng version cache lên v2 để bỏ cache cũ (vd: query 'trời' ra bầu trời)
const GIPHY_CACHE_KEY = 'lovevault_giphy_cache_v2';
const GIPHY_CACHE_TTL = 12 * 60 * 60 * 1000;
type GiphyCache = Record<string, { t: number; items: LoveGifThumb[] }>;
let memoryGiphyCache: GiphyCache | null = null;

const loadGiphyCache = async (): Promise<GiphyCache> => {
    if (memoryGiphyCache) return memoryGiphyCache;
    memoryGiphyCache = {};
    try {
        const store = getStorage();
        const raw = store ? await store.getItem(GIPHY_CACHE_KEY) : null;
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object') memoryGiphyCache = parsed as GiphyCache;
    } catch {
        // Dùng cache RAM
    }
    return memoryGiphyCache;
};

const saveGiphyCache = async (): Promise<void> => {
    try {
        const store = getStorage();
        if (!store || !memoryGiphyCache) return;
        const newest = Object.entries(memoryGiphyCache)
            .sort((a, b) => b[1].t - a[1].t)
            .slice(0, 80);
        memoryGiphyCache = Object.fromEntries(newest);
        await store.setItem(GIPHY_CACHE_KEY, JSON.stringify(memoryGiphyCache));
    } catch {
        // Bỏ qua lỗi lưu local
    }
};

const searchQueryCached = async (query: string, topic: string): Promise<LoveGifThumb[]> => {
    const key = query.toLowerCase();
    const cache = await loadGiphyCache();
    const hit = cache[key];
    if (hit && hit.items.length > 0 && Date.now() - hit.t < GIPHY_CACHE_TTL) {
        dbg('cache', query);
        return hit.items;
    }

    const lang = topic === 'free' && /[^\x00-\x7f]/.test(query) ? '&lang=vi' : '';
    const url = `${GIPHY_SEARCH_ENDPOINT}?api_key=${encodeURIComponent(
        GIPHY_API_KEY,
    )}&q=${encodeURIComponent(query)}&limit=12&rating=pg-13${lang}`;

    try {
        const items = await requestGiphy(url);
        dbg('query', JSON.stringify(query), '->', items.length, 'gif');
        if (items.length > 0) {
            cache[key] = { t: Date.now(), items };
            void saveGiphyCache();
        }
        return items;
    } catch (e) {
        if (hit && hit.items.length > 0) return hit.items;
        throw e;
    }
};

export const fetchGiphySuggestions = async (
    intent: LoveGifIntent,
): Promise<LoveGifThumb[]> => {
    const rule = findRule(intent.topic);
    const fallbackList = rule ? buildFallbackThumbs(rule) : [];
    const alternates = rule ? rule.queries.filter((q) => q !== intent.query) : [];

    let base: LoveGifThumb[] = [];
    try {
        base = await searchQueryCached(intent.query, intent.topic);
        if (base.length < 4 && alternates.length > 0) {
            const extra = await searchQueryCached(alternates[0], intent.topic).catch(
                () => [] as LoveGifThumb[],
            );
            const seen = new Set(base.map((g) => g.id));
            base = [...base, ...extra.filter((g) => !seen.has(g.id))].slice(0, 12);
        }
    } catch {
        base = [];
    }

    return personalizeLoveGifs(intent.topic, base.length > 0 ? base : fallbackList);
};

// --- TÌM GIF THỦ CÔNG (NÚT GIF) ---
export const searchGiphy = async (query: string): Promise<LoveGifThumb[]> => {
    const q = query.trim().slice(0, 50);
    const base = `api_key=${encodeURIComponent(GIPHY_API_KEY)}&limit=24&rating=pg-13`;
    const url = q
        ? `${GIPHY_SEARCH_ENDPOINT}?${base}&q=${encodeURIComponent(q)}`
        : `${GIPHY_TRENDING_ENDPOINT}?${base}`;
    return requestGiphy(url);
};