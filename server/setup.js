const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const pool = require('./src/config/db');
const { getCourses, getChapters, buildMindmap } = require('./src/config/chapterCatalog');

async function setup() {
  const db = await pool.getConnection();
  try {
    const [tables] = await db.query('SHOW TABLES');
    if (tables.length) throw new Error('仅允许初始化空数据库');
    const schema = fs.readFileSync(path.join(__dirname, '../database/init.sql'), 'utf8');
    for (const sql of schema.split(';')) {
      if (sql.trim()) await db.query(sql);
    }
    await db.beginTransaction();
    const accounts = [];
    for (const role of ['admin', 'user']) {
      const username = role + '_' + crypto.randomBytes(4).toString('hex');
      const password = crypto.randomBytes(18).toString('hex');
      await db.execute('INSERT INTO users (username,password_hash,role,nickname) VALUES (?,?,?,?)',
        [username, await bcrypt.hash(password, 12), role, username]);
      accounts.push({ role, username, password });
    }
    for (const course of getCourses()) {
      await db.query('INSERT INTO courses SET ?', {
        id: course.id, title: course.title, description: course.description,
        chapter_count: course.chapter_count, cover_icon: course.cover_icon, sort_order: course.sort_order
      });
      for (const ch of getChapters(course.id)) {
        const content = '<h2>' + ch.title + '</h2><p>示例讨论：如何与服务对象共同确定目标？</p>' +
          ch.sections.map(([label], i) => '<h3 id="section-' + (i + 1) + '">' + label +
          '</h3><p>结合“' + label + '”，尝试从当事人的角度提出一个开放式问题，记录你希望了解的信息。</p>').join('');
        const [row] = await db.query('INSERT INTO chapters SET ?', {
          course_id: course.id, chapter_order: ch.order, title: ch.title, content,
          mindmap_data: JSON.stringify(buildMindmap(course.id, ch.order))
        });
        await db.query('INSERT INTO questions SET ?', {
          course_id: course.id, chapter_id: row.insertId,
          stem: '【示例 · ' + ch.title + '】哪种提问最能帮助当事人表达自己的目标？',
          option_a: '你最希望先改变什么？', option_b: '就按我的方案做吧？',
          option_c: '你没有别的选择了吧？', option_d: '同意就签字好吗？',
          correct_answer: 'A', explanation: '开放式提问给当事人留下表达偏好的空间。'
        });
      }
      await db.query('INSERT INTO case_questions SET ?', {
        course_id: course.id, case_description: '【示例】居民想参加社区活动，却担心无法按时接孩子。如何回应？',
        sample_answer: '了解接送时间和参与意愿，一起探讨灵活参与的安排。',
        solution_approach: '先了解限制，再共同讨论可行的选择。'
      });
    }
    await db.commit();
    console.log('请私下保存本次生成的登录信息，勿提交或转发。');
    console.table(accounts);
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    db.release();
  }
}

setup().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => pool.end());

