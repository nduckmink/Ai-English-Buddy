/**
 * Seed v2 — Mind Map Curriculum: Tiếng Anh cho bé 3-5 tuổi
 * Cấu trúc: Curriculum → Module → Topic/Lesson
 */
import 'dotenv/config';
import { db } from './lib/db.js';
import { embedCurriculumNodes } from './services/curriculum-rag.js';

async function seed() {
  console.log('🌱 Seeding database v2...\n');

  // Cleanup
  await db.childMemoryEntry.deleteMany();
  await db.childProfile.deleteMany();
  await db.nodeEmbedding.deleteMany();
  await db.nodeProgress.deleteMany();
  await db.learningSession.deleteMany();
  await db.curriculumAssignment.deleteMany();
  await db.node.deleteMany();
  await db.curriculum.deleteMany();

  // 1. Users
  const teacher = await db.user.upsert({
    where: { email: 'teacher@test.com' },
    update: {},
    create: { email: 'teacher@test.com', name: 'Cô Mai', role: 'teacher' },
  });

  const parent = await db.user.upsert({
    where: { email: 'parent@test.com' },
    update: {},
    create: { email: 'parent@test.com', name: 'Chị Lan', role: 'parent' },
  });

  const child = await db.user.upsert({
    where: { email: 'child@test.com' },
    update: {},
    create: { email: 'child@test.com', name: 'Bé An', role: 'child', parentId: parent.id },
  });

  console.log(`👩‍🏫 Teacher: ${teacher.name} (${teacher.id})`);
  console.log(`👩 Parent: ${parent.name} (${parent.id})`);
  console.log(`👶 Child: ${child.name} (${child.id})\n`);

  // 2. Curriculum
  const curriculum = await db.curriculum.create({
    data: {
      teacherId: teacher.id,
      title: 'Tiếng Anh qua Quả & Màu sắc',
      description: 'Giáo trình tiếng Anh cơ bản cho bé 3-5 tuổi. Học qua trò chuyện với Mochi về hoa quả, màu sắc, số đếm và câu giao tiếp hàng ngày.',
      ageGroup: '3-5',
      scenario: 'Bé và Mochi đang cùng nhau đi siêu thị, khám phá các khu hàng khác nhau.',
      aiRules: `Nói chậm, rõ ràng, tối đa 2 câu mỗi lượt.
Dùng tiếng Việt là chính, chỉ xen tiếng Anh cho từ vựng cần dạy.
Không hỏi quá 1 câu hỏi mỗi lượt.
Khen bé TRƯỚC khi sửa lỗi.
Nếu bé im lặng, gợi ý nhẹ nhàng thay vì lặp lại câu hỏi.
Liên hệ bài cũ khi dạy bài mới (VD: dạy Orange thì nhắc Apple đã học).`,
    },
  });

  // ==============================
  // MODULE 1: Fruits (Hoa quả)
  // ==============================
  const modFruits = await db.node.create({
    data: {
      curriculumId: curriculum.id,
      title: 'Fruits',
      description: 'Học tên các loại hoa quả phổ biến bằng tiếng Anh',
      nodeType: 'module',
      sortOrder: 0,
    },
  });

  const fruits = [
    { title: 'Apple', guide: 'Dạy bé từ "Apple". Hỏi bé quả táo tiếng Anh là gì, gợi ý bằng âm "A...". Khen khi bé nói đúng. Mở rộng: "Apple is red" nếu bé giỏi.', sort: 0 },
    { title: 'Banana', guide: 'Dạy bé từ "Banana". So sánh với Apple đã học. Hỏi "Quả chuối dài dài màu vàng tiếng Anh là gì?". Gợi ý âm "Ba-na-na".', sort: 1 },
    { title: 'Orange', guide: 'Dạy bé từ "Orange". Liên hệ màu cam. Hỏi "Quả tròn tròn, màu cam, ngọt lắm, tiếng Anh gọi là gì?"', sort: 2 },
    { title: 'Watermelon', guide: 'Dạy bé từ "Watermelon". Giải thích water=nước, melon=dưa. Hỏi bé thích ăn dưa hấu không, rồi dạy cách nói.', sort: 3 },
    { title: 'Grape', guide: 'Dạy bé từ "Grape". Mô tả: quả nhỏ, mọc thành chùm, có màu tím. Cho bé đếm "one grape, two grapes".', sort: 4 },
    { title: 'Ôn tập Fruits', guide: 'Ôn lại tất cả hoa quả đã học. Chơi trò đố vui: Mochi mô tả quả, bé đoán tên tiếng Anh. Khen ngợi khi bé nhớ đúng.', sort: 5 },
  ];

  for (const f of fruits) {
    await db.node.create({
      data: {
        curriculumId: curriculum.id,
        parentId: modFruits.id,
        title: f.title,
        teachingGuide: f.guide,
        nodeType: 'lesson',
        sortOrder: f.sort,
      },
    });
  }

  // ==============================
  // MODULE 2: Colors (Màu sắc)
  // ==============================
  const modColors = await db.node.create({
    data: {
      curriculumId: curriculum.id,
      title: 'Colors',
      description: 'Nhận biết và gọi tên các màu sắc cơ bản',
      nodeType: 'module',
      sortOrder: 1,
    },
  });

  const colors = [
    { title: 'Red', guide: 'Dạy bé từ "Red". Liên hệ: Apple is red, xe cứu hỏa màu red. Hỏi bé thấy gì xung quanh màu đỏ.', sort: 0 },
    { title: 'Yellow', guide: 'Dạy bé từ "Yellow". Liên hệ: Banana is yellow, mặt trời yellow. Hỏi bé chỉ ra đồ vật màu vàng.', sort: 1 },
    { title: 'Green', guide: 'Dạy bé từ "Green". Liên hệ: cây xanh green, rau xanh green. Cho bé nói "Green tree".', sort: 2 },
    { title: 'Blue', guide: 'Dạy bé từ "Blue". Liên hệ: bầu trời blue, biển blue. Hỏi "The sky is..." để bé điền.', sort: 3 },
    { title: 'Purple', guide: 'Dạy bé từ "Purple". Liên hệ: Grape is purple. Pha trộn: Red + Blue = Purple.', sort: 4 },
    { title: 'Ôn tập Colors', guide: 'Ôn lại tất cả màu sắc. Trò chơi: Mochi nói tên hoa quả, bé nói màu sắc bằng tiếng Anh. VD: "Apple?" → "Red!"', sort: 5 },
  ];

  for (const cl of colors) {
    await db.node.create({
      data: {
        curriculumId: curriculum.id,
        parentId: modColors.id,
        title: cl.title,
        teachingGuide: cl.guide,
        nodeType: 'lesson',
        sortOrder: cl.sort,
      },
    });
  }

  // ==============================
  // MODULE 3: Numbers (Số đếm)
  // ==============================
  const modNumbers = await db.node.create({
    data: {
      curriculumId: curriculum.id,
      title: 'Numbers',
      description: 'Đếm số từ 1 đến 5 bằng tiếng Anh',
      nodeType: 'module',
      sortOrder: 2,
    },
  });

  const numbers = [
    { title: 'One & Two', guide: 'Dạy bé đếm One, Two. Dùng ngón tay đếm. Hỏi "How many eyes?" → "Two!". "How many nose?" → "One!"', sort: 0 },
    { title: 'Three & Four', guide: 'Dạy bé Three, Four. Đếm chân bàn (four legs), bánh xe (four wheels). Ôn lại One, Two, Three, Four.', sort: 1 },
    { title: 'Five & Counting', guide: 'Dạy bé Five. Đếm ngón tay một bàn tay = Five. Chơi đếm hoa quả: "Three apples, two bananas, five grapes".', sort: 2 },
    { title: 'Ôn tập Numbers', guide: 'Ôn đếm 1-5 kết hợp hoa quả và màu sắc. VD: "Two red apples", "Three yellow bananas". Trò chơi: bé đếm theo Mochi.', sort: 3 },
  ];

  for (const num of numbers) {
    await db.node.create({
      data: {
        curriculumId: curriculum.id,
        parentId: modNumbers.id,
        title: num.title,
        teachingGuide: num.guide,
        nodeType: 'lesson',
        sortOrder: num.sort,
      },
    });
  }

  // ==============================
  // MODULE 4: Daily Phrases (Câu giao tiếp)
  // ==============================
  const modPhrases = await db.node.create({
    data: {
      curriculumId: curriculum.id,
      title: 'Daily Phrases',
      description: 'Các câu giao tiếp hàng ngày đơn giản',
      nodeType: 'module',
      sortOrder: 3,
    },
  });

  const phrases = [
    { title: 'Hello & Goodbye', guide: 'Dạy bé chào hỏi: "Hello!", "Hi!", "Goodbye!", "Bye bye!". Đóng vai: Mochi gặp bé ở siêu thị, chào nhau.', sort: 0 },
    { title: 'Thank you & Please', guide: 'Dạy "Thank you" và "Please". Tình huống: mua hoa quả, nói "Please give me an apple", "Thank you!"', sort: 1 },
    { title: 'Yes & No', guide: 'Dạy "Yes" và "No". Trò chơi: Mochi hỏi "Do you like apples?" → bé trả lời Yes/No.', sort: 2 },
    { title: 'I like...', guide: 'Dạy cấu trúc "I like + noun". VD: "I like apples", "I like blue". Hỏi bé thích gì rồi giúp bé nói tiếng Anh.', sort: 3 },
    { title: 'Ôn tập Phrases', guide: 'Tổng hợp các câu giao tiếp. Đóng vai mua sắm hoàn chỉnh: Chào → Hỏi mua → Cảm ơn → Tạm biệt.', sort: 4 },
  ];

  for (const ph of phrases) {
    await db.node.create({
      data: {
        curriculumId: curriculum.id,
        parentId: modPhrases.id,
        title: ph.title,
        teachingGuide: ph.guide,
        nodeType: 'lesson',
        sortOrder: ph.sort,
      },
    });
  }

  // ==============================
  // MODULE 5: Review & Fun (Ôn tập tổng)
  // ==============================
  const modReview = await db.node.create({
    data: {
      curriculumId: curriculum.id,
      title: 'Review & Fun',
      description: 'Ôn tập tổng hợp qua các trò chơi vui nhộn',
      nodeType: 'module',
      sortOrder: 4,
    },
  });

  const reviews = [
    { title: 'Shopping Game', guide: 'Trò chơi đi siêu thị: Mochi là người bán, bé là người mua. Bé phải dùng tiếng Anh để mua hoa quả: "I want two red apples, please."', sort: 0 },
    { title: 'Quiz Show', guide: 'Đố vui tổng hợp: Mochi hỏi câu đố về hoa quả, màu sắc, số đếm. Mỗi câu đúng được 1 sao. Mục tiêu 5 sao!', sort: 1 },
  ];

  for (const rv of reviews) {
    await db.node.create({
      data: {
        curriculumId: curriculum.id,
        parentId: modReview.id,
        title: rv.title,
        teachingGuide: rv.guide,
        nodeType: 'lesson',
        sortOrder: rv.sort,
      },
    });
  }

  // 3. Assign curriculum to child
  await db.curriculumAssignment.create({
    data: { childId: child.id, curriculumId: curriculum.id },
  });

  // Count
  const totalNodes = await db.node.count({ where: { curriculumId: curriculum.id } });
  const totalLessons = await db.node.count({ where: { curriculumId: curriculum.id, nodeType: 'lesson' } });
  const totalModules = await db.node.count({ where: { curriculumId: curriculum.id, nodeType: 'module' } });

  console.log(`\n📚 Curriculum: "${curriculum.title}" (${curriculum.id})`);
  console.log(`   ${totalModules} modules, ${totalLessons} lessons, ${totalNodes} total nodes`);
  console.log(`   Assigned to: ${child.name}`);

  // 4. Create empty ChildProfile
  await db.childProfile.create({
    data: { childId: child.id },
  });
  console.log(`   ChildProfile created for ${child.name}`);

  // 5. Generate embeddings
  console.log('\n📐 Generating embeddings...');
  const embeddedCount = await embedCurriculumNodes(curriculum.id);
  console.log(`   ${embeddedCount} nodes embedded\n`);

  console.log('✅ Seed complete!');
}

seed()
  .catch(console.error)
  .finally(() => process.exit());
