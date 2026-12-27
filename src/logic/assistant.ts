// NLP lai — phần OFFLINE chạy ngay trên trình duyệt bằng nlp.js.
// Câu thao tác giao diện / tra cứu nhanh được hiểu tại máy (không gửi đi đâu, không độ trễ mạng).
// Câu hỏi tư vấn chuyên sâu (intent `consult`) hoặc không chắc chắn → chuyển lên Gemini qua backend.

import { containerBootstrap } from '@nlpjs/core'
import { Nlp } from '@nlpjs/nlp'
import { LangEn } from '@nlpjs/lang-en-min'
import type { Dish } from '../data'

export type Intent =
  | 'greet' | 'help'
  | 'nav.overview' | 'nav.menu' | 'nav.catalog' | 'nav.progress' | 'nav.profile' | 'nav.settings'
  | 'view.week' | 'view.day' | 'day.next' | 'day.prev' | 'week.next' | 'week.prev'
  | 'menu.share' | 'menu.pdf' | 'goal.open'
  | 'info.kcal' | 'info.protein' | 'info.bmi'
  | 'dish.add' | 'dish.info' | 'dish.remove' | 'dish.create'
  | 'suggest.protein' | 'suggest.lowcal' | 'suggest.vegan' | 'suggest.safe' | 'suggest.day' | 'suggest.combo'
  | 'consult'

export type Slot = 'main-0' | 'main-1' | 'main-2' | 'snack-0' | 'snack-1'

export type Interpretation = {
  /** null = không xử lý được tại máy → gửi lên Gemini */
  intent: Intent | null
  score: number
  dish?: Dish
  slot?: Slot
}

