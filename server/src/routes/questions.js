const express = require('express');
const db = require('../config/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
const QUESTION_FIELDS = 'id, stem, option_a, option_b, option_c, option_d, correct_answer, explanation, exam_year';

// 从当前章及已经学习的章节中随机抽取 10 道题。
router.get('/practice/:chapterId', authenticateToken, async (req, res) => {
  try {
    const [chapterInfo] = await db.query(
      'SELECT course_id, chapter_order FROM chapters WHERE id = ?',
      [req.params.chapterId]
    );
    if (!chapterInfo.length) return res.status(404).json({ message: '章节不存在。' });

    const { course_id, chapter_order } = chapterInfo[0];
    const [chapters] = await db.query(
      'SELECT id FROM chapters WHERE course_id = ? AND chapter_order <= ?',
      [course_id, chapter_order]
    );
    const chapterIds = chapters.map(chapter => chapter.id);
    const [questions] = await db.query(
      `SELECT ${QUESTION_FIELDS} FROM questions WHERE chapter_id IN (?) ORDER BY RAND() LIMIT 10`,
      [chapterIds]
    );
    res.json(questions);
  } catch (error) {
    res.status(500).json({ message: '获取练习题失败。', error: error.message });
  }
});

// 返回当前章节的全部题目，供学生核对题库是否完整。
router.get('/all/:chapterId', authenticateToken, async (req, res) => {
  try {
    const [questions] = await db.query(
      `SELECT ${QUESTION_FIELDS} FROM questions WHERE chapter_id = ? ORDER BY id`,
      [req.params.chapterId]
    );
    res.json(questions);
  } catch (error) {
    res.status(500).json({ message: '获取本章全部题目失败。', error: error.message });
  }
});

router.post('/record', authenticateToken, async (req, res) => {
  try {
    const { question_id, selected_answer, is_correct } = req.body;
    await db.query(
      'INSERT INTO practice_records (user_id, question_id, selected_answer, is_correct) VALUES (?, ?, ?, ?)',
      [req.user.id, question_id, selected_answer, is_correct]
    );
    res.status(201).json({ message: '答题记录已保存。' });
  } catch (error) {
    res.status(500).json({ message: '保存答题记录失败。', error: error.message });
  }
});

router.get('/records/:chapterId', authenticateToken, async (req, res) => {
  try {
    const [records] = await db.query(
      `SELECT pr.* FROM practice_records pr
       JOIN questions q ON pr.question_id = q.id
       WHERE pr.user_id = ? AND q.chapter_id = ?`,
      [req.user.id, req.params.chapterId]
    );
    res.json(records);
  } catch (error) {
    res.status(500).json({ message: '获取答题记录失败。', error: error.message });
  }
});

module.exports = router;
