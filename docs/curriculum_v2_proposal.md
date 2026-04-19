# 🧠 Curriculum v2: Mind Map Architecture

## Vấn đề với v1 (hiện tại)

```mermaid
graph LR
    A["Node 1: Chào hỏi"] --> B["Node 2: Apple"]
    B --> C["Node 3: Banana"]
    C --> D["Node 4: Ôn tập"]
    B -.-> R["Remedial: Màu đỏ"]
    R -.-> C
```

| Vấn đề | Mô tả |
|---|---|
| **Script cứng** | Mỗi node = 1 kịch bản JSON 20+ dòng (context, opener, criteria, guidelines...) |
| **Keyword matching** | Chỉ check "bé có nói đúng từ X không" — không đánh giá hiểu biết thực sự |
| **Tuyến tính** | Node 1 → 2 → 3 → 4, không phản ánh được cấu trúc kiến thức |
| **Không linh hoạt** | Muốn dạy kỹ năng sống, cấu trúc câu? Phải viết lại toàn bộ logic |
| **Khó mở rộng** | Thêm 1 chủ đề = viết tay hàng chục node JSON |

---

## Thiết kế v2: Mind Map Tree

```mermaid
mindmap
  root["Tiếng Anh cho bé 3-5 tuổi"]
    Fruits
      Apple
      Banana
      Orange
      Watermelon
    Colors
      Red
      Yellow
      Green
      Blue
    Animals
      Cat
      Dog
      Fish
    Daily Phrases
      Hello & Goodbye
      Thank you
      Please
```

### Nguyên tắc thiết kế

1. **Node = Mục tiêu học**, không phải kịch bản hội thoại
2. **AI tự dẫn dắt** dựa trên `teachingGuide` ngắn gọn (1-3 câu)
3. **Tree structure** qua `parentId` — giáo viên xây dựng mind map, bé học theo nhánh
4. **AI đánh giá** thay vì keyword matching — gọi tool `mark_learned` khi thấy bé hiểu

---

## Schema mới

```diff
 model Node {
   id             String   @id @default(uuid())
   curriculumId   String
   curriculum     Curriculum @relation(...)
+  parentId       String?           // null = nhánh gốc (module)
+  parent         Node?  @relation("NodeTree", fields: [parentId], references: [id])
+  children       Node[] @relation("NodeTree")
   title          String             // Hiển thị trên mind map
-  config         String             // JSON phức tạp 20+ dòng
+  description    String?            // Mô tả ngắn cho phụ huynh
+  teachingGuide  String?            // 1-3 câu hướng dẫn AI dạy gì
+  nodeType       String @default("topic")  // "module" | "topic" | "lesson"
+  color          String?            // Màu bubble trên mind map
+  icon           String?            // Emoji icon
   order          Int?               // Thứ tự hiển thị giữa các siblings
-  isRemedial     Boolean
-  nextNodeId     String?
-  remedialNodeId String?
-  isLast         Boolean
   createdAt      DateTime @default(now())
 }

+model NodeProgress {
+  id          String   @id @default(uuid())
+  childId     String
+  child       User     @relation(...)
+  nodeId      String
+  node        Node     @relation(...)
+  status      String   @default("locked")  // "locked" | "available" | "in_progress" | "mastered"
+  attempts    Int      @default(0)
+  aiNotes     String?  // AI ghi chú: "Bé phát âm tốt nhưng chưa hiểu nghĩa"
+  masteredAt  DateTime?
+  updatedAt   DateTime @updatedAt
+
+  @@unique([childId, nodeId])
+}
```

---

## So sánh cách xây dựng giáo trình

### v1: Script cứng (hiện tại)
```typescript
// Giáo viên phải viết CHI TIẾT từng bước
const node = {
  title: 'Quả Táo',
  config: JSON.stringify({
    context: 'Mochi và bé đứng trước quầy táo...',
    ai_opener: '[curious] Oh nhìn kìa! Quả này tròn tròn...',
    goal: 'Bé nói được Apple và Red',
    pass_criteria: { type: 'keyword', required_keywords: ['apple', 'red'], match_mode: 'all' },
    tutor_guidelines: {
      on_pass: '[amazed] Đúng rồi! Apple!...',
      on_fail: '[curious] Hmm... A...pp...',
      max_attempts: 3,
      on_max_attempts: 'Chuyển sang ôn màu sắc...',
    },
  }),
};
// → 20+ dòng config cho MỖI bước nhỏ
```

### v2: Teaching Guide ngắn gọn (đề xuất)
```typescript
// Giáo viên chỉ cần viết 3 thứ
const node = {
  title: 'Apple',
  description: 'Bé học từ "Apple" và nhận biết quả táo',
  teachingGuide: 'Dạy bé từ "Apple". Cho bé thấy quả táo đỏ, hỏi bé biết tên tiếng Anh không. Khen khi bé nói đúng, gợi ý nhẹ nếu chưa biết.',
  nodeType: 'lesson',
  icon: '🍎',
};
// → 5 dòng. Xong. AI lo phần còn lại.
```

> [!TIP]
> Giáo viên có thể dạy **BẤT CỨ CHỦ ĐỀ GÌ** chỉ bằng cách thay đổi `teachingGuide`:
> - Cấu trúc câu: `"Dạy bé cách nói 'I want ___'. Cho bé chọn đồ ăn mình muốn rồi ghép câu."`
> - Kỹ năng sống: `"Dạy bé nói 'Thank you' khi được cho quà. Đóng vai tình huống ai đó tặng bé một món quà."`
> - Số đếm: `"Dạy bé đếm 1-5 bằng tiếng Anh. Đếm các quả táo trong giỏ."`

---

