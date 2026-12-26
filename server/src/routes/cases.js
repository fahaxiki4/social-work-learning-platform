const express = require('express');
const db = require('../config/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// 获取某课程的案例分析题列表
router.get('/course/:courseId', authenticateToken, async (req, res) => {
  try {
    const [cases] = await db.query(
      'SELECT id, course_id, case_description, is_ai_generated FROM case_questions WHERE course_id = ? ORDER BY id',
      [req.params.courseId]
    );
    res.json(cases);
  } catch (error) {
    res.status(500).json({ message: '获取案例分析题失败', error: error.message });
  }
});

// 获取单个案例分析题详情（含答案）
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const [cases] = await db.query(
      'SELECT * FROM case_questions WHERE id = ?',
      [req.params.id]
    );
    if (cases.length === 0) {
      return res.status(404).json({ message: '案例不存在' });
    }

    const caseItem = cases[0];

    // 如果没有答案，尝试调用DeepSeek生成
    if (!caseItem.sample_answer && !caseItem.solution_approach) {
      try {
        const aiAnswer = await generateAIAnswer(caseItem.case_description);
        if (aiAnswer) {
          await db.query(
            'UPDATE case_questions SET sample_answer = ?, solution_approach = ?, is_ai_generated = 1 WHERE id = ?',
            [aiAnswer.answer, aiAnswer.approach, caseItem.id]
          );
          caseItem.sample_answer = aiAnswer.answer;
          caseItem.solution_approach = aiAnswer.approach;
          caseItem.is_ai_generated = 1;
        }
      } catch (aiError) {
        console.error('AI生成答案失败:', aiError.message);
      }
    }

    res.json(caseItem);
  } catch (error) {
    res.status(500).json({ message: '获取案例详情失败', error: error.message });
  }
});

// DeepSeek AI 生成答案
async function generateAIAnswer(caseDescription) {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  const baseUrl = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1';

  if (!apiKey) return null;

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        {
          role: 'system',
          content: '你是一位社会工作专业的教师，请根据案例分析题提供专业的参考答案和答题思路。答案要结合社会工作理论和实务方法。'
        },
        {
          role: 'user',
          content: `请分析以下社会工作案例，提供参考答案和答题思路：\n\n${caseDescription}\n\n请按以下格式回答：\n【参考答案】\n...\n【答题思路】\n...`
        }
      ],
      temperature: 0.7,
      max_tokens: 2000
    })
  });

  if (!response.ok) return null;

  const data = await response.json();
  const content = data.choices[0]?.message?.content || '';

  // 解析答案和思路
  const answerMatch = content.match(/【参考答案】\s*([\s\S]*?)(?=【答题思路】|$)/);
  const approachMatch = content.match(/【答题思路】\s*([\s\S]*?)$/);

  return {
    answer: answerMatch ? answerMatch[1].trim() : content,
    approach: approachMatch ? approachMatch[1].trim() : ''
  };
}

module.exports = router;
