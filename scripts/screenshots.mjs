import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { launchBrowser } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'screenshots');
const PORT = 5199;
const BASE = `http://127.0.0.1:${PORT}/`;

mkdirSync(outDir, { recursive: true });

function startServer() {
  const viteBin = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
  const child = spawn(
    process.execPath,
    [viteBin, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort', '--bypass-lock'],
    { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: process.env, detached: process.platform !== 'win32' },
  );
  child.stdout.on('data', (chunk) => process.stdout.write(`[vite] ${chunk}`));
  child.stderr.on('data', (chunk) => process.stderr.write(`[vite] ${chunk}`));
  return child;
}

function stopServer(child) {
  if (!child || child.killed) return;
  try {
    if (process.platform !== 'win32' && child.pid) process.kill(-child.pid, 'SIGTERM');
    else child.kill('SIGTERM');
  } catch {
    // already gone
  }
  child.stdout?.destroy();
  child.stderr?.destroy();
}

async function waitForServer(timeoutMs = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(BASE);
      if (response.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Vite dev server did not start in time.');
}

async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
}

const server = startServer();
let browser;
try {
  await waitForServer();
  browser = await launchBrowser();

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    colorScheme: 'light',
  });
  const page = await mobile.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') pageErrors.push(message.text());
  });

  // 1. Call sheet on a phone. A tall viewport keeps the fixed bottom nav at
  // the bottom of the full-page shot instead of floating over the timeline.
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await settle(page);
  async function fullPageShot(path) {
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: 390, height });
    await page.waitForTimeout(200);
    await page.screenshot({ path });
    await page.setViewportSize({ width: 390, height: 844 });
  }
  await fullPageShot(join(outDir, '01-call-sheet-mobile.png'));
  console.log('shot 01-call-sheet-mobile.png');

  // 2. Editor on a phone
  await page.locator('.bottom-nav button', { hasText: 'Edit' }).click();
  await page.waitForSelector('.editor-view');
  await settle(page);
  await fullPageShot(join(outDir, '02-editor-mobile.png'));
  console.log('shot 02-editor-mobile.png');

  // 3. AI helper with a parsed preview
  const aiCard = page.locator('.ai-card');
  await aiCard.scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Try an example' }).click();
  await page.getByRole('button', { name: 'Parse with AI' }).click();
  await page.waitForSelector('.ai-preview', { timeout: 30000 });
  const source = (await page.locator('.ai-source').innerText()).trim();
  console.log(`AI helper answered via: ${source}`);
  await page.waitForTimeout(300);
  await page.addStyleTag({
    content: '.bottom-nav,.topbar{visibility:hidden !important}',
  });
  await aiCard.screenshot({ path: join(outDir, '03-ai-helper-mobile.png') });
  console.log('shot 03-ai-helper-mobile.png');

  // 4. Share dialog on a fresh sample sheet
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page);
  await page.getByRole('button', { name: /^Share$/ }).click();
  await page.waitForSelector('.dialog');
  await page.waitForTimeout(320);
  await page.screenshot({ path: join(outDir, '04-share-dialog-mobile.png') });
  console.log('shot 04-share-dialog-mobile.png');

  // 5. Desktop call sheet
  const desktop = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 2,
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    colorScheme: 'light',
  });
  const deskPage = await desktop.newPage();
  deskPage.on('pageerror', (error) => pageErrors.push(String(error)));
  await deskPage.goto(BASE, { waitUntil: 'networkidle' });
  await settle(deskPage);
  await deskPage.screenshot({ path: join(outDir, '05-call-sheet-desktop.png'), fullPage: true });
  console.log('shot 05-call-sheet-desktop.png');

  // Bonus: verify print styles produce a clean PDF (not committed).
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.emulateMedia({ media: 'print' });
  await page.pdf({ path: join(outDir, 'print-check.pdf'), format: 'A4', printBackground: true });
  await page.emulateMedia({ media: 'screen' });

  if (pageErrors.length > 0) {
    console.warn('Browser errors seen:\n' + pageErrors.join('\n'));
  } else {
    console.log('No browser errors.');
  }
} finally {
  if (browser) await browser.close();
  stopServer(server);
}