/** Mẫu câu huấn luyện. Thêm câu vào đây để trợ lý hiểu thêm cách nói. */
const CORPUS: Record<Intent, string[]> = {
  greet: ['xin chào', 'chào bạn', 'hello', 'hi nutri', 'chào buổi sáng'],
  help: ['bạn làm được gì', 'hướng dẫn sử dụng', 'tôi có thể hỏi gì', 'giúp tôi với', 'trợ giúp'],
  'nav.overview': ['mở trang tổng quan', 'về trang chủ', 'xem tổng quan', 'quay lại trang đầu'],
  'nav.menu': ['mở thực đơn', 'xem thực đơn', 'tôi muốn xem thực đơn', 'chuyển sang trang thực đơn', 'xem lịch ăn', 'mở kế hoạch bữa ăn'],
  'nav.catalog': ['mở danh sách món ăn', 'xem thư viện món', 'xem tất cả các món', 'mở trang món ăn'],
  'nav.progress': ['mở trang tiến độ', 'xem tiến độ của tôi', 'xem biểu đồ cân nặng', 'xem kết quả giảm cân'],
  'nav.profile': ['mở hồ sơ', 'xem hồ sơ của tôi', 'sửa hồ sơ sức khỏe', 'cập nhật dị ứng', 'đổi cân nặng chiều cao'],
  'nav.settings': ['mở cài đặt', 'vào phần cài đặt', 'chỉnh nhắc nhở', 'tắt nhắc uống nước'],
  'view.week': ['xem cả tuần', 'hiện thực đơn tuần', 'chuyển sang xem tuần', 'xem lịch 7 ngày'],
  'view.day': ['xem theo ngày', 'chuyển sang xem ngày', 'hiện thực đơn từng ngày'],
  'day.next': ['xem món ngày mai', 'xem ngày mai', 'mở ngày mai', 'ngày mai', 'sang ngày tiếp theo', 'xem ngày hôm sau', 'qua ngày sau'],
  'day.prev': ['hôm qua', 'quay lại ngày trước', 'xem ngày hôm trước'],
  'week.next': ['tuần sau', 'sang tuần tiếp theo', 'xem tuần tới'],
  'week.prev': ['tuần trước', 'quay lại tuần trước', 'xem tuần vừa rồi'],
  'menu.share': ['chia sẻ thực đơn', 'gửi thực đơn cho bạn', 'lấy link thực đơn', 'copy đường dẫn thực đơn', 'gửi link cho mẹ'],
  'menu.pdf': ['xuất danh sách đi chợ', 'in danh sách mua sắm', 'tải pdf đi chợ', 'cần mua những gì', 'xuất file pdf', 'danh sách nguyên liệu cần mua'],
  'goal.open': ['đặt mục tiêu', 'điều chỉnh lộ trình', 'tôi muốn giảm 3 kg', 'đổi mục tiêu cân nặng', 'tôi muốn tăng cân', 'thiết lập lộ trình giảm cân'],
  'info.kcal': ['hôm nay bao nhiêu calo', 'tổng calo hôm nay', 'tôi đã ăn bao nhiêu kcal', 'còn bao nhiêu calo', 'calo hôm nay thế nào'],
  'info.protein': ['tôi còn thiếu bao nhiêu đạm', 'lượng protein hôm nay', 'đạm hôm nay đủ chưa', 'macro hôm nay'],
  'info.bmi': ['chỉ số bmi của tôi', 'bmi bao nhiêu', 'tdee của tôi là bao nhiêu', 'mỗi ngày tôi cần bao nhiêu calo', 'bmr của tôi'],
  'dish.create': ['tạo món mới', 'tạo món gỏi cuốn', 'tạo giúp tôi món canh chua', 'nhờ tạo món bánh xèo', 'tạo công thức món ăn', 'thêm món mới vào danh sách', 'tạo món ăn của tôi', 'làm món mới'],
  'dish.add': ['thêm phở bò', 'thêm bún chả', 'xếp cháo gà', 'thêm món cá kho tộ', 'thêm phở bò vào bữa sáng', 'cho cháo gà vào bữa tối', 'xếp bún chả vào bữa trưa', 'thêm món này vào thực đơn', 'bữa phụ ăn chuối', 'đổi bữa tối thành cá kho tộ'],
  'dish.info': ['phở bò bao nhiêu calo', 'cháo gà có bao nhiêu đạm', 'món này có hợp với tôi không', 'bún chả có an toàn không', 'thành phần của cơm tấm', 'cá kho tộ ăn được không'],
  'dish.remove': ['bỏ bữa phụ', 'xóa món ở bữa phụ', 'không ăn bữa phụ nữa'],
  'suggest.protein': ['gợi ý món giàu đạm', 'món nào nhiều protein', 'tìm món nhiều đạm', 'muốn ăn thêm đạm'],
  'suggest.lowcal': ['gợi ý món ít calo', 'món nào ít kcal', 'món ăn kiêng nhẹ', 'món giảm cân'],
  'suggest.vegan': ['gợi ý món chay', 'món thuần chay', 'hôm nay ăn chay', 'món không có thịt'],
  'suggest.day': ['gợi ý thực đơn', 'gợi ý thực đơn hôm nay', 'lên thực đơn cho tôi', 'gợi ý thực đơn cả ngày', 'xếp thực đơn hôm nay giúp tôi', 'tạo thực đơn tự động', 'gợi ý bữa sáng trưa tối', 'lập thực đơn ngày mai', 'ngày mai nên ăn gì', 'mai ăn gì', 'ngày mai ăn gì', 'ngày mai tôi nên ăn gì', 'mai nên ăn món gì'],
  'suggest.combo': ['gợi ý combo', 'gợi ý combo bữa trưa', 'combo bữa tối', 'gợi ý combo bữa sáng có tráng miệng', 'bữa trưa có tráng miệng', 'gợi ý bữa trưa kèm trái cây', 'combo bữa tối kèm sữa chua', 'gợi ý mâm cơm bữa tối', 'lên combo bữa trưa', 'gợi ý một bữa đầy đủ', 'bữa tối ăn gì kèm tráng miệng', 'gợi ý tráng miệng', 'ăn gì tráng miệng', 'combo có hoa quả', 'bữa sáng kèm sữa chua'],
  'suggest.safe': ['gợi ý', 'gợi ý món', 'gợi ý cho tôi', 'gợi ý món ăn', 'có món nào ngon', 'hôm nay ăn gì', 'ăn gì bây giờ', 'món nào an toàn cho tôi', 'gợi ý món phù hợp hồ sơ', 'món ăn tốt cho tôi', 'đổi bữa tối ít natri', 'gợi ý món thay thế'],
  // Câu tư vấn chuyên sâu → luôn chuyển lên Gemini
  consult: [
    'người bị gout nên ăn gì', 'tiểu đường có được ăn trái cây không', 'tại sao tôi không giảm cân được',
    'mang thai nên kiêng gì', 'uống thuốc huyết áp có ăn bưởi được không', 'nhịn ăn tối có tốt không',
    'giải thích chế độ ăn keto', 'ăn nhiều đạm có hại thận không', 'làm sao để ngủ ngon hơn',
    'vì sao món này bị cảnh báo', 'tập gym nên ăn gì trước khi tập', 'bị đau dạ dày nên ăn uống thế nào',
    'phân tích chi tiết thực đơn', 'nên uống bao nhiêu nước mỗi ngày', 'lên kế hoạch ăn cho người cao tuổi',
    'vitamin c có trong thực phẩm nào', 'thực phẩm nào nhiều sắt', 'omega 3 có tác dụng gì', 'canxi có trong gì',
    'chất xơ giúp gì cho cơ thể', 'ăn muối nhiều có sao không', 'trẻ em nên ăn bao nhiêu đạm', 'có nên ăn sáng không',
  ],
}

const THRESHOLD = 0.8

