import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { launchBrowser } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = join(root, 'public');

const roundedSvg = readFileSync(join(publicDir, 'favicon.svg'), 'utf8');
const maskableSvg = readFileSync(join(publicDir, 'icon-maskable.svg'), 'utf8');

function dataUri(path) {
  return `data:font/woff2;base64,${readFileSync(path).toString('base64')}`;
}

const interFont = dataUri(
  join(root, 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),
);
const monoFont = dataUri(
  join(root, 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2'),
);
const monoBoldFont = dataUri(
  join(root, 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff2'),
);

const ogHtml = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @font-face { font-family: 'Inter'; src: url(${interFont}) format('woff2'); font-weight: 100 900; font-display: block; }
  @font-face { font-family: 'Mono'; src: url(${monoFont}) format('woff2'); font-weight: 500; font-display: block; }
  @font-face { font-family: 'Mono'; src: url(${monoBoldFont}) format('woff2'); font-weight: 600; font-display: block; }
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
  body {
    font-family: 'Inter', sans-serif;
    color: #141414;
    background:
      radial-gradient(600px 420px at 88% 18%, rgba(228,87,43,.13), transparent 70%),
      linear-gradient(160deg, #f7f5f1 0%, #f1eee8 100%);
    position: relative;
  }
  .grain { position: absolute; inset: 0; opacity: .35; background-image: radial-gradient(rgba(20,20,20,.08) .6px, transparent .6px); background-size: 5px 5px; }
  .top { position: absolute; top: 58px; left: 72px; right: 72px; display: flex; align-items: center; justify-content: space-between; }
  .brand { display: flex; align-items: center; gap: 14px; }
  .brand strong { display: block; font-size: 24px; font-weight: 680; letter-spacing: -.02em; line-height: 1; }
  .brand span { display: block; margin-top: 5px; font-family: 'Mono'; font-size: 10px; letter-spacing: .16em; color: #7a766d; text-transform: uppercase; }
  .badge { font-family: 'Mono'; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: #5f5b53; border: 1px solid #d8d3c8; background: rgba(255,255,255,.55); padding: 9px 14px; border-radius: 999px; }
  h1 { position: absolute; top: 152px; left: 72px; margin: 0; font-size: 82px; line-height: .97; letter-spacing: -.045em; font-weight: 670; }
  h1 em { font-style: normal; color: #e4572b; }
  .sub { position: absolute; top: 418px; left: 74px; margin: 0; width: 470px; font-size: 22px; line-height: 1.4; color: #55514a; letter-spacing: -.01em; }
  .chips { position: absolute; top: 516px; left: 72px; display: flex; gap: 9px; flex-wrap: wrap; width: 540px; }
  .chip { display: inline-flex; align-items: center; gap: 8px; height: 38px; padding: 0 15px; border-radius: 999px; background: #fff; border: 1px solid #e2ded5; font-size: 14px; font-weight: 560; color: #2e2c29; box-shadow: 0 6px 16px -10px rgba(20,20,20,.25); }
  .chip i { width: 6px; height: 6px; border-radius: 50%; background: #e4572b; }
  .stage { position: absolute; top: 74px; right: 54px; width: 430px; height: 530px; }
  .glow { position: absolute; top: 150px; right: 14px; width: 330px; height: 330px; border-radius: 50%; background: #141414; }
  .glow::after { content: ''; position: absolute; right: -24px; top: -24px; width: 80px; height: 80px; border-radius: 50%; background: #e4572b; box-shadow: 0 0 0 14px rgba(228,87,43,.16); }
  .phone { position: absolute; top: 6px; right: 42px; width: 330px; height: 556px; border-radius: 42px; background: #141414; padding: 9px; box-shadow: 0 40px 70px -28px rgba(20,20,20,.55); transform: rotate(-3.2deg); }
  .screen { width: 100%; height: 100%; border-radius: 34px; background: #f3f1ec; overflow: hidden; padding: 18px 14px; }
  .kicker { display: flex; align-items: center; gap: 8px; font-family: 'Mono'; font-size: 7.5px; letter-spacing: .14em; text-transform: uppercase; color: #7a766d; margin-bottom: 10px; }
  .kicker b { color: #141414; font-weight: 600; }
  .kicker i { flex: 1; height: 1px; background: #dcd7cc; }
  .card-title { font-size: 26px; font-weight: 680; letter-spacing: -.04em; line-height: 1; }
  .loc { margin-top: 8px; font-size: 10.5px; color: #59554e; }
  .call { margin-top: 12px; background: #141414; color: #fff; border-radius: 15px; padding: 11px 12px; display: flex; align-items: center; justify-content: space-between; }
  .call small { display: flex; align-items: center; gap: 5px; font-family: 'Mono'; font-size: 7px; letter-spacing: .14em; text-transform: uppercase; }
  .call small::before { content: ''; width: 5px; height: 5px; border-radius: 50%; background: #e4572b; }
  .call b { font-family: 'Mono'; font-size: 24px; font-weight: 600; letter-spacing: -.05em; }
  .call b span { font-size: 8px; letter-spacing: .06em; opacity: .65; margin-left: 2px; }
  .day { margin: 15px 2px 8px; display: flex; align-items: baseline; justify-content: space-between; }
  .day b { font-size: 14px; letter-spacing: -.02em; }
  .day span { font-family: 'Mono'; font-size: 7px; letter-spacing: .1em; text-transform: uppercase; color: #7a766d; }
  .row { display: flex; gap: 9px; align-items: flex-start; margin-bottom: 7px; position: relative; }
  .time { width: 38px; text-align: right; font-family: 'Mono'; font-size: 10px; font-weight: 600; padding-top: 11px; letter-spacing: -.02em; }
  .time span { display: block; font-size: 6.5px; font-weight: 500; color: #7a766d; letter-spacing: .08em; margin-top: 2px; }
  .item { flex: 1; background: #fff; border: 1px solid #e7e3da; border-radius: 13px; padding: 9px 10px; box-shadow: 0 6px 14px -12px rgba(20,20,20,.3); }
  .tag { display: inline-block; font-family: 'Mono'; font-size: 6.5px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; border-radius: 999px; padding: 2px 6px; }
  .tag.cast { background: #efede7; color: #3b3a37; }
  .tag.scene { background: #fbe8e0; color: #ad3813; }
  .item p { margin: 5px 0 0; font-size: 11px; font-weight: 580; letter-spacing: -.01em; line-height: 1.25; }
  .item p small { display: block; margin-top: 2px; font-size: 8.5px; font-weight: 450; color: #7a766d; letter-spacing: 0; }
</style>
</head>
<body>
  <div class="grain"></div>
  <div class="top">
    <div class="brand">
      <svg width="44" height="44" viewBox="0 0 512 512"><rect width="512" height="512" rx="116" fill="#141414"/><g fill="none" stroke="#fff" stroke-width="30" stroke-linecap="round"><path d="M112 206h288"/><path d="M156 142l58 64M246 142l58 64M336 142l58 64"/><path d="M130 300h146"/><path d="M130 366h96"/></g><circle cx="368" cy="336" r="36" fill="#E4572B"/></svg>
      <div><strong>First Call</strong><span>Call sheets</span></div>
    </div>
  </div>
  <h1>Call sheets,<br/>without the<br/>paperwork<em>.</em></h1>
  <p class="sub">Enter the shoot day, add scenes and cast, and share one clean sheet in time order.</p>
  <div class="chips">
    <span class="chip"><i></i>Time-ordered</span>
    <span class="chip"><i></i>Share by link</span>
    <span class="chip"><i></i>Print ready</span>
    <span class="chip"><i></i>No sign-in</span>
    <span class="chip"><i></i>Works offline</span>
  </div>
  <div class="stage">
    <div class="glow"></div>
    <div class="phone">
      <div class="screen">
        <div class="kicker"><b>Call sheet</b><i></i>Sat 19 Dec 2026</div>
        <div class="card-title">The Long Way Home</div>
        <div class="loc">The Old Laundry, 14 Ashford Lane, London E2</div>
        <div class="call"><small>General call</small><b>07:30<span>AM</span></b></div>
        <div class="day"><b>The day</b><span>7 entries</span></div>
        <div class="row"><div class="time">7:45<span>AM</span></div><div class="item"><span class="tag cast">Cast call</span><p>Maya Chen<small>as Maya</small></p></div></div>
        <div class="row"><div class="time">8:15<span>AM</span></div><div class="item"><span class="tag scene">Scene 01</span><p>Maya waits on the platform as the sun comes up</p></div></div>
        <div class="row"><div class="time">8:30<span>AM</span></div><div class="item"><span class="tag cast">Cast call</span><p>Jonah Reed<small>as Kit</small></p></div></div>
        <div class="row"><div class="time">9:30<span>AM</span></div><div class="item"><span class="tag scene">Scene 02</span><p>The letter arrives</p></div></div>
      </div>
    </div>
  </div>
</body>
</html>`;

const browser = await launchBrowser();
try {
  const page = await browser.newPage();

  async function renderIcon(svg, size, output, opaque) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<!doctype html><html><head><style>html,body{margin:0;padding:0;background:${opaque ? '#141414' : 'transparent'};}svg{display:block;width:${size}px;height:${size}px;}</style></head><body>${svg}</body></html>`,
    );
    await page.screenshot({ path: join(publicDir, output), omitBackground: !opaque });
    console.log(`icon  ${output} (${size}px)`);
  }

  await renderIcon(roundedSvg, 192, 'pwa-192.png', false);
  await renderIcon(roundedSvg, 512, 'pwa-512.png', false);
  await renderIcon(maskableSvg, 512, 'pwa-maskable-512.png', true);
  await renderIcon(maskableSvg, 180, 'apple-touch-icon.png', true);

  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(ogHtml);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(publicDir, 'og.png') });
  console.log('og    og.png (1200x630)');
} finally {
  await browser.close();
}
