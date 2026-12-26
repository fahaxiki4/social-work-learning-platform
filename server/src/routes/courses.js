const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const { getCourses, getCourse } = require('../config/chapterCatalog');

const router = express.Router();

router.get('/', authenticateToken, (_req, res) => {
  res.json(getCourses());
});

router.get('/:id', authenticateToken, (req, res) => {
  const course = getCourse(req.params.id);
  if (!course) return res.status(404).json({ message: '课程不存在' });
  res.json(course);
});

module.exports = router;
