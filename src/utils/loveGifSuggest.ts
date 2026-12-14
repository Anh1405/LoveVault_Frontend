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
    /** Ưu tiên mèo meme, Mochi Peach Cat, gấu Bubu Dudu & chibi dễ thương. */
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
 * - Cụm nhiều từ luôn được xét TRƯỚC từ đơn và trước luật kéo dài đơn lẻ.
 * - Tiền tố '=' dùng cho từ dễ trùng khi bỏ dấu ('=ỏ'/'o', '=hỏ'/'ho', '=mưa'/'mua', '=cấm'/'cam'...).
 */
const COUPLE_TOPICS: TopicRule[] = [
    // ═══════════════════════════════════════════════════════════════
    // TẦNG 1: CẢM THÁN, LA HÉT, CẤM ĐOÁN, TAN CHẢY, NGƠ NGÁC
    // ═══════════════════════════════════════════════════════════════
    {
        topic: 'aww',
        tier: 'exclamation',
        headline: 'Tan chảy: Ỏoooo cưng xỉu 🥹💕',
        queries: ['mochi peach cat heart', 'cute cat blushing', 'bubu dudu cute love', 'chibi melting heart'],
        triggers: [
            '=ỏ', 'ỏo', 'ỏoo', 'aww', 'awww', 'ui cưng', 'ôi cưng', 'cưng quá', 'cưng xỉu', 'cưng muốn xỉu',
            'cưng điên', 'cưng ghê', 'cưng dợ', 'cưng thế', 'tan chảy', 'rụng tim', 'đốn tim', 'mềm tim',
            'u mê', 'mê chữ ê', 'mê quá', 'mê xỉu', 'mê điên', 'xinh xỉu', 'xinh điên', 'đẹp điên',
            'dễ thương quá', 'dễ thương xỉu', 'đáng yêu quá', 'đáng yêu xỉu', 'ngọt quá', 'sâu răng',
        ],
        fallbackIds: ['MDJ9IbxxvDUQM', 'M90mJvfWfd5mbUuULX'],
    },
    {
        topic: 'huh',
        tier: 'exclamation',
        headline: 'Ngơ ngác: Hỏooo ủa gì dạ 🐱❓',
        queries: ['cat huh meme', 'confused cat cute', 'bubu dudu confused', 'chibi confused question'],
        triggers: [
            '=hỏ', 'hỏo', 'hỏoo', '=hở', 'hởo', '=hả', 'hảa', '=hử', 'hửm', 'ủa', 'ụa', 'ủa alo',
            'ủa gì dạ', 'ủa gì dợ', 'ủa gì zợ', 'ủa gì vậy', 'ủa gì thế', 'ủa là sao', 'ủa sao vậy',
            'gì dạ', 'gì dợ', 'gì zậy', 'gì vậy', 'gì thế', 'gì cơ', 'sao cơ', 'sao dạ', 'sao dợ',
            'thiệt hỏ', 'thật hỏ', 'thiệt hả', 'thật á', 'thật hả', 'thiệt luôn', 'thật luôn',
            'thiệt không', 'thật không', 'cái gì', 'cái gì vậy', 'là sao', 'sao á', 'hả gì',
        ],
        fallbackIds: ['VbnUQpnihPSIgIXuZv'],
    },
    {
        topic: 'rage',
        tier: 'exclamation',
        headline: 'Tức điên: Aaaaaaa mèo quạu 😾🔥',
        queries: ['angry cat screaming', 'mochi peach cat angry', 'bubu dudu angry', 'cute chibi angry'],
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
        fallbackIds: ['VbnUQpnihPSIgIXuZv'],
    },
    {
        topic: 'forbid',
        tier: 'exclamation',
        headline: 'Cấm tuyệt đối: Nooooooo 🐱🚫',
        queries: ['cat saying no meme', 'bubu dudu no', 'mochi peach cat no', 'chibi stop no'],
        triggers: [
            '=cấm', 'cấm nha', 'cấm đó', 'cấm luôn', 'cấm tiệt', 'cấm tuyệt đối', 'nghiêm cấm', 'cấm được',
            'không được', 'hong được', 'khum được', 'ko được', 'k được', 'hông được', 'đâu có được',
            'không nha', 'hong nha', 'khum nha', 'hông nha', 'không cho', 'hong cho', 'khum cho',
            'không bao giờ', 'không đời nào', 'đời nào', 'miễn bàn', 'dẹp đi', 'dẹp luôn', 'dẹp nha',
            'đừng', 'đừng nha', 'đừng mà', 'đừng có', 'đừng làm vậy', 'xin đừng', 'đừng đi', 'đừng mơ',
            'dừng lại', 'dừng ngay', 'ngưng', 'ngưng ngay', 'thôi ngay', 'thôi đi nha', 'thôi đi', 'bỏ ngay',
            'khoan', 'khoan đã', 'khoan dừng lại', 'từ từ đã', 'chờ đã', 'chặn luôn', 'block luôn',
            '=cút', 'cút đi', 'cút ngay', 'biến đi', 'né ra', 'tránh ra', 'xê ra',
            'mơ đi', 'nằm mơ đi', 'còn lâu', 'còn khuya', 'hết cửa', 'red flag',
            'no way', 'hell no', 'oh no', 'say no', 'no no', 'nope', 'nah', 'never', 'stop', 'stop it', 'forbidden',
        ],
        fallbackIds: [],
    },
    {
        topic: 'omg',
        tier: 'exclamation',
        headline: 'Cảm thán: Trời ơi chấn động 🙀',
        queries: ['shocked cat meme', 'mochi peach cat shocked', 'surprised kitten cute', 'chibi shocked anime'],
        triggers: [
            'trời', 'trời ơi', 'trời ạ', 'trời đất', 'trời đất ơi', 'trời ơi đất hỡi', 'trời má', 'trời ơi là trời',
            'ôi trời', 'ôi trời ơi', 'ôi dồi ôi', 'ối giời', 'ối giời ơi', 'giời ơi', 'u là trời',
            'chời', 'chời ơi', 'chời má', 'trùi ui', 'chùi ui', 'má ơi', 'mẹ ơi', 'cha mẹ ơi', 'ba má ơi',
            'á đù', 'uây', 'uầy', 'wao', 'ối dồi ôi', 'ái chà', 'úi giời', 'ôi thôi', '=ồ', 'ồ wow',
            '=sốc', 'sốc ngang', 'sốc quá', 'sốc vãi', 'sốc toàn tập', 'sốc tận óc', 'chấn động', 'bất ngờ',
            'ngã ngửa', 'rớt hàm', 'hết hồn', 'hú hồn', 'giật mình', 'hú vía', 'tá hỏa',
            'dữ chưa', 'dữ vậy', 'dữ thần', 'ghê chưa', 'ghê vậy', 'kinh vậy', 'ảo ma', 'ảo ma canada',
            'ảo thật', 'ảo thật đấy', 'vãi ò', 'vãi nhái',
            'omg', 'oh my god', 'wtf', 'wth', 'what', 'wait what', 'wow', 'excuse me', 'shook',
        ],
        fallbackIds: [],
    },
    {
        topic: 'panic',
        tier: 'exclamation',
        headline: 'Báo động: Ét ô ét cứu tui 😿🚨',
        queries: ['panicking cat meme', 'scared cat crying cute', 'bubu dudu scared', 'chibi panic'],
        triggers: [
            'cứu', 'cứu tui', 'cứu em', 'cứu anh', 'cứu với', 'cứu mạng', 'ét ô ét', 'sos',
            'toang', 'toang rồi', 'toang hẳn', 'toang thật', 'chết rồi', 'chết tui', 'chết em', 'chết anh',
            'chết chắc', 'chết dở', 'chết mẹ', 'chết cha', 'xong phim', 'xong đời', 'tiêu rồi', 'tiêu đời',
            'hết cứu', 'hết thuốc chữa', 'khỏi cứu', 'chạy ngay đi', 'chạy lẹ', 'chạy đi', 'chuồn lẹ',
            'hoảng', 'hoảng loạn', 'sợ quá', 'sợ vãi', 'sợ vl', 'sợ ma', 'sợ xỉu', '=sợ', '=hự',
            'run quá', 'run cầm cập', 'đứng tim', 'đau tim', 'rớt tim', 'cháy nhà', 'khẩn cấp', 'báo động',
            'xu cà na', 'xui quá', 'xui vãi', 'đen quá', 'đen vãi', 'số nhọ', 'nhọ quá', 'panic',
        ],
        fallbackIds: [],
    },
    {
        topic: 'dead',
        tier: 'exclamation',
        headline: 'Phản ứng: Cười muốn xỉu 😹💀',
        queries: ['cat laughing meme', 'cute cat dying laughing', 'bubu dudu laughing', 'chibi laughing'],
        triggers: [
            'vãi', 'vãi chưởng', 'vãi lúa', 'vãi nồi', 'vãi cả', 'vãi l', 'vcl', 'vkl', 'vl', 'vler',
            'xỉu', 'xỉu ngang', 'xỉu dọc', 'xỉu tại chỗ', 'xỉu up xỉu down',
            'cười xỉu', 'cười bò', 'cười ẻ', 'cười ỉa', 'cười sml', 'cười sảng', 'cười nội thương',
            'cười bể bụng', 'cười ná thở', 'ná thở', 'chết cười', 'tắt thở', 'ngừng thở', 'cười ngất',
            'cười không nhặt được mồm', 'mắc cười muốn xỉu', 'hài vãi', 'hài vl', 'hài vcl', 'hài xỉu',
            'hài quá trời', 'hài cốt', 'tấu hài', 'cây hài', 'rạp xiếc', 'chú hề',
            'lmao', 'lmfao', 'rofl', 'dead', 'sml',
        ],
        fallbackIds: [],
    },
    {
        topic: 'poke',
        tier: 'exclamation',
        headline: 'Khều nhẹ: Êeeee đâu rồi 👀🐾',
        queries: ['cat poking cute', 'cute cat peeking', 'mochi peach cat poke', 'bubu dudu poke'],
        triggers: [
            '=ê', 'ê ê', 'ê nha', 'ê nè', 'ê này', 'ê ơi', 'ê bạn', 'ê bé', 'alo', 'alooo',
            'có ai không', 'có nhà không', 'đâu rồi', 'đâu gòi', 'đâu òi', 'trốn đâu rồi',
            'hey', 'heyy', 'chú ý', 'nhìn nè', 'coi nè', 'xem nè',
        ],
        fallbackIds: ['3oriO0OEd9QIDdllqo'],
    },
    {
        topic: 'ew',
        tier: 'exclamation',
        headline: 'Phản ứng: Ẹeeee ớn lạnh 🤢🐱',
        queries: ['disgusted cat meme', 'cat ew meme', 'cringe cat cute', 'chibi disgusted'],
        triggers: [
            '=ẹ', 'ẹ quá', 'ớn', 'ớn lạnh', 'ớn quá', 'ớn vãi', 'gớm', 'gớm quá', 'gớm ghiếc',
            'ghê quá', 'ghê vãi', 'ghê tởm', 'kinh quá', 'kinh vãi', 'kinh dị', 'nổi da gà', 'rùng mình',
            'ew', 'eww', 'yuck', 'gross',
        ],
        fallbackIds: [],
    },

    // ═══════════════════════════════════════════════════════════════
    // TẦNG 2: CẢM XÚC CỐT LÕI & SLANG GENZ (MÈO & CHIBI)
    // ═══════════════════════════════════════════════════════════════
    {
        topic: 'savage',
        tier: 'emotion',
        headline: 'Vibe: Mèo mỏ hỗn & Khịa gắt 😼🔥',
        queries: ['sassy cat meme', 'cat slapping meme', 'smug cat cute', 'chibi sassy'],
        triggers: [
            'khịa', 'cà khịa', 'mỏ hỗn', 'hỗn', 'hỗn nha', '=gắt', 'gắt quá', 'gắt vãi', 'gắt ghê', 'gắt thế',
            '=phũ', 'phũ quá', 'phũ phàng', 'phũ vãi', 'đá xéo', 'xéo sắc', 'căng đét', 'căng cực', 'căng quá',
            'tới công chuyện', 'chiến quá', 'chặt chém', 'láo', 'láo toét', 'bố láo', 'mất dạy',
            'báo thủ', 'báo đời', 'báo quá', 'đồ báo', 'quậy đục nước', 'tác động vật lý', 'đấm nhau',
            'ra chuồng gà', 'kệ xác', 'mặc kệ', 'tùy bạn', 'tùy anh', 'tùy em', 'sao cũng được', 'thích thì chiều',
            'savage', 'roast', 'attitude', 'sassy',
        ],
        fallbackIds: [],
    },
    {
        topic: 'drama',
        tier: 'emotion',
        headline: 'Hóng hớt: Mèo ăn bắp hít drama 🍿🐱',
        queries: ['cat eating popcorn', 'curious cat peeking', 'cute chibi popcorn', 'cat gossip'],
        triggers: [
            'hóng biến', 'hóng drama', 'hóng quá', 'hóng ghê', 'hóng hớt', 'drama', 'có biến', 'biến lớn',
            'hít drama', 'hít hà', 'kể lẹ', 'kể nghe coi', 'kể chi tiết', 'bóc phốt', '=phốt', 'check var',
            'buôn dưa', 'tám chuyện', 'bà tám', 'nhiều chuyện', 'thám tử', 'conan', 'spill the tea', 'gossip',
        ],
        fallbackIds: [],
    },
    {
        topic: 'lie',
        tier: 'emotion',
        headline: 'Phản ứng: Mèo lườm xạo ke 😼🧢',
        queries: ['cat side eye meme', 'suspicious cat squinting', 'cat doubt cute', 'chibi side eye'],
        triggers: [
            '=xạo', 'xạo ke', 'xạo chó', 'xạo quá', 'xạo vãi', 'xạo vừa thôi', 'điêu', 'điêu toa', 'điêu quá',
            'bốc phét', 'chém gió', 'nói phét', 'lươn lẹo', 'con lươn', 'chúa lươn', '=lươn',
            'văn vở', 'văn mẫu', 'lại văn', 'tin được không', 'tin nổi không', 'ai tin', 'có mà tin',
            'bịa chuyện', 'bịa đặt', 'đùa à', 'đùa nhau à', 'giỡn mặt', 'giỡn hả', 'dối trá', 'lừa đảo',
            'scam', 'cap', 'no cap', 'lying', 'liar',
        ],
        fallbackIds: [],
    },
    {
        topic: 'delulu',
        tier: 'emotion',
        headline: 'Tâm trạng: Mèo lú não & Vô tri 🐱🌀',
        queries: ['cat loading brain meme', 'blank stare cat meme', 'dizzy cute cat', 'chibi dizzy confused'],
        triggers: [
            'delulu', 'ảo tưởng', 'tỉnh lại đi', 'tỉnh mộng', 'overthinking', 'suy diễn',
            '=suy', 'suy quá', 'suy ghê', 'suy vãi', 'suy vl', 'đang suy', 'suy ngang', 'suy sụp',
            'rối não', '=lú', 'lú rồi', 'lú quá', 'lú cái đầu', 'lú não', 'lag não', 'bị lag', 'lag quá',
            'mất não', 'rớt não', 'hết não', 'vô tri', 'mất kết nối', 'loading',
            '=đơ', 'đơ người', 'đơ luôn', 'đơ rồi', 'bị đơ', 'ngơ ngác', 'tối cổ', 'bật ngửa',
            'tẩu hỏa nhập ma', 'không hiểu gì luôn', 'khó ở',
        ],
        fallbackIds: [],
    },
    {
        topic: 'hype',
        tier: 'emotion',
        headline: 'Khen tới nóc: Đỉnh của chóp 🤩✨',
        queries: ['happy cat jumping', 'cat sparkle eyes cute', 'bubu dudu excited', 'chibi star eyes'],
        triggers: [
            'đỉnh nóc', 'kịch trần', 'bay phấp phới', 'đỉnh chóp', 'đỉnh của chóp', 'mãi đỉnh', 'đỉnh quá', 'đỉnh vãi',
            '10 điểm', 'mười điểm', '10 điểm không có nhưng', 'keo lì', 'keo lỳ', 'mãi keo', 'keo quá', 'keo đét',
            '=cháy', 'cháy quá', 'cháy phố', 'cháy máy', 'slay', 'quá slay', 'out trình', 'xịn xò', 'xịn đét', 'xịn quá',
            'đổ đứ đừ', 'cực phẩm', 'chân ái', 'cuốn quá', 'cuốn vãi', 'cuốn điên', 'dính quá', 'dính cứng ngắc',
            'đúng gu', 'hợp gu', 'tuyệt đối điện ảnh', 'absolute cinema', 'masterpiece', 'goat',
            'nhất bạn', 'nhất em', 'nhất anh',
        ],
        fallbackIds: [],
    },
    {
        topic: 'manifest',
        tier: 'emotion',
        headline: 'Hệ tâm linh: Mèo xin vía ✨🐾',
        queries: ['praying cat cute', 'cute cat please sparkle', 'chibi praying cute', 'lucky cat cute'],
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
        headline: 'Cảnh báo ví: Mèo cháy túi rồi 💸😿',
        queries: ['broke crying cat', 'sad cat no money', 'chibi empty wallet', 'bubu dudu broke'],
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
        headline: 'Ting ting: Mèo đại gia 🤑🐱',
        queries: ['rich cat money', 'cat money rain', 'cute chibi money', 'bubu dudu money'],
        triggers: [
            'ting ting', 'tinh tinh', 'có lương', 'nhận lương', 'lương về', '=lương', 'tiền lương',
            'được thưởng', 'thưởng tết', 'lì xì', 'trúng số', 'đại gia', 'giàu quá', 'giàu rồi', '=tiền',
        ],
        fallbackIds: [],
    },
    {
        topic: 'hurry',
        tier: 'emotion',
        headline: 'Hối thúc: Nhanh lên gấp lắm ⏳🐾',
        queries: ['impatient cat waiting', 'cat tapping paw waiting', 'bubu dudu waiting', 'chibi hurry'],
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
        headline: 'Tâm trạng: Cười tủm tỉm hihi 🤭🐱',
        queries: ['cute cat giggling', 'mochi peach cat giggle', 'chibi shy giggle', 'happy kitten cute'],
        triggers: [
            'hihi', 'hehe', 'hêhê', 'hí hí', 'hi hi', 'he he', 'hê hê', 'hì hì', 'híp híp',
            'ahihi', 'ahehe', 'cười nhẹ', 'cười mỉm', 'cười tủm', 'tủm tỉm', 'cười hì hì', 'cười hí hí',
        ],
        fallbackIds: [],
    },
    {
        topic: 'laugh',
        tier: 'emotion',
        headline: 'Tâm trạng: Cười lớn haha 😹',
        queries: ['laughing cat meme', 'cute cat laughing', 'bubu dudu laugh', 'chibi laughing'],
        triggers: [
            'haha', 'ha ha', 'há há', 'kaka', 'ka ka', 'kha kha', 'khà khà', 'ahaha',
            'cười', 'cười lớn', 'cười to', 'buồn cười', 'mắc cười', 'mắc cười quá', 'hài', 'hài quá',
            'lol', 'ké ké', 'tếu', 'tếu táo', 'ngộ quá', 'ngộ ghê',
        ],
        fallbackIds: [],
    },
    {
        topic: 'tease',
        tier: 'emotion',
        headline: 'Tâm trạng: Trêu một chút 😝🐱',
        queries: ['cat sticking tongue out', 'teasing cat cute', 'mochi peach cat tease', 'chibi teasing'],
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
        headline: 'Tâm trạng: Thả tim & Yêu thương 💕🐱',
        queries: ['mochi peach cat love', 'bubu dudu love', 'cute cat heart', 'chibi love couple'],
        triggers: [
            'yêu', 'iu', 'iu quá', 'iu dợ', 'iu điên', 'iu xỉu', 'yêu ghê', 'thương', 'thw', 'tim', 'love', 'luv',
            'thích', 'crush', 'mãi iu', 'vợ ơi', 'chồng ơi', 'bé ơi', 'bồ ơi', 'anh ơi', 'em ơi', 'cưng',
            'moa moa', 'saranghae', 'ny', 'iu bé', 'iu nhiều', 'yêu nhiều', 'iu em', 'iu anh',
            'thương lắm', 'thương nhất', 'bé cưng', 'cục cưng', 'bé yêu', 'bé iu', 'em bé', 'baby', 'babe', 'bae',
            'honey', 'người yêu', 'thả tim', 'mãi bên nhau', 'thương thương', 'thả thính', 'dính thính',
            'cơm chó', 'tình bể bình',
        ],
        fallbackIds: ['MDJ9IbxxvDUQM', '26BRv0ThflsHCqDrG', 'l4pTdcifPZLpDjL1e', 'M90mJvfWfd5mbUuULX'],
    },
    {
        topic: 'miss',
        tier: 'emotion',
        headline: 'Tâm trạng: Mèo nhớ nhung 🥺🐾',
        queries: ['miss you cat cute', 'bubu dudu miss you', 'mochi peach cat miss', 'sad cute kitten'],
        triggers: [
            'nhớ', 'nhớ quá', 'nhớ qué', 'nhớ ghê', 'nhớ dữ', 'nhớ ơi là nhớ', 'nhớ muốn xỉu', 'nhớ muốn chết',
            'nhớ điên', 'nhung nhớ', 'mong', 'miss', 'miss u', 'cô đơn', 'về chưa',
            'muốn gặp', 'thèm gặp', 'bao giờ gặp', 'trống vắng', 'quắn quéo', 'tương tư',
        ],
        fallbackIds: ['L95W4wv8nnb9K'],
    },
    {
        topic: 'hug',
        tier: 'emotion',
        headline: 'Tâm trạng: Muốn ôm một cái 🫂🐱',
        queries: ['mochi peach cat hug', 'bubu dudu hug', 'cute cat hug', 'chibi hug couple'],
        triggers: [
            'ôm', 'ôm ôm', 'ôm miếng', 'hug', 'vỗ về', 'an ủi', 'dỗ', 'dỗ đi', 'dỗ em đi', 'dỗ anh đi',
            'mệt quá', 'mệt mỏi', 'mệt xỉu', 'áp lực', 'đuối', 'đuối quá', 'stress',
        ],
        fallbackIds: ['od5H3PmEG5EVq'],
    },
    {
        topic: 'kiss',
        tier: 'emotion',
        headline: 'Tâm trạng: Hôn gió chụt chụt 😘🐱',
        queries: ['mochi peach cat kiss', 'bubu dudu kiss', 'cute cat kiss', 'chibi blow kiss'],
        triggers: ['hôn', 'hun', 'hun miếng', 'chụt', 'chụt chụt', 'kiss', 'moah', 'muah', 'mlem môi', 'thơm cái'],
        fallbackIds: ['MDJ9IbxxvDUQM'],
    },
    {
        topic: 'beg',
        tier: 'emotion',
        headline: 'Tâm trạng: Mèo mắt long lanh làm nũng 🥹🐾',
        queries: ['begging cat cute', 'puppy eyes kitten cute', 'bubu dudu please', 'chibi pleading eyes'],
        triggers: [
            'nũng', 'nũng nịu', 'làm nũng', 'đi mà', 'đi mờ', 'đi nhoa', 'nha nha', 'pls', 'plz', 'please',
            'xin xỏ', 'xin đó', 'cho xin', 'cho em xin', 'cho anh xin', 'cầu xin', 'làm ơn',
            'chiều em', 'chiều anh', 'thương em đi', 'thương anh đi', 'thương tui đi', 'mua cho', 'bao đi', 'khao đi',
        ],
        fallbackIds: ['abZ5exGrse0W4'],
    },
    {
        topic: 'shy',
        tier: 'emotion',
        headline: 'Tâm trạng: Ngại ngùng đỏ mặt 😳🐱',
        queries: ['shy cat blushing', 'mochi peach cat shy', 'bubu dudu shy', 'chibi blushing cute'],
        triggers: [
            'ngại', 'ngại quá', 'xấu hổ', 'đỏ mặt', 'đáng yêu', 'đáng iu', 'dễ thương', 'dễ thưn', 'cute',
            'xinh', 'xinh quá', 'đẹp trai', 'khen', 'simp',
            'thẹn', 'thẹn thùng', 'mắc cỡ', 'tim đập', 'tim loạn nhịp', 'rung rinh', 'rung động', 'xao xuyến',
        ],
        fallbackIds: [],
    },

    // ───────── DỖI / XIN LỖI / GHEN ─────────
    {
        topic: 'pout',
        tier: 'emotion',
        headline: 'Tâm trạng: Mèo dỗi rồi nha 😤🐾',
        queries: ['pouting cat cute', 'bubu dudu pout', 'mochi peach cat pout', 'chibi sulking'],
        triggers: [
            'dỗi', 'dỗi rồi', 'dỗi ngang', 'dỗi nhẹ', 'dỗi nha', 'giận', 'giận rồi', 'ghét', 'ghéc', 'ghét ghê',
            'ghét ghê á', 'ghét dễ sợ', 'đồ đáng ghét', 'đồ tồi', 'đồ xấu xa',
            'hong thèm', 'hông thèm', 'không thèm', 'khum thèm', 'k thèm', 'ko thèm', 'ứ thèm',
            'hong chịu', 'hông chịu', 'không chịu', 'ứ chịu', 'bo xì', 'nghỉ chơi', 'cạch mặt', 'từ mặt',
            'xí', 'hứ', 'hứ hứ', 'hừ', 'kệ anh', 'kệ em', 'kệ tui', 'kệ đi',
            '=bơ', 'bơ luôn', 'seen không rep', 'rep chậm', 'ơ kìa', 'kỳ cục', 'kì cục', 'quá đáng',
            'quạu', 'quạo', 'cọc', 'hờn', 'hờn dỗi', 'cáu', 'bực', 'bực mình', 'khó chịu',
        ],
        fallbackIds: ['VbnUQpnihPSIgIXuZv'],
    },
    {
        topic: 'jealous',
        tier: 'emotion',
        headline: 'Tâm trạng: Mèo ghen lườm nguýt 😒🐱',
        queries: ['jealous cat cute', 'glaring angry cat', 'bubu dudu jealous', 'chibi jealous'],
        triggers: [
            'ghen', 'ghen tuông', 'ghen rồi', 'ghen ghê', 'ghen tị', 'ai vậy', 'ai dạ', 'ai đấy',
            'đi với ai', 'nhắn với ai', 'với ai', 'con nào', 'thằng nào',
        ],
        fallbackIds: [],
    },
    {
        topic: 'sorry',
        tier: 'emotion',
        headline: 'Tâm trạng: Mèo xin lỗi năn nỉ 🙏🐱',
        queries: ['sorry cat cute', 'bubu dudu sorry', 'mochi peach cat sorry', 'chibi sorry bow'],
        triggers: [
            'xin lỗi', 'xin lũi', 'xin nhỗi', 'sorry', 'sr', 'sory', 'năn nỉ', 'năn nỉ mà', 'tha lỗi', 'tha thứ',
            'đừng giận', 'đừng dỗi', 'hết giận chưa', 'hết dỗi chưa', 'biết lỗi', 'biết lũi',
            'em sai rồi', 'anh sai rồi', 'tui sai', 'em xin lỗi', 'anh xin lỗi', 'mình xin lỗi',
            'lỗi của em', 'lỗi của anh', 'chừa rồi',
        ],
        fallbackIds: ['abZ5exGrse0W4'],
    },

    // ───────── BUỒN / THỞ DÀI / CẠN LỜI / QUÊ ─────────
    {
        topic: 'cry',
        tier: 'emotion',
        headline: 'Tâm trạng: Mèo khóc nhè tủi thân 😭🐱',
        queries: ['crying cat meme', 'sad crying kitten', 'bubu dudu crying', 'mochi peach cat crying'],
        triggers: [
            'khóc', 'khóc ròng', 'khóc lóc', 'khóc thét', 'khóc mất', 'muốn khóc', 'oa oa',
            'huhu', 'hu hu', 'hic', 'hix', 'hức', 'hức hức', 'buồn', 'bùn', 'bùn quá', 'bùn thiu',
            'buồn quá', 'buồn ghê', 'buồn hiu', 'tủi', 'tủi thân', 'oan', 'oan ức', 'bất công',
            'đau lòng', 'tan vỡ', 'rớt nước mắt', 'sad', 'tổn thương', 'chạnh lòng', 'nghẹn', 'rưng rưng',
        ],
        fallbackIds: ['L95W4wv8nnb9K'],
    },
    {
        topic: 'sigh',
        tier: 'emotion',
        headline: 'Tâm trạng: Mèo hết pin thở dài 😮‍💨🐱',
        queries: ['tired cat sigh', 'melting cat tired', 'bubu dudu tired', 'mochi peach cat lazy'],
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
        headline: 'Phản ứng: Mèo cạn lời thật sự 😑🐱',
        queries: ['staring cat meme', 'unimpressed cat meme', 'cat facepalm', 'chibi speechless'],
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
        headline: 'Tâm trạng: Mèo quê xệ muốn độn thổ 😅🐱',
        queries: ['awkward cat meme', 'hiding cat embarrassed', 'chibi embarrassed hiding', 'bubu dudu awkward'],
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
        headline: 'Tâm trạng: Mèo nghi nghi nha 🤨🐱',
        queries: ['suspicious cat meme', 'cat squinting side eye', 'chibi suspicious', 'bubu dudu suspicious'],
        triggers: [
            'hmm', 'hừm', 'sus', 'khả nghi', 'nghi quá', 'nghi lắm', 'nghi nghi',
            'sai sai', 'có gì đó sai sai', 'thấy sai sai', 'có mùi', 'lạ lắm', 'lạ à nha', 'chắc chưa',
        ],
        fallbackIds: [],
    },
    {
        topic: 'excited',
        tier: 'emotion',
        headline: 'Tâm trạng: Mèo quẩy phấn khích 🎉🐱',
        queries: ['happy cat dance', 'excited cat jumping', 'bubu dudu happy dance', 'chibi happy jump'],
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
        headline: 'Cổ vũ: Mèo okela uy tín 👍🐱',
        queries: ['thumbs up cat meme', 'cat nodding ok', 'mochi peach cat ok', 'chibi thumbs up'],
        triggers: [
            'cố lên', 'cố lênn', 'cảm ơn', 'cám ơn', 'camon', 'thank', 'thanks', 'tks', 'tks nha',
            'ok', 'oke', 'oki', 'okie', 'okela', 'oce', 'ô kê', 'ô kê la', 'oke luôn', 'ok luôn', 'okay',
            'được', 'tuyệt', 'giỏi', 'giỏi quá', 'giỏi ghê', 'chúc mừng', 'uy tín', 'đỉnh', 'chốt', 'chốt kèo',
            'ổn áp', 'chuẩn', 'chuẩn rồi', 'chuẩn luôn', 'chuẩn cmnr', 'đúng rồi', 'đúng á', 'đúng luôn',
            'bá đạo', 'yes', 'respect', 'chắc chắn', 'tất nhiên', 'duyệt', 'quá ổn',
        ],
        fallbackIds: [],
    },
    {
        topic: 'flex',
        tier: 'emotion',
        headline: 'Tâm trạng: Mèo đeo kính cực ngầu 😎🐱',
        queries: ['cool cat sunglasses', 'smug cat meme', 'chibi cool sunglasses', 'bubu dudu cool'],
        triggers: [
            'khoe', 'flex', 'tự hào', 'đỉnh chưa', '=chất', 'ngầu', 'ngầu quá', 'ngầu đét', 'cool', 'bảnh',
            'lên level', 'pro', 'pro quá', 'đỉnh cao', 'vip', 'trùm', 'bá chủ', 'tầm này',
        ],
        fallbackIds: [],
    },

    // ═══════════════════════════════════════════════════════════════
    // TẦNG 3: ĐỜI THƯỜNG, THỜI TIẾT & HOẠT ĐỘNG (MÈO & CHIBI)
    // ═══════════════════════════════════════════════════════════════
    {
        topic: 'busy',
        tier: 'activity',
        headline: 'Tâm trạng: Mèo gõ máy tối mặt 💻🐱',
        queries: ['cat typing fast', 'working cat meme', 'bubu dudu working', 'chibi busy typing'],
        triggers: [
            'bận quá', 'bận lắm', 'bận rộn', 'đang bận', 'đang họp', 'họp hành', 'tăng ca', 'deadline',
            'dí deadline', 'ngập deadline', 'ngập việc', 'nhiều việc quá', 'bù đầu', 'đi làm', 'làm việc',
        ],
        fallbackIds: [],
    },
    {
        topic: 'omw',
        tier: 'activity',
        headline: 'Lời nhắn: Mèo đang phóng tới liền 🏃🐱',
        queries: ['running cat cute', 'cat hurrying running', 'bubu dudu running', 'chibi running'],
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
        headline: 'Lời chúc: Ngủ ngon nhé 🌙🐱',
        queries: ['sleepy cat cute', 'good night cat', 'bubu dudu sleep', 'mochi peach cat sleep'],
        triggers: [
            'ngủ', 'ngủ ngon', 'ngủ ngoan', 'buồn ngủ', 'bùn ngủ', 'đi ngủ', 'khò', 'khò khò', 'good night',
            'g9', 'oáp', 'mơ đẹp', 'ngủ nhé', 'ngủ đi', 'ngủ sớm', 'ngủ thôi', 'zzz',
        ],
        fallbackIds: ['mguPrVJAnEHIY'],
    },
    {
        topic: 'morning',
        tier: 'activity',
        headline: 'Lời chào: Buổi sáng tốt lành ☀️🐱',
        queries: ['good morning cat', 'cute kitten morning', 'bubu dudu morning', 'chibi good morning'],
        triggers: [
            'chào', 'chào buổi sáng', 'buổi sáng', 'good morning', 'hello', 'hi', 'hí lô', 'hế lô',
            'hí anh', 'hí em', 'dậy chưa', 'thức dậy', 'dậy đi', 'sáng rồi', 'trời đẹp',
        ],
        fallbackIds: ['3oriO0OEd9QIDdllqo'],
    },
    {
        topic: 'food',
        tier: 'activity',
        headline: 'Chủ đề: Mèo đói bụng & Ăn uống 🍜🐱',
        queries: ['hungry cat meme', 'cute cat eating', 'bubu dudu eating', 'mochi peach cat eating'],
        triggers: [
            'đói', 'đói quá', 'đói xỉu', 'đói bụng', 'ăn no', 'no quá', 'no bụng', 'no căng', 'no rồi', 'no nê',
            'ăn gì', 'ăn cơm', 'ăn hong', 'ăn chưa', 'ăn cơm chưa', 'ăn vặt', 'măm', 'măm măm', 'mlem',
            'trà sữa', 'uống', 'thèm', 'ngon', 'ngon điên', 'ngon xỉu', 'bún', 'phở', 'gà rán',
            'đi ăn', 'lẩu', 'bánh tráng', 'bánh mì', 'cơm tấm', 'trà đào', 'cà phê', 'cafe', 'matcha',
            'pizza', 'chè', 'kem', 'nhậu',
        ],
        fallbackIds: ['12uXi1GXBibALC', 'mlvseq9yvZhba'],
    },
    {
        topic: 'date',
        tier: 'activity',
        headline: 'Chủ đề: Hẹn hò & Đi chơi ✨🐱',
        queries: ['bubu dudu date', 'mochi peach cat couple', 'cute cat couple', 'chibi date couple'],
        triggers: [
            'đi chơi', 'đi chơi hong', 'hẹn hò', 'hẹn hông', 'xem phim', 'đi xem phim', 'đi dạo', 'qua đón',
            'đón em', 'đón anh', 'gặp nhau', 'cuối tuần', 'đi biển', 'đi du lịch', 'đi đà lạt', 'chở em',
            'chở anh', 'rủ đi', 'đi kèo', 'lên kèo',
        ],
        fallbackIds: ['26BRv0ThflsHCqDrG', 'l4pTdcifPZLpDjL1e'],
    },
    {
        topic: 'bye',
        tier: 'activity',
        headline: 'Lời chào: Bai bai 👋🐱',
        queries: ['cat waving bye', 'bye bye cute cat', 'bubu dudu bye', 'chibi bye wave'],
        triggers: [
            'bye', 'bai', 'bai bai', 'bái bai', 'tạm biệt', 'pp', 'đi đây', 'gặp sau', 'off đây', 'off nha',
            'out đây', 'về đây', 'về nha', 'về thôi',
        ],
        fallbackIds: [],
    },
    {
        topic: 'study',
        tier: 'activity',
        headline: 'Chủ đề: Mèo cày bài cố lên 📚🐱',
        queries: ['studying cat cute', 'cat homework tired', 'chibi studying', 'bubu dudu study'],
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
        headline: 'Chủ đề: Mèo cày game 🎮🐱',
        queries: ['gaming cat meme', 'cat playing game', 'chibi gaming', 'bubu dudu gaming'],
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
        headline: 'Chủ đề: Mèo tập thể dục 💪🐱',
        queries: ['workout cat cute', 'gym cat meme', 'bubu dudu workout', 'chibi exercise'],
        triggers: [
            'tập gym', 'gym', 'đi gym', 'tập thể dục', 'chạy bộ', 'đi bộ', 'yoga', 'tập luyện', 'đá bóng',
            'đá banh', 'đi bơi', 'cầu lông', 'pickleball', 'tập tạ',
        ],
        fallbackIds: [],
    },
    {
        topic: 'shower',
        tier: 'activity',
        headline: 'Chủ đề: Đi tắm thơm tho 🛁🐱',
        queries: ['bath time cat cute', 'shower duck cute', 'bubu dudu bath', 'chibi bath'],
        triggers: ['đi tắm', 'đang tắm', 'tắm rửa', 'gội đầu', 'tắm xong', '=tắm'],
        fallbackIds: [],
    },
    {
        topic: 'cook',
        tier: 'activity',
        headline: 'Chủ đề: Mèo vào bếp 🍳🐱',
        queries: ['cooking cat cute', 'chef cat meme', 'bubu dudu cooking', 'chibi cooking'],
        triggers: [
            'nấu ăn', 'nấu cơm', 'vào bếp', 'làm bánh', 'nướng bánh', 'nấu mì', 'nấu bữa', '=nấu', 'nấu nướng',
            'rửa chén', 'rửa bát',
        ],
        fallbackIds: [],
    },
    {
        topic: 'rain',
        tier: 'activity',
        headline: 'Thời tiết: Trời mưa rồi ☔🐱',
        queries: ['rainy day cat cute', 'cat umbrella rain', 'chibi rain cozy', 'bubu dudu rain'],
        triggers: [
            '=mưa', 'trời mưa', 'mưa rồi', 'mưa to', 'mưa quá', 'đang mưa', 'dầm mưa', 'đội mưa', 'mưa lớn',
            'mưa gió', '=bão', '=ướt',
        ],
        fallbackIds: [],
    },
    {
        topic: 'hot',
        tier: 'activity',
        headline: 'Thời tiết: Nóng chảy mỡ 🥵🐱',
        queries: ['hot cat melting', 'sweating cat cute', 'bubu dudu hot', 'chibi hot fan'],
        triggers: [
            'nóng quá', 'nắng nóng', 'nóng chảy mỡ', 'nóng muốn xỉu', 'nắng quá', 'oi bức', 'nóng nực', '=nóng',
            'nóng ghê', 'nóng dữ', 'trời nóng', 'trời nắng',
        ],
        fallbackIds: [],
    },
    {
        topic: 'cold',
        tier: 'activity',
        headline: 'Thời tiết: Lạnh run cầm cập 🥶🐱',
        queries: ['cold cat blanket', 'freezing cat cute', 'bubu dudu cold', 'chibi cold shivering'],
        triggers: [
            'lạnh quá', 'lạnh run', 'trời lạnh', 'rét run', 'lạnh cóng', 'lạnh ghê', '=lạnh', '=rét', 'lạnh dữ',
            'gió mùa',
        ],
        fallbackIds: [],
    },
    {
        topic: 'birthday',
        tier: 'activity',
        headline: 'Chủ đề: Sinh nhật vui vẻ 🎂🐱',
        queries: ['happy birthday cat', 'birthday cat cake', 'bubu dudu birthday', 'chibi birthday'],
        triggers: [
            'sinh nhật', '=sn', 'happy birthday', 'hpbd', 'chúc mừng sinh nhật', 'tiệc sinh nhật', 'bánh kem',
            'thổi nến', 'tuổi mới',
        ],
        fallbackIds: [],
    },
    {
        topic: 'gift',
        tier: 'activity',
        headline: 'Chủ đề: Quà tặng bất ngờ 🎁🐱',
        queries: ['cat gift box cute', 'bubu dudu gift', 'chibi gift surprise', 'kitten present'],
        triggers: [
            '=quà', 'tặng quà', 'quà tặng', 'món quà', 'bó hoa', 'tặng hoa', 'surprise', 'mua quà', 'quà gì', 'hộp quà',
        ],
        fallbackIds: [],
    },
    {
        topic: 'shopping',
        tier: 'activity',
        headline: 'Chủ đề: Chốt đơn thôi 🛍️🐱',
        queries: ['shopping cat cute', 'bubu dudu shopping', 'chibi shopping bags', 'cat money shopping'],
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
        headline: 'Chủ đề: Cày phim ăn bắp 🍿🐱',
        queries: ['cat watching movie', 'bubu dudu movie', 'chibi movie popcorn', 'cute cat popcorn'],
        triggers: [
            'netflix', 'phim', 'cày phim', 'xem netflix', 'phim hay', 'rạp phim', 'đi rạp', 'coi phim', 'phim ma',
            'phim hàn',
        ],
        fallbackIds: [],
    },
    {
        topic: 'music',
        tier: 'activity',
        headline: 'Chủ đề: Mèo đeo tai nghe quẩy nhạc 🎧🐱',
        queries: ['vibing cat headphones', 'cat listening music', 'bubu dudu music', 'chibi headphones dance'],
        triggers: [
            'nghe nhạc', '=nhạc', 'bài hát', '=hát', 'karaoke', 'đi karaoke', 'tai nghe', 'playlist', 'spotify',
            '=nhảy', 'nhạc buồn', 'nhạc chill', 'hát hò',
        ],
        fallbackIds: [],
    },
    {
        topic: 'traffic',
        tier: 'activity',
        headline: 'Chủ đề: Mèo kẹt xe muốn khóc 🛵🐱',
        queries: ['driving cat meme', 'cat driving car', 'bubu dudu driving', 'chibi driving'],
        triggers: [
            'kẹt xe', 'tắc đường', 'tắc xe', 'ùn tắc', 'lái xe', 'chạy xe', 'xe hư', 'hết xăng', 'thủng lốp',
            'đi xe', 'tắc nghẽn', '=kẹt', 'xe buýt', 'đi xe buýt', 'trễ xe',
        ],
        fallbackIds: [],
    },
    {
        topic: 'late',
        tier: 'activity',
        headline: 'Báo động: Trễ rồi chạy lẹ! ⏰🐱',
        queries: ['cat running late', 'panic running cat', 'chibi running late', 'bubu dudu hurry'],
        triggers: [
            '=trễ', 'trễ rồi', '=muộn rồi', 'muộn giờ', 'trễ giờ', 'trễ học', 'trễ làm', 'đi trễ', 'dậy trễ',
            'ngủ quên', 'lỡ giờ', '=muộn',
        ],
        fallbackIds: [],
    },
    {
        topic: 'pets',
        tier: 'activity',
        headline: 'Chủ đề: Boss mèo & Bé cún 🐾',
        queries: ['cute cat meme', 'funny kitten cute', 'cute puppy dog'],
        triggers: [
            'mèo', 'con mèo', 'boss', 'cún', '=chó', 'con chó', 'cún con', 'mèo con', 'thú cưng', 'pet', 'chó con',
            'hamster',
        ],
        fallbackIds: ['mlvseq9yvZhba', '3oriO0OEd9QIDdllqo'],
    },
    {
        topic: 'sick',
        tier: 'activity',
        headline: 'Tâm trạng: Mèo ốm cần được chăm 🤒🐱',
        queries: ['sick cat blanket', 'bubu dudu sick', 'get well soon cat', 'chibi sick bed'],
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
        headline: 'Tâm trạng: Mèo nằm nhà chill 🛋️🐱',
        queries: ['chilling cat cute', 'lazy cat relax', 'mochi peach cat relax', 'bubu dudu chill'],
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
        headline: 'Tâm trạng: Mèo đang suy nghĩ... 🤔🐱',
        queries: ['thinking cat meme', 'cat wondering cute', 'chibi thinking', 'bubu dudu thinking'],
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
        headline: 'Hỏi thăm: Đang làm gì đó? 👀🐱',
        queries: ['curious cat peeking', 'cute kitten curious', 'bubu dudu curious', 'chibi peeking'],
        triggers: [
            'đang làm gì', 'làm gì đó', 'làm gì vậy', 'làm gì dợ', 'làm gì đấy', 'đang đâu', 'ở đâu', 'đi đâu',
            'đang ở đâu', 'sao rồi', 'khỏe không', 'khoẻ không', 'thế nào rồi', 'dạo này sao', 'dạo này thế nào',
            'có nhớ không', 'có rảnh không', 'rảnh không', 'online chưa', 'sao vậy', 'sao thế',
            'có chuyện gì', 'chuyện gì', 'kể nghe', 'kể đi', 'kể em nghe', 'kể anh nghe',
        ],
        fallbackIds: [],
    },
];

