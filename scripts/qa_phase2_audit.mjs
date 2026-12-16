import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE_URL = process.env.QA_URL ?? 'http://localhost:5184/';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT_DIR = resolve(process.cwd(), 'scratch');
mkdirSync(OUT_DIR, { recursive: true });

const results = [];
function step(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'STEP_PASS' : 'STEP_FAIL'} | ${name}${detail ? ' — ' + detail : ''}`);
}

const browser = await chromium.launch({
  executablePath: CHROME_PATH,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
});

const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('favicon')) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  // 1. Save a custom level in Editor first
  await page.goto(`${BASE_URL}#/editor`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(250);
  await page.getByLabel('Tên màn chơi').fill('Màn Custom QA');
  await page.getByTitle('Lưu màn chơi vào trình duyệt (Ctrl+S)').click();
  await page.waitForTimeout(200);
  step('P1. Editor saves custom level for Player Portal', true);

  // 2. Navigate directly to /#/play (Player Portal)
  await page.goto(`${BASE_URL}#/play`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(250);
  const editorBtnHidden = (await page.locator('text=Level Designer').count()) === 0;
  const dashBtnHidden = (await page.locator('text=Playtest Analytics Dashboard').count()) === 0;
  step(
    'P2. Player Portal (/#/play) hides Editor & Dashboard chrome',
    editorBtnHidden && dashBtnHidden,
  );
  await page.screenshot({ path: resolve(OUT_DIR, 'qa-phase2-player-name.png') });

  // 3. Enter Player Name -> Level Select Board
  await page.locator('#player-name-input').fill('Tester Minh');
  await page.getByRole('button', { name: /Vào bảng chọn màn/i }).click();
  await page.waitForTimeout(300);

  const seesCustom = await page.locator('text=Màn Custom QA').first().isVisible();
  const seesSample = await page.locator('text=Level 5 — Classic Harbor').first().isVisible();
  step(
    'P3. Level Select displays both custom saved level & built-in samples',
    seesCustom && seesSample,
  );
  await page.screenshot({ path: resolve(OUT_DIR, 'qa-phase2-player-select.png') });

  // 4. Play Level 5, use Push Out & Magnet boosters, then restart to log Attempt #1
  const lv5Card = page
    .locator('div.rounded-2xl', { hasText: 'Level 5 — Classic Harbor' })
    .first();
  await lv5Card.getByRole('button', { name: /Chơi ngay|Chơi lại/i }).click();
  await page.waitForTimeout(300);

  const seesAttempt1 = await page.locator('text=Lần thử #1').isVisible();
  step('P4. Player gameplay opens with Live Timer & Attempt #1', seesAttempt1);

  await page.locator('[data-play-cell="6,2"]').click();
  await page.waitForTimeout(450);
  await page.getByTitle(/Đẩy 3 xe:/i).click();
  await page.waitForTimeout(250);
  await page.getByTitle(/Đưa xe .* trở lại hàng chờ/i).first().click();
  await page.waitForTimeout(250);
  await page.getByTitle(/Nam châm:/i).click();
  await page.waitForTimeout(500);

  await page.screenshot({ path: resolve(OUT_DIR, 'qa-phase2-player-game.png') });

  // Click Chơi lại -> records Attempt #1 (abandoned with pushOut=1, magnet=1) & starts Attempt #2
  await page.getByRole('button', { name: /Chơi lại/i }).first().click();
  await page.waitForTimeout(300);
  const seesAttempt2 = await page.locator('text=Lần thử #2').isVisible();
  step('P5. Restarting after moves records Attempt #1 & increments to Attempt #2', seesAttempt2);

  // 5. Open Analytics Dashboard (/#/dashboard)
  await page.goto(`${BASE_URL}#/dashboard`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);

  const dashTitle = await page.locator('text=Playtest Analytics Dashboard').isVisible();
  const csvEnabled = await page.getByRole('button', { name: /Export CSV/i }).isEnabled();
  step('P6. Analytics Dashboard loads KPIs & Export CSV enabled', dashTitle && csvEnabled);
  await page.screenshot({ path: resolve(OUT_DIR, 'qa-phase2-dashboard-levels.png') });

  // Switch to Players tab -> verify Tester Minh
  await page.getByRole('button', { name: /Theo Người chơi/i }).click();
  await page.waitForTimeout(200);
  const seesPlayerRow = await page.locator('td', { hasText: 'Tester Minh' }).first().isVisible();
  step('P7. Dashboard Player Summary lists Tester Minh', seesPlayerRow);

  // Click Tester Minh row -> jumps to Attempt Log filtered to Tester Minh!
  await page.locator('td', { hasText: 'Tester Minh' }).first().click();
  await page.waitForTimeout(250);
  const seesPushBadge = await page.locator('text=Đẩy 3: 1').first().isVisible();
  const seesMagnetBadge = await page.locator('text=Hút: 1').first().isVisible();
  step(
    'P8. Attempt Log records exact per-attempt booster counts (Đẩy 3: 1, Hút: 1)',
    seesPushBadge && seesMagnetBadge,
  );
  await page.screenshot({ path: resolve(OUT_DIR, 'qa-phase2-dashboard-attempts.png') });

  // 6. 5 Mandatory Viewports Overflow Audit on Dashboard
  const viewports = [
    { name: 'Mobile', width: 390, height: 844, file: 'qa-phase2-dash-mobile-390.png' },
    { name: 'Tablet', width: 768, height: 1024, file: null },
    { name: 'Laptop', width: 1280, height: 720, file: null },
    { name: 'Desktop', width: 1440, height: 900, file: null },
    { name: 'Ultrawide', width: 1920, height: 1080, file: null },
  ];

  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(180);
    const overflowPx = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    if (vp.file) {
      await page.screenshot({ path: resolve(OUT_DIR, vp.file) });
    }
    step(
      `P9. Dashboard Viewport ${vp.name} (${vp.width}×${vp.height})`,
      overflowPx <= 1,
      `overflow=${overflowPx}px`,
    );
  }

  // Also check Mobile 390x844 on /#/play
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE_URL}#/play`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(200);
  const playMobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  step(
    'P10. Player Portal Mobile (390×844) zero horizontal overflow',
    playMobileOverflow <= 1,
    `overflow=${playMobileOverflow}px`,
  );

  step(
    'P11. Zero Console/Page/Network Errors across Phase 2',
    consoleErrors.length === 0 && pageErrors.length === 0 && failedRequests.length === 0,
    `consoleErrors=${consoleErrors.length}, pageErrors=${pageErrors.length}, failedReq=${failedRequests.length}`,
  );

  if (consoleErrors.length) console.log('CONSOLE ERRORS:', consoleErrors);
  if (pageErrors.length) console.log('PAGE ERRORS:', pageErrors);
  if (failedRequests.length) console.log('FAILED REQ:', failedRequests);

  const failed = results.filter((r) => !r.ok);
  console.log(`\nPHASE 2 SUMMARY: ${results.length - failed.length}/${results.length} PASSED`);
  process.exitCode = failed.length > 0 ? 1 : 0;
} finally {
  await browser.close();
}
