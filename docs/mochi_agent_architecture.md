# Mochi Agent Architecture
### Lấy cảm hứng từ OpenClaw — Áp dụng cho Giáo dục

---

## OpenClaw làm gì mà hay?

OpenClaw (Peter Steinberger) là agent tự chủ với 3 điểm cốt lõi:

| Đặc điểm OpenClaw | Áp dụng cho Mochi |
|---|---|
| **MEMORY.md** — file dài hạn lưu sở thích, thói quen user | → **ChildProfile** — tính cách, sở thích, phong cách học |
| **Daily Logs** — ghi chép theo ngày | → **LessonJournal** — ghi chú mỗi buổi học |
| **ReAct Loop** — Suy nghĩ → Gọi tool → Nhận kết quả → Tiếp | → AI tự quyết khi nào lấy bài, khi nào lưu, khi nào search |
| **Skill Architecture** — thư mục skill với metadata | → **Curriculum nodes** — mỗi lesson = 1 "skill" AI load on-demand |
| **Vector + Full-text search** — tìm kiếm memory cũ | → **search_curriculum** + **recall_memory** |

---

## Kiến trúc 4 lớp

```
┌─────────────────────────────────────────────────────────┐
│  LAYER 1: CORE IDENTITY (System Prompt — gọn, cố định) │
│                                                         │
│  "Bạn là Mochi. Bạn là gia sư cá nhân cho trẻ em."    │
│  + AI Rules từ giáo trình                              │
│  + Scenario                                             │
│  + "LUÔN gọi recall_memory đầu tiên"                   │
│  + "LUÔN gọi get_lesson_content trước khi dạy"         │
│                                                         │
│  KHÔNG chứa: nội dung bài, lịch sử bé, profile bé     │
└─────────────────────────────────────────────────────────┘
                           ↕ tools
┌─────────────────────────────────────────────────────────┐
│  LAYER 2: MEMORY SYSTEM (3 tầng, lưu DB)               │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │ 🧒 Child Profile (dài hạn, tích lũy)            │   │
│  │                                                   │   │
│  │ personality: "Nhút nhát, hay im khi không biết"  │   │
│  │ interests: "Thích T-Rex, thích màu xanh"        │   │
│  │ learningStyle: "Học nhanh qua lặp lại"           │   │
│  │ notableQuotes: "Mochi có ăn được không?"         │   │
│  │ strengths: "Phát âm tốt, nhớ nhanh từ vựng"     │   │
│  │ weaknesses: "Hay mất tập trung sau 5 phút"      │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │ 📔 Lesson Journal (mỗi buổi học, append-only)    │   │
│  │                                                   │
│  │ 2026-04-19: Học Apple. Bé nhớ nhanh. Hào hứng.  │   │
│  │ 2026-04-20: Học Banana. Bé hỏi về T-Rex. Mệt.  │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │ 📚 Curriculum KB (giáo trình, read-only cho AI)  │   │
│  │                                                   │
│  │ Modules → Lessons (title, teachingGuide, status) │   │
│  │ Full-text search khi bé hỏi hoặc AI liên hệ    │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
└─────────────────────────────────────────────────────────┘
                           ↕ tools
┌─────────────────────────────────────────────────────────┐
│  LAYER 3: TOOL SYSTEM (9 tools)                         │
│                                                         │
│  🧠 Memory:     recall_memory                           │
│                  update_child_profile                    │
│                  save_session_summary                    │
│                                                         │
│  🧭 Navigation: get_lesson_content                      │
│                  get_curriculum_map                      │
│                  search_curriculum                       │
│                                                         │
│  👁️ Observation: mark_node_mastered                     │
│                   update_ai_notes                        │
│                   report_struggle                        │
│                                                         │
└─────────────────────────────────────────────────────────┘
                           ↕
┌─────────────────────────────────────────────────────────┐
│  LAYER 4: SESSION INFRASTRUCTURE                        │
│                                                         │
│  contextWindowCompression: { slidingWindow: {} }        │
│  sessionResumption: { handle: previousHandle }          │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## Memory chi tiết — Lấy cảm hứng từ OpenClaw

### Tại sao cần 3 tầng?

OpenClaw có MEMORY.md (dài hạn) + Daily Logs (ngắn hạn). Mochi cần tương tự:

| Tầng | OpenClaw tương đương | Mochi | Ai đọc/ghi |
|---|---|---|---|
| **Child Profile** | MEMORY.md | Tính cách, sở thích, phong cách học | AI ghi, AI đọc, GV/phụ huynh xem |
| **Lesson Journal** | Daily Logs | Tóm tắt mỗi buổi + mood | AI ghi cuối buổi, AI đọc đầu buổi |
| **Curriculum KB** | Skills folder | Giáo trình: modules, lessons, guides | GV viết, AI đọc qua tool |

### Cách AI tự mở rộng memory

```
Buổi 1:
  AI gọi recall_memory()
  ← Profile trống, Journal trống
  
  Bé nói: "Con thích khủng long!"
  AI gọi → update_child_profile({ interests: "Thích khủng long" })
  
  Bé yên lặng lâu khi không biết đáp án
  AI gọi → update_child_profile({ personality: "Im lặng khi gặp khó" })
  
  Cuối buổi:
  AI gọi → save_session_summary({ 
    summary: "Học Apple. Bé nhớ nhanh. Phát âm tốt.",
    mood: "vui vẻ"
  })