const stripMarks = (text: string): string =>
    text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

// Gộp ký tự lặp giống hệt: "haizzzzz" -> "haiz", "trờiiii" -> "trời"
const squash = (word: string): string => word.replace(/(.)\1+/g, '$1');

// Gom thêm kiểu kéo dài Telex/VNI tiếng Việt:
// "ỏoooooooooo" -> "ỏ", "hỏooo" -> "hỏ", "nhớoooo" -> "nhớ", "mêeeee" -> "mê", "êeeee" -> "ê"
// (Giữ nguyên các vần ghép thật như "cứu", "ủa", "bảo" vì không gom ư+u hay nguyên âm khác gốc)
const squashVi = (word: string): string =>
    squash(word)
        .replace(/([àáảãạăằắẳẵặâầấẩẫậ])[aăâ]+/g, '$1')
        .replace(/([èéẻẽẹêềếểễệ])[eê]+/g, '$1')
        .replace(/([ìíỉĩị])i+/g, '$1')
        .replace(/([òóỏõọôồốổỗộơờớởỡợ])[oôơ]+/g, '$1')
        .replace(/([ùúủũụ])u+/g, '$1')
        .replace(/([ưừứửữự])ư+/g, '$1')
        .replace(/([ỳýỷỹỵ])y+/g, '$1');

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

