/**
 * 使用 DeepSeek API 批量生成选择题和案例分析题
 * 每章50道选择题 + 每门课50道案例分析题
 */
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const API_KEY = process.env.DEEPSEEK_API_KEY;
if (!API_KEY) throw new Error('缺少 DEEPSEEK_API_KEY');
const BASE_URL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';

async function callDeepSeek(prompt, maxTokens = 4000) {
  const response = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${API_KEY}` },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      max_tokens: maxTokens
    })
  });
  if (!response.ok) {
    const err = await response.text();
    throw new Error(`API错误 ${response.status}: ${err}`);
  }
  const data = await response.json();
  return data.choices[0]?.message?.content || '';
}

function parseChoiceQuestions(text) {
  const questions = [];
  // 匹配格式: 数字. 题干\nA. xxx\nB. xxx\nC. xxx\nD. xxx\n答案: X\n解析: xxx
  const blocks = text.split(/\n(?=\d+[\.\、])/);
  for (const block of blocks) {
    try {
      const stemMatch = block.match(/\d+[\.\、]\s*(.+?)(?=\nA[\.\、])/s);
      const aMatch = block.match(/A[\.\、]\s*(.+?)(?=\nB[\.\、])/s);
      const bMatch = block.match(/B[\.\、]\s*(.+?)(?=\nC[\.\、])/s);
      const cMatch = block.match(/C[\.\、]\s*(.+?)(?=\nD[\.\、])/s);
      const dMatch = block.match(/D[\.\、]\s*(.+?)(?=\n(?:答案|正确))/s);
      const ansMatch = block.match(/(?:答案|正确答案)[：:]\s*([ABCD])/);
      const expMatch = block.match(/(?:解析|解释)[：:]\s*(.+?)$/s);

      if (stemMatch && aMatch && bMatch && cMatch && dMatch && ansMatch) {
        questions.push({
          stem: stemMatch[1].trim(),
          option_a: aMatch[1].trim(),
          option_b: bMatch[1].trim(),
          option_c: cMatch[1].trim(),
          option_d: dMatch[1].trim(),
          correct_answer: ansMatch[1].trim(),
          explanation: expMatch ? expMatch[1].trim() : ''
        });
      }
    } catch (e) { /* skip malformed */ }
  }
  return questions;
}

function parseCaseQuestions(text) {
  const cases = [];
  const blocks = text.split(/\n(?=(?:案例|题目)\s*\d+)/i);
  for (const block of blocks) {
    try {
      const descMatch = block.match(/(?:案例|题目)\s*\d+[：:．.]?\s*([\s\S]+?)(?=\n(?:参考答案|答案)[：:])/i);
      const ansMatch = block.match(/(?:参考答案|答案)[：:]\s*([\s\S]+?)(?=\n(?:答题思路|思路)[：:]|$)/i);
      const appMatch = block.match(/(?:答题思路|思路)[：:]\s*([\s\S]+?)$/i);
      if (descMatch) {
        cases.push({
          case_description: descMatch[1].trim(),
          sample_answer: ansMatch ? ansMatch[1].trim() : '',
          solution_approach: appMatch ? appMatch[1].trim() : ''
        });
      }
    } catch (e) { /* skip */ }
  }
  return cases;
}

async function generateChoiceForChapter(pool, courseId, chapterId, chapterTitle, chapterContent, existingCount) {
  const needed = 50 - existingCount;
  if (needed <= 0) { console.log(`    已有${existingCount}题，跳过`); return; }

  // 截取章节内容摘要（避免超长）
  const contentSummary = chapterContent.substring(0, 3000);
  const batchSize = Math.min(needed, 25); // 每次最多生成25题
  let totalGenerated = 0;

  for (let batch = 0; batch < Math.ceil(needed / batchSize); batch++) {
    const count = Math.min(batchSize, needed - totalGenerated);
    const prompt = `你是社会工作专业考研命题专家。请根据以下章节内容，生成${count}道选择题。

题目格式要求：
- 题干是某个专业名词/概念的定义或解释描述
- 四个选项是不同的专业名词，其中只有一个与题干描述对应
- 选项中的干扰项应该是同一章节或相近领域的其他名词
- 风格模仿考研真题中的名词解释题，改编为选择题形式

输出格式（严格遵循）：
1. [题干描述]
A. [名词1]
B. [名词2]
C. [名词3]
D. [名词4]
答案: [正确选项字母]
解析: [简要解析]

章节：${chapterTitle}
内容摘要：
${contentSummary}

请生成${count}道题目：`;

    try {
      const result = await callDeepSeek(prompt, 4000);
      const questions = parseChoiceQuestions(result);
      
      for (const q of questions) {
        await pool.query(
          'INSERT INTO questions (course_id, chapter_id, stem, option_a, option_b, option_c, option_d, correct_answer, explanation) VALUES (?,?,?,?,?,?,?,?,?)',
          [courseId, chapterId, q.stem, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_answer, q.explanation]
        );
      }
      totalGenerated += questions.length;
      console.log(`    批次${batch+1}: 生成${questions.length}题 (累计${totalGenerated}/${needed})`);
    } catch (e) {
      console.log(`    批次${batch+1}失败: ${e.message}`);
    }

    // 避免API限流
    await new Promise(r => setTimeout(r, 2000));
  }
}

async function generateCasesForCourse(pool, courseId, courseName, existingCount) {
  const needed = 50 - existingCount;
  if (needed <= 0) { console.log(`  已有${existingCount}题，跳过`); return; }

  // 获取课程所有章节标题
  const [chapters] = await pool.query('SELECT title FROM chapters WHERE course_id = ? ORDER BY chapter_order', [courseId]);
  const chapterList = chapters.map(c => c.title).join('、');

  const batchSize = 10;
  let totalGenerated = 0;

  for (let batch = 0; batch < Math.ceil(needed / batchSize); batch++) {
    const count = Math.min(batchSize, needed - totalGenerated);
    const prompt = `你是社会工作专业考研命题专家。请为"${courseName}"课程生成${count}道案例分析题。

要求：
1. 每道题包含一个具体的社会工作案例情境（200-400字）
2. 案例要贴近实际，涉及具体的服务对象和社会问题
3. 提供参考答案（结合社会工作理论和方法）
4. 提供答题思路（分析框架）
5. 风格模仿考研真题案例分析题

课程涵盖章节：${chapterList}

输出格式（严格遵循）：
案例1: [案例描述，包含问题]
参考答案: [详细答案]
答题思路: [分析框架和要点]

案例2: ...

请生成${count}道案例分析题：`;

    try {
      const result = await callDeepSeek(prompt, 4000);
      const cases = parseCaseQuestions(result);
      
      for (const c of cases) {
        await pool.query(
          'INSERT INTO case_questions (course_id, case_description, sample_answer, solution_approach) VALUES (?,?,?,?)',
          [courseId, c.case_description, c.sample_answer, c.solution_approach]
        );
      }
      totalGenerated += cases.length;
      console.log(`  批次${batch+1}: 生成${cases.length}题 (累计${totalGenerated}/${needed})`);
    } catch (e) {
      console.log(`  批次${batch+1}失败: ${e.message}`);
    }

    await new Promise(r => setTimeout(r, 2000));
  }
}

async function main() {
  console.log('='.repeat(60));
  console.log('DeepSeek API 批量生成题目');
  console.log('='.repeat(60));

  const pool = mysql.createPool({
    host: process.env.DB_HOST, port: process.env.DB_PORT,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME, charset: 'utf8mb4'
  });

  // 测试API连接
  console.log('\n测试DeepSeek API连接...');
  try {
    const test = await callDeepSeek('回复"OK"', 10);
    console.log(`  ✅ API连接成功: ${test.substring(0, 20)}`);
  } catch (e) {
    console.error(`  ❌ API连接失败: ${e.message}`);
    await pool.end();
    return;
  }

  // 获取所有章节
  const [chapters] = await pool.query(
    'SELECT c.id, c.course_id, c.chapter_order, c.title, c.content, co.title as course_name FROM chapters c JOIN courses co ON c.course_id = co.id ORDER BY c.course_id, c.chapter_order'
  );

  // ========== 生成选择题 ==========
  console.log('\n' + '='.repeat(60));
  console.log('生成选择题（每章50道）');
  console.log('='.repeat(60));

  for (const ch of chapters) {
    const [existing] = await pool.query('SELECT COUNT(*) as c FROM questions WHERE chapter_id = ?', [ch.id]);
    const existingCount = existing[0].c;
    console.log(`\n  [${ch.course_name}] 第${ch.chapter_order}章 ${ch.title} (已有${existingCount}题)`);
    
    // 从HTML内容中提取纯文本
    const plainContent = (ch.content || '').replace(/<[^>]+>/g, '').substring(0, 3000);
    await generateChoiceForChapter(pool, ch.course_id, ch.id, ch.title, plainContent, existingCount);
  }

  // ========== 生成案例分析题 ==========
  console.log('\n' + '='.repeat(60));
  console.log('生成案例分析题（每门课50道）');
  console.log('='.repeat(60));

  const [courses] = await pool.query('SELECT * FROM courses');
  for (const course of courses) {
    const [existing] = await pool.query('SELECT COUNT(*) as c FROM case_questions WHERE course_id = ?', [course.id]);
    console.log(`\n  ${course.title} (已有${existing[0].c}题)`);
    await generateCasesForCourse(pool, course.id, course.title, existing[0].c);
  }

  // 最终统计
  const [qTotal] = await pool.query('SELECT COUNT(*) as c FROM questions');
  const [cTotal] = await pool.query('SELECT COUNT(*) as c FROM case_questions');
  console.log(`\n${'='.repeat(60)}`);
  console.log(`✅ 生成完成！选择题: ${qTotal[0].c} 道，案例分析题: ${cTotal[0].c} 道`);
  console.log('='.repeat(60));

  await pool.end();
}

main().catch(console.error);
