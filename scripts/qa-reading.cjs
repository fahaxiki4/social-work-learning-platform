const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  const consoleErrors = [];
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });

  await page.goto('http://127.0.0.1:3000', { waitUntil: 'networkidle' });
  if (page.url().includes('/login')) {
    await page.locator('input[type="text"]').fill(process.env.QA_USER);
    await page.locator('input[type="password"]').fill(process.env.QA_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('http://127.0.0.1:3000/');
  }

  await page.getByRole('heading', { name: '选择学习课程' }).waitFor();
  const courseTitles = await page.locator('.course-card h2').allTextContents();
  if (courseTitles.join('|') !== '社会工作实务|社会工作概论') throw new Error(`课程标题异常：${courseTitles.join('|')}`);
  const pageText = await page.locator('body').innerText();
  if (/锟|绔犺|瀛︿|馃|鈫/.test(pageText)) throw new Error('课程页仍包含疑似乱码');
  await page.screenshot({ path: path.resolve('output/qa-courses.png'), fullPage: true });

  await page.getByRole('heading', { name: '社会工作概论' }).click();
  await page.waitForURL('**/course/2/chapters');
  await page.getByRole('heading', { name: '社会工作概论', exact: true }).waitFor();
  const chapterCount = await page.locator('.chapter-list > li').count();
  if (chapterCount !== 13) throw new Error(`概论章节数应为 13，实际为 ${chapterCount}`);
  await page.screenshot({ path: path.resolve('output/qa-chapters.png'), fullPage: true });

  await page.locator('.chapter-list > li').first().locator('button').click();
  await page.getByRole('heading', { name: '人类需要和贫穷', exact: true }).waitFor();
  await page.getByText('本章重点', { exact: true }).first().waitFor();
  await page.locator('.mindmap-node').filter({ hasText: 'PDF 19' }).click();
  await page.waitForFunction(() => document.querySelector('.pdf-viewer')?.src.includes('#page=19'));

  await page.getByRole('tab', { name: '可复制文本' }).click();
  await page.locator('.reading-content').waitFor();
  const keypoints = await page.locator('.chapter-keypoints li').count();
  if (keypoints !== 3) throw new Error(`本章重点数量异常：${keypoints}`);
  const sectionButtons = await page.locator('.heading-page-link').count();
  if (sectionButtons < 1) throw new Error('可复制文本缺少 PDF 页码跳转');
  await page.screenshot({ path: path.resolve('output/qa-reading-desktop.png'), fullPage: false });

  await page.locator('.heading-page-link').first().click();
  await page.waitForFunction(() => document.querySelector('.pdf-viewer')?.src.includes('#page='));

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('tab', { name: '可复制文本' }).click();
  await page.locator('.reading-content').waitFor();
  await page.screenshot({ path: path.resolve('output/qa-reading-mobile.png'), fullPage: false });

  const result = { courseTitles, chapterCount, keypoints, sectionButtons, consoleErrors };
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