// --- PHÂN TÍCH TỪ CẢM THÁN KÉO DÀI KIỂU GENZ ---
const GIGGLE_UNIT = '(?:hi|hì|hí|he|hê|hề|hé|hế)';
const LAUGH_UNIT = '(?:ha|há|hà|kha|khà|ka|kà)';
const GIGGLE_RE = new RegExp(`^a?(${GIGGLE_UNIT}{2,})h?$`);
const LAUGH_RE = new RegExp(`^a?(${LAUGH_UNIT}{2,})h?$`);
const LAUGH_UNIT_G = new RegExp(LAUGH_UNIT, 'g');
const KEK_RE = /^k{2,}$/;
const HU_CRY_RE = /^(?:hu){2,}u*$/;

const STRETCHY_RULES: [RegExp, string, number][] = [
    // ỏoooooooooo / ỏo / awwww / cưngggg / mêeee / xinhhh -> Tan chảy (aww)
    [/^(?:ỏ[oỏ]+|aw{2,}w*|a+w{2,}|cư+n+g{2,}|mê+[eê]+|xi+n+h{2,}|đẹ+p{2,}|i+u{2,}|yê+u{2,}|thươ+n+g{2,})$/, 'aww', 13],

    // hỏooo / hỏo / ủaaaa / ụaaaa / hảaaa / hởooo / hửmmm / saoooo / zạaaa -> Ngơ ngác dễ thương (huh)
    [/^(?:hỏ[oỏ]+|hở[oơở]+|hả[aả]+|ủ+a{2,}|u+a{2,}|ụ+a{2,}|hử+[uưm]{2,}|hử+m+|sa+o{2,}|zạ[aạ]+|dạ[aạ]+)$/, 'huh', 13],

    // Aaaaaaa / Áaaaaa / Grrrrr / Arghhh / Cayyyy / Tứccc / Cọccc -> Tức giận (rage)
    [/^(?:a{3,}|[aá]{2,}a+|á{2,})h*$/, 'rage', 13],
    [/^(?:ar+g+h*|ug+h+|gr{2,}ừ*|grừ{2,}|tứ+c{2,}|tứ{2,}c|ca+y{2,}|cọ+c{2,}|quạ+[uo]{2,}|điê+n{2,}|ứ+c{2,})$/, 'rage', 12],

    // Nooooooo / Nôoooo / Khôngggg / Khummmm / Đừngggg / Cấmmmm / Stoooop / Khoannnn -> Cấm (forbid)
    [/^(?:no{2,}|nô[oô]+|no+p+e{2,}|khô+n+g{2,}|khô{2,}ng|khon+g{2,}|khu+m{2,}|hô+n+g{2,}|ho+n+g{2,}|đừ+n+g{2,}|đừ{2,}ng|cấ+m{2,}|sto{2,}p+|dừ+n+g{2,}|khoa{2,}n+|khoan{2,}|thô+i{2,}|cú+t{2,}|né[eé]+)$/, 'forbid', 13],

    // Trờiiiii / Chờiiii / Ốiiii / Ôiiii / Uâyyyy / Waooo / Ghêeee / Đùuuu -> Sốc cảm thán (omg)
    [/^(?:trờ+i{2,}|tro+i{2,}|chờ+i{2,}|giờ+i{2,}|ố+i{2,}|ô+i{2,}|ồ[oồ]+|á+i{2,}|ú+i{2,}|uâ+y{2,}|uầ+y{2,}|wa+o{2,}|wo+w{2,}|w+o{2,}w+|o+m+g{2,}|wt+f+|ghê+[eê]+|đù[uù]+|dữ[uưữ]+)$/, 'omg', 12],

    // Cứuuuu / Chạyyyy / Toangggg / Chếtttt / Sợooo / Hựuuu -> Hoảng loạn (panic)
    [/^(?:cứ+u{2,}|cu+u{2,}|chạ+y{2,}|toan+g{2,}|chế+t{2,}|sợ[oơợ]+|hự[uưự]+)$/, 'panic', 12],

    // Êeeee / Ơiiii / Aloooo / Heyyyy / Híiii -> Khều gọi chú ý (poke)
    [/^(?:ê[eê]+|ê+y+|ơ+i{2,}|alo{2,}|he+y{2,}|hí[ií]+|chà+o{2,})$/, 'poke', 11],

    // Ẹeeee / Ớnnnn / Gớmmmm / Ewwww / Kinhhh -> Ớn lạnh (ew)
    [/^(?:ẹ[eẹ]+|ớ+n{2,}|gớ+m{2,}|ew{2,}|e+w{2,}|ki+n+h{2,}|xà+m{2,})$/, 'ew', 11],

    // Xỉuuuu / Vãiiii -> Cười xỉu (dead)
    [/^(?:xỉ+u{2,}|xi+u{2,}|vã+i{2,})$/, 'dead', 11],

    // Hứuuu / Hứưưư / Hừuuu / Xíiii / Dỗiiii / Kìaaa / Kệeee -> Dỗi (pout)
    [/^(?:hứ[uưứ]+|hư{2,}|hừ[uưừ]+|xí[ií]+|dỗ+i{2,}|giậ+n{2,}|ghé+t{2,}|kì+a{2,}|kệ[eêệ]+)$/, 'pout', 10],

    // Khóc lóc kéo dài
    [/^(?:hi+c{2,}|hi+x{2,}|hứ+c{2,}|oa{2,}|buồ+n{2,}|bù+n{2,}|khó+c{2,}|tủ+i{2,})$/, 'cry', 10],

    // Thở dài / Chán / Mệt kéo dài
    [/^(?:ha+i+z{2,}|ha+z{2,}|hầ+y{2,}|mệ+t{2,}|chá+n{2,}|oả+i{2,}|lườ+i{2,}|ngá+n{2,})$/, 'sigh', 9],

    // Lú / Đơ / Suy kéo dài
    [/^(?:lú[uú]+|đơ[oơ]+|la+g{2,}|su+y{2,})$/, 'delulu', 9],

    // Làm nũng / Nhớ / Phấn khích / Ngủ / Nghi ngờ / Quê / Đói / Okela
    [/^(?:nha{2,}|nhoa{2,}|đi[ií]+|plz{2,}|pls{2,}|plea+se+|xi+n{2,})$/, 'beg', 9],
    [/^(?:nhớ[oơớ]+|nho{2,})$/, 'miss', 9],
    [/^(?:ya+y{2,}|yea+h{2,}|hú[uú]+|wo{2,}h*|đã[aã]+|vu+i{2,}|sướ+n+g{2,})$/, 'excited', 9],
    [/^(?:z{3,}|khò[oò]+|ngủ[uủ]+|oá+p{2,})$/, 'sleep', 9],
    [/^(?:h+m{2,}|hừ+m{2,})$/, 'sus', 9],
    [/^(?:quê[eê]+|sượ+n+g{2,})$/, 'awkward', 9],
    [/^(?:đó+i{2,}|thè+m{2,}|ngo+n{2,}|mle+m{2,})$/, 'food', 9],
    [/^(?:ok+e{2,}|okela{2,}|đỉ+n+h{2,}|xị+n{2,}|keo{2,}|sla+y{2,})$/, 'hype', 9],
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

// Mặt cười và emoji
const EMOTICONS: [RegExp, string, number][] = [
    [/[:=]\){4,}|🤣|💀|☠/, 'dead', 8],
    [/[:=]\){2,3}(?!\))|:D|=D|😂|😆|😹/, 'laugh', 6],
    [/[:=]\)(?!\))|\^[_.\-]?\^|😊|☺|🤭|😁|😄/, 'giggle', 5],
    [/😝|😜|😛|😏/, 'tease', 5],
    [/🤬|💢|😾/, 'rage', 9],
    [/🚫|🙅|⛔|🛑/, 'forbid', 9],
    [/🤢|🤮/, 'ew', 8],
    [/😭/, 'cry', 3], // GenZ hay dùng 😭 để cười, để điểm thấp cho chữ quyết định
    [/[:=]\(+|😢|🥲|😿/, 'cry', 6],
    [/<3|🥰|😍|❤|💕|💖|💗|💓|💞|😻/, 'love', 6],
    [/😘|😚|😙|💋|😽/, 'kiss', 6],
    [/🥹/, 'aww', 5],
    [/🥺/, 'miss', 5],
    [/😤|😠|😡/, 'pout', 6],
    [/🙄|😑|😐|🤦/, 'speechless', 6],
    [/😴|🥱|💤/, 'sleep', 6],
    [/😳/, 'shy', 5],
    [/😱|🤯|😲|🙀/, 'omg', 7],
    [/🚨|🆘/, 'panic', 8],
    [/🤨|🧐|👀/, 'sus', 6],
    [/🍿/, 'drama', 6],
    [/🧢/, 'lie', 6],
    [/💅|😼/, 'savage', 6],
    [/🎉|🥳|🙌/, 'excited', 5],
    [/👍|👏|🔥|💯/, 'cheer', 5],
    [/🫂|🤗/, 'hug', 5],
    [/😮‍💨|😩|😫|🫠/, 'sigh', 6],
    [/💸/, 'broke', 6],
    [/🤑/, 'rich', 6],
    [/🙏|✨/, 'manifest', 4],
];

