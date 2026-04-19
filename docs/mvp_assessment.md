# Đánh giá MVP Mochi AI Tutor

## Những gì đã có

```
┌─────────────────────────────────────────────────────┐
│  TEACHER       │  CHILD            │  PARENT         │
│                │                   │                 │
│  Composer 3-col│  Gemini Live      │  Progress tree  │
│  Tree + Editor │  Voice AI         │  AI notes       │
│  + Config bar  │  9 Agent tools    │  Struggle alert │
│                │  RAG search       │                 │
│                │  Memory system    │                 │
└─────────────────────────────────────────────────────┘
                         │
              ┌──────────┴──────────┐
              │   BACKEND           │
              │                     │
              │  Hono + Prisma      │
              │  SQLite + Embedding │
              │  Gemini Live API    │
              │  9 Agent endpoints  │
              └─────────────────────┘
```

---

## Điểm mạnh 🟢

| Cái | Tại sao mạnh |
|---|---|
| **Agent Architecture** | 9 tools, AI tự chủ — không phải chatbot đơn thuần |
| **Memory System** | ChildProfile + Journal — AI nhớ bé xuyên phiên, giống gia sư thật |
| **RAG Embedding** | Semantic search giáo trình — bé hỏi gì AI tìm được |
| **Lean Prompt** | System prompt gọn, AI tự lấy context qua tools — scale được |
| **Teacher Composer** | 3-column layout chuyên nghiệp, save đầy đủ |
| **Data Model** | Prisma schema chặt chẽ, relationship rõ ràng |

## Điểm yếu / Rủi ro 🔴

| Vấn đề | Mức nghiêm trọng | Ghi chú |
|---|---|---|
| **Chưa test thực tế** | 🔴 Cao | AI có thực sự gọi đúng tools theo đúng thứ tự không? |
| **Auth giả** | 🔴 Cao | localStorage, không JWT, không session |
| **UI Child quá đơn giản** | 🟡 Trung bình | Chỉ có sóng âm thanh, chưa có visual engagement cho trẻ |
| **Không có error boundary** | 🟡 Trung bình | Tool call fail → AI không biết xử lý thế nào |
| **Chưa có Session Resumption** | 🟡 Trung bình | Bé thoát app → mất session, phải bắt đầu lại |
| **Embedding chỉ cho curriculum** | 🟢 Thấp | Chưa embed ChildMemoryEntry (đã có field, chưa active) |
| **Chưa có analytics** | 🟡 Trung bình | GV/phụ huynh không thấy trend, chỉ thấy trạng thái hiện tại |

---

## Post-MVP Roadmap (Kỹ thuật / Sản phẩm)

### Tầng 1: Stability — "Làm cho nó thực sự chạy" 🔧

| Feature | Mô tả | Impact |
|---|---|---|
| **Real-world test** | Test 5-10 buổi thực tế, xem AI gọi tools đúng không | 🔴 Critical |
| **Error handling** | Retry logic khi tool fail, fallback khi embedding service down | 🔴 Critical |
| **Session Resumption** | Lưu resumption handle, bé quay lại tiếp tục (Gemini native) | 🟡 High |
| **GoAway handling** | Khi WebSocket sắp đóng → auto-save memory → reconnect | 🟡 High |
| **Auth thật** | JWT hoặc OAuth, phân quyền teacher/parent/child | 🟡 High |

### Tầng 2: Intelligence — "Làm cho AI thông minh hơn" 🧠

| Feature | Mô tả | Impact |
|---|---|---|
| **Memory Compaction** | Profile dài quá → tự tóm tắt, giữ key insights | 🟡 High |
| **Adaptive Difficulty** | AI tự điều chỉnh độ khó dựa trên pattern: bé master nhanh → skip dễ | 🟡 High |
| **Cross-curriculum learning** | Bé học nhiều giáo trình → AI liên hệ giữa các GT | 🟢 Medium |
| **Spaced Repetition** | AI tự ôn bài cũ theo đường cong quên (Ebbinghaus) | 🟡 High |
| **Multi-modal teaching** | Gửi hình ảnh/flashcard qua tool (Gemini hỗ trợ) | 🟢 Medium |
| **Voice analysis** | Phân tích phát âm bé (pitch, clarity) qua audio input | 🟢 Medium |

### Tầng 3: Experience — "Làm cho trẻ muốn quay lại" 🎨

| Feature | Mô tả | Impact |
|---|---|---|
| **Avatar Mochi animated** | Mochi nhảy nhót, thay đổi biểu cảm theo cuộc trò chuyện | 🟡 High |
| **Gamification** | Sao, huy chương, streak, level-up | 🟡 High |
| **Parent real-time view** | Phụ huynh xem live transcript khi bé đang học | 🟢 Medium |
| **Weekly report** | Email/noti tự động: "Tuần này bé An học 5 bài, mood chủ yếu vui vẻ" | 🟢 Medium |
| **Curriculum marketplace** | GV chia sẻ giáo trình, GV khác clone và customize | 🟢 Medium |
| **Mobile app** | React Native hoặc PWA — trẻ dùng tablet nhiều hơn PC | 🔴 Critical |

### Tầng 4: Scale — "Phục vụ nhiều người" ⚡

| Feature | Mô tả | Impact |
|---|---|---|
| **PostgreSQL + pgvector** | Thay SQLite, vector search native | 🟡 High |
| **Multi-LLM support** | Fallback Gemini → GPT-4o → Claude khi rate limit | 🟢 Medium |
| **CDN cho audio** | Cache phát âm chuẩn, giảm latency | 🟢 Medium |
| **Queue cho embedding** | Bull/BullMQ — embed async khi giáo trình lớn | 🟢 Medium |
| **Observability** | Log tool calls, measure latency, alert khi AI bất thường | 🟡 High |

---

## Câu hỏi mở cho bạn

1. **Test thực tế** — Bước tiếp theo nên là test AI với trẻ thật. AI có gọi `recall_memory` đầu tiên không? Có gọi `get_lesson_content` không? Hay bịa nội dung?

2. **Mobile** — Trẻ 3-5 tuổi không dùng PC. MVP cần PWA hoặc mobile app sớm.

3. **Visual engagement** — Giọng nói chưa đủ cho trẻ nhỏ. Cần hình ảnh, animation, nhân vật Mochi trên màn hình.

4. **Prompt tuning** — Hiện tại prompt dài ~500 token. Cần test xem AI có follow instructions tốt không, hay cần rút gọn/restructure.
