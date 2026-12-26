const file = '../data/chapterFocusMarks.json';
const focusData = require('fs').existsSync(require('path').join(__dirname, file))
  ? require(file) : require('../data/example.json');

function getChapterFocusMarks(chapterId, courseId, chapterOrder) {
  const directMatch = focusData.chapters?.[String(chapterId)];
  if (directMatch) return directMatch;

  // 线上数据库的章节主键可能与制作重点数据时不同，按课程和章序稳定映射。
  const stableKey = Number(courseId) === 1
    ? Number(chapterOrder)
    : Number(courseId) === 2
      ? 8 + Number(chapterOrder)
      : null;

  return focusData.chapters?.[String(stableKey)] || { highlights: [], notes: [] };
}

module.exports = { getChapterFocusMarks };
