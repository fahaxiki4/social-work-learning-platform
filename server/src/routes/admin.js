const express = require('express');
const db = require('../config/db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// 所有管理员路由都需要认证和管理员权限
router.use(authenticateToken, requireAdmin);

// ========== 用户管理 ==========

// 获取所有用户列表
router.get('/users', async (req, res) => {
  try {
    const [users] = await db.query('SELECT id, username, role, nickname, created_at FROM users ORDER BY id');
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: '获取用户列表失败', error: error.message });
  }
});

// 新增用户
router.post('/user', async (req, res) => {
  try {
    const { username, password, role, nickname } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: '用户名和密码不能为空' });
    }
    const bcrypt = require('bcryptjs');
    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      'INSERT INTO users (username, password_hash, role, nickname) VALUES (?, ?, ?, ?)',
      [username, passwordHash, role || 'user', nickname || username]
    );
    res.status(201).json({ id: result.insertId, message: '用户创建成功' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: '用户名已存在' });
    }
    res.status(500).json({ message: '创建用户失败', error: error.message });
  }
});

// 修改用户密码
router.put('/user/:id/password', async (req, res) => {
  try {
    const { password } = req.body;
    if (!password) return res.status(400).json({ message: '密码不能为空' });
    const bcrypt = require('bcryptjs');
    const passwordHash = await bcrypt.hash(password, 10);
    await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, req.params.id]);
    res.json({ message: '密码修改成功' });
  } catch (error) {
    res.status(500).json({ message: '修改密码失败', error: error.message });
  }
});

// 删除用户
router.delete('/user/:id', async (req, res) => {
  try {
    // 不允许删除自己
    if (parseInt(req.params.id) === req.user.id) {
      return res.status(400).json({ message: '不能删除自己的账号' });
    }
    await db.query('DELETE FROM user_annotations WHERE user_id = ?', [req.params.id]);
    await db.query('DELETE FROM practice_records WHERE user_id = ?', [req.params.id]);
    await db.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ message: '用户已删除' });
  } catch (error) {
    res.status(500).json({ message: '删除用户失败', error: error.message });
  }
});

// ========== 章节管理 ==========

// 更新章节内容
router.put('/chapter/:id/content', async (req, res) => {
  try {
    const { content } = req.body;
    await db.query('UPDATE chapters SET content = ? WHERE id = ?', [content, req.params.id]);
    res.json({ message: '章节内容更新成功' });
  } catch (error) {
    res.status(500).json({ message: '更新失败', error: error.message });
  }
});

// 更新思维导图
router.put('/chapter/:id/mindmap', async (req, res) => {
  try {
    const { mindmap_data } = req.body;
    await db.query(
      'UPDATE chapters SET mindmap_data = ? WHERE id = ?',
      [JSON.stringify(mindmap_data), req.params.id]
    );
    res.json({ message: '思维导图更新成功' });
  } catch (error) {
    res.status(500).json({ message: '更新失败', error: error.message });
  }
});

// 创建新章节
router.post('/chapter', async (req, res) => {
  try {
    const { course_id, chapter_order, title, content, mindmap_data } = req.body;
    const [result] = await db.query(
      'INSERT INTO chapters (course_id, chapter_order, title, content, mindmap_data) VALUES (?, ?, ?, ?, ?)',
      [course_id, chapter_order, title, content || '', JSON.stringify(mindmap_data || {})]
    );
    res.status(201).json({ id: result.insertId, message: '章节创建成功' });
  } catch (error) {
    res.status(500).json({ message: '创建失败', error: error.message });
  }
});

// ========== 题库管理 ==========