/** Bỏ dấu, thường hóa để so khớp tên món khi người dùng gõ không dấu. */
export const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim()

function findDish(text: string, dishes: Dish[]): Dish | undefined {
  const t = ` ${fold(text)} `
  let best: Dish | undefined
  for (const d of dishes) {
    const name = fold(d.name.replace(/\(.*?\)/g, ''))
    if (name.length >= 3 && t.includes(` ${name} `.replace(/\s+/g, ' ')) && (!best || name.length > fold(best.name).length)) best = d
  }
  if (best) return best
  // Gọi tắt theo phần đầu tên ("sữa chua" → Sữa chua không đường): chọn món tên ngắn nhất bắt đầu bằng cụm đó
  const short = dishes
    .filter((d) => { const words = fold(d.name.replace(/\(.*?\)/g, '')).split(' '); return words.length > 2 && t.includes(` ${words.slice(0, 2).join(' ')} `) })
    .sort((a, b) => a.name.length - b.name.length)[0]
  if (short) return short
  // Thử khớp không cần ranh giới từ (VD "phởbò" hiếm gặp) — chỉ với tên dài
  return dishes.find((d) => fold(d.name).length >= 6 && t.includes(fold(d.name)))
}

function findSlot(text: string): Slot | undefined {
  // Dùng chữ có dấu khi có thể: "tôi" và "tối" giống nhau khi bỏ dấu
  const raw = text.toLowerCase()
  const t = fold(text)
  if (/bữa phụ|ăn vặt|ăn nhẹ/.test(raw) || /bua phu|an vat/.test(t)) return /chiều|tối/.test(raw) || /buoi chieu|bua phu toi/.test(t) ? 'snack-1' : 'snack-0'
  if (/sáng/.test(raw) || /bua sang|buoi sang/.test(t)) return 'main-0'
  if (/trưa/.test(raw) || /bua trua|buoi trua/.test(t)) return 'main-1'
  if (/tối/.test(raw) || /bua toi|buoi toi/.test(t)) return 'main-2'
  return undefined
}

export async function createAssistant(dishes: Dish[]) {
  const container = await containerBootstrap()
  container.use(Nlp)
  container.use(LangEn) // bộ tách từ mặc định; tiếng Việt tách theo khoảng trắng
  const nlp = container.get('nlp')
  nlp.settings.autoSave = false
  nlp.settings.log = false
  nlp.addLanguage('vi')
  for (const [intent, utterances] of Object.entries(CORPUS)) {
    for (const u of utterances) {
      nlp.addDocument('vi', u, intent)
      nlp.addDocument('vi', fold(u), intent) // bản không dấu
    }
  }
  await nlp.train()

  return async function interpret(text: string): Promise<Interpretation> {
    const result = await nlp.process('vi', text)
    const intent = (result.intent && result.intent !== 'None' ? result.intent : null) as Intent | null
    const score = Number(result.score) || 0
    const dish = findDish(text, dishes)
    const slot = findSlot(text)
    // Có tên món + từ hỏi về calo/thành phần mà mô hình chưa chắc → coi là tra cứu món
    if (dish && (!intent || score < THRESHOLD) && /calo|kcal|dam|protein|an toan|an duoc|thanh phan|bao nhieu/.test(fold(text))) {
      return { intent: 'dish.info', score: 0.75, dish, slot }
    }
    // "tạo món …" → mở form tạo món (Gemini tạo công thức)
    if (/^(nho |giup toi |hay )?(tao|lam) (giup (toi )?)?(mon|cong thuc)\b/.test(fold(text))) return { intent: 'dish.create', score: 1, dish: undefined, slot }
    // "thêm/xếp <tên món> …" có tên món rõ ràng → xếp món, kể cả khi mô hình chưa chắc
    if (dish && /^(them|xep|cho|bo sung)\b/.test(fold(text)) && intent !== 'dish.info') return { intent: 'dish.add', score: Math.max(score, 0.8), dish, slot }
    // "bỏ/xóa <tên món> khỏi bữa…" → bỏ đúng món đó
    if (dish && /^(bo|xoa|loai|bot)\b/.test(fold(text)) && !/^bo sung\b/.test(fold(text))) return { intent: 'dish.remove', score: Math.max(score, 0.8), dish, slot }
    // "combo", "tráng miệng", "mâm cơm" → gợi ý cả bữa nhiều món
    if (/\bcombo\b|trang mieng|mam com|bua day du/.test(fold(text)) && !/^(them|xep|bo|xoa)\b/.test(fold(text))) return { intent: 'suggest.combo', score: Math.max(score, 0.9), dish, slot }
    if (!intent || intent === 'consult' || score < THRESHOLD) return { intent: null, score, dish, slot }
    return { intent, score, dish, slot }
  }
}

export type Interpret = Awaited<ReturnType<typeof createAssistant>>