const isShouting = (rawText: string): boolean => {
    const letters = rawText.replace(/[^a-zA-Z\u00c0-\u1ef9]/g, '');
    if (letters.length < 3) return false;
    const upper = letters.replace(/[^A-Z\u00c0-\u00de\u0102\u0110\u0128\u0168\u01a0\u01af\u1ea0-\u1ef8]/g, '');
    return upper.length / letters.length >= 0.75;
};

const compilePhrase = (raw: string) => {
    const strict = raw.startsWith('=');
    return { strict, words: splitWords(strict ? raw.slice(1) : raw).map(squashVi) };
};

const ALL_TRIGGERS = COUPLE_TOPICS.flatMap((rule) =>
    rule.triggers.map((trigger) => ({ rule, ...compilePhrase(trigger) })),
).sort((a, b) => b.words.length - a.words.length);

// Tách cụm nhiều từ ra để luôn ưu tiên trước từ kéo dài đơn lẻ
const MULTI_WORD_TRIGGERS = ALL_TRIGGERS.filter((t) => t.words.length > 1);
const SINGLE_WORD_TRIGGERS = ALL_TRIGGERS.filter((t) => t.words.length === 1);

const sameWord = (typed: string, trigger: string, strict = false): boolean =>
    typed === trigger ||
    (!strict && typed === stripMarks(typed) && squashVi(typed) === squashVi(stripMarks(trigger)));