// 获取题目列表（支持筛选）
router.get('/questions', async (req, res) => {
  try {
    const { course_id, chapter_id } = req.query;
    let sql = 'SELECT q.*, c.title as chapter_title FROM questions q JOIN chapters c ON q.chapter_id = c.id WHERE 1=1';
    const params = [];

    if (course_id) {
      sql += ' AND q.course_id = ?';
      params.push(course_id);
    }
    if (chapter_id) {
      sql += ' AND q.chapter_id = ?';
      params.push(chapter_id);
    }

    sql += ' ORDER BY q.id DESC';
    const [questions] = await db.query(sql, params);
    res.json(questions);
  } catch (error) {
    res.status(500).json({ message: '获取题目失败', error: error.message });
  }
});

// 新增题目
router.post('/question', async (req, res) => {
  try {
    const { course_id, chapter_id, stem, option_a, option_b, option_c, option_d, correct_answer, explanation, exam_year } = req.body;
    const [result] = await db.query(
      `INSERT INTO questions (course_id, chapter_id, stem, option_a, option_b, option_c, option_d, correct_answer, explanation, exam_year) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [course_id, chapter_id, stem, option_a, option_b, option_c, option_d, correct_answer, explanation, exam_year]
    );
    res.status(201).json({ id: result.insertId, message: '题目创建成功' });
  } catch (error) {
    res.status(500).json({ message: '创建题目失败', error: error.message });
  }
});

// 更新题目
router.put('/question/:id', async (req, res) => {
  try {
    const { stem, option_a, option_b, option_c, option_d, correct_answer, explanation, exam_year } = req.body;
    await db.query(
      `UPDATE questions SET stem=?, option_a=?, option_b=?, option_c=?, option_d=?, correct_answer=?, explanation=?, exam_year=? WHERE id=?`,
      [stem, option_a, option_b, option_c, option_d, correct_answer, explanation, exam_year, req.params.id]
    );
    res.json({ message: '题目更新成功' });
  } catch (error) {
    res.status(500).json({ message: '更新题目失败', error: error.message });
  }
});

// 删除题目
router.delete('/question/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM questions WHERE id = ?', [req.params.id]);
    res.json({ message: '题目已删除' });
  } catch (error) {
    res.status(500).json({ message: '删除失败', error: error.message });
  }
});

// ========== 案例分析管理 ==========

// 获取案例列表
router.get('/cases', async (req, res) => {
  try {
    const { course_id } = req.query;
    let sql = 'SELECT * FROM case_questions WHERE 1=1';
    const params = [];
    if (course_id) {
      sql += ' AND course_id = ?';
      params.push(course_id);
    }
    sql += ' ORDER BY id DESC';
    const [cases] = await db.query(sql, params);
    res.json(cases);
  } catch (error) {
    res.status(500).json({ message: '获取案例失败', error: error.message });
  }
});

// 新增案例
router.post('/case', async (req, res) => {
  try {
    const { course_id, case_description, sample_answer, solution_approach } = req.body;
    const [result] = await db.query(
      'INSERT INTO case_questions (course_id, case_description, sample_answer, solution_approach) VALUES (?, ?, ?, ?)',
      [course_id, case_description, sample_answer, solution_approach]
    );
    res.status(201).json({ id: result.insertId, message: '案例创建成功' });
  } catch (error) {
    res.status(500).json({ message: '创建案例失败', error: error.message });
  }
});

// 更新案例
router.put('/case/:id', async (req, res) => {
  try {
    const { case_description, sample_answer, solution_approach } = req.body;
    await db.query(
      'UPDATE case_questions SET case_description=?, sample_answer=?, solution_approach=?, is_ai_generated=0 WHERE id=?',
      [case_description, sample_answer, solution_approach, req.params.id]
    );
    res.json({ message: '案例更新成功' });
  } catch (error) {
    res.status(500).json({ message: '更新案例失败', error: error.message });
  }
});

// 删除案例
router.delete('/case/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM case_questions WHERE id = ?', [req.params.id]);
    res.json({ message: '案例已删除' });
  } catch (error) {
    res.status(500).json({ message: '删除失败', error: error.message });
  }
});

module.exports = router;
