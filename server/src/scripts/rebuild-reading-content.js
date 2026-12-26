const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { getCourses, getChapters, buildMindmap } = require('../config/chapterCatalog');

require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const ROOT_DIR = path.resolve(__dirname, '../../../private');
const PRACTICE_MARKDOWN = path.join(ROOT_DIR, 'markdown_output', '社会工作实务手册第2版.md');
const THEORY_MARKDOWN = path.join(ROOT_DIR, 'markdown_output', '教材社会工作概论第二版.md');
const CHINESE_NUMBERS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三'];

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function normalizeOcrText(value) {
  let text = value
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s+([，。；：！？、）】》])/g, '$1')
    .replace(/([（【《])\s+/g, '$1')
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/([“‘])\s+/g, '$1')
    .replace(/\s+([”’])/g, '$1')
    .trim();

  let previous;
  do {
    previous = text;
    text = text.replace(/([\p{Script=Han}])\s+([\p{Script=Han}])/gu, '$1$2');
  } while (text !== previous);

  return text
    .replace(/笫(?=[一二三四五六七八九十]+[章节])/g, '第')
    .replace(/本士/g, '本土')
    .replace(/巳/g, '已');
}

function renderInline(value) {
  return escapeHtml(normalizeOcrText(value))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function isPageArtifact(line, chapterTitle) {
  const compact = line.replace(/\s+/g, '');
  return !compact
    || /^\d{1,3}$/.test(compact)
    || /^社会工作概论[（(]第二版[）)]$/.test(compact)
    || /^社会工作实务手册[（(]第二版[）)]$/.test(compact)
    || compact === chapterTitle.replace(/\s+/g, '')
    || /^\|+$/.test(compact);
}

function findSection(line, chapter) {
  const compact = normalizeOcrText(line).replace(/[\s，、：:。]/g, '');
  return chapter.sections.findIndex(([label]) => {
    const labelCompact = label.replace(/[\s，、：:。]/g, '');
    return compact === labelCompact || compact.startsWith(labelCompact);
  });
}

function contentToHtml(rawContent, chapter) {
  const lines = rawContent.replace(/\r/g, '').split('\n');
  const html = [
    `<header class="reading-chapter-header"><span>第 ${chapter.order} 章</span><h2>${escapeHtml(chapter.title)}</h2></header>`,
    '<aside class="chapter-keypoints">',
    '<h3>本章重点</h3>',
    `<ul>${chapter.highlights.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`,
    '</aside>',
    '<nav class="chapter-section-index" aria-label="原书章节导航">',
    '<h3>原书章节导航</h3>',
    `<div>${chapter.sections.map(([label, page], index) => `<button class="heading-page-link" type="button" data-target-id="section-${index + 1}" data-pdf-page="${page}"><span>${escapeHtml(label)}</span><small>PDF 第 ${page} 页</small></button>`).join('')}</div>`,
    '</nav>'
  ];
  let paragraph = [];
  let firstChapterHeadingSkipped = false;
  let pendingSectionPrefix = '';

  const flushParagraph = () => {
    if (!paragraph.length) return;
    const content = normalizeOcrText(paragraph.join(' '));
    paragraph = [];
    if (!content || isPageArtifact(content, chapter.title)) return;
    html.push(`<p>${renderInline(content)}</p>`);
  };

  for (let index = 0; index < lines.length; index += 1) {
    const original = lines[index].trim();
    if (!original) {
      const preview = normalizeOcrText(paragraph.join(' '));
      if (/[。！？；.!?;”’」』）)]$/.test(preview)) flushParagraph();
      continue;
    }

    if (/picture \[[^\]]+\] intentionally omitted/i.test(original)) {
      flushParagraph();
      html.push('<div class="original-figure-note"><span aria-hidden="true">▧</span><p><strong>原书插图</strong> 此处包含插图或表格，请切换“原书版式”查看完整图像。</p></div>');
      continue;
    }

    const markdownHeading = original.match(/^#{1,4}\s+(.+)$/);
    const headingText = markdownHeading ? normalizeOcrText(markdownHeading[1]) : '';
    const sectionIndex = findSection(headingText || original, chapter);
    if (sectionIndex >= 0) {
      flushParagraph();
      const [label, page] = chapter.sections[sectionIndex];
      html.push(`<h3 id="section-${sectionIndex + 1}" data-pdf-page="${page}">${escapeHtml(label)}<button class="heading-page-link" type="button" data-pdf-page="${page}">PDF 第 ${page} 页</button></h3>`);
      pendingSectionPrefix = '';
      continue;
    }

    const sectionOnly = normalizeOcrText(original).match(/^(第[一二三四五六七八九十]+节)$/);
    if (sectionOnly) {
      flushParagraph();
      pendingSectionPrefix = sectionOnly[1];
      continue;
    }

    if (pendingSectionPrefix) {
      const combinedIndex = findSection(`${pendingSectionPrefix} ${original}`, chapter);
      if (combinedIndex >= 0) {
        const [label, page] = chapter.sections[combinedIndex];
        html.push(`<h3 id="section-${combinedIndex + 1}" data-pdf-page="${page}">${escapeHtml(label)}<button class="heading-page-link" type="button" data-pdf-page="${page}">PDF 第 ${page} 页</button></h3>`);
        pendingSectionPrefix = '';
        continue;
      }
      paragraph.push(pendingSectionPrefix);
      pendingSectionPrefix = '';
    }

    if (/^(?:第|笫)[一二三四五六七八九十]+章/.test(original) || headingText === chapter.title) {
      if (!firstChapterHeadingSkipped) {
        firstChapterHeadingSkipped = true;
        continue;
      }
    }

    if (markdownHeading) {
      flushParagraph();
      const level = /^#{1,2}\s/.test(original) ? 3 : 4;
      html.push(`<h${level}>${renderInline(headingText)}</h${level}>`);
      continue;
    }

    const subheading = normalizeOcrText(original).match(/^([一二三四五六七八九十]+|\d{1,2})[、.．\s]+(.{2,40})$/);
    if (subheading) {
      flushParagraph();
      html.push(`<h4>${renderInline(`${subheading[1]}、${subheading[2]}`)}</h4>`);
      continue;
    }

    if (isPageArtifact(original, chapter.title)) continue;
    paragraph.push(original.replace(/^[-*]\s+/, ''));
  }

  flushParagraph();
  return `<article class="reading-content">${html.join('\n')}</article>`;
}