// --- TỪ ĐIỂN VIỆT -> ANH cho câu lạ (gắn thêm vibe mèo / chibi) ---
const VI_EN: [string, string][] = [
    ['đi làm', 'going to work'], ['tan làm', 'off work happy'], ['về nhà', 'going home'],
    ['về tới nhà', 'home sweet home'], ['tới nhà', 'arrived home'], ['về quê', 'road trip'],
    ['đi chợ', 'grocery shopping'], ['dọn nhà', 'cleaning house'], ['dọn dẹp', 'cleaning'],
    ['giặt đồ', 'doing laundry'], ['ngủ nướng', 'sleeping in'], ['thức khuya', 'staying up late'],
    ['dậy sớm', 'waking up early'], ['hôm nay', 'today'], ['ngày mai', 'tomorrow'], ['tối nay', 'tonight'],
    ['căng thẳng', 'stressed'], ['lo lắng', 'worried anxious'], ['hồi hộp', 'nervous excited'],
    ['tự tin', 'confident'], ['bạn thân', 'best friends'], ['gia đình', 'family'],
    ['hy vọng', 'hope'], ['mong là', 'hope'], ['hứa', 'promise'], ['đồng ý', 'agree yes'],
    ['từ chối', 'no way'], ['đang chờ', 'waiting'], ['đang đợi', 'waiting'], ['từ từ', 'slow down chill'],
    ['cẩn thận', 'be careful'], ['bình tĩnh', 'calm down'], ['im lặng', 'quiet'], ['im đi', 'shush quiet'],
    ['thôi nào', 'come on'], ['tuyệt vời', 'awesome'], ['hoàn hảo', 'perfect'], ['tệ quá', 'sad terrible'],
    ['xong rồi', 'done finished'], ['làm xong', 'done finished'], ['=xong', 'done finished'],
    ['hoàn thành', 'completed'], ['thành công', 'success'], ['thất bại', 'fail'], ['=trượt', 'fail'],
    ['rớt môn', 'failed exam'], ['bắt đầu', 'lets start'], ['chuẩn bị', 'getting ready'],
    ['trang điểm', 'makeup'], ['thay đồ', 'changing clothes'], ['uống nước', 'drinking water'],
    ['đi công viên', 'park walk'],
];

