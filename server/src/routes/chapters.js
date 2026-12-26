const express = require('express');
const db = require('../config/db');
const { authenticateToken } = require('../middleware/auth');
const { getBookForChapter, getBook, resolveBookPath } = require('../config/books');
const { getChapters, getChapter, buildMindmap } = require('../config/chapterCatalog');
const { getChapterFocusMarks } = require('../config/chapterFocusMarks');

const router = express.Router();

// 获取某课程的所有章节列表
router.get('/course/:courseId', authenticateToken, async (req, res) => {
  try {
    const [chapters] = await db.query(
      'SELECT id, course_id, chapter_order, title FROM chapters WHERE course_id = ? ORDER BY chapter_order',
      [req.params.courseId]
    );
    const rowsByOrder = new Map(chapters.map(chapter => [Number(chapter.chapter_order), chapter]));
    const result = getChapters(req.params.courseId)
      .map(metadata => {
        const row = rowsByOrder.get(metadata.order);
        return row ? { ...row, title: metadata.title } : null;
      })
      .filter(Boolean);
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: '获取章节列表失败', error: error.message });
  }
});

// 获取章节详情（含正文、思维导图、用户标注和笔记）
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const [chapters] = await db.query(
      'SELECT * FROM chapters WHERE id = ?',
      [req.params.id]
    );
    if (chapters.length === 0) {
      return res.status(404).json({ message: '章节不存在' });
    }

    const chapter = chapters[0];
    const metadata = getChapter(chapter.course_id, chapter.chapter_order);

    // 获取用户的标注和笔记
    const [annotations] = await db.query(
      'SELECT * FROM user_annotations WHERE user_id = ? AND chapter_id = ?',
      [req.user.id, req.params.id]
    );

    const book = getBookForChapter(chapter.course_id, chapter.chapter_order);
    res.json({
      ...chapter,
      title: metadata?.title || chapter.title,
      mindmap_data: buildMindmap(chapter.course_id, chapter.chapter_order) || chapter.mindmap_data,
      source_document: book && resolveBookPath(getBook(book.key)) ? book : null,
      focus_marks: getChapterFocusMarks(chapter.id, chapter.course_id, chapter.chapter_order),
      annotations: annotations
    });
  } catch (error) {
    res.status(500).json({ message: '获取章节详情失败', error: error.message });
  }
});

module.exports = router;