function splitPractice(content) {
  content = content.replace(/\r/g, '');
  const chapters = getChapters(1);
  return chapters.map((chapter, index) => {
    const marker = `## 第${CHINESE_NUMBERS[index]}章 ${chapter.title}`;
    const start = content.indexOf(marker);
    if (start === -1) throw new Error(`未找到实务章节：${marker}`);
    const nextChapter = chapters[index + 1];
    const end = nextChapter
      ? content.indexOf(`## 第${CHINESE_NUMBERS[index + 1]}章 ${nextChapter.title}`, start + marker.length)
      : content.length;
    return content.slice(start, end === -1 ? content.length : end);
  });
}

function splitTheory(content) {
  content = content.replace(/\r/g, '');
  const chapters = getChapters(2);
  let cursor = content.indexOf('\n第一章\n', 500);
  if (cursor === -1) throw new Error('未找到概论第一章正文');

  return chapters.map((chapter, index) => {
    const start = cursor;
    const nextNumber = CHINESE_NUMBERS[index + 1];
    if (nextNumber) {
      const regular = content.indexOf(`\n第${nextNumber}章\n`, start + 5);
      const ocrVariant = content.indexOf(`\n笫${nextNumber}章\n`, start + 5);
      const candidates = [regular, ocrVariant].filter(value => value >= 0);
      cursor = candidates.length ? Math.min(...candidates) : content.length;
    } else {
      const appendix = content.indexOf('\n附录1\n', start + 5);
      cursor = appendix >= 0 ? appendix : content.length;
    }
    return content.slice(start, cursor);
  });
}

async function main() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    charset: 'utf8mb4'
  });

  const practiceParts = splitPractice(fs.readFileSync(PRACTICE_MARKDOWN, 'utf8'));
  const theoryParts = splitTheory(fs.readFileSync(THEORY_MARKDOWN, 'utf8'));
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    for (const course of getCourses()) {
      await connection.query(
        'UPDATE courses SET title = ?, description = ?, chapter_count = ?, cover_icon = ? WHERE id = ?',
        [course.title, course.description, course.chapter_count, course.cover_icon, course.id]
      );
    }

    for (const courseId of [1, 2]) {
      const chapters = getChapters(courseId);
      const parts = courseId === 1 ? practiceParts : theoryParts;
      for (let index = 0; index < chapters.length; index += 1) {
        const chapter = chapters[index];
        const content = contentToHtml(parts[index], chapter);
        const mindmap = JSON.stringify(buildMindmap(courseId, chapter.order));
        const [existing] = await connection.query(
          'SELECT id FROM chapters WHERE course_id = ? AND chapter_order = ?',
          [courseId, chapter.order]
        );

        if (existing.length) {
          await connection.query(
            'UPDATE chapters SET title = ?, content = ?, mindmap_data = ? WHERE id = ?',
            [chapter.title, content, mindmap, existing[0].id]
          );
        } else {
          await connection.query(
            'INSERT INTO chapters (course_id, chapter_order, title, content, mindmap_data) VALUES (?, ?, ?, ?, ?)',
            [courseId, chapter.order, chapter.title, content, mindmap]
          );
        }
      }
    }

    await connection.commit();
    const [rows] = await connection.query('SELECT course_id, COUNT(*) AS count FROM chapters GROUP BY course_id ORDER BY course_id');
    console.log('阅读正文重建完成：', rows);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

main().catch(error => {
  console.error('重建失败：', error);
  process.exit(1);
});
