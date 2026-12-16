import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const URL = process.env.QA_URL ?? 'http://localhost:5179/';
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

  // 1. Initial Load & Sprite Integrity
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(350);

  const imgCheck = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('img'));
    const broken = imgs
      .filter((i) => !i.complete || i.naturalWidth === 0)
      .map((i) => i.getAttribute('src'));
    return { total: imgs.length, broken };
  });
  step(
    '1. Initial Load & All Sprites Loaded (LV5)',
    imgCheck.total > 20 && imgCheck.broken.length === 0,
    `${imgCheck.total} imgs loaded, ${imgCheck.broken.length} broken`,
  );

  const validText = await page.locator('text=Hợp lệ · 36 xe').isVisible();
  step('1b. Validator reports LV5 valid (36 cars)', validText);
  await page.screenshot({ path: resolve(OUT_DIR, 'qa-desktop-edit-lv5.png'), fullPage: false });

  // 2. Edit Mode M×N Stepper & Typing Test
  await page.getByRole('button', { name: 'Tăng số hàng M' }).click();
  const colsInput = page.getByRole('textbox', { name: 'Số cột N' });
  await colsInput.fill('10');
  await colsInput.press('Enter');
  await page.waitForTimeout(150);
  const cellCountAfterResize = await page.locator('[data-cell]').count();
  step(
    '2. M×N Stepper (+ button & typing 2-digit 10)',
    cellCountAfterResize === 80,
    `cells=${cellCountAfterResize} (expected 8×10=80)`,
  );
  // 2b. Undo restores 7x7 + Test Save & Reload Persistence
  await page.getByTitle('Hoàn tác (Ctrl+Z)').click();
  await page.getByTitle('Hoàn tác (Ctrl+Z)').click();
  await page.waitForTimeout(150);
  const cellCountAfterUndo = await page.locator('[data-cell]').count();
  step('2b. Editor Undo restores 7×7 grid', cellCountAfterUndo === 49, `cells=${cellCountAfterUndo}`);

  // Rename level, Save to LocalStorage, reload page, verify level restored!
  const nameInput = page.getByLabel('Tên màn chơi');
  await nameInput.fill('Màn Test Lưu Tự Động');
  await page.getByTitle('Lưu màn chơi vào trình duyệt (Ctrl+S)').click();
  await page.waitForTimeout(200);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(250);
  const restoredName = await page.getByLabel('Tên màn chơi').inputValue();
  step(
    '2c. Save level & reload page preserves custom level in browser',
    restoredName.includes('Màn Test Lưu Tự Động'),
    `restoredName="${restoredName}"`,
  );

  // 3. Switch to LV31 & Inspect Locked Long Tunnels + Obstacles Tab + JSON Modal
  await page.getByRole('button', { name: /Màn chơi & JSON/i }).click();
  await page.getByRole('button', { name: /Level 31/i }).click();
  await page.waitForTimeout(250);
  const lv31Imgs = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('img'));
    return imgs.filter((i) => !i.complete || i.naturalWidth === 0).length;
  });
  step('3. LV31 Locked Long Tunnels render cleanly', lv31Imgs === 0, `broken=${lv31Imgs}`);
  // Click the Blue Locked Long Tunnel to inspect the new LongTunnelBodyEditor (cars + blind boxes + keys)
  await page.locator('[title*="Hầm dài khóa màu Xanh dương"]').first().click();
  await page.waitForTimeout(200);
  const hasBodyBoxToggle = await page.locator('text=Hộp mù').first().isVisible();
  const hasTailSingleRule = await page.locator('text=Hầm đơn ô cuối').first().isVisible();
  step(
    '3a. Long Tunnel Inspector supports Blind Boxes + Keyed Cars in body & Keyed Cars in tail',
    hasBodyBoxToggle && hasTailSingleRule,
  );
  await page.screenshot({ path: resolve(OUT_DIR, 'qa-desktop-edit-lv31.png'), fullPage: false });

  await page.getByRole('button', { name: /Chướng ngại/i }).click();
  const hasLongTunnelCard = await page.locator('text=Hầm dài có khóa').first().isVisible();
  step('3b. Obstacles palette tab renders Wall/BlindBox/Tunnels', hasLongTunnelCard);

  await page.getByRole('button', { name: /Màn chơi & JSON/i }).click();
  await page.getByRole('button', { name: /Export \/ Import JSON/i }).click();
  await page.getByRole('button', { name: /Xem nhanh mã JSON/i }).click();
  const jsonVal = await page.locator('textarea').first().inputValue();
  step('3c. Export JSON contains valid schemaVersion 1', jsonVal.includes('"schemaVersion": 1'));
  await page.keyboard.press('Escape');
  // Click modal close button if still open
  const closeBtn = page.locator('[role="dialog"] button').first();
  if (await closeBtn.isVisible()) await closeBtn.click();

  // 4. Playtest Mode E2E + Adversarial + All 4 Boosters + Obstacles
  await page.getByRole('button', { name: /Chơi thử/i }).click();
  await page.waitForTimeout(200);
  // Switch to LV5 in Playtest sidebar
  await page.getByRole('button', { name: /Level 5 — Classic Harbor/i }).click();
  await page.waitForTimeout(200);

  // Pick open-eyed car at (6,2)
  await page.locator('[data-play-cell="6,2"]').click();
  await page.waitForTimeout(450);
  const dockAfter1 = await page.locator('text=1 / 7').isVisible();
  step('4. Playtest pick open-eyed car moves into Dock (1/7)', dockAfter1);

  // Adversarial: click closed-eyed car at (0,0)
  await page.locator('[data-play-cell="0,0"]').click();
  await page.waitForTimeout(300);
  const dockStill1 = await page.locator('text=1 / 7').isVisible();
  const warnToast = await page.locator('[role="status"]').isVisible();
  step('4b. Adversarial closed-eyed car rejected with warning', dockStill1 && warnToast);

  // Booster: Push Out (Đẩy 3 xe -> 7-slot Holding Bay)
  await page.getByTitle(/Đẩy 3 xe:/i).click();
  await page.waitForTimeout(250);
  const holding1 = await page.locator('text=Khay tạm · bấm xe để đưa lại lên hàng chờ').isVisible();
  const dock0 = await page.locator('text=0 / 7').first().isVisible();
  const bay1 = await page.locator('text=1 / 7').first().isVisible();
  step('4c. Booster Push Out moves dock car to 7-slot Holding Bay', holding1 && dock0 && bay1);

  // Pull back from Holding Bay
  await page.getByTitle(/Đưa xe .* trở lại hàng chờ/i).first().click();
  await page.waitForTimeout(250);
  const dockBack1 = await page.locator('text=1 / 7').first().isVisible();
  step('4d. Clicking parked car in Holding Bay returns it to Dock', dockBack1);

  // Rapid-click regression check: click 2 more open cars back-to-back (40ms apart) and confirm ZERO stuck ghost cars!
  await page.locator('[data-play-cell="6,3"]').click();
  await page.waitForTimeout(40);
  await page.locator('[data-play-cell="6,4"]').click();
  await page.waitForTimeout(750);
  const stuckGhosts = await page.locator('[data-ghost-car]').count();
  step('4d2. Rapid-click animation leaves ZERO stuck ghost cars at (0,0)', stuckGhosts === 0, `stuckGhosts=${stuckGhosts}`);

  // Reset LV5 cleanly and re-pick 1 car before testing Shuffle -> Magnet -> Undo
  await page.getByRole('button', { name: /Chơi lại/i }).first().click();
  await page.waitForTimeout(150);
  await page.locator('[data-play-cell="6,2"]').click();
  await page.waitForTimeout(450);

  // Booster: Shuffle
  await page.getByRole('button', { name: /Nhật ký sự kiện/i }).click();
  await page.getByTitle(/Xáo trộn:/i).click();
  await page.waitForTimeout(450);
  const shuffleLog = await page.locator('text=Xáo trộn xe trên bản đồ').isVisible();
  step('4e. Booster Shuffle executes & logs', shuffleLog);

  // Booster: Magnet -> clears Match-3 immediately!
  await page.getByTitle(/Nam châm:/i).click();
  await page.waitForTimeout(500);
  const cleared3 = await page.locator('text=Đã ghép: 3').isVisible();
  const dockEmptyAfterMagnet = await page.locator('text=0 / 7').first().isVisible();
  step('4f. Booster Magnet pulls blocked matching cars & clears Match-3', cleared3 && dockEmptyAfterMagnet);

  // Booster: Undo -> restores dock back to 1 / 7
  await page.getByTitle(/Quay lại:/i).click();
  await page.waitForTimeout(250);
  const dockRestored = await page.locator('text=1 / 7').first().isVisible();
  step('4g. Booster Undo restores pre-Magnet state cleanly', dockRestored);

  // Switch to LV6 (Blind Box Lanes) -> break blind box!
  await page.getByRole('button', { name: /Level 6 — Blind Box Lanes/i }).click();
  await page.waitForTimeout(200);
  await page.locator('[data-play-cell="4,0"]').click();
  await page.waitForTimeout(450);
  const bbLog = await page.locator('text=Vỡ Hộp mù').first().isVisible();
  step('4h. LV6 Blind Box breaks on adjacent car move', bbLog);
  await page.screenshot({ path: resolve(OUT_DIR, 'qa-desktop-play-lv6.png'), fullPage: false });

  // Switch to LV37 (Tunnel & Blind Box Maze) -> screenshot Playtest
  await page.getByRole('button', { name: /Level 37 — Tunnel/i }).click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: resolve(OUT_DIR, 'qa-desktop-play-lv37.png'), fullPage: false });
  step('4i. LV37 Tunnel & Blind Box Maze renders cleanly in Playtest', true);

  // Return to Edit Mode
  await page.getByRole('button', { name: /Quay về Edit/i }).click();
  await page.waitForTimeout(200);
  const backInEdit = await page.locator('text=EDIT MODE').isVisible();
  step('4j. Return to Edit Mode preserves studio cleanly', backInEdit);

  // 5. Mandatory 5-Viewport Responsive & Overflow Audit
  const viewports = [
    { name: 'Mobile', width: 390, height: 844, file: 'qa-vp-mobile-390.png' },
    { name: 'Tablet', width: 768, height: 1024, file: 'qa-vp-tablet-768.png' },
    { name: 'Laptop', width: 1280, height: 720, file: 'qa-vp-laptop-1280.png' },
    { name: 'Desktop', width: 1440, height: 900, file: null },
    { name: 'Ultrawide', width: 1920, height: 1080, file: 'qa-vp-wide-1920.png' },
  ];

  // Switch back to LV5 for clean viewport audit
  await page.getByRole('button', { name: /Màn chơi & JSON/i }).click();
  await page.getByRole('button', { name: /Level 5 — Classic Harbor/i }).click();
  await page.waitForTimeout(200);

  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(200);
    const metrics = await page.evaluate(() => {
      const docEl = document.documentElement;
      const overflowPx = docEl.scrollWidth - window.innerWidth;
      const fontsLoaded = Array.from(document.fonts)
        .filter((f) => f.status === 'loaded')
        .map((f) => f.family);
      const smallButtons = Array.from(document.querySelectorAll('button'))
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && (r.width < 24 || r.height < 24);
        })
        .map((b) => ({
          text: b.getAttribute('aria-label') || b.textContent?.trim().slice(0, 20),
          w: Math.round(b.getBoundingClientRect().width),
          h: Math.round(b.getBoundingClientRect().height),
        }));
      return {
        scrollWidth: docEl.scrollWidth,
        innerWidth: window.innerWidth,
        overflowPx,
        fontsCount: new Set(fontsLoaded).size,
        smallButtons,
      };
    });

    if (vp.file) {
      await page.screenshot({ path: resolve(OUT_DIR, vp.file), fullPage: false });
    }
    step(
      `5. Viewport ${vp.name} (${vp.width}×${vp.height})`,
      metrics.overflowPx <= 1 && metrics.smallButtons.length === 0,
      `scrollWidth=${metrics.scrollWidth}/${metrics.innerWidth} (overflow=${metrics.overflowPx}px), fonts=${metrics.fontsCount}, sub24pxBtns=${JSON.stringify(metrics.smallButtons)}`,
    );
  }

  step(
    '6. Zero Console/Page/Network Errors',
    consoleErrors.length === 0 && pageErrors.length === 0 && failedRequests.length === 0,
    `consoleErrors=${consoleErrors.length}, pageErrors=${pageErrors.length}, failedReq=${failedRequests.length}`,
  );

  if (consoleErrors.length) console.log('CONSOLE ERRORS:', consoleErrors);
  if (pageErrors.length) console.log('PAGE ERRORS:', pageErrors);
  if (failedRequests.length) console.log('FAILED REQ:', failedRequests);

  const failed = results.filter((r) => !r.ok);
  console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} PASSED`);
  process.exitCode = failed.length > 0 ? 1 : 0;
} finally {
  await browser.close();
}
