const express = require('express');
const jwt = require('jsonwebtoken');
const { authenticateToken } = require('../middleware/auth');
const { getBook, resolveBookPath } = require('../config/books');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET;

router.get('/:bookKey/access', authenticateToken, (req, res) => {
  const book = getBook(req.params.bookKey);
  if (!book) return res.status(404).json({ message: '未找到指定教材' });

  const filePath = resolveBookPath(book);
  if (!filePath) {
    return res.status(404).json({
      message: '教材原文件不存在，请检查 BOOKS_DIR 配置或项目内的“社会工作”资料目录'
    });
  }

  const accessToken = jwt.sign(
    { scope: 'book', book: book.key, user_id: req.user.id },
    JWT_SECRET,
    { expiresIn: '8h' }
  );

  res.json({
    url: `/api/books/${book.key}/file?access=${encodeURIComponent(accessToken)}`,
    expires_in: 28800
  });
});

router.get('/:bookKey/file', (req, res) => {
  const book = getBook(req.params.bookKey);
  if (!book) return res.status(404).json({ message: '未找到指定教材' });

  try {
    const payload = jwt.verify(req.query.access || '', JWT_SECRET);
    if (payload.scope !== 'book' || payload.book !== book.key) {
      return res.status(403).json({ message: '教材访问凭证无效' });
    }
  } catch {
    return res.status(403).json({ message: '教材访问凭证无效或已过期，请刷新页面' });
  }

  const filePath = resolveBookPath(book);
  if (!filePath) return res.status(404).json({ message: '教材原文件不存在' });

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="${book.key}.pdf"`,
    'Cache-Control': 'private, max-age=300',
    'X-Content-Type-Options': 'nosniff'
  });
  res.sendFile(filePath);
});

module.exports = router;
