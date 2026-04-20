# Mochi v3 — Kế hoạch cải tiến Agent

> Dựa trên feedback chuyên gia. 5 thay đổi + 1 quyết định kiến trúc.

---

## Phase 1: Schema & Data Model (làm trước, nền tảng cho tất cả)

### 1A. Node model — thêm remedial + maxAttempts

```diff
model Node {
  ...
  teachingGuide  String?
  goal           String?
+ goalRubric     String?   // JSON structured rubric (checkpoints)
+ maxAttempts    Int       @default(5)
+ remedialNodeId String?   // ID bài dễ hơn khi bé fail
+ scenario       String?   // Bối cảnh riêng cho module (VD: "đi siêu thị")
  nodeType       String    @default("topic")
  ...
}
```

> **Quyết định kiến trúc**: `scenario` thêm vào Node, không xóa khỏi Curriculum. 
> Logic: Module có scenario riêng → dùng. Không có → fallback về Curriculum.scenario.

### 1B. NodeProgress — thêm struggle tracking

```diff
model NodeProgress {
  ...
  aiNotes     String?
+ struggles   String?   // JSON array: ["pronunciation of /æ/", "confuses with Orange"]
  masteredAt  DateTime?
  ...
}
```

---

## Phase 2: Tool Consolidation (10 → 6)

### Mapping cũ → mới

| Tool mới | Gộp từ | Khi nào gọi |
|----------|--------|-------------|
| `init_session` | recall_memory + get_lesson_content | Đầu session (1 lần) |
| `complete_lesson` | mark_node_mastered + get_curriculum_map + navigate_to_lesson | Khi bé đạt goal |
| `log_observation` | update_ai_notes + report_struggle | Giữa session |
| `update_child_profile` | (giữ nguyên) | Phát hiện tính cách mới |
| `save_session_summary` | (giữ nguyên, nhưng gọi từ BE khi WS đóng) | Auto khi disconnect |
| `search_curriculum` | (giữ nguyên) | Bé hỏi bài cũ |

### `init_session` — 1 call, trả hết context

```typescript
// Request: { childId, curriculumId }
// Response:
{
  profile: { personality, interests, ... },
  recentJournal: [...],
  learningSnapshot: { "Fruits": [...] },
  currentLesson: {
    nodeId, title, teachingGuide, goal, goalRubric,
    moduleName, moduleScenario,
    attempts, aiNotes, struggles
  }
}
```

### `complete_lesson` — 1 call, xử lý hết transition

```typescript
// Request: { childId, curriculumId, currentNodeId, notes }
// Backend tự động:
// 1. Mark current node mastered
// 2. Find next available lesson (skip mastered)
// 3. Nếu next lesson ở module khác → kèm scenario mới
// 4. Upsert progress cho bài mới
// Response:
{
  mastered: { nodeId, title },
  nextLesson: {
    nodeId, title, teachingGuide, goal, goalRubric,
    moduleName, moduleScenario
  } | null,  // null = hết giáo trình
  progress: { mastered: 5, total: 23 }
}
```

### `log_observation` — gộp notes + struggle

```typescript
// Request: { childId, nodeId, notes?, struggle? }
// struggle: { topic: "pronunciation /æ/", severity: "moderate" }
// Backend: append struggle vào NodeProgress.struggles JSON
```

---

## Phase 3: Goal Rubric

### Cấu trúc JSON

```json
{
  "description": "Bé phát âm được Apple và biết đó là quả táo",
  "checkpoints": [
    { "type": "pronunciation", "target": "apple", "minAttempts": 1 },
    { "type": "comprehension", "prompt": "Quả tròn, đỏ hoặc xanh, giòn — tiếng Anh là gì?" }
  ],
  "requireAll": true
}
```

### Checkpoint types

| Type | Mô tả | AI kiểm tra bằng |
|------|--------|-------------------|
| `pronunciation` | Bé phát âm đúng từ | Nghe bé nói, so sánh |
| `comprehension` | Bé hiểu nghĩa | Hỏi câu hỏi, bé trả lời đúng |
| `usage` | Bé dùng được trong câu | Bé tự tạo câu có từ đó |
| `recall` | Bé nhớ lại từ cũ | Quiz từ bài trước |
| `counting` | Bé đếm đúng | Nghe bé đếm |

### Prompt instruction

```
Each lesson has a "goalRubric" with specific checkpoints.
You MUST verify EACH checkpoint before calling complete_lesson.
Track which checkpoints the child has passed in your conversation.
If checkpoint type is "pronunciation" → listen for the target word.
If checkpoint type is "comprehension" → ask the prompt and verify answer.
Call complete_lesson ONLY when ALL required checkpoints are passed.
```

---

## Phase 4: Event-Based Session Save

### Thay đổi

```
CŨ:  AI gọi save_session_summary mỗi 5-6 lượt (fragile)
MỚI: Backend tự save khi WebSocket đóng
```

### Implementation

Frontend `child/page.tsx`:
```typescript
// Khi WebSocket close (bất kỳ lý do)
ws.onclose = () => {
  // Gửi REST call cuối cùng
  fetch('/api/agent/auto-save-session', {
    method: 'POST',
    body: JSON.stringify({ childId, curriculumId }),
    keepalive: true  // đảm bảo gửi dù tab đóng
  });
};
```

Backend: Lưu `lastActive` + status. AI vẫn CÓ THỂ gọi `save_session_summary` để ghi journal chi tiết — nhưng không bắt buộc.

---

## Phase 5: Enriched Snapshot

```json
{
  "Fruits": [
    {
      "title": "Apple",
      "status": "mastered",
      "struggles": ["pronunciation of /æ/"],
      "masteredAt": "2026-04-20"
    },
    {
      "title": "Banana",
      "status": "in_progress",
      "struggles": [],
      "attempts": 2
    }
  ]
}
```

Prompt rule:
```
When a child previously struggled with something (shown in learningSnapshot.struggles),
acknowledge their growth. Example: "Remember when /æ/ was tricky? You're so much better now!"
Use struggles to anticipate similar challenges in new lessons.
```

---

## Thứ tự triển khai

| Bước | Nội dung | Ảnh hưởng |
|------|----------|-----------|
| **1** | Schema changes (Phase 1) | DB migration |
| **2** | Tool consolidation (Phase 2) | BE handlers + FE tool dispatch + prompt |
| **3** | Seed data update (goal rubric) | Seed file |
| **4** | Event-based save (Phase 4) | FE WebSocket handler |
| **5** | Enriched snapshot (Phase 5) | BE recall handler |
| **6** | Composer UI update | FE rubric editor |

> [!WARNING]
> Phase 2 (tool consolidation) là thay đổi lớn nhất — ảnh hưởng: prompt, tool declarations, FE dispatch, BE handlers. Cần test kỹ.

---

## Câu hỏi trước khi implement

1. **goalRubric** — Giữ `goal` (free text) song song với `goalRubric` (structured)? Hay thay thế hoàn toàn?
   - **Đề xuất**: Giữ cả hai. `goal` = mô tả cho người đọc, `goalRubric` = cho AI chấm.

2. **Remedial flow** — Khi bé fail remedial lesson, quay lại bài gốc hay dừng?
   - **Đề xuất**: Dừng ở remedial, báo struggle cho giáo viên.

3. **Module scenario** — Cần cập nhật Composer UI ngay không?
   - **Đề xuất**: Có, thêm ô "Bối cảnh module" khi chọn node type = module.
