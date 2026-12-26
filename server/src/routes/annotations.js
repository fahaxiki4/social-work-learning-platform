const express = require('express');
const db = require('../config/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// 保存高亮标注
router.post('/highlight', authenticateToken, async (req, res) => {
  try {
    const { chapter_id, type, content, position_data } = req.body;
    const [result] = await db.query(
      'INSERT INTO user_annotations (user_id, chapter_id, type, content, position_data) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, chapter_id, type, content, JSON.stringify(position_data)]
    );
    res.status(201).json({ id: result.insertId, message: '标注保存成功' });
  } catch (error) {
    res.status(500).json({ message: '保存标注失败', error: error.message });
  }
});

// 删除高亮标注
router.delete('/highlight/:id', authenticateToken, async (req, res) => {
  try {
    await db.query(
      'DELETE FROM user_annotations WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    res.json({ message: '标注已删除' });
  } catch (error) {
    res.status(500).json({ message: '删除标注失败', error: error.message });
  }
});

// 保存/更新笔记
router.post('/note', authenticateToken, async (req, res) => {
  try {
    const { chapter_id, content } = req.body;

    // 检查是否已有笔记
    const [existing] = await db.query(
      'SELECT id FROM user_annotations WHERE user_id = ? AND chapter_id = ? AND type = ?',
      [req.user.id, chapter_id, 'note']
    );

    if (existing.length > 0) {
      await db.query(
        'UPDATE user_annotations SET content = ? WHERE id = ?',
        [content, existing[0].id]
      );
      res.json({ id: existing[0].id, message: '笔记更新成功' });
    } else {
      const [result] = await db.query(
        'INSERT INTO user_annotations (user_id, chapter_id, type, content) VALUES (?, ?, ?, ?)',
        [req.user.id, chapter_id, 'note', content]
      );
      res.status(201).json({ id: result.insertId, message: '笔记保存成功' });
    }
  } catch (error) {
    res.status(500).json({ message: '保存笔记失败', error: error.message });
  }
});

// 获取某章节的笔记
router.get('/note/:chapterId', authenticateToken, async (req, res) => {
  try {
    const [notes] = await db.query(
      'SELECT * FROM user_annotations WHERE user_id = ? AND chapter_id = ? AND type = ?',
      [req.user.id, req.params.chapterId, 'note']
    );
    res.json(notes.length > 0 ? notes[0] : null);
  } catch (error) {
    res.status(500).json({ message: '获取笔记失败', error: error.message });
  }
});

module.exports = router;
