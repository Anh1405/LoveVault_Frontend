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
 */
const COUPLE_TOPICS: TopicRule[] = [
    // ───────── NHÓM CƯỜI (3 mức: hihi < haha < vãi) ─────────
    {
        topic: 'giggle',
        headline: 'Tâm trạng: Cười tủm tỉm hihi 🤭',
        queries: ['giggle cute hehe', 'cute shy giggle cat', 'hehe smile cute bear'],
        triggers: [
            'hihi', 'hehe', 'hêhê', 'hí hí', 'hi hi', 'he he', 'hê hê', 'hì hì', 'híp híp',
            'ahihi', 'ahehe', 'cười nhẹ', 'cười mỉm', 'cười tủm', 'tủm tỉm', 'cười hì hì', 'cười hí hí',
        ],
        fallbackIds: [],
    },
    {
        topic: 'laugh',
        headline: 'Tâm trạng: Cười lớn haha 😂',
        queries: ['laughing hard funny', 'haha laughing cat meme', 'laughing reaction meme'],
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
        queries: [
            'dead laughing cat meme',
            'crying laughing funny meme',
            'i cant breathe laughing',
            'rolling on floor laughing funny',
        ],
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
        queries: ['teasing tongue out cute playful', 'leu leu tease meme', 'playful smug cat'],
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
        queries: [
            'cute couple love heart hug',
            'bubu dudu love',
            'milk and mocha bear love',
            'cute cat love heart',
        ],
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
        queries: ['miss you cute cat love', 'miss you bubu dudu', 'missing you sad cute'],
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
        queries: ['cute warm hug couple cuddle', 'bubu dudu hug', 'milk and mocha bear hug'],
        triggers: [
            'ôm', 'ôm ôm', 'hug', 'vỗ về', 'an ủi', 'dỗ', 'dỗ đi', 'mệt quá', 'mệt mỏi', 'mệt xỉu',
            'áp lực', 'đuối', 'đuối quá', 'ốm', 'bệnh rồi', 'stress',
        ],
        fallbackIds: ['3ZnBrkqoaI2hq', 'od5H3PmEG5EVq', 'lrr9rHuoJOE0w'],
    },
    {
        topic: 'kiss',
        headline: 'Tâm trạng: Hôn gió 😘',
        queries: ['cute blow kiss love', 'bubu dudu kiss', 'kiss mwah cute cat'],
        triggers: ['hôn', 'hun', 'chụt', 'chụt chụt', 'kiss', 'moah', 'muah', 'mlem môi', 'thơm cái'],
        fallbackIds: ['G3va31oEEnIkM', 'bGm9FuBCGg4SY', 'zkppEMFvRX5FC'],
    },
    {
        topic: 'beg',
        headline: 'Tâm trạng: Làm nũng nè 🥹',
        queries: ['please puppy eyes cute', 'begging cute cat please', 'pretty please cute bear'],
        triggers: [
            'nũng', 'nũng nịu', 'làm nũng', 'đi mà', 'đi mờ', 'nha nha', 'pls', 'plz', 'please',
            'xin xỏ', 'cho xin', 'cho em xin', 'cho anh xin', 'cầu xin', 'chiều em', 'chiều anh',
        ],
        fallbackIds: [],
    },
    {
        topic: 'shy',
        headline: 'Tâm trạng: Ngại ngùng & Đáng yêu 😳',
        queries: ['cute shy blush love', 'blushing cute bear', 'shy hide face cat'],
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
        queries: ['cute pout angry cat couple', 'bubu dudu angry', 'hmph pout cute'],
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
        queries: ['jealous side eye cute', 'jealous suspicious cat', 'side eye look meme'],
        triggers: [
            'ghen', 'ghen tuông', 'ghen rồi', 'ghen ghê', 'ghen tị', 'ai vậy', 'ai dạ', 'ai đấy',
            'đi với ai', 'nhắn với ai', 'với ai',
        ],
        fallbackIds: [],
    },
    {
        topic: 'sorry',
        headline: 'Tâm trạng: Xin lỗi & Năn nỉ 🙏',
        queries: ['cute sorry puppy eyes please', 'sorry bubu dudu', 'apologize cute cat'],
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
        queries: ['crying sad cute cat', 'crying bubu dudu', 'sad cute hamster'],
        triggers: [
            'khóc', 'khóc ròng', 'khóc lóc', 'huhu', 'hu hu', 'hic', 'hix', 'hức', 'hức hức', 'buồn', 'bùn',
            'bùn quá', 'buồn quá', 'buồn ghê', 'tủi', 'tủi thân', 'oan', 'đau lòng', 'rớt nước mắt', 'sad',
            'tổn thương', 'chạnh lòng', 'nghẹn',
        ],
        fallbackIds: ['OPU6wzx8JrHna', 'd2lcHJTG5Tscg', 'L95W4wv8nnb9K'],
    },
    {
        topic: 'sigh',
        headline: 'Tâm trạng: Hết pin, thở dài 😮‍💨',
        queries: ['tired sigh cute cat', 'exhausted lazy cat meme', 'low battery tired meme'],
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
        queries: ['bruh facepalm cat', 'speechless eye roll meme', 'no words reaction meme'],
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
        queries: ['awkward embarrassed cringe', 'awkward monkey puppet', 'cringe awkward cat'],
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
        queries: ['shocked surprised cute cat', 'wait what confused meme', 'omg shocked reaction'],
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
        queries: ['suspicious sus cat look', 'hmm thinking suspicious meme', 'sus side eye cat'],
        triggers: ['hmm', 'sus', 'khả nghi', 'nghi quá', 'sai sai', 'có gì đó sai sai', 'thấy sai sai'],
        fallbackIds: [],
    },
    {
        topic: 'excited',
        headline: 'Tâm trạng: Hóng & Phấn khích 🎉',
        queries: ['excited happy dance cute', 'lets go hype celebrate cat', 'yay excited jumping'],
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
        queries: ['thumbs up approve cute cat', 'nice good job meme', 'slay yes queen cat'],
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
        queries: ['busy working typing cat', 'working hard computer meme', 'overwhelmed busy cat typing'],
        triggers: [
            'bận quá', 'bận lắm', 'bận rộn', 'đang bận', 'đang họp', 'họp hành', 'tăng ca', 'deadline',
            'dí deadline', 'ngập deadline', 'ngập việc', 'nhiều việc quá', 'bù đầu', 'đi làm', 'làm việc',
        ],
        fallbackIds: [],
    },
    {
        topic: 'omw',
        headline: 'Lời nhắn: Đang tới liền 🏃',
        queries: ['running on my way cute', 'omw running cat', 'hurry running cute'],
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
        queries: ['cute good night sleepy', 'good night bubu dudu', 'sleepy cat good night'],
        triggers: [
            'ngủ', 'ngủ ngon', 'ngủ ngoan', 'buồn ngủ', 'bùn ngủ', 'đi ngủ', 'khò', 'khò khò', 'good night',
            'g9', 'oáp', 'mơ đẹp', 'ngủ nhé', 'ngủ đi', 'ngủ sớm', 'ngủ thôi', 'zzz',
        ],
        fallbackIds: ['mguPrVJAnEHIY', '3o6fJ5LANL0x31R1Ic', 'l3M7smiKhkOcw'],
    },
    {
        topic: 'morning',
        headline: 'Lời chào: Buổi sáng tốt lành ☀️',
        queries: ['cute good morning wave', 'good morning bubu dudu', 'good morning cat cute'],
        triggers: [
            'chào', 'chào buổi sáng', 'buổi sáng', 'good morning', 'hello', 'hi', 'hí lô', 'hế lô',
            'hí anh', 'hí em', 'dậy chưa', 'thức dậy', 'dậy đi', 'sáng rồi',
        ],
        fallbackIds: ['3oriO0OEd9QIDdllqo', 'C23cMUqoZdqMg', 'xT9IgG50Fb7Mi0prBC'],
    },
    {
        topic: 'food',
        headline: 'Chủ đề: Đói bụng & Ăn uống 🍜',
        queries: ['hungry food cute eating', 'yummy eating cute cat', 'hungry waiting food meme'],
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
        queries: ['excited date night couple', 'lets go date cute couple', 'going out excited cute'],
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
        queries: ['cute bye bye wave', 'bye bubu dudu', 'bye cat wave'],
        triggers: [
            'bye', 'bai', 'bai bai', 'bái bai', 'tạm biệt', 'pp', 'đi đây', 'gặp sau', 'off đây', 'off nha',
            'out đây', 'về đây', 'về nha', 'về thôi',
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
const TRIGGERS = COUPLE_TOPICS.flatMap((rule) =>
    rule.triggers.map((trigger) => ({ rule, words: splitWords(trigger).map(squash) })),
).sort((a, b) => b.words.length - a.words.length);

// Gõ có dấu thì phải đúng dấu ("đói" khác "dỗi"); gõ không dấu thì so bản không dấu
const sameWord = (typed: string, trigger: string): boolean =>
    typed === trigger ||
    (typed === stripMarks(typed) && squash(typed) === squash(stripMarks(trigger)));

const findRule = (topic: string) => COUPLE_TOPICS.find((r) => r.topic === topic) || null;

// Mỗi chủ đề có vài cách tìm (meme, mèo, gấu Bubu Dudu...). Chọn ngẫu nhiên 1 lần
// cho cả phiên để kết quả ổn định khi người dùng đang gõ nhưng vẫn mới mẻ giữa các lần mở app.
const pickedQuery = new Map<string, string>();
const pickQuery = (rule: TopicRule): string => {
    const list = rule.queries;
    if (list.length <= 1) return list[0] || '';
    let q = pickedQuery.get(rule.topic);
    if (!q) {
        q = list[Math.floor(Math.random() * list.length)];
        pickedQuery.set(rule.topic, q);
    }
    return q;
};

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

        const hit = TRIGGERS.find((t) =>
            t.words.every((w, k) => i + k < words.length && sameWord(squash(words[i + k]), w)),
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
            query: pickQuery(directRule),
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
                    query: pickQuery(ctxRule),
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