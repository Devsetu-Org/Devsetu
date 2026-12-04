// NIT Warangal pilot poster. Print A4 and a 4:5 card for campus groups.
// Usage: node brand/poster-nitw.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir, homedir } from 'node:os';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, 'social');
const TMP = join(tmpdir(), 'devsetu-poster-nitw');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const EMERALD = '#10b981';
const EMERALD_BRIGHT = '#34d399';
const SKY = '#38bdf8';
const INK = '#eef0ff';
const MUTED = '#98a2c2';
const BG = '#05070d';

const mark = (size) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" fill="none">
  <g stroke="${EMERALD}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">
    <line x1="32" y1="16" x2="14" y2="48" />
    <line x1="32" y1="16" x2="50" y2="48" />
    <line x1="14" y1="48" x2="50" y2="48" />
  </g>
  <circle cx="32" cy="16" r="6.5" fill="${SKY}" />
  <circle cx="14" cy="48" r="6.5" fill="${EMERALD}" />
  <circle cx="50" cy="48" r="6.5" fill="${EMERALD}" />
</svg>`;

function graph(w, h) {
  // Keep nodes out of the type: header, hero, dates, footer.
  const blocked = [
    [0, 0, w, h * 0.14],
    [0, h * 0.16, w * 0.72, h],
    [w * 0.6, h * 0.22, w, h * 0.58],
    [0, h * 0.55, w, h],
  ];
  const inside = (x, y) =>
    blocked.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
  const crosses = (a, b) => {
    for (let t = 0; t <= 1; t += 0.1) {
      if (inside(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return true;
    }
    return false;
  };

  const pts = [];
  let seed = 11;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  let guard = 0;
  while (pts.length < 28 && guard < 400) {
    guard += 1;
    const x = rnd() * w;
    const y = rnd() * h;
    if (!inside(x, y)) pts.push([x, y]);
  }
  const lines = [];
  pts.forEach((a, i) => {
    pts.slice(i + 1).forEach((b) => {
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (d < w * 0.2 && !crosses(a, b)) {
        lines.push(
          `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" />`,
        );
      }
    });
  });
  const dots = pts
    .map(
      ([x, y], i) =>
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i % 6 === 0 ? 4.2 : 2.6}" fill="${i % 6 === 0 ? SKY : EMERALD}" />`,
    )
    .join('');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="position:absolute;inset:0">
    <g stroke="${EMERALD}" stroke-width="1.25" stroke-opacity="0.55">${lines.join('')}</g>${dots}
  </svg>`;
}

function poster(W, H) {
  const u = W / 1080;
  const px = (n) => Math.round(n * u);
  const pad = px(76);
  const num = px(312);

  return `<!doctype html>
<html><head><meta charset="utf-8" />
<link href="https://api.fontshare.com/v2/css?f[]=satoshi@500,700,900&display=block" rel="stylesheet" />
<style>
  html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: ${BG}; }
  body {
    font-family: 'Satoshi', -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
    color: ${INK};
  }
  .stage {
    position: relative;
    width: ${W}px;
    height: ${H}px;
    background:
      radial-gradient(ellipse 55% 42% at 28% 46%, rgba(16,185,129,0.16), transparent 70%),
      radial-gradient(ellipse 40% 32% at 88% 18%, rgba(56,189,248,0.08), transparent 70%),
      ${BG};
  }
  .graph { position: absolute; inset: 0; opacity: 0.4; }
  .mask {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(${BG} 0%, rgba(5,7,13,0.92) 7%, rgba(5,7,13,0.2) 16%, rgba(5,7,13,0.2) 78%, rgba(5,7,13,0.92) 90%, ${BG} 100%),
      linear-gradient(90deg, ${BG} 0%, ${BG} 34%, rgba(5,7,13,0.75) 52%, rgba(5,7,13,0.15) 68%);
  }
  .content {
    position: relative;
    z-index: 2;
    height: 100%;
    box-sizing: border-box;
    padding: ${px(84)}px ${pad}px ${px(72)}px;
    display: flex;
    flex-direction: column;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .brand { display: flex; align-items: center; gap: ${px(18)}px; }
  .word {
    font-weight: 700;
    font-size: ${px(40)}px;
    letter-spacing: -0.04em;
    line-height: 1;
  }
  .word .dev { color: ${INK}; }
  .word .setu { color: ${EMERALD_BRIGHT}; }
  .pilot {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: ${px(10)}px;
  }
  .pilot-word {
    font-weight: 700;
    font-size: ${px(22)}px;
    letter-spacing: 0.42em;
    text-transform: uppercase;
    color: ${EMERALD_BRIGHT};
    line-height: 1;
    margin-right: -0.42em;
  }
  .pilot-free {
    font-weight: 700;
    font-size: ${px(15)}px;
    letter-spacing: 0.28em;
    text-transform: uppercase;
    color: ${INK};
    line-height: 1;
    margin-right: -0.28em;
  }
  .grow-top { flex: ${H / W > 1.35 ? '0.85' : '1'}; }
  .place {
    font-weight: 700;
    font-size: ${px(28)}px;
    letter-spacing: 0.34em;
    text-transform: uppercase;
    color: ${EMERALD_BRIGHT};
    padding-left: 0.34em;
  }
  .rule {
    width: ${px(72)}px;
    height: ${px(4)}px;
    margin: ${px(28)}px 0 ${px(36)}px;
    background: ${EMERALD_BRIGHT};
    border-radius: ${px(4)}px;
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: ${px(32)}px;
  }
  .lead {
    font-weight: 500;
    font-size: ${px(72)}px;
    letter-spacing: -0.045em;
    line-height: 1;
    color: ${INK};
  }
  .num {
    margin-top: ${px(6)}px;
    font-weight: 900;
    font-size: ${num}px;
    letter-spacing: -0.065em;
    line-height: 0.8;
    color: ${INK};
  }
  .who {
    margin-top: ${px(18)}px;
    font-weight: 500;
    font-size: ${px(72)}px;
    letter-spacing: -0.045em;
    line-height: 1;
    color: ${MUTED};
  }
  .dates {
    flex: none;
    text-align: right;
    padding-top: ${px(8)}px;
  }
  .d-num {
    font-weight: 700;
    font-size: ${px(92)}px;
    letter-spacing: -0.05em;
    line-height: 0.85;
  }
  .d-mon {
    margin-top: ${px(8)}px;
    font-weight: 500;
    font-size: ${px(22)}px;
    letter-spacing: 0.32em;
    text-transform: uppercase;
    color: ${MUTED};
    padding-right: 0.08em;
  }
  .d-bar {
    width: ${px(86)}px;
    height: ${px(3)}px;
    margin: ${px(22)}px 0 ${px(22)}px auto;
    background: ${EMERALD_BRIGHT};
  }
  .after {
    margin-top: ${px(H / W > 1.35 ? 72 : 52)}px;
    display: flex;
    flex-direction: column;
    gap: ${px(8)}px;
  }
  .core {
    font-weight: 700;
    font-size: ${px(34)}px;
    letter-spacing: -0.03em;
    line-height: 1.15;
    color: ${INK};
  }
  .audience {
    font-weight: 500;
    font-size: ${px(28)}px;
    letter-spacing: -0.02em;
    line-height: 1.35;
    color: ${MUTED};
  }
  .highlights { margin-top: ${px(36)}px; }
  .h-kicker {
    font-weight: 700;
    font-size: ${px(18)}px;
    letter-spacing: 0.34em;
    text-transform: uppercase;
    color: ${EMERALD_BRIGHT};
    padding-left: 0.34em;
    margin-bottom: ${px(16)}px;
  }
  .h-row {
    display: grid;
    grid-template-columns: 1.05fr 1.15fr 1.2fr;
    gap: ${px(28)}px;
    padding-top: ${px(18)}px;
    border-top: 1px solid rgba(238, 240, 255, 0.14);
  }
  .h-name {
    font-weight: 700;
    font-size: ${px(26)}px;
    letter-spacing: -0.03em;
    line-height: 1.15;
    color: ${INK};
  }
  .h-sub {
    margin-top: ${px(8)}px;
    font-weight: 500;
    font-size: ${px(20)}px;
    line-height: 1.35;
    letter-spacing: -0.01em;
    color: ${MUTED};
  }
  .grow-bot { flex: ${H / W > 1.35 ? '0.85' : '0.45'}; }
  footer {
    display: flex;
    flex-direction: column;
  }
  .hair {
    height: 1px;
    background: rgba(238, 240, 255, 0.14);
    margin-bottom: ${px(22)}px;
  }
  .foot {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-top: ${px(18)}px;
  }
  .url {
    font-weight: 700;
    font-size: ${px(28)}px;
    letter-spacing: -0.03em;
    color: ${INK};
  }
</style></head>
<body>
  <div class="stage">
    <div class="graph">${graph(W, H)}</div>
    <div class="mask"></div>
    <div class="content">
      <header>
        <div class="brand">
          ${mark(px(52))}
          <span class="word"><span class="dev">Dev</span><span class="setu">Setu</span></span>
        </div>
        <div class="pilot">
          <div class="pilot-word">Pilot</div>
          <div class="pilot-free">Free access</div>
        </div>
      </header>

      <div class="grow-top"></div>

      <div class="place">NIT Warangal</div>
      <div class="rule"></div>
      <div class="row">
        <div>
          <div class="lead">The first</div>
          <div class="num">100</div>
          <div class="who">students.</div>
        </div>
        <div class="dates">
          <div class="d-num">15</div>
          <div class="d-mon">Dec</div>
          <div class="d-bar"></div>
          <div class="d-num">31</div>
          <div class="d-mon">Dec</div>
        </div>
      </div>

      <div class="after">
        <div class="core">Hands-on learning on real systems.</div>
        <div class="audience">Tutorials explain it. DevSetu makes you do it.<br/>Read a short lesson, then run it on a live machine.</div>
        <div class="highlights">
          <div class="h-kicker">Highlights</div>
          <div class="h-row">
            <div>
              <div class="h-name">Learning Tracks</div>
              <div class="h-sub">Guided labs you run yourself</div>
            </div>
            <div>
              <div class="h-name">Projects</div>
              <div class="h-sub">Build a system in chapters</div>
            </div>
            <div>
              <div class="h-name">Paper of the Month</div>
              <div class="h-sub">One landmark paper, each month</div>
            </div>
          </div>
        </div>
      </div>

      <div class="grow-bot"></div>

      <footer>
        <div class="hair"></div>
        <div class="foot">
          <div class="url">devsetu.io</div>
        </div>
      </footer>
    </div>
  </div>
</body></html>`;
}

const ASSETS = [
  ['poster-nitw-pilot-a4.png', 2480, 3508],
  ['poster-nitw-pilot-4x5.png', 1080, 1350],
];

rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });
mkdirSync(OUT, { recursive: true });

const cursorAssets = join(
  homedir(),
  '.cursor/projects/Users-rithvik-Documents-devlabs-ai-devlabs/assets',
);
mkdirSync(cursorAssets, { recursive: true });

for (const [name, w, h] of ASSETS) {
  const htmlPath = join(TMP, `${name}.html`);
  writeFileSync(htmlPath, poster(w, h));
  execFileSync(
    CHROME,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--default-background-color=FF05070D',
      '--virtual-time-budget=14000',
      `--window-size=${w},${h}`,
      `--screenshot=${join(OUT, name)}`,
      `file://${htmlPath}`,
    ],
    { stdio: 'inherit' },
  );
  if (name.endsWith('-a4.png')) {
    execFileSync('sips', ['-s', 'dpiWidth', '300', '-s', 'dpiHeight', '300', join(OUT, name)], {
      stdio: 'ignore',
    });
  }
  copyFileSync(join(OUT, name), join(cursorAssets, name));
  console.log(`✓ ${name} (${w}×${h})`);
}
