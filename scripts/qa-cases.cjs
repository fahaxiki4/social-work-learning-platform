const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const consoleErrors = [];
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  await page.goto('http://127.0.0.1:3000/login', { waitUntil: 'networkidle' });
  await page.locator('input[type="text"]').fill(process.env.QA_USER);
  await page.locator('input[type="password"]').fill(process.env.QA_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL('http://127.0.0.1:3000/');

  const counts = {};
  for (const courseId of [1, 2]) {
    await page.goto(`http://127.0.0.1:3000/cases/${courseId}`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: '案例分析练习' }).waitFor();
    counts[courseId] = await page.locator('.case-card').count();
    if (counts[courseId] !== 50) throw new Error(`课程 ${courseId} 应显示 50 道案例题，实际 ${counts[courseId]}`);
  }

  await page.goto('http://127.0.0.1:3000/cases/1', { waitUntil: 'networkidle' });
  await page.locator('.case-card').first().getByRole('button', { name: '显示答案' }).click();
  await page.locator('.case-card').first().getByRole('heading', { name: '参考答案' }).waitFor();
  await page.screenshot({ path: path.resolve('output/qa-cases-50-each.png'), fullPage: false });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: 'networkidle' });
  if (await page.locator('.case-card').count() !== 50) throw new Error('移动端案例题数量异常');
  await page.screenshot({ path: path.resolve('output/qa-cases-mobile.png'), fullPage: false });

  console.log(JSON.stringify({ caseCounts: counts, answerExpanded: true, mobileVerified: true, consoleErrors }, null, 2));
  await browser.close();
})().catch(error => {
  console.error(error);
  process.exit(1);
});