Buổi 2:
  AI gọi recall_memory()
  ← Profile: { interests: "khủng long", personality: "im khi gặp khó" }
  ← Journal: ["Buổi 1: Học Apple, vui vẻ, phát âm tốt"]
  
  AI: "Chào bé An! Mochi nhớ bé thích khủng long lắm!
       Hôm nay mình học Banana nhé — con khủng long 
       ăn chuối Banana nè!"
  
  Bé hỏi: "Apple là gì nhỉ Mochi?"
  AI gọi → search_curriculum("Apple")
  ← { title: "Apple", guide: "...", status: "mastered" }
  AI: "Apple là quả táo đó bé! Hôm trước bé nói giỏi lắm rồi!"

Buổi 5:
  Profile đã dày:
  {
    interests: "Khủng long, ô tô, màu xanh",
    personality: "Nhút nhát lúc đầu, dần ấm lên. Im khi gặp khó.",
    learningStyle: "Thích khi được khen. Nhớ tốt qua lặp lại.",
    strengths: "Phát âm rõ. Nhớ nhanh từ vựng đơn.",
    weaknesses: "Mất tập trung sau 5 phút. Khó phân biệt màu tương tự.",
    notableQuotes: "Mochi có ăn được không? | T-Rex có biết tiếng Anh không?"
  }
```

---

## Schema DB mới

```prisma
model ChildProfile {
  id             String   @id @default(cuid())
  childId        String   @unique
  child          User     @relation(fields: [childId], references: [id])
  personality    String?  // AI tự ghi
  interests      String?  // AI tự ghi
  learningStyle  String?  // AI tự ghi
  strengths      String?  // AI tự ghi
  weaknesses     String?  // AI tự ghi
  notableQuotes  String?  // Câu nói hay ho của bé
  updatedAt      DateTime @updatedAt
}

model ChildMemoryEntry {
  id          String   @id @default(cuid())
  childId     String
  child       User     @relation(fields: [childId], references: [id])
  type        String   // "session_summary" | "observation" | "milestone"
  content     String   // Nội dung tóm tắt
  mood        String?  // Tâm trạng bé
  lessonTitle String?  // Bài nào
  createdAt   DateTime @default(now())
}
```

> [!NOTE]
> `ChildProfile` = OpenClaw's MEMORY.md — 1 record duy nhất per child, AI append vào.
> `ChildMemoryEntry` = OpenClaw's Daily Logs — nhiều entry, theo thời gian.

---

## Tool specs

### 🧠 `recall_memory`
**Gọi khi**: Đầu session (BẮT BUỘC).

```
Input: { childId, curriculumId }
Output: {
  profile: { personality, interests, learningStyle, strengths, weaknesses, quotes },
  recentJournal: [ last 5 session summaries ],
  currentLesson: { nodeId, title, status, attempts }
}
```

### 🧠 `update_child_profile`  
**Gọi khi**: AI phát hiện tính cách/sở thích mới. **Append, không overwrite.**

```
Input: { childId, field: "interests" | "personality" | ..., value: "Thích T-Rex" }
Output: { ok: true }

BE logic: profile[field] = profile[field] + "\n" + value  // append
```

### 🧠 `save_session_summary`
**Gọi khi**: Cuối buổi hoặc mỗi ~5 phút.

```
Input: { childId, curriculumId, summary, mood?, lessonTitle? }
Output: { ok: true }

BE logic: Tạo ChildMemoryEntry mới
```

### 🧭 `get_lesson_content`
**Gọi khi**: Đầu session, sau navigate.

```
Input: { nodeId? }  // null = lấy current lesson
Output: { nodeId, title, description, teachingGuide, attempts, aiNotes }
```

### 🧭 `get_curriculum_map`
**Gọi khi**: AI cần biết tổng quan.

```
Input: { curriculumId }
Output: { 
  modules: [{ 
    title, 
    lessons: [{ id, title, status, mastered? }] 
  }]
}
```

### 🔍 `search_curriculum`
**Gọi khi**: Bé hỏi về nội dung bất kỳ, AI liên hệ kiến thức.

```
Input: { curriculumId, query: "quả màu đỏ" }
Output: [{ nodeId, title, description, teachingGuide, status }]  // top 3
```

---

## Kế hoạch implement

### Phase 1: Memory Layer 🧠
1. Schema: thêm `ChildProfile` + `ChildMemoryEntry`
2. `recall_memory` tool + endpoint
3. `update_child_profile` tool + endpoint  
4. `save_session_summary` tool + endpoint (thay thế save_session_memory cũ)
5. Rút gọn system prompt — bỏ lesson content, bỏ child history

### Phase 2: Navigation Layer 🧭
6. `get_lesson_content` tool + endpoint
7. `get_curriculum_map` tool + endpoint
8. `search_curriculum` tool + endpoint (text match MVP)
9. Bỏ logic đóng/mở session khi đổi bài

### Phase 3: Session Resilience 🔄
10. Enable `contextWindowCompression`
11. Implement `sessionResumption` 
12. Handle `goAway` → auto-resume
13. FE lưu resumption handle

> [!IMPORTANT]
> Sự khác biệt lớn nhất so với chatbot:
> **AI không nhận được context — AI tự đi lấy context.**
> Giống gia sư mở giáo trình ra xem, ghi sổ, nhớ học trò.
