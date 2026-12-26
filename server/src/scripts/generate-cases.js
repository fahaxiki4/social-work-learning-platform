/**
 * 修复版：生成案例分析题
 * 使用更宽松的解析逻辑
 */
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const API_KEY = process.env.DEEPSEEK_API_KEY;
if (!API_KEY) throw new Error('缺少 DEEPSEEK_API_KEY');
const BASE_URL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';

async function callDeepSeek(prompt) {
  const response = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${API_KEY}` },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      max_tokens: 4000
    })
  });
  if (!response.ok) throw new Error(`API错误 ${response.status}`);
  const data = await response.json();
  return data.choices[0]?.message?.content || '';
}

async function main() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST, port: process.env.DB_PORT,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME, charset: 'utf8mb4'
  });

  const courses = [
    { id: 1, name: '社会工作实务', chapters: '社会工作实务基础、职业特质、通用过程、具体方法、常用模式、基本技能、主要领域、相关资源' },
    { id: 2, name: '社会工作原理', chapters: '重要议题、定义和架构、哲学基础与伦理、历史演进、人类行为与社会环境、个案小组社区工作原理、行政管理、社会政策、社会工作研究、不同视角、案例分析原理、本土发展' }
  ];

  for (const course of courses) {
    const [existing] = await pool.query('SELECT COUNT(*) as c FROM case_questions WHERE course_id = ?', [course.id]);
    const needed = 50 - existing[0].c;
    console.log(`\n${course.name}: 已有${existing[0].c}题，需生成${needed}题`);
    if (needed <= 0) continue;

    for (let batch = 0; batch < Math.ceil(needed / 5); batch++) {
      const count = Math.min(5, needed - batch * 5);
      if (count <= 0) break;

      const prompt = `你是社会工作专业考研命题专家。请为"${course.name}"生成${count}道案例分析题。

要求：
- 每道题包含具体案例情境（200-400字），涉及真实的社会工作场景
- 案例末尾要有明确的问题
- 提供详细的参考答案
- 提供答题思路框架

涵盖内容：${course.chapters}

请严格按以下JSON格式输出（不要输出其他内容）：
[
  {
    "description": "案例描述和问题",
    "answer": "参考答案",
    "approach": "答题思路"
  }
]`;

      try {
        const result = await callDeepSeek(prompt);
        // 提取JSON
        const jsonMatch = result.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const cases = JSON.parse(jsonMatch[0]);
          for (const c of cases) {
            if (c.description) {
              await pool.query(
                'INSERT INTO case_questions (course_id, case_description, sample_answer, solution_approach) VALUES (?,?,?,?)',
                [course.id, c.description, c.answer || '', c.approach || '']
              );
            }
          }
          console.log(`  批次${batch+1}: 生成${cases.length}题`);
        } else {
          console.log(`  批次${batch+1}: 解析失败，跳过`);
        }
      } catch (e) {
        console.log(`  批次${batch+1}错误: ${e.message}`);
      }
      await new Promise(r => setTimeout(r, 2000));
    }
  }

  const [total] = await pool.query('SELECT COUNT(*) as c FROM case_questions');
  console.log(`\n✅ 案例分析题总计: ${total[0].c} 道`);
  await pool.end();
}

main().catch(console.error);