const EN_TERMS = VI_EN.map(([vi, en]) => ({ ...compilePhrase(vi), en })).sort(
    (a, b) => b.words.length - a.words.length,
);

const translateToEnglish = (words: string[]): string[] => {
    const out: string[] = [];
    for (let i = 0; i < words.length; ) {
        const hit = EN_TERMS.find((t) =>
            t.words.every((w, k) => i + k < words.length && sameWord(squashVi(words[i + k]), w, t.strict)),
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

// Từ đệm: câu chỉ gồm từ đệm mới bám theo ngữ cảnh tin nhắn người kia
const FILLER = new Set(
    [
        'ừ', 'ờ', 'ừm', 'ờm', 'ừa', 'uh', 'um', 'vâng', 'dạ', 'nha', 'nhé', 'nhỉ', 'nè', 'nhen', 'đó', 'đấy',
        'vậy', 'thế', 'ơi', 'à', 'á', 'ạ', 'rồi', 'luôn', 'thôi', 'mà', 'thì', 'ha', 'hen', 'hén', 'thiệt',
        'em', 'anh', 'bé', 'cưng', 'nó', 'cũng',
    ].map((w) => squashVi(stripMarks(w))),
);
const isFiller = (word: string): boolean => FILLER.has(squashVi(stripMarks(word)));

// Cụm từ tăng cường nghĩa ("quá trời", "quá chời") -> không để chữ "trời" kích hoạt nhầm sang omg
const isQuaTroi = (words: string[], i: number): boolean => {
    if (i + 1 >= words.length) return false;
    const w1 = squashVi(stripMarks(words[i]));
    const w2 = squashVi(stripMarks(words[i + 1]));
    return w1 === 'qua' && (w2 === 'troi' || w2 === 'choi');
};

const findRule = (topic: string) => COUPLE_TOPICS.find((r) => r.topic === topic) || null;
const primaryQuery = (rule: TopicRule): string => rule.queries[0] || '';

const matchRuleForText = (rawText: string): TopicRule | null => {
    const words = splitWords(rawText);
    const scores = new Map<TopicRule, number>();
    const add = (rule: TopicRule | null, points: number) => {
        if (!rule) return;
        const prev = scores.get(rule) || 0;
        const baseBonus = prev === 0 ? TIER_BONUS[rule.tier] : 0;
        scores.set(rule, prev + baseBonus + points);
    };

    // Gõ 1 từ duy nhất là "no" / "no!" -> Cấm (tránh nhầm "ăn no")
    if (words.length === 1 && words[0] === 'no') {
        add(findRule('forbid'), 12);
    }

    for (let i = 0; i < words.length; ) {
        // Bỏ qua cụm bổ nghĩa "quá trời / quá chời" (vd: "đói quá trời" vẫn ra đồ ăn, không ra sốc)
        if (isQuaTroi(words, i)) {
            i += 2;
            continue;
        }

        const recent = i >= words.length - 4 ? 4 : 0;

        // 1. Luôn xét cụm nhiều từ trước ("ăn nooooo", "trời mưaaaa", "bé ơiiii", "đi màaaa"...)
        const multiHit =
            MULTI_WORD_TRIGGERS.find((t) =>
                t.words.every((w, k) => i + k < words.length && squashVi(words[i + k]) === w),
            ) ||
            MULTI_WORD_TRIGGERS.find((t) =>
                t.words.every(
                    (w, k) => i + k < words.length && sameWord(squashVi(words[i + k]), w, t.strict),
                ),
            );
        if (multiHit) {
            const phraseScore = multiHit.words.join(' ').length + 3;
            add(multiHit.rule, phraseScore + recent + (multiHit.rule.topic === 'dead' ? 4 : 0));
            i += multiHit.words.length;
            continue;
        }

        // 2. Xét cảm thán kéo dài (ỏoooooooooo, hỏooo, Aaaaaaa, Nooooooo, êeeee, ẹeeee...)
        const stretchy = stretchyTopic(words[i]);
        if (stretchy) {
            add(findRule(stretchy.topic), stretchy.points + recent);
            i += 1;
            continue;
        }

        // 3. Xét từ đơn (đúng dấu trước rồi mới tới không dấu)
        const singleHit =
            SINGLE_WORD_TRIGGERS.find((t) => squashVi(words[i]) === t.words[0]) ||
            SINGLE_WORD_TRIGGERS.find((t) => sameWord(squashVi(words[i]), t.words[0], t.strict));
        if (singleHit) {
            add(
                singleHit.rule,
                singleHit.words[0].length + recent + (singleHit.rule.topic === 'dead' ? 4 : 0),
            );
        }
        i += 1;
    }

    // 4. Emoji & emoticon
    for (const [re, topic, points] of EMOTICONS) {
        if (re.test(rawText)) add(findRule(topic), points);
    }

    // 5. Dấu câu cảm thán & chữ IN HOA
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
            if (hasShockPunct && (rule.topic === 'huh' || rule.topic === 'omg' || rule.topic === 'sus')) {
                scores.set(rule, (scores.get(rule) || 0) + 3);
            }
            if (hasEllipsis && (rule.topic === 'speechless' || rule.topic === 'sigh' || rule.topic === 'awkward')) {
                scores.set(rule, (scores.get(rule) || 0) + 3);
            }
        });
    } else {
        if (hasShockPunct && words.length <= 2) add(findRule('huh'), 8);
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

    // Câu lạ: dịch sang tiếng Anh + gắn đuôi cute cat để đồng bộ phong cách mèo/chibi
    const en = translateToEnglish(words);
    if (en.length > 0 && words.length <= 10) {
        return {
            topic: 'free',
            query: `${en.slice(0, 3).join(' ')} cute cat`,
            headline: `GIF cho "${clean.length > 24 ? `${clean.slice(0, 24)}…` : clean}"`,
        };
    }

    // Slang tiếng Anh ngắn mới nổi -> tìm kèm "cat meme"
    const isPureAscii = /^[a-z0-9\s!?'.,-]+$/i.test(clean);
    if (isPureAscii && words.length >= 1 && words.length <= 3 && clean.length >= 3 && clean.length <= 24) {
        return {
            topic: 'free',
            query: `${words.join(' ')} cat meme`,
            headline: `GIF cho "${clean}"`,
        };
    }

    return null;
};

// --- HỌC THÓI QUEN CHỌN GIF ---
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
        // Fallback sang RAM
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
    query = 'mochi peach cat heart',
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

// Cache v3 để làm mới toàn bộ sang GIF mèo & chibi
const GIPHY_CACHE_KEY = 'lovevault_giphy_cache_v3';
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