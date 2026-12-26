const fs = require('fs');
const path = require('path');
const { getChapters } = require('./chapterCatalog');

function chapterPageMap(courseId) {
  return Object.fromEntries(getChapters(courseId).map(chapter => [chapter.order, chapter.pages]));
}

const BOOKS = {
  practice: {
    key: 'practice',
    courseId: 1,
    title: '社会工作实务手册（第二版）',
    filename: '社会工作实务手册（第2版）+(社会工作丛书·第二辑)_加水印.pdf',
    cleanFilename: '社会工作实务手册（第二版）-净版.pdf',
    totalPages: 564,
    chapterPages: chapterPageMap(1)
  },
  theory: {
    key: 'theory',
    courseId: 2,
    title: '社会工作概论（第二版）',
    filename: '教材社会工作概论第二版 顾东辉复旦大学出版社.pdf',
    totalPages: 469,
    chapterPages: chapterPageMap(2)
  }
};

function getBook(key) {
  return BOOKS[key] || null;
}

function getBookForChapter(courseId, chapterOrder) {
  const book = Object.values(BOOKS).find(item => item.courseId === Number(courseId));
  const pages = book?.chapterPages[Number(chapterOrder)];

  if (!book || !pages) return null;

  return {
    key: book.key,
    title: book.title,
    start_page: pages[0],
    end_page: pages[1],
    total_pages: book.totalPages
  };
}

function resolveBookPath(book) {
  if (book.cleanFilename) {
    const cleanDirectories = [
      process.env.BOOKS_DIR,
      path.resolve(__dirname, '../../../output/pdf'),
      path.resolve(__dirname, '../../books')
    ].filter(Boolean);

    for (const directory of cleanDirectories) {
      const candidate = path.join(directory, book.cleanFilename);
      if (fs.existsSync(candidate)) return candidate;
    }

    return null;
  }

  const candidateDirectories = [
    process.env.BOOKS_DIR,

    path.resolve(__dirname, '../../books')
  ].filter(Boolean);

  for (const directory of candidateDirectories) {
    const candidate = path.join(directory, book.filename);
    if (fs.existsSync(candidate)) return candidate;
  }

  return null;
}

module.exports = { getBook, getBookForChapter, resolveBookPath };
