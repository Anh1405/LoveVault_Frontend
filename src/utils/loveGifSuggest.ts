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
    /** Nhiều cách tìm cùng một cảm xúc (meme GenZ, mèo, gấu Bubu Dudu...). Mỗi phiên chọn ngẫu nhiên 1 cái, ổn định trong phiên. */
    queries: string[];
    triggers: string[];
    fallbackIds: string[];
}

/**
 * LƯU Ý khi thêm từ khóa:
 * - Gõ không dấu vẫn khớp (so với bản bỏ dấu), nên đừng thêm từ đơn mà bỏ dấu đi trùng từ phổ biến
 *   (ví dụ "bận" -> "ban" = "bạn", "đơ" -> "do"). Dùng cụm 2 từ trở lên cho những từ như vậy.
 * - Từ khóa dài (nhiều từ) luôn được xét trước từ khóa ngắn.
 * - Tiền tố '=' (vd '=mưa', '=chó') nghĩa là CHỈ khớp khi gõ đúng dấu, để gõ không dấu
 *   ('mua', 'cho') không bị hiểu nhầm.
 */
const COUPLE_TOPICS: TopicRule[] = [
    // ───────── NHÓM CƯỜI (3 mức: hihi < haha < vãi) ─────────
    {
        topic: 'giggle',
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
        headline: 'Tâm trạng: Cười lớn haha 😂',
        queries: ['laughing', 'haha laughing meme', 'laughing cat'],
        triggers: [
            'haha', 'ha ha', 'há há', 'kaka', 'ka ka', 'kha kha', 'khà khà', 'ahaha',
            'cười', 'cười lớn', 'cười to', 'buồn cười', 'mắc cười', 'mắc cười quá', 'hài', 'hài quá',
            'lol', 'ké ké', 'tếu', 'tếu táo', 'ngộ quá', 'ngộ ghê',
        ],
        fallbackIds: ['10JhviFuU2gWD6', 'ZqlvCTNHpqrio', '3oEjI6SIIHBdRxXI40'],
    },
    {
        topic: 'dead',
        headline: 'Tâm trạng: Hài muốn xỉu 💀',
        queries: ['dying laughing', 'cant breathe laughing', 'rolling on floor laughing'],
        triggers: [
            'vãi', 'vãi chưởng', 'vãi lúa', 'vãi nồi', 'vãi cả', 'vcl', 'vkl', 'vl', 'vler',
            'xỉu', 'xỉu ngang', 'xỉu up xỉu down', 'cười xỉu', 'cười bò', 'cười ẻ', 'cười ỉa', 'cười sml',
            'cười bể bụng', 'cười ná thở', 'ná thở', 'chết cười', 'tắt thở',
            'hài vãi', 'hài vl', 'hài vcl', 'hài xỉu', 'hài quá trời',
            'lmao', 'lmfao', 'rofl', 'dead', 'sml',
        ],
        fallbackIds: ['10JhviFuU2gWD6', 'ZqlvCTNHpqrio', '3oEjI6SIIHBdRxXI40'],
    },
    {
        topic: 'tease',
        headline: 'Tâm trạng: Trêu một chút 😝',
        queries: ['teasing tongue out', 'playful teasing cute'],
        triggers: [
            'lêu lêu', 'lêu', 'trêu', 'trêu ghẹo', 'trêu chút', 'chọc', 'chọc ghẹo', 'nhây', 'nhây quá',
            'đểu', 'cười đểu', 'tinh nghịch', 'bày trò',
        ],
        fallbackIds: [],
    },

    // ───────── YÊU THƯƠNG ─────────
    {
        topic: 'love',
        headline: 'Tâm trạng: Thả tim & Yêu thương 💕',
        queries: ['love you cute couple', 'bubu dudu love', 'cute love heart'],
        triggers: [
            'yêu', 'iu', 'iu quá', 'iu dợ', 'yêu ghê', 'thương', 'thw', 'tim', 'love', 'luv', 'thích', 'crush',
            'mãi iu', 'vợ ơi', 'chồng ơi', 'bé ơi', 'bồ ơi', 'cưng', 'cưng quá', 'cưng xỉu', 'moa moa',
            'saranghae', 'ny', 'iu bé', 'iu nhiều', 'yêu nhiều', 'iu em', 'iu anh', 'thương lắm', 'thương nhất',
            'bé cưng', 'cục cưng', 'bé yêu', 'bé iu', 'baby', 'babe', 'bae', 'honey', 'người yêu', 'thả tim',
            'mãi bên nhau', 'thương thương',
        ],
        fallbackIds: ['MDJ9IbxxvDUQM', '26BRv0ThflsHCqDrG', 'l4pTdcifPZLpDjL1e', 'M90mJvfWfd5mbUuULX'],
    },
    {
        topic: 'miss',
        headline: 'Tâm trạng: Nhớ nhung 🥺',
        queries: ['miss you', 'missing you cute', 'miss you bubu dudu'],
        triggers: [
            'nhớ', 'nhớ quá', 'nhớ qué', 'nhớ ghê', 'nhớ dữ', 'nhớ ơi là nhớ', 'nhớ muốn xỉu', 'nhớ muốn chết',
            'nhung nhớ', 'mong', 'miss', 'miss u', 'cô đơn', 'về chưa', 'đâu rồi', 'đâu gòi', 'đâu òi',
            'muốn gặp', 'thèm gặp', 'bao giờ gặp', 'trống vắng', 'quắn quéo', 'tương tư',
        ],
        fallbackIds: ['9Y5BbDSkSTiY8', 'L95W4wv8nnb9K', 'ISOckXUybVfQ4'],
    },
    {
        topic: 'hug',
        headline: 'Tâm trạng: Muốn ôm một cái 🫂',
        queries: ['hug cute', 'bubu dudu hug', 'cuddle couple'],
        triggers: [
            'ôm', 'ôm ôm', 'hug', 'vỗ về', 'an ủi', 'dỗ', 'dỗ đi', 'mệt quá', 'mệt mỏi', 'mệt xỉu',
            'áp lực', 'đuối', 'đuối quá', 'ốm', 'bệnh rồi', 'stress',
        ],
        fallbackIds: ['3ZnBrkqoaI2hq', 'od5H3PmEG5EVq', 'lrr9rHuoJOE0w'],
    },
    {
        topic: 'kiss',
        headline: 'Tâm trạng: Hôn gió 😘',
        queries: ['blow kiss', 'kiss cute', 'bubu dudu kiss'],
        triggers: ['hôn', 'hun', 'chụt', 'chụt chụt', 'kiss', 'moah', 'muah', 'mlem môi', 'thơm cái'],
        fallbackIds: ['G3va31oEEnIkM', 'bGm9FuBCGg4SY', 'zkppEMFvRX5FC'],
    },
    {
        topic: 'beg',
        headline: 'Tâm trạng: Làm nũng nè 🥹',
        queries: ['please puppy eyes', 'begging please cute'],
        triggers: [
            'nũng', 'nũng nịu', 'làm nũng', 'đi mà', 'đi mờ', 'nha nha', 'pls', 'plz', 'please',
            'xin xỏ', 'cho xin', 'cho em xin', 'cho anh xin', 'cầu xin', 'chiều em', 'chiều anh',
        ],
        fallbackIds: [],
    },
    {
        topic: 'shy',
        headline: 'Tâm trạng: Ngại ngùng & Đáng yêu 😳',
        queries: ['blushing shy', 'cute shy love'],
        triggers: [
            'ngại', 'ngại quá', 'xấu hổ', 'đỏ mặt', 'đáng yêu', 'đáng iu', 'dễ thương', 'dễ thưn', 'cute',
            'xinh', 'xinh quá', 'xinh xỉu', 'đẹp trai', 'khen', 'simp', 'thẹn', 'thẹn thùng', 'mắc cỡ',
            'tim đập', 'tim loạn nhịp', 'rung rinh',
        ],
        fallbackIds: ['eJT738HFSQDVS', '3oEduSbSGpGaRX2Vri', 'c76IJLufpNwSULPk77'],
    },

    // ───────── DỖI / XIN LỖI / GHEN ─────────
    {
        topic: 'pout',
        headline: 'Tâm trạng: Hơi dỗi rồi nha 😤',
        queries: ['pout angry cute', 'sulking', 'bubu dudu angry'],
        triggers: [
            'dỗi', 'giận', 'giận rồi', 'tức', 'tức á', 'ghét', 'ghéc', 'ghét ghê', 'ghét ghê á', 'hong thèm',
            'không thèm', 'khum thèm', 'hong chịu', 'không chịu', 'bo xì', 'nghỉ chơi', 'xí', 'hứ', 'hứ hứ',
            'kệ anh', 'kệ em', 'bơ', 'seen không rep', 'ơ kìa', 'quạu', 'cọc', 'hờn', 'hờn dỗi', 'cáu',
            'bực', 'bực quá', 'bực mình', 'khó chịu',
        ],
        fallbackIds: ['11tTNkNy1SdXGg', 'VbnUQpnihPSIgIXuZv', '3o7TKMt1VVNkHV2PaE'],
    },
    {
        topic: 'jealous',
        headline: 'Tâm trạng: Ghen nha 😒',
        queries: ['jealous side eye', 'jealous cute'],
        triggers: [
            'ghen', 'ghen tuông', 'ghen rồi', 'ghen ghê', 'ghen tị', 'ai vậy', 'ai dạ', 'ai đấy',
            'đi với ai', 'nhắn với ai', 'với ai',
        ],
        fallbackIds: [],
    },
    {
        topic: 'sorry',
        headline: 'Tâm trạng: Xin lỗi & Năn nỉ 🙏',
        queries: ['sorry cute', 'apologize puppy eyes', 'sorry bubu dudu'],
        triggers: [
            'xin lỗi', 'xin lũi', 'xin nhỗi', 'sorry', 'sr', 'sory', 'năn nỉ', 'tha lỗi', 'đừng giận',
            'đừng dỗi', 'hết giận chưa', 'biết lỗi', 'biết lũi', 'em sai rồi', 'anh sai rồi', 'tui sai',
            'em xin lỗi', 'anh xin lỗi', 'mình xin lỗi', 'lỗi của em', 'lỗi của anh',
        ],
        fallbackIds: ['abZ5exGrse0W4', 'CT5Ye7uWthfdP', 'kI2hsFQVe0vN6'],
    },

    // ───────── BUỒN / MỆT / CHÁN ─────────
    {
        topic: 'cry',
        headline: 'Tâm trạng: Tủi thân & Khóc nhè 😭',
        queries: ['crying cute', 'sad crying cat', 'crying bubu dudu'],
        triggers: [
            'khóc', 'khóc ròng', 'khóc lóc', 'huhu', 'hu hu', 'hic', 'hix', 'hức', 'hức hức', 'buồn', 'bùn',
            'bùn quá', 'buồn quá', 'buồn ghê', 'tủi', 'tủi thân', 'oan', 'đau lòng', 'rớt nước mắt', 'sad',
            'tổn thương', 'chạnh lòng', 'nghẹn',
        ],
        fallbackIds: ['OPU6wzx8JrHna', 'd2lcHJTG5Tscg', 'L95W4wv8nnb9K'],
    },
    {
        topic: 'sigh',
        headline: 'Tâm trạng: Thở dài haizz 😮‍💨',
        queries: ['sigh', 'sigh tired cat', 'sigh exhausted'],
        triggers: [
            'haiz', 'haizz', 'hazz', 'haz', 'hầy', 'hầy da', 'thở dài', 'chán', 'chán quá', 'chán ghê',
            'chán đời', 'nản', 'hết cứu', 'toang', 'xu cà na', 'ét ô ét', 'bất lực', 'mệt', 'oải', 'oải quá',
            'uể oải', 'lười', 'lười quá', 'hết pin', 'cạn pin', 'xuống pin', 'cạn năng lượng',
            'hết năng lượng', 'nằm ườn', 'nằm lì',
        ],
        fallbackIds: [],
    },
    {
        topic: 'speechless',
        headline: 'Phản ứng: Cạn lời luôn 🙄',
        queries: ['speechless', 'bruh facepalm', 'no words'],
        triggers: [
            'bruh', 'cạn lời', 'cạn ngôn', 'hết nói nổi', 'hết nói', 'bó tay', 'đứng hình', 'vô tri',
            'nhạt', 'nhạt quá', 'xin thua', 'chịu luôn', 'chịu thua', 'ngán', 'ngán ngẩm', 'thôi rồi',
            'thôi xong',
        ],
        fallbackIds: [],
    },
    {
        topic: 'awkward',
        headline: 'Tâm trạng: Quê xệ, muốn độn thổ 😅',
        queries: ['awkward', 'awkward cringe', 'awkward monkey puppet'],
        triggers: [
            'quê', 'quê xệ', 'quê quá', 'sượng', 'sượng trân', 'ngượng', 'ngượng quá', 'ngượng chín mặt',
            'cringe', 'cringey', 'độn thổ',
        ],
        fallbackIds: [],
    },

    // ───────── PHẢN ỨNG & CỔ VŨ ─────────
    {
        topic: 'wow',
        headline: 'Cảm xúc: Ủa gì dạ 😳',
        queries: ['shocked', 'omg wow surprised', 'wait what'],
        triggers: [
            'ủa', 'ủa alo', 'alo', 'hả', 'gì dạ', 'gì dợ', 'gì zậy', 'trời ơi', 'trời đất', 'trời đất ơi',
            'u là trời', 'omg', 'oh my god', 'wow', 'wtf', 'wth', 'what', 'hết hồn', 'hú hồn', 'giật mình',
            'thiệt hả', 'thật á', 'thật hả', 'thiệt không', 'thật không', 'sốc', 'chấn động', 'bất ngờ',
            'dữ chưa', 'dữ vậy', 'ghê chưa', 'ảo ma', 'ảo thật', 'ảo thật đấy', 'ủa gì vậy', 'cái gì',
            'cái gì vậy',
        ],
        fallbackIds: [],
    },
    {
        topic: 'sus',
        headline: 'Tâm trạng: Nghi nghi 🤨',
        queries: ['suspicious', 'sus side eye'],
        triggers: ['hmm', 'sus', 'khả nghi', 'nghi quá', 'sai sai', 'có gì đó sai sai', 'thấy sai sai'],
        fallbackIds: [],
    },
    {
        topic: 'excited',
        headline: 'Tâm trạng: Hóng & Phấn khích 🎉',
        queries: ['excited', 'lets go celebrate', 'happy dance'],
        triggers: [
            'hóng quá', 'hóng ghê', 'phấn khích', 'yeah', 'yay', 'lét gô', 'lets go', 'đi thôi', 'quẩy',
            'quẩy lên', 'hú hú', 'vui quá', 'vui ghê', 'vui vẻ', 'sướng quá', 'sướng ghê', 'đã quá',
            'đã ghê', 'party', 'ăn mừng', 'nhảy múa', 'nhảy nhót', 'mừng quá', 'mừng ghê',
        ],
        fallbackIds: [],
    },
    {
        topic: 'cheer',
        headline: 'Cổ vũ: Cố lên & Okela 👍',
        queries: ['thumbs up', 'good job', 'slay yes'],
        triggers: [
            'cố lên', 'cố lênn', 'cảm ơn', 'cám ơn', 'camon', 'thank', 'thanks', 'tks', 'ok', 'oke', 'oki',
            'okie', 'okela', 'oce', 'ô kê', 'ô kê la', 'oke luôn', 'ok luôn', 'okay', 'được', 'tuyệt',
            'giỏi', 'giỏi quá', 'giỏi ghê', 'chúc mừng', 'uy tín', 'đỉnh', 'đỉnh nóc', 'đỉnh chóp',
            'đỉnh của chóp', 'kịch trần', 'slay', 'xịn', 'xịn xò', 'mãi đỉnh', 'chốt', 'ổn áp', 'chuẩn',
            'chuẩn rồi', 'chuẩn luôn', 'chuẩn cmnr', 'đúng rồi', 'đúng á', 'đúng luôn', 'bá đạo', 'yes',
            'respect', 'chắc chắn', 'tất nhiên',
        ],
        fallbackIds: ['111ebonMs90YLu', '3oz8xIsloV7zOmt81G', 'l49JHLpRSLhecYEmI'],
    },

    // ───────── ĐỜI THƯỜNG ─────────
    {
        topic: 'busy',
        headline: 'Tâm trạng: Bận tối mặt 💻',
        queries: ['busy working', 'typing fast', 'overwhelmed working'],
        triggers: [
            'bận quá', 'bận lắm', 'bận rộn', 'đang bận', 'đang họp', 'họp hành', 'tăng ca', 'deadline',
            'dí deadline', 'ngập deadline', 'ngập việc', 'nhiều việc quá', 'bù đầu', 'đi làm', 'làm việc',
        ],
        fallbackIds: [],
    },
    {
        topic: 'omw',
        headline: 'Lời nhắn: Đang tới liền 🏃',
        queries: ['on my way', 'running hurry'],
        triggers: [
            'omw', 'on my way', 'đang tới', 'sắp tới', 'tới liền', 'tới rồi', 'tới đây', 'chờ xíu',
            'đợi xíu', 'chờ chút', 'đợi chút', 'chờ tui', 'đợi tui', 'đợi em', 'đợi anh', 'chạy liền',
            'chạy đây', 'đang đi', 'đang qua', 'đang chạy',
        ],
        fallbackIds: [],
    },
    {
        topic: 'sleep',
        headline: 'Lời chúc: Ngủ ngon nhé 🌙',
        queries: ['good night', 'sleepy cute', 'good night bubu dudu'],
        triggers: [
            'ngủ', 'ngủ ngon', 'ngủ ngoan', 'buồn ngủ', 'bùn ngủ', 'đi ngủ', 'khò', 'khò khò', 'good night',
            'g9', 'oáp', 'mơ đẹp', 'ngủ nhé', 'ngủ đi', 'ngủ sớm', 'ngủ thôi', 'zzz',
        ],
        fallbackIds: ['mguPrVJAnEHIY', '3o6fJ5LANL0x31R1Ic', 'l3M7smiKhkOcw'],
    },
    {
        topic: 'morning',
        headline: 'Lời chào: Buổi sáng tốt lành ☀️',
        queries: ['good morning', 'good morning cute', 'good morning cat'],
        triggers: [
            'chào', 'chào buổi sáng', 'buổi sáng', 'good morning', 'hello', 'hi', 'hí lô', 'hế lô',
            'hí anh', 'hí em', 'dậy chưa', 'thức dậy', 'dậy đi', 'sáng rồi',
        ],
        fallbackIds: ['3oriO0OEd9QIDdllqo', 'C23cMUqoZdqMg', 'xT9IgG50Fb7Mi0prBC'],
    },
    {
        topic: 'food',
        headline: 'Chủ đề: Đói bụng & Ăn uống 🍜',
        queries: ['hungry', 'yummy eating', 'food craving'],
        triggers: [
            'đói', 'đói quá', 'đói xỉu', 'đói bụng', 'ăn gì', 'ăn cơm', 'ăn hong', 'ăn chưa', 'ăn cơm chưa',
            'ăn vặt', 'măm', 'măm măm', 'mlem', 'trà sữa', 'uống', 'thèm', 'ngon', 'bún', 'phở', 'gà rán',
            'đi ăn', 'lẩu', 'bánh tráng', 'bánh mì', 'cơm tấm', 'trà đào', 'cà phê', 'cafe', 'pizza', 'chè',
            'kem', 'nhậu',
        ],
        fallbackIds: ['12uXi1GXBibALC', 'mlvseq9yvZhba', 'K4x1ZL36xWCf6'],
    },
    {
        topic: 'date',
        headline: 'Chủ đề: Hẹn hò & Đi chơi ✨',
        queries: ['date night couple', 'going out excited'],
        triggers: [
            'đi chơi', 'đi chơi hong', 'hẹn hò', 'hẹn hông', 'xem phim', 'đi xem phim', 'đi dạo', 'qua đón',
            'đón em', 'đón anh', 'gặp nhau', 'cuối tuần', 'đi biển', 'đi du lịch', 'đi đà lạt', 'chở em',
            'chở anh', 'rủ đi',
        ],
        fallbackIds: ['26BRv0ThflsHCqDrG', 'l4pTdcifPZLpDjL1e', '3oEduSbSGpGaRX2Vri'],
    },
    {
        topic: 'bye',
        headline: 'Lời chào: Bai bai 👋',
        queries: ['bye bye wave', 'bye cute'],
        triggers: [
            'bye', 'bai', 'bai bai', 'bái bai', 'tạm biệt', 'pp', 'đi đây', 'gặp sau', 'off đây', 'off nha',
            'out đây', 'về đây', 'về nha', 'về thôi',
        ],
        fallbackIds: [],
    },

    // ───────── VIỆC ĐANG LÀM TRONG NGÀY (gợi ý đúng thứ đang làm, không chỉ cảm xúc) ─────────
    {
        topic: 'study',
        headline: 'Chủ đề: Cày bài, cố lên! 📚',
        queries: ['studying', 'homework', 'student studying cat'],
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
        headline: 'Chủ đề: Cày game 🎮',
        queries: ['gaming', 'video games excited', 'gamer rage'],
        triggers: [
            'chơi game', 'game', 'cày game', 'lên game', 'vào game', 'đánh game', 'liên quân', 'liên minh',
            'lmht', 'pubg', 'free fire', 'valorant', 'genshin', 'roblox', 'minecraft', 'tft', 'leo rank',
            'đánh rank', 'rank', 'tổ đội',
        ],
        fallbackIds: [],
    },
    {
        topic: 'gym',
        headline: 'Chủ đề: Tập thể dục 💪',
        queries: ['workout', 'gym flex', 'exercise tired'],
        triggers: [
            'tập gym', 'gym', 'đi gym', 'tập thể dục', 'chạy bộ', 'đi bộ', 'yoga', 'tập luyện', 'đá bóng',
            'đá banh', 'đi bơi', 'cầu lông', 'pickleball', 'tập tạ',
        ],
        fallbackIds: [],
    },
    {
        topic: 'shower',
        headline: 'Chủ đề: Đi tắm 🛁',
        queries: ['shower', 'taking a bath', 'bath time cat'],
        triggers: ['đi tắm', 'đang tắm', 'tắm rửa', 'gội đầu', 'tắm xong', '=tắm'],
        fallbackIds: [],
    },
    {
        topic: 'cook',
        headline: 'Chủ đề: Vào bếp 🍳',
        queries: ['cooking', 'chef kitchen', 'cooking funny'],
        triggers: [
            'nấu ăn', 'nấu cơm', 'vào bếp', 'làm bánh', 'nướng bánh', 'nấu mì', 'nấu bữa', '=nấu', 'nấu nướng',
            'rửa chén', 'rửa bát',
        ],
        fallbackIds: [],
    },
    {
        topic: 'rain',
        headline: 'Thời tiết: Trời mưa ☔',
        queries: ['rain', 'rainy day cozy', 'umbrella rain'],
        triggers: [
            '=mưa', 'trời mưa', 'mưa rồi', 'mưa to', 'mưa quá', 'đang mưa', 'dầm mưa', 'đội mưa', 'mưa lớn',
            'mưa gió', '=bão', '=ướt',
        ],
        fallbackIds: [],
    },
    {
        topic: 'hot',
        headline: 'Thời tiết: Nóng chảy mỡ 🥵',
        queries: ['so hot', 'heat sweating', 'too hot fan'],
        triggers: [
            'nóng quá', 'nắng nóng', 'nóng chảy mỡ', 'nóng muốn xỉu', 'nắng quá', 'oi bức', 'nóng nực', '=nóng',
            'nóng ghê', 'nóng dữ', 'trời nóng',
        ],
        fallbackIds: [],
    },
    {
        topic: 'cold',
        headline: 'Thời tiết: Lạnh run cầm cập 🥶',
        queries: ['freezing cold', 'shivering cold', 'cold blanket'],
        triggers: [
            'lạnh quá', 'lạnh run', 'trời lạnh', 'rét run', 'lạnh cóng', 'lạnh ghê', '=lạnh', '=rét', 'lạnh dữ',
            'gió mùa',
        ],
        fallbackIds: [],
    },
    {
        topic: 'birthday',
        headline: 'Chủ đề: Sinh nhật 🎂',
        queries: ['happy birthday', 'birthday celebrate', 'birthday cake'],
        triggers: [
            'sinh nhật', '=sn', 'happy birthday', 'hpbd', 'chúc mừng sinh nhật', 'tiệc sinh nhật', 'bánh kem',
            'thổi nến', 'tuổi mới',
        ],
        fallbackIds: [],
    },
    {
        topic: 'gift',
        headline: 'Chủ đề: Quà tặng 🎁',
        queries: ['gift surprise', 'present box'],
        triggers: ['=quà', 'tặng quà', 'quà tặng', 'món quà', 'bó hoa', 'tặng hoa', 'surprise', 'mua quà', 'quà gì', 'hộp quà'],
        fallbackIds: [],
    },
    {
        topic: 'shopping',
        headline: 'Chủ đề: Chốt đơn thôi 🛍️',
        queries: ['shopping', 'take my money', 'shopping bags'],
        triggers: [
            'mua sắm', 'đi shopping', 'shopping', 'chốt đơn', 'săn sale', 'sale', 'order', 'mua đồ', 'mua giày',
            'mua áo', 'giỏ hàng', 'freeship', 'lên đơn', 'thanh toán', 'shopee', 'tiktok shop', 'đi mua', 'mua gì',
            'muốn mua',
        ],
        fallbackIds: [],
    },
    {
        topic: 'movie',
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
        headline: 'Chủ đề: Nghe nhạc 🎧',
        queries: ['listening to music', 'headphones dance', 'karaoke singing'],
        triggers: [
            'nghe nhạc', '=nhạc', 'bài hát', '=hát', 'karaoke', 'đi karaoke', 'tai nghe', 'playlist', 'spotify',
            '=nhảy', 'nhạc buồn', 'nhạc chill', 'hát hò',
        ],
        fallbackIds: [],
    },
    {
        topic: 'traffic',
        headline: 'Chủ đề: Kẹt xe muốn khóc 🛵',
        queries: ['traffic jam', 'stuck in traffic', 'driving angry'],
        triggers: [
            'kẹt xe', 'tắc đường', 'tắc xe', 'ùn tắc', 'lái xe', 'chạy xe', 'xe hư', 'hết xăng', 'thủng lốp',
            'đi xe', 'tắc nghẽn', '=kẹt', 'xe buýt', 'đi xe buýt', 'trễ xe',
        ],
        fallbackIds: [],
    },
    {
        topic: 'late',
        headline: 'Báo động: Trễ rồi, chạy! ⏰',
        queries: ['running late', 'late panic', 'hurry running'],
        triggers: [
            '=trễ', 'trễ rồi', '=muộn rồi', 'muộn giờ', 'trễ giờ', 'trễ học', 'trễ làm', 'đi trễ', 'dậy trễ',
            'ngủ quên', 'lỡ giờ', '=muộn',
        ],
        fallbackIds: [],
    },
    {
        topic: 'pets',
        headline: 'Chủ đề: Boss mèo, bé cún 🐾',
        queries: ['cute cat', 'cute dog', 'funny pets'],
        triggers: [
            'mèo', 'con mèo', 'boss', 'cún', '=chó', 'con chó', 'cún con', 'mèo con', 'thú cưng', 'pet', 'chó con',
            'hamster',
        ],
        fallbackIds: [],
    },
    {
        topic: 'sick',
        headline: 'Tâm trạng: Ốm yếu, cần được chăm 🤒',
        queries: ['feeling sick', 'get well soon', 'sick in bed'],
        triggers: [
            'bị ốm', 'bị bệnh', 'đau đầu', 'đau bụng', 'bị sốt', '=sốt', 'cảm cúm', 'cảm rồi', 'bị cảm', 'sổ mũi',
            'nhức đầu', 'đau họng', 'bị ho', 'ho quá', 'mệt rã rời', 'không khỏe', 'không khoẻ', 'mới ốm',
            'đi khám', 'đi bác sĩ', 'uống thuốc', 'chóng mặt', 'buồn nôn',
        ],
        fallbackIds: [],
    },
    {
        topic: 'chill',
        headline: 'Tâm trạng: Nằm nhà chill 🛋️',
        queries: ['chilling relax', 'lazy day', 'netflix and chill'],
        triggers: [
            'ở nhà', 'nằm nhà', 'chill', 'chill chill', 'thư giãn', 'nghỉ ngơi', 'được nghỉ', 'nghỉ lễ', 'nghỉ phép',
            'lướt tiktok', 'lướt facebook', 'lướt điện thoại', 'lướt mạng', 'nằm dài', 'nằm lướt', '=rảnh',
            'rảnh rỗi', 'rảnh quá', 'rảnh ghê',
        ],
        fallbackIds: [],
    },
    {
        topic: 'money',
        headline: 'Chủ đề: Tiền tiền tiền 💸',
        queries: ['money', 'make it rain money', 'broke'],
        triggers: [
            '=lương', 'có lương', 'nhận lương', '=tiền', 'hết tiền', '=nghèo', 'cháy túi', 'cháy ví', 'giàu',
            'trúng số', 'đại gia', 'tiền lương', 'được thưởng', 'thưởng tết', 'lì xì', 'hết tiền rồi',
        ],
        fallbackIds: [],
    },
    {
        topic: 'think',
        headline: 'Tâm trạng: Đang suy nghĩ... 🤔',
        queries: ['thinking', 'confused thinking', 'hmm pondering'],
        triggers: [
            'suy nghĩ', 'nghĩ gì', 'đang nghĩ', 'không biết', 'hong biết', 'không hiểu', 'hong hiểu', 'khó hiểu',
            'bối rối', 'phân vân', 'lăn tăn', 'ko biết', 'k biết', 'khum biết', 'chả biết', 'chẳng biết',
            'biết sao', 'biết làm sao', 'sao giờ', 'làm sao đây', 'tính sao', 'tính sao đây', 'khó quá', 'khó ghê',
        ],
        fallbackIds: [],
    },
    {
        topic: 'flex',
        headline: 'Tâm trạng: Khoe nhẹ thôi 😎',
        queries: ['flex confident', 'cool sunglasses', 'smug'],
        triggers: [
            'khoe', 'flex', 'tự hào', 'đỉnh chưa', '=chất', 'ngầu', 'ngầu quá', 'cool', 'bảnh', 'lên level', 'pro',
            'pro quá', 'đỉnh cao', 'vip', 'trùm', 'bá chủ',
        ],
        fallbackIds: [],
    },
    {
        topic: 'ask',
        headline: 'Hỏi thăm: Đang làm gì đó? 👀',
        queries: ['whats up', 'curious peeking', 'hello cute'],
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

// Tiếng cười gõ liền: nhận ra MỨC ĐỘ theo độ dài.
//   hihi / hehe / ahihi          -> giggle (cười nhẹ)
//   haha / kaka / kkk            -> laugh  (cười lớn)
//   hahahaha (>=4 nhịp) / kkkkkk -> dead   (cười xỉu)
const GIGGLE_UNIT = '(?:hi|hì|hí|he|hê|hề|hé|hế)';
const LAUGH_UNIT = '(?:ha|há|hà|kha|khà|ka|kà)';
const GIGGLE_RE = new RegExp(`^a?(${GIGGLE_UNIT}{2,})h?$`);
const LAUGH_RE = new RegExp(`^a?(${LAUGH_UNIT}{2,})h?$`);
const LAUGH_UNIT_G = new RegExp(LAUGH_UNIT, 'g');
const KEK_RE = /^k{2,}$/;
const HU_CRY_RE = /^(?:hu){2,}$/;

const stretchyTopic = (word: string): { topic: string; points: number } | null => {
    if (GIGGLE_RE.test(word)) return { topic: 'giggle', points: 4 };

    const laugh = word.match(LAUGH_RE);
    if (laugh) {
        const reps = (laugh[1].match(LAUGH_UNIT_G) || []).length;
        return reps >= 4 ? { topic: 'dead', points: 7 } : { topic: 'laugh', points: 4 };
    }

    if (KEK_RE.test(word)) {
        return word.length >= 6 ? { topic: 'dead', points: 7 } : { topic: 'laugh', points: 4 };
    }

    if (HU_CRY_RE.test(word)) return { topic: 'cry', points: 4 };
    return null;
};

// Mặt cười và emoji (bị mất khi tách từ nên phải dò trên chuỗi gốc)
// [regex, topic, điểm] - các mẫu cười được viết loại trừ nhau để không cộng điểm chồng
const EMOTICONS: [RegExp, string, number][] = [
    [/[:=]\){4,}|🤣|💀|☠/, 'dead', 7],
    [/[:=]\){2,3}(?!\))|:D|=D|😂|😆/, 'laugh', 6],
    [/[:=]\)(?!\))|\^[_.\-]?\^|😊|☺|🤭|😁|😄/, 'giggle', 5],
    [/😝|😜|😛|😏/, 'tease', 5],
    [/😭/, 'cry', 3], // GenZ hay dùng 😭 để cười, nên điểm thấp để chữ quyết định
    [/[:=]\(+|😢|🥲|😿/, 'cry', 6],
    [/<3|🥰|😍|❤|💕|💖|💗|💓|💞|😻/, 'love', 6],
    [/😘|😚|😙|💋/, 'kiss', 6],
    [/🥹/, 'beg', 5],
    [/🥺/, 'miss', 5],
    [/😤|😠|😡/, 'pout', 6],
    [/🙄|😑|😐|🤦/, 'speechless', 5],
    [/😴|🥱|💤/, 'sleep', 6],
    [/😳/, 'shy', 5],
    [/😱|🤯|😲/, 'wow', 5],
    [/🤨|🧐|👀/, 'sus', 5],
    [/🎉|🥳|🙌/, 'excited', 5],
    [/👍|👏|🔥|💯/, 'cheer', 5],
    [/🫂|🤗/, 'hug', 5],
    [/😮‍💨|😩|😫|🫠/, 'sigh', 5],
];