## Cách AI hoạt động với v2

### System Prompt Builder (mới)

```
Bạn là Mochi, gia sư AI dạy tiếng Anh cho trẻ 3-5 tuổi.

📚 BÀI HỌC HIỆN TẠI:
- Chủ đề: {node.title}
- Hướng dẫn: {node.teachingGuide}
- Thuộc module: {parentNode.title}

📊 LỊCH SỬ BÉ:
- Đã master: Apple ✅, Red ✅, Banana ✅
- Đang học: Orange
- Số lần thử bài này: {progress.attempts}
- Ghi chú AI lần trước: {progress.aiNotes}

🎯 NHIỆM VỤ:
1. Dạy theo hướng dẫn ở trên
2. Khi bé THỰC SỰ hiểu và sử dụng được → gọi mark_mastered()
3. Sau mỗi lượt, gọi update_notes(notes) để ghi lại nhận xét
4. Nếu bé gặp khó, điều chỉnh cách dạy, ĐỪNG lặp lại y nguyên
```

### Tool declarations (đơn giản hơn)

```typescript
const tools = [
  {
    name: 'mark_mastered',
    description: 'Gọi khi bé đã hiểu và sử dụng được kiến thức trong bài',
    parameters: {
      confidence: 'high | medium — mức độ tự tin của AI',
      notes: 'Ghi chú ngắn: bé hiểu tốt điểm gì, còn yếu gì'
    }
  },
  {
    name: 'update_notes', 
    description: 'Cập nhật ghi chú tiến trình sau mỗi phiên',
    parameters: {
      notes: 'Nhận xét của AI về phiên học này'
    }
  }
];
```

---

## Mind Map UI cho phụ huynh

```
        ┌─────────┐
        │ Fruits  │ ← Module (4/4 ✅)
        └────┬────┘
     ┌───────┼───────┬───────┐
   🍎✅    🍌✅    🍊🔄    🍉🔒
  Apple   Banana  Orange  Watermelon
 mastered mastered in_progress locked
```

| Trạng thái | Icon | Màu | Ý nghĩa |
|---|---|---|---|
| `locked` | 🔒 | Xám | Chưa mở khoá (phải hoàn thành node trước) |
| `available` | ⭕ | Trắng | Sẵn sàng học |
| `in_progress` | 🔄 | Vàng | Đang học, chưa master |
| `mastered` | ✅ | Xanh lá | Đã nắm vững |

> [!IMPORTANT]
> Phụ huynh mở app → thấy ngay mind map toàn bộ giáo trình → zoom vào từng nhánh → xem bé đã master những gì, đang ở đâu, AI đánh giá bé như thế nào (`aiNotes`).

---

## Ví dụ Seed Data mới

```typescript
// Chỉ cần THÊM NODE với title + teachingGuide — không cần script
const fruits = await db.node.create({
  data: {
    curriculumId: curr.id,
    title: 'Fruits',
    nodeType: 'module',
    description: 'Học tên các loại hoa quả bằng tiếng Anh',
    color: '#FF6B6B',
    icon: '🍓',
    order: 1,
  }
});

// Các lesson con
for (const fruit of [
  { title: 'Apple', icon: '🍎', guide: 'Dạy bé từ "Apple". Quả tròn, màu đỏ. Hỏi bé nhận ra chưa.' },
  { title: 'Banana', icon: '🍌', guide: 'Dạy bé từ "Banana". Quả dài cong, màu vàng, khỉ thích ăn.' },
  { title: 'Orange', icon: '🍊', guide: 'Dạy bé từ "Orange". Quả tròn, vắt nước uống được.' },
  { title: 'Watermelon', icon: '🍉', guide: 'Dạy bé từ "Watermelon". Quả to, vỏ xanh ruột đỏ.' },
]) {
  await db.node.create({
    data: {
      curriculumId: curr.id,
      parentId: fruits.id,
      title: fruit.title,
      icon: fruit.icon,
      teachingGuide: fruit.guide,
      nodeType: 'lesson',
    }
  });
}
```

> [!NOTE]
> Thêm module "Animals" mới? Chỉ cần 10 dòng code, không cần viết script AI nào cả.

---

## Tóm tắt thay đổi

| Khía cạnh | v1 (hiện tại) | v2 (đề xuất) |
|---|---|---|
| Cấu trúc | Danh sách tuyến tính | Tree (Mind Map) |
| Mỗi node cần | ~20 dòng JSON script | Title + 1-3 câu teachingGuide |
| AI behavior | Đọc kịch bản | Tự dẫn dắt theo hướng dẫn |
| Đánh giá | Keyword matching | AI tự đánh giá + ghi chú |
| Mở rộng | Rất khó | Thêm node = thêm 1 dòng |
| Hiển thị | Danh sách bài học | Mind Map tương tác |
| Phụ huynh xem | "Bé đã qua bài 3/6" | Mind map + AI notes chi tiết |
| Đa dạng chủ đề | Chỉ vocabulary | Bất kỳ: cấu trúc câu, kỹ năng sống... |

---

## ⚡ Các bước triển khai

1. **Cập nhật Schema** — Thêm `parentId`, `teachingGuide`, `nodeType`, `NodeProgress`; Bỏ `config`, `isRemedial`, `nextNodeId`, `remedialNodeId`
2. **Cập nhật Prompt Builder** — Đọc `teachingGuide` + `NodeProgress.aiNotes` thay vì parse JSON config
3. **Cập nhật Seed** — Viết seed mới theo cấu trúc tree
4. **Cập nhật API** — Endpoint trả về tree structure + progress cho frontend
5. **Mind Map UI** — Trang phụ huynh hiển thị mind map với trạng thái từng node
