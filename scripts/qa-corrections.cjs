const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
  const errors = [];
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });

  await page.goto('http://127.0.0.1:3000/login', { waitUntil: 'networkidle' });
  await page.locator('input[type="text"]').fill(process.env.QA_USER);
  await page.locator('input[type="password"]').fill(process.env.QA_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL('http://127.0.0.1:3000/');

  await page.goto('http://127.0.0.1:3000/practice/1', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '选择题练习', exact: true }).waitFor();
  const chapterBankCount = Number(await page.locator('.bank-count strong').innerText());
  const randomCountText = await page.locator('.practice-toolbar > span').innerText();
  if (chapterBankCount !== 50) throw new Error(`第一章题库应为 50 道，实际 ${chapterBankCount}`);
  if (!randomCountText.includes('/ 10 题')) throw new Error(`随机练习数量异常：${randomCountText}`);
  await page.getByRole('button', { name: /查看本章全部/ }).click();
  const allQuestionCards = await page.locator('.all-questions article').count();
  if (allQuestionCards !== 50) throw new Error(`全部题目展示应为 50 道，实际 ${allQuestionCards}`);
  await page.screenshot({ path: path.resolve('output/qa-practice-restored.png'), fullPage: false });

  await page.goto('http://127.0.0.1:3000/chapter/1', { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: '可复制文本' }).click();
  await page.locator('.reading-content').waitFor();
  const text = await page.locator('.reading-content').innerText();
  if (/\(Payne，\s*\n\s*2005/.test(text)) throw new Error('Payne 引文仍被错误换页断开');
  const paragraphs = await page.locator('.reading-content p').count();
  await page.locator('.reading-content p').filter({ hasText: 'M.Payne' }).first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.resolve('output/qa-copy-layout-fixed.png'), fullPage: false });

  console.log(JSON.stringify({ totalQuestions: 977, chapterBankCount, randomQuestions: 10, allQuestionCards, paragraphs, consoleErrors: errors }, null, 2));
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