// Mỗi từ khóa được tách sẵn một lần; từ khóa dài xét trước ("buồn ngủ" thắng "buồn")
const compilePhrase = (raw: string) => {
    const strict = raw.startsWith('=');
    return { strict, words: splitWords(strict ? raw.slice(1) : raw).map(squash) };
};

const TRIGGERS = COUPLE_TOPICS.flatMap((rule) =>
    rule.triggers.map((trigger) => ({ rule, ...compilePhrase(trigger) })),
).sort((a, b) => b.words.length - a.words.length);

// Gõ có dấu thì phải đúng dấu ("đói" khác "dỗi"); gõ không dấu thì so bản không dấu.
// strict: từ dễ nhầm khi bỏ dấu ("mưa"/"mua", "chó"/"cho") chỉ khớp khi gõ đúng dấu.
const sameWord = (typed: string, trigger: string, strict = false): boolean =>
    typed === trigger ||
    (!strict && typed === stripMarks(typed) && squash(typed) === squash(stripMarks(trigger)));

// --- TỪ ĐIỂN VIỆT -> ANH cho câu lạ (GIPHY hiểu tiếng Anh tốt hơn nhiều) ---
const VI_EN: [string, string][] = [
    ['đi làm', 'going to work'], ['tan làm', 'finally off work'], ['về nhà', 'going home'],
    ['về tới nhà', 'home sweet home'], ['tới nhà', 'arrived home'], ['đi chợ', 'grocery shopping'],
    ['dọn nhà', 'cleaning house'], ['dọn dẹp', 'cleaning'], ['giặt đồ', 'doing laundry'],
    ['ngủ nướng', 'sleeping in'], ['thức khuya', 'staying up late'], ['dậy sớm', 'waking up early'],
    ['hôm nay', 'today'], ['ngày mai', 'tomorrow'], ['tối nay', 'tonight'], ['căng thẳng', 'stressed'],
    ['lo lắng', 'worried anxious'], ['=sợ', 'scared'], ['hồi hộp', 'nervous excited'], ['tự tin', 'confident'],
    ['sếp', 'boss'], ['đồng nghiệp', 'coworker'], ['bạn thân', 'best friends'], ['gia đình', 'family'],
    ['=mẹ', 'mom'], ['=bố', 'dad'], ['=ba', 'dad'], ['chúc may mắn', 'good luck'], ['may mắn', 'good luck'],
    ['hy vọng', 'hope'], ['mong là', 'hope'], ['hứa', 'promise'], ['đồng ý', 'agree yes'],
    ['từ chối', 'no way'], ['tất nhiên', 'of course'], ['chắc chắn', 'for sure'], ['đang chờ', 'waiting'],
    ['đang đợi', 'waiting'], ['lâu quá', 'so long waiting'], ['nhanh lên', 'hurry up'], ['từ từ', 'slow down chill'],
    ['cẩn thận', 'be careful'], ['bình tĩnh', 'calm down'], ['im lặng', 'quiet silence'], ['im đi', 'shush quiet'],
    ['thôi nào', 'come on'], ['gì cơ', 'what'], ['sao cơ', 'what'], ['thật sao', 'really'],
    ['tuyệt vời', 'awesome'], ['hoàn hảo', 'perfect'], ['tệ quá', 'terrible'], ['kinh khủng', 'terrible'],
    ['kinh dị', 'scary'], ['sợ ma', 'scared ghost'], ['xong rồi', 'done finished'], ['làm xong', 'done finished'],
    ['=xong', 'done finished'], ['hoàn thành', 'completed'], ['thành công', 'success'], ['thất bại', 'fail'],
    ['=trượt', 'fail'], ['qua môn', 'passed exam'], ['rớt môn', 'failed exam'], ['bắt đầu', 'lets start'],
    ['chuẩn bị', 'getting ready'], ['trang điểm', 'makeup'], ['thay đồ', 'changing clothes'],
    ['uống nước', 'drinking water'], ['uống thuốc', 'taking medicine'], ['đi công viên', 'park walk'],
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

// Từ đệm: câu chỉ gồm toàn từ đệm mới được "đáp lại" theo tin nhắn của người kia
const FILLER = new Set(
    ['ừ', 'ờ', 'ừm', 'ờm', 'ừa', 'uh', 'um', 'vâng', 'dạ', 'nha', 'nhé', 'nhỉ', 'nè', 'nhen', 'đó', 'đấy',
        'vậy', 'thế', 'ơi', 'à', 'á', 'ạ', 'rồi', 'luôn', 'thôi', 'mà', 'thì', 'ha', 'hen', 'hén', 'thiệt',
        'em', 'anh', 'bé', 'cưng', 'nó', 'cũng'].map((w) => squash(stripMarks(w))),
);
const isFiller = (word: string): boolean => FILLER.has(squash(stripMarks(word)));

const findRule = (topic: string) => COUPLE_TOPICS.find((r) => r.topic === topic) || null;

// Query đầu tiên của mỗi chủ đề luôn là từ khóa sát nghĩa nhất; các query sau chỉ dùng dự phòng khi kết quả quá ít.
const primaryQuery = (rule: TopicRule): string => rule.queries[0] || '';

const matchRuleForText = (rawText: string): TopicRule | null => {
    const words = splitWords(rawText);
    const scores = new Map<TopicRule, number>();
    const add = (rule: TopicRule | null, points: number) => {
        if (rule) scores.set(rule, (scores.get(rule) || 0) + points);
    };

    for (let i = 0; i < words.length; ) {
        // Từ vừa gõ gần cuối câu được ưu tiên hơn
        const recent = i >= words.length - 4 ? 5 : 0;

        const stretchy = stretchyTopic(words[i]);
        if (stretchy) {
            add(findRule(stretchy.topic), stretchy.points + recent);
            i += 1;
            continue;
        }

        // Khớp đúng từng chữ được ưu tiên trước; sau đó mới cho phép khớp kiểu bỏ dấu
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
            // 'vãi / vcl' là mức cười cao nhất nên được cộng thêm để thắng 'haha' đứng cạnh
            add(hit.rule, hit.words.join(' ').length + recent + (hit.rule.topic === 'dead' ? 4 : 0));
            i += hit.words.length;
        } else {
            i += 1;
        }
    }

    for (const [re, topic, points] of EMOTICONS) {
        if (re.test(rawText)) add(findRule(topic), points);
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

    // Chỉ khi mình trả lời cộc lốc kiểu "ừ nha", "dạ", "rồi nè" mới bám theo câu người thương vừa nhắn.
    // (Câu có nội dung riêng như "học bài" thì KHÔNG bị kéo theo chủ đề cũ.)
    const contextList = opts?.context || [];
    if (words.length <= 3 && words.every(isFiller)) {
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

    // Câu lạ: dịch các cụm hiểu được sang tiếng Anh rồi mới tìm (GIPHY chủ yếu lập chỉ mục tiếng Anh)
    const en = translateToEnglish(words);
    if (en.length > 0 && words.length <= 10) {
        return {
            topic: 'free',
            query: `${en.slice(0, 3).join(' ')} cute`,
            headline: `GIF cho "${clean.length > 24 ? `${clean.slice(0, 24)}…` : clean}"`,
        };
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

// --- KẾT NỐI GIPHY: chẩn đoán lỗi + cache bền (tiết kiệm lượt gọi của API key) ---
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

/** Trạng thái lần gọi GIPHY gần nhất, để giao diện báo lỗi thay vì im lặng. */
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

/** Gọi thử một lần để kiểm tra key + mạng (dùng khi debug): ok, mã HTTP, số GIF nhận được. */
export const testGiphyConnection = async (
    query = 'sigh',
): Promise<GiphyHealth & { count: number }> => {
    try {
        const items = await requestGiphy(
            `${GIPHY_SEARCH_ENDPOINT}?api_key=${encodeURIComponent(GIPHY_API_KEY)}&q=${encodeURIComponent(query)}&limit=5&rating=pg`,
        );
        return { ...giphyHealth, count: items.length };
    } catch {
        return { ...giphyHealth, count: 0 };
    }
};

const GIPHY_CACHE_KEY = 'lovevault_giphy_cache_v1';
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
        // Bỏ qua, dùng cache RAM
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

// Tìm một query: ưu tiên cache còn hạn; lỗi mạng/429 thì dùng cache cũ nếu có
const searchQueryCached = async (query: string, topic: string): Promise<LoveGifThumb[]> => {
    const key = query.toLowerCase();
    const cache = await loadGiphyCache();
    const hit = cache[key];
    if (hit && hit.items.length > 0 && Date.now() - hit.t < GIPHY_CACHE_TTL) {
        dbg('cache', query);
        return hit.items;
    }

    // Chữ tiếng Việt thô (chủ đề 'free') mới cần lang=vi; query tiếng Anh thì để GIPHY tự xếp hạng
    const lang = topic === 'free' && /[^\x00-\x7f]/.test(query) ? '&lang=vi' : '';
    const url = `${GIPHY_SEARCH_ENDPOINT}?api_key=${encodeURIComponent(
        GIPHY_API_KEY,
    )}&q=${encodeURIComponent(query)}&limit=12&rating=pg${lang}`;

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
        // Kết quả ít quá thì mới thử thêm một query phụ (đỡ tốn lượt gọi)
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
/** Từ khóa rỗng -> trả về GIF thịnh hành. Ném lỗi nếu GIPHY không phản hồi thành công. */
export const searchGiphy = async (query: string): Promise<LoveGifThumb[]> => {
    const q = query.trim().slice(0, 50);
    const base = `api_key=${encodeURIComponent(GIPHY_API_KEY)}&limit=24&rating=pg`;
    const url = q
        ? `${GIPHY_SEARCH_ENDPOINT}?${base}&q=${encodeURIComponent(q)}`
        : `${GIPHY_TRENDING_ENDPOINT}?${base}`;
    return requestGiphy(url);
};