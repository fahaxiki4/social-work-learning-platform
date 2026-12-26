const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const pool = require('../config/db');

async function main() {
  const output = path.resolve(process.argv[2] || path.resolve(__dirname, '../../../tmp/pdfs/chapters.json'));
  const [chapters] = await pool.query(
    'SELECT id, course_id, chapter_order, title, content FROM chapters ORDER BY course_id, chapter_order'
  );
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(chapters, null, 2), 'utf8');
  console.log(JSON.stringify({ output, chapters: chapters.length }));
  await pool.end();
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
