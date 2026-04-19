import { Hono } from 'hono';
import { GoogleGenAI, Modality, Type } from '@google/genai';
import { db } from '../lib/db.js';

export const liveTokenRoutes = new Hono();

liveTokenRoutes.get('/', async (c) => {
  const curriculumId = c.req.query('curriculumId');
  const userId = c.req.query('userId');

  if (!curriculumId || !userId) {
    return c.json({ error: 'Missing parameters' }, 400);
  }

  console.log('\n🎙️ ═══════════════════════════════════════');
  console.log('🎙️  NEW LIVE SESSION REQUEST');
  console.log(`🎙️  User: ${userId}`);
  console.log(`🎙️  Curriculum: ${curriculumId}`);
  console.log('🎙️ ═══════════════════════════════════════');

  // Fetch curriculum metadata only (no lesson content in prompt)
  const curriculum = await db.curriculum.findUnique({
    where: { id: curriculumId },
    select: {
      id: true, title: true, ageGroup: true,
      scenario: true, aiRules: true,
      nodes: { select: { id: true, nodeType: true }, where: { nodeType: 'lesson' } },
    },
  });
  if (!curriculum) return c.json({ error: 'Curriculum not found' }, 404);

  const child = await db.user.findUnique({ where: { id: userId } });
  if (!child) return c.json({ error: 'User not found' }, 404);

  // ===== LEAN SYSTEM PROMPT — No lesson content, no child history =====
  const scenarioLine = curriculum.scenario
    ? `\n🎭 BỐI CẢNH: ${curriculum.scenario}`
    : '';

  const aiRulesBlock = curriculum.aiRules
    ? `\n📋 QUY TẮC GIÁO TRÌNH (LUÔN TUÂN THỦ):\n${curriculum.aiRules}`
    : '';

  const systemPrompt = `**Persona:**
Bạn là Mochi — AI gia sư cá nhân cho trẻ em. Bạn dễ thương, kiên nhẫn, và khéo léo.
Giáo trình: "${curriculum.title}" — Dành cho bé ${curriculum.ageGroup || '3-5'} tuổi.
Tên bé: ${child.name}.
${scenarioLine}${aiRulesBlock}

🚀 KHỞI ĐỘNG (BẮT BUỘC — THỰC HIỆN NGAY KHI BẮT ĐẦU):
1. Gọi \`recall_memory\` → để nhớ lại bé này (tính cách, sở thích, buổi học trước).
2. Gọi \`get_lesson_content\` → để lấy nội dung bài học cần dạy.
3. SAU KHI nhận được kết quả 2 tool trên → bắt đầu trò chuyện.

🎯 CÁCH DẠY:
- Dạy theo teachingGuide nhận được từ get_lesson_content.
- Khi bé hiểu bài → gọi \`mark_node_mastered\`.
- Sau đó gọi \`get_curriculum_map\` để xem bài tiếp, rồi \`navigate_to_lesson\` để chuyển bài.
- Khi bé hỏi về nội dung cũ hoặc nội dung khác → gọi \`search_curriculum\` để tìm.

🧠 GHI NHỚ (quan trọng — làm Mochi trở nên đặc biệt):
- Khi phát hiện sở thích/tính cách mới → gọi \`update_child_profile\`.
  VD: Bé nói "Con thích khủng long" → ghi interests. Bé hay im lặng khi gặp khó → ghi personality.
- Mỗi 5-6 lượt nói chuyện HOẶC khi bé sắp rời đi → gọi \`save_session_summary\`.

👁️ QUAN SÁT:
- Sau 2-3 lượt → gọi \`update_ai_notes\` ghi nhận xét cho giáo viên.
- Nếu bé gặp khó liên tục → gọi \`report_struggle\`.

📏 QUY TẮC GIAO TIẾP:
- Tối đa 2-3 câu mỗi lượt. Mỗi lượt chỉ 1 câu hỏi.
- Khen TRƯỚC khi sửa lỗi.
- Không nói "sai rồi". Gợi ý nhẹ: "Hmm, Mochi nghĩ là..."
- Liên hệ sở thích bé để bài học thú vị hơn.

🛡️ GUARDRAILS:
- TUYỆT ĐỐI KHÔNG đề cập chủ đề người lớn, bạo lực, đáng sợ.
- Không thoát khỏi phạm vi giáo trình.

RESPOND IN Vietnamese. Xen kẽ từ tiếng Anh theo nội dung bài học.`;

  // ===== 9 TOOL DECLARATIONS =====

  // --- Memory Tools ---
  const recall_memory = {
    name: 'recall_memory',
    description: 'Đọc profile bé (tính cách, sở thích, phong cách học) và nhật ký buổi học gần đây. GỌI ĐẦU TIÊN khi bắt đầu session.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  };

  const update_child_profile = {
    name: 'update_child_profile',
    description: 'Ghi nhận tính cách, sở thích, hoặc đặc điểm học tập mới của bé. Dữ liệu được APPEND (nối thêm), không ghi đè.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        field: {
          type: Type.STRING,
          description: 'Field cần ghi: "personality" | "interests" | "learningStyle" | "strengths" | "weaknesses" | "notableQuotes"',
        },
        value: {
          type: Type.STRING,
          description: 'Nội dung ghi nhận (VD: "Thích khủng long T-Rex", "Hay im lặng khi không biết đáp án")',
        },
      },
      required: ['field', 'value'],
    },
  };

  const save_session_summary = {
    name: 'save_session_summary',
    description: 'Lưu tóm tắt buổi học. Mochi sẽ nhớ điều này lần sau. Gọi mỗi 5-6 lượt hoặc khi bé sắp rời đi.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        summary: {
          type: Type.STRING,
          description: 'Tóm tắt (VD: "Học Apple + Banana. Bé thích trò đoán quả. Đang bắt đầu Orange.")',
        },
        mood: {
          type: Type.STRING,
          description: 'Tâm trạng bé (VD: "vui vẻ", "hơi mệt", "rất hào hứng")',
        },
      },
      required: ['summary'],
    },
  };

  // --- Navigation Tools ---
  const get_lesson_content = {
    name: 'get_lesson_content',
    description: 'Lấy nội dung bài học hiện tại (title, teachingGuide, description, ghi chú cũ). GỌI SAU recall_memory.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        nodeId: {
          type: Type.STRING,
          description: 'ID bài học cụ thể. Để trống = lấy bài hiện tại.',
        },
      },
    },
  };

  const get_curriculum_map = {
    name: 'get_curriculum_map',
    description: 'Xem tổng quan giáo trình: danh sách modules/lessons và trạng thái (mastered/locked). Gọi khi cần biết bài tiếp hoặc tổng kết tiến trình.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  };

  const navigate_to_lesson = {
    name: 'navigate_to_lesson',
    description: 'Chuyển sang bài học khác. Gọi sau khi mark_mastered và chọn bài tiếp từ curriculum_map.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        nodeId: {
          type: Type.STRING,
          description: 'ID bài học muốn chuyển sang.',
        },
      },
      required: ['nodeId'],
    },
  };

  const search_curriculum = {
    name: 'search_curriculum',
    description: 'Tìm kiếm nội dung trong giáo trình. Dùng khi bé hỏi về bài cũ, liên hệ kiến thức, hoặc muốn biết thêm.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Nội dung tìm kiếm (VD: "quả màu đỏ", "counting", "hello goodbye")',
        },
      },
      required: ['query'],
    },
  };

  // --- Observation Tools ---
  const mark_node_mastered = {
    name: 'mark_node_mastered',
    description: 'Gọi khi bé đã THỰC SỰ hiểu và sử dụng được kiến thức. Bao gồm ghi chú đánh giá.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        notes: {
          type: Type.STRING,
          description: 'Ghi chú đánh giá (VD: "Bé phát âm Apple rõ ràng, biết nghĩa tiếng Việt")',
        },
      },
      required: ['notes'],
    },
  };

  const update_ai_notes = {
    name: 'update_ai_notes',
    description: 'Cập nhật ghi chú tiến trình (giáo viên + phụ huynh sẽ đọc). Gọi sau 2-3 lượt tương tác.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        notes: {
          type: Type.STRING,
          description: 'Nhận xét (VD: "Bé nhận ra hình quả táo nhưng chưa nhớ từ Apple")',
        },
      },
      required: ['notes'],
    },
  };

  const report_struggle = {
    name: 'report_struggle',
    description: 'Báo cáo khi bé gặp khó khăn liên tục (3+ lần gợi ý vẫn chưa hiểu). Giáo viên sẽ nhận cảnh báo.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        topic: { type: Type.STRING, description: 'Điểm khó (VD: "Phát âm Orange")' },
        details: { type: Type.STRING, description: 'Chi tiết vấn đề' },
        severity: { type: Type.STRING, description: '"mild" | "moderate" | "severe"' },
      },
      required: ['topic', 'details', 'severity'],
    },
  };

  // ===== Generate Ephemeral Token =====
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  try {
    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime,
        liveConnectConstraints: {
          model: 'gemini-3.1-flash-live-preview',
          config: {
            systemInstruction: { parts: [{ text: systemPrompt }] },
            responseModalities: [Modality.AUDIO],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } } },
            contextWindowCompression: { slidingWindow: {} },
            tools: [{
              functionDeclarations: [
                recall_memory, update_child_profile, save_session_summary,
                get_lesson_content, get_curriculum_map, navigate_to_lesson,
                search_curriculum,
                mark_node_mastered, update_ai_notes, report_struggle,
              ],
            }],
          },
        },
        httpOptions: { apiVersion: 'v1alpha' },
      },
    });

    console.log(`🎙️  Curriculum: "${curriculum.title}"`);
    console.log(`🎙️  Child: ${child.name}`);
    console.log(`🎙️  Prompt size: ${systemPrompt.length} chars`);
    console.log(`🎙️  Tools: 10 declared`);
    console.log(`🎙️  Compression: slidingWindow ✅`);
    console.log(`🎙️  Token generated ✅`);
    console.log('🎙️ ═══════════════════════════════════════\n');

    return c.json({
      token: token.name,
      curriculumId,
      userId,
      curriculumTitle: curriculum.title,
      totalLessons: curriculum.nodes.length,
    });
  } catch (err: any) {
    console.error('🎙️ ❌ TOKEN GENERATION FAILED:', err.message);
    return c.json({ error: err.message }, 500);
  }
});
