import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '..', 'assets');

fs.mkdirSync(OUT_DIR, { recursive: true });

const PALETTES = {
  light: {
    bg: '#FFFFFF',
    surface: '#F7F7F7',
    fg: '#000000',
    muted: '#525252',
    subtle: '#737373',
    hairline: '#E5E5E5',
    strongLine: '#D4D4D4',
    ghost: 'rgba(0,0,0,0.055)',
    invBg: '#000000',
    invFg: '#FFFFFF',
    dotGrid: 'rgba(0,0,0,0.09)',
  },
  dark: {
    bg: '#000000',
    surface: '#0A0A0A',
    fg: '#FFFFFF',
    muted: '#A3A3A3',
    subtle: '#737373',
    hairline: '#222222',
    strongLine: '#333333',
    ghost: 'rgba(255,255,255,0.06)',
    invBg: '#FFFFFF',
    invFg: '#000000',
    dotGrid: 'rgba(255,255,255,0.11)',
  },
};

const FONT_DEFS = `
  .sans { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; }
  .mono { font-family: 'JetBrains Mono', 'SF Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
`;

function cornerCrosshairs(w, h, color, size = 7, pad = 0) {
  const pts = [
    [pad, pad],
    [w - pad, pad],
    [pad, h - pad],
    [w - pad, h - pad],
  ];
  return pts
    .map(
      ([x, y]) =>
        `<path d="M${x - size} ${y}H${x + size}M${x} ${y - size}V${y + size}" stroke="${color}" stroke-width="1.2" fill="none" />`
    )
    .join('\n  ');
}

function plateFrame(w, h, p, innerPad = 14) {
  return `
  <rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" fill="${p.bg}" stroke="${p.hairline}" stroke-width="1" />
  ${cornerCrosshairs(w, h, p.fg, 6, 0.5)}
  <g opacity="0.55">
    ${cornerCrosshairs(w, h, p.strongLine, 4, innerPad)}
  </g>`;
}

// ---------------------------------------------------------------------------
// 1. HERO PLATE (1200 x 380) — Torus-Knot Spatial Lattice (p=2, q=3, 64 verts)
// ---------------------------------------------------------------------------
function generateTorusKnotSVG(cx, cy, scale, p) {
  const N = 64;
  const kp = 2;
  const kq = 3;

  const rotX = 0.58;
  const rotY = -0.45;
  const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
  const cosY = Math.cos(rotY), sinY = Math.sin(rotY);

  const verts = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    const r = 1.65 + 0.72 * Math.cos(kq * t);
    const x0 = r * Math.cos(kp * t);
    const y0 = r * Math.sin(kp * t);
    const z0 = 0.85 * Math.sin(kq * t);

    const x1 = x0 * cosY + z0 * sinY;
    const z1 = -x0 * sinY + z0 * cosY;
    const y2 = y0 * cosX - z1 * sinX;
    const z2 = y0 * sinX + z1 * cosX;

    const fov = 5.4;
    const depth = fov / (fov - z2);
    verts.push({
      x: cx + x1 * scale * depth,
      y: cy + y2 * scale * depth,
      z: z2,
      normZ: (z2 + 2.4) / 4.8,
    });
  }

  const edges = [];
  for (let i = 0; i < N; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % N];
    const avgZ = Math.max(0.14, Math.min(0.95, (a.normZ + b.normZ) * 0.5));
    const sw = (0.7 + avgZ * 1.15).toFixed(2);
    edges.push({
      z: (a.z + b.z) * 0.5,
      el: `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${p.fg}" stroke-opacity="${avgZ.toFixed(2)}" stroke-width="${sw}" stroke-linecap="square" />`,
    });
  }

  const struts = [];
  for (let i = 0; i < N; i += 2) {
    const a = verts[i];
    const b = verts[(i + 11) % N];
    const op = (0.06 + Math.min(a.normZ, b.normZ) * 0.14).toFixed(2);
    struts.push(
      `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${p.fg}" stroke-opacity="${op}" stroke-width="0.65" />`
    );
  }

  edges.sort((u, v) => u.z - v.z);

  const nodes = verts
    .filter((_, idx) => idx % 2 === 0)
    .map((v, idx) => {
      const r = v.normZ > 0.65 ? 2.5 : 1.6;
      const op = Math.max(0.22, Math.min(1, v.normZ)).toFixed(2);
      const cls = idx % 8 === 0 ? ' class="nodePulse"' : '';
      return `<circle${cls} cx="${v.x.toFixed(1)}" cy="${v.y.toFixed(1)}" r="${r}" fill="${p.fg}" fill-opacity="${op}" />`;
    })
    .join('\n      ');

  return `
  <g>
    <line x1="${cx - 178}" y1="${cy}" x2="${cx + 178}" y2="${cy}" stroke="${p.hairline}" stroke-width="1" stroke-dasharray="3 4" />
    <line x1="${cx}" y1="${cy - 138}" x2="${cx}" y2="${cy + 138}" stroke="${p.hairline}" stroke-width="1" stroke-dasharray="3 4" />
    <circle cx="${cx}" cy="${cy}" r="132" fill="none" stroke="${p.hairline}" stroke-width="1" />
    <circle class="orbitSpin" cx="${cx}" cy="${cy}" r="144" fill="none" stroke="${p.strongLine}" stroke-width="1" stroke-dasharray="4 10" />
    <ellipse cx="${cx}" cy="${cy}" rx="156" ry="60" fill="none" stroke="${p.hairline}" stroke-width="0.9" transform="rotate(-14 ${cx} ${cy})" />
    <g class="knotFloat">
      ${struts.join('\n      ')}
      ${edges.map((e) => e.el).join('\n      ')}
      ${nodes}
    </g>
    <text x="${cx + 148}" y="${cy - 6}" class="mono" font-size="10" fill="${p.subtle}">+X</text>
    <text x="${cx + 6}" y="${cy - 120}" class="mono" font-size="10" fill="${p.subtle}">+Y</text>
    <text x="${cx - 170}" y="${cy - 6}" class="mono" font-size="10" fill="${p.subtle}">-X</text>
  </g>`;
}

function buildHero(mode) {
  const p = PALETTES[mode];
  const W = 1200;
  const H = 380;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="PHUC TRAN — Software Engineer &amp; Backend Architect">
  <defs>
    <pattern id="heroDots_${mode}" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="1" cy="1" r="0.8" fill="${p.dotGrid}" />
    </pattern>
    <style>
      ${FONT_DEFS}
      @keyframes knotFloat {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-6px); }
      }
      @keyframes orbitSpin {
        to { stroke-dashoffset: -140; }
      }
      @keyframes ping {
        0% { r: 4; opacity: 0.9; }
        100% { r: 12; opacity: 0; }
      }
      @keyframes nodePulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.25; }
      }
      .knotFloat { animation: knotFloat 6s ease-in-out infinite; }
      .orbitSpin { animation: orbitSpin 18s linear infinite; }
      .ping { animation: ping 2.4s ease-out infinite; }
      .nodePulse { animation: nodePulse 3.2s ease-in-out infinite; }
    </style>
  </defs>

  ${plateFrame(W, H, p, 14)}
  <rect x="44" y="38" width="${W - 88}" height="${H - 88}" fill="url(#heroDots_${mode})" opacity="0.55" />

  <!-- Minimal Status Indicator -->
  <g>
    <circle cx="48" cy="68" r="4" fill="${p.fg}" />
    <circle class="ping" cx="48" cy="68" r="4" fill="none" stroke="${p.fg}" stroke-width="1.3" />
    <text x="66" y="73" class="mono" font-size="13" font-weight="600" fill="${p.subtle}" letter-spacing="1.8">AVAILABLE — CAN THO, VIETNAM</text>
  </g>

  <!-- Left Column: Monumental Identity -->
  <text x="42" y="176" class="sans" font-size="96" font-weight="900" fill="${p.fg}" letter-spacing="-4.4">PHUC TRAN</text>

  <text x="44" y="214" class="mono" font-size="15.5" font-weight="700" fill="${p.fg}" letter-spacing="2">SOFTWARE ENGINEER / BACKEND ARCHITECT</text>
  <text x="44" y="246" class="sans" font-size="18" font-weight="400" fill="${p.muted}">C# / ASP.NET Core Clean Architecture, PostgreSQL, Constraint Solving, Applied AI</text>

  <!-- Inverted Monolith CTA Bar -->
  <g transform="translate(44, 272)">
    <rect x="0" y="0" width="540" height="46" fill="${p.invBg}" />
    <text x="22" y="28.5" class="mono" font-size="13.5" font-weight="700" fill="${p.invFg}" letter-spacing="1.3">ENTER 3D EXHIBITION ↗</text>
    <text x="518" y="28" text-anchor="end" class="mono" font-size="12" fill="${p.invFg}" opacity="0.76" letter-spacing="0.3">phuctran1501.github.io/my-profile</text>
  </g>

  <!-- Right Column: Parametric 3D Torus-Knot Lattice -->
  ${generateTorusKnotSVG(965, 182, 49, p)}

  <!-- Bottom Telemetry -->
  <line x1="44" y1="${H - 42}" x2="${W - 44}" y2="${H - 42}" stroke="${p.hairline}" stroke-width="1" />
  <text x="44" y="${H - 18}" class="mono" font-size="12" fill="${p.subtle}" letter-spacing="1.1">10.0452°N 105.7469°E</text>
  <text x="${W - 44}" y="${H - 18}" text-anchor="end" class="mono" font-size="12" fill="${p.subtle}" letter-spacing="1.1">TORUS-KNOT LATTICE — 64 VERTICES — 60 FPS</text>
</svg>
`;
}

// ---------------------------------------------------------------------------
// 2. SIGNAL PLATE (1200 x 220) — Scaled Animated CQRS Signal Flow
// ---------------------------------------------------------------------------
function buildSignal(mode) {
  const p = PALETTES[mode];
  const W = 1200;
  const H = 220;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Architecture Signal Flow — CQRS Pipeline &amp; Redis Shortcut">
  <defs>
    <style>
      ${FONT_DEFS}
      @keyframes streamFast {
        to { stroke-dashoffset: -24; }
      }
      @keyframes streamSlow {
        to { stroke-dashoffset: -28; }
      }
      @keyframes beat {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.25; }
      }
      .wireFast { animation: streamFast 1.3s linear infinite; }
      .wireSlow { animation: streamSlow 2.1s linear infinite; }
      .beat { animation: beat 1.8s ease-in-out infinite; }
    </style>
  </defs>

  ${plateFrame(W, H, p, 14)}

  <!-- Signal Flow Diagram -->
  <g>
    <!-- Connectors -->
    <line x1="232" y1="110" x2="292" y2="110" stroke="${p.fg}" stroke-width="1.8" stroke-dasharray="5 5" class="wireFast" />
    <line x1="498" y1="110" x2="558" y2="110" stroke="${p.fg}" stroke-width="1.8" stroke-dasharray="5 5" class="wireFast" />

    <!-- Split from MEDIATR CQRS to Redis (top) and Postgres GIN (bottom) -->
    <path d="M 780 94 L 822 94 L 822 69 L 864 69" fill="none" stroke="${p.fg}" stroke-width="1.8" stroke-dasharray="4 4" class="wireFast" />
    <path d="M 780 126 L 822 126 L 822 151 L 864 151" fill="none" stroke="${p.subtle}" stroke-width="1.6" stroke-dasharray="5 5" class="wireSlow" />

    <!-- Connector Labels -->
    <text x="262" y="99" text-anchor="middle" class="mono" font-size="10.5" font-weight="600" fill="${p.subtle}">HTTPS</text>
    <text x="528" y="99" text-anchor="middle" class="mono" font-size="10.5" font-weight="600" fill="${p.subtle}">CMD/Q</text>
    <text x="822" y="57" text-anchor="middle" class="mono" font-size="10.5" font-weight="700" fill="${p.fg}">HIT</text>
    <text x="822" y="172" text-anchor="middle" class="mono" font-size="10.5" font-weight="600" fill="${p.subtle}">MISS</text>

    <!-- Node 1: CLIENT SPA -->
    <rect x="36" y="72" width="196" height="76" fill="${p.surface}" stroke="${p.strongLine}" stroke-width="1" />
    <text x="54" y="100" class="mono" font-size="11.5" fill="${p.subtle}" letter-spacing="1.2">LAYER 01</text>
    <text x="54" y="128" class="sans" font-size="18.5" font-weight="800" fill="${p.fg}" letter-spacing="-0.2">CLIENT SPA</text>
    <circle cx="212" cy="92" r="3" fill="${p.fg}" />

    <!-- Node 2: RATE LIMITER -->
    <rect x="292" y="72" width="206" height="76" fill="${p.surface}" stroke="${p.strongLine}" stroke-width="1" />
    <text x="310" y="100" class="mono" font-size="11.5" fill="${p.subtle}" letter-spacing="1.2">TOKEN BUCKET</text>
    <text x="310" y="128" class="sans" font-size="18.5" font-weight="800" fill="${p.fg}" letter-spacing="-0.2">RATE LIMITER</text>

    <!-- Node 3: MEDIATR CQRS (Inverted Core) -->
    <rect x="558" y="68" width="222" height="84" fill="${p.invBg}" />
    <circle class="beat" cx="758" cy="90" r="4" fill="${p.invFg}" />
    <text x="578" y="99" class="mono" font-size="11.5" fill="${p.invFg}" opacity="0.74" letter-spacing="1.2">APPLICATION CORE</text>
    <text x="578" y="130" class="sans" font-size="19.5" font-weight="900" fill="${p.invFg}" letter-spacing="-0.2">MEDIATR CQRS</text>

    <!-- Node 4A: REDIS CACHE -->
    <rect x="864" y="36" width="300" height="66" fill="${p.surface}" stroke="${p.fg}" stroke-width="1.4" />
    <text x="884" y="61" class="mono" font-size="10.5" fill="${p.subtle}" letter-spacing="1">SHORTCUT / BYPASS DB</text>
    <text x="884" y="86" class="sans" font-size="16.5" font-weight="800" fill="${p.fg}">REDIS CACHE</text>
    <text x="1146" y="79" text-anchor="end" class="mono" font-size="14" font-weight="700" fill="${p.fg}">1.4ms HIT</text>

    <!-- Node 4B: POSTGRES GIN -->
    <rect x="864" y="118" width="300" height="66" fill="${p.surface}" stroke="${p.strongLine}" stroke-width="1" />
    <text x="884" y="143" class="mono" font-size="10.5" fill="${p.subtle}" letter-spacing="1">PERSISTENCE / INDEX</text>
    <text x="884" y="168" class="sans" font-size="16.5" font-weight="800" fill="${p.fg}">POSTGRES GIN</text>
    <text x="1146" y="161" text-anchor="end" class="mono" font-size="14" fill="${p.muted}">41.8ms</text>
  </g>
</svg>
`;
}

// ---------------------------------------------------------------------------
// 3. FLAGSHIP WORK: RENDVYN (1200 x 320)
// ---------------------------------------------------------------------------
function buildRendVyn(mode) {
  const p = PALETTES[mode];
  const W = 1200;
  const H = 320;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="RendVyn — AI-Powered 3D Furniture Marketplace">
  <defs>
    <pattern id="rvGrid_${mode}" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="${p.hairline}" stroke-width="0.8" />
    </pattern>
    <linearGradient id="scanGrad_${mode}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${p.fg}" stop-opacity="0" />
      <stop offset="50%" stop-color="${p.fg}" stop-opacity="0.85" />
      <stop offset="100%" stop-color="${p.fg}" stop-opacity="0" />
    </linearGradient>
    <style>
      ${FONT_DEFS}
      @keyframes scanSweep {
        0%, 100% { transform: translateY(0px); opacity: 0.9; }
        50% { transform: translateY(206px); opacity: 0.4; }
      }
      @keyframes chairFloat {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-4px); }
      }
      .laser { animation: scanSweep 3.4s ease-in-out infinite; }
      .chair { animation: chairFloat 4.6s ease-in-out infinite; }
    </style>
  </defs>

  ${plateFrame(W, H, p, 14)}

  <!-- Left Content -->
  <text x="44" y="48" class="mono" font-size="13" font-weight="700" fill="${p.fg}" letter-spacing="1.4">IN DEVELOPMENT — 3D COMMERCE</text>
  <line x1="44" y1="66" x2="620" y2="66" stroke="${p.hairline}" stroke-width="1" />

  <text x="42" y="144" class="sans" font-size="74" font-weight="900" fill="${p.fg}" letter-spacing="-3">RENDVYN</text>
  <text x="44" y="180" class="sans" font-size="21" font-weight="500" fill="${p.muted}">AI-Powered 3D Furniture Marketplace</text>

  <text x="44" y="224" class="mono" font-size="12.5" fill="${p.subtle}" letter-spacing="0.5">3D ASSET PIPELINE → REALTIME VIEWPORT → AI STYLE MATCH → COMMERCE</text>

  <g transform="translate(44, 248)">
    <rect x="0" y="0" width="236" height="44" fill="${p.invBg}" />
    <text x="118" y="27" text-anchor="middle" class="mono" font-size="13" font-weight="700" fill="${p.invFg}" letter-spacing="1.1">OPEN REPOSITORY ↗</text>
  </g>
  <text x="300" y="275" class="mono" font-size="12.5" fill="${p.subtle}" letter-spacing="0.5">360° WEBGL / AI DISCOVERY</text>

  <!-- Right 3D Wireframe Viewport -->
  <g>
    <rect x="656" y="24" width="520" height="272" fill="${p.surface}" stroke="${p.strongLine}" stroke-width="1" />
    <rect x="657" y="25" width="518" height="270" fill="url(#rvGrid_${mode})" opacity="0.65" />

    <text x="676" y="50" class="mono" font-size="11.5" fill="${p.subtle}" letter-spacing="1">VIEWPORT // 360° REALTIME</text>
    <text x="1156" y="50" text-anchor="end" class="mono" font-size="11.5" font-weight="700" fill="${p.fg}" letter-spacing="0.8">MESH 1,240 TRIS</text>

    <!-- Floor plane isometric diamond -->
    <polygon points="916,204 1044,238 916,272 788,238" fill="none" stroke="${p.strongLine}" stroke-width="1" stroke-dasharray="3 4" />
    <ellipse cx="916" cy="242" rx="68" ry="15" fill="${p.ghost}" />

    <!-- Wireframe 3D Architectural Chair -->
    <g class="chair" transform="translate(0, 14)">
      <line x1="864" y1="186" x2="854" y2="218" stroke="${p.fg}" stroke-width="1.9" stroke-opacity="0.7" />
      <line x1="968" y1="186" x2="978" y2="218" stroke="${p.fg}" stroke-width="1.9" stroke-opacity="0.7" />
      <line x1="916" y1="208" x2="916" y2="236" stroke="${p.fg}" stroke-width="2.1" />
      <line x1="916" y1="158" x2="916" y2="188" stroke="${p.fg}" stroke-width="1" stroke-dasharray="2 3" stroke-opacity="0.45" />

      <polygon points="916,144 970,168 916,192 862,168" fill="${p.bg}" fill-opacity="0.75" stroke="${p.fg}" stroke-width="1.6" />
      <polygon points="862,168 916,192 916,208 862,184" fill="${p.surface}" fill-opacity="0.85" stroke="${p.fg}" stroke-width="1.5" />
      <polygon points="970,168 916,192 916,208 970,184" fill="${p.ghost}" stroke="${p.fg}" stroke-width="1.5" />

      <polygon points="850,104 906,80 916,144 862,168" fill="${p.bg}" fill-opacity="0.7" stroke="${p.fg}" stroke-width="1.6" />
      <polygon points="838,110 850,104 862,168 850,174" fill="${p.ghost}" stroke="${p.fg}" stroke-width="1.4" />
      <polygon points="838,110 894,86 906,80 850,104" fill="${p.surface}" stroke="${p.fg}" stroke-width="1.4" />

      <line x1="889" y1="156" x2="943" y2="180" stroke="${p.fg}" stroke-opacity="0.35" stroke-width="0.8" />
      <line x1="889" y1="180" x2="943" y2="156" stroke="${p.fg}" stroke-opacity="0.35" stroke-width="0.8" />
      <line x1="878" y1="92" x2="889" y2="156" stroke="${p.fg}" stroke-opacity="0.3" stroke-width="0.8" />

      <circle cx="906" cy="80" r="3" fill="${p.fg}" />
      <circle cx="850" cy="104" r="2.6" fill="${p.fg}" />
      <circle cx="970" cy="168" r="3" fill="${p.fg}" />
      <circle cx="916" cy="192" r="3.2" fill="${p.fg}" />
      <circle cx="862" cy="168" r="2.6" fill="${p.fg}" />
    </g>

    <path d="M 792 82 L 792 68 L 806 68 M 1026 68 L 1040 68 L 1040 82 M 792 260 L 792 274 L 806 274 M 1026 274 L 1040 274 L 1040 260" fill="none" stroke="${p.fg}" stroke-width="1.3" stroke-opacity="0.65" />

    <rect class="laser" x="794" y="68" width="244" height="1.8" fill="url(#scanGrad_${mode})" />

    <text x="676" y="276" class="mono" font-size="11" fill="${p.subtle}">AI MATCH 98%</text>
    <text x="1156" y="276" text-anchor="end" class="mono" font-size="11" fill="${p.subtle}">X:0.42 Y:1.08 Z:0.00</text>
  </g>
</svg>
`;
}

// ---------------------------------------------------------------------------
// 4–7. 2x2 WORK CARDS (590 x 280)
// ---------------------------------------------------------------------------
function buildWorkCard({ mode, aria, subtitle, title, titleSize = 44, pipeline, footer, schematic }) {
  const p = PALETTES[mode];
  const W = 590;
  const H = 280;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${aria}">
  <defs>
    <style>
      ${FONT_DEFS}
      @keyframes blinkSlow {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.3; }
      }
      @keyframes flowDash {
        to { stroke-dashoffset: -16; }
      }
      .blinkSlow { animation: blinkSlow 2.6s ease-in-out infinite; }
      .flowDash { animation: flowDash 1.8s linear infinite; }
    </style>
  </defs>

  ${plateFrame(W, H, p, 12)}

  <!-- Top Tagline -->
  <text x="32" y="38" class="mono" font-size="12.5" font-weight="700" fill="${p.subtle}" letter-spacing="1">${subtitle}</text>
  <line x1="32" y1="54" x2="${W - 32}" y2="54" stroke="${p.hairline}" stroke-width="1" />

  <!-- Top-right Mini Monochrome Schematic -->
  ${schematic(p)}

  <!-- Title and Pipeline -->
  <text x="32" y="142" class="sans" font-size="${titleSize}" font-weight="900" fill="${p.fg}" letter-spacing="-1.6">${title}</text>
  <text x="32" y="192" class="mono" font-size="11.5" fill="${p.muted}" letter-spacing="0.25">${pipeline}</text>

  <!-- Footer -->
  <line x1="32" y1="218" x2="${W - 32}" y2="218" stroke="${p.hairline}" stroke-width="1" />
  <text x="32" y="248" class="mono" font-size="11.5" fill="${p.subtle}" letter-spacing="0.35">${footer}</text>
  <text x="${W - 32}" y="248" text-anchor="end" class="mono" font-size="13" font-weight="700" fill="${p.fg}" letter-spacing="0.8">REPO ↗</text>
</svg>
`;
}

function buildNewsHub(mode) {
  return buildWorkCard({
    mode,
    aria: 'NewsHub — Gemini AI News Aggregator',
    subtitle: 'GEMINI AI — &lt;350MS TL;DR',
    title: 'NEWSHUB',
    pipeline: 'INGEST → TOKEN BUCKET → CQRS → GEMINI → POSTGRES GIN',
    footer: 'C# / ASP.NET CORE / REACT / TS / POSTGRESQL',
    schematic: (p) => `
      <g transform="translate(410, 68)">
        <rect x="0" y="0" width="148" height="86" fill="${p.surface}" stroke="${p.hairline}" stroke-width="1" />
        <rect x="12" y="14" width="66" height="4.5" fill="${p.fg}" />
        <rect x="12" y="27" width="54" height="3.5" fill="${p.strongLine}" />
        <rect x="12" y="38" width="60" height="3.5" fill="${p.strongLine}" />
        <rect x="12" y="49" width="44" height="3.5" fill="${p.hairline}" />
        <rect x="12" y="62" width="54" height="12" fill="${p.invBg}" />
        <text x="39" y="71" text-anchor="middle" class="mono" font-size="7.5" font-weight="700" fill="${p.invFg}">TL;DR</text>
        <line x1="94" y1="43" x2="120" y2="23" stroke="${p.strongLine}" stroke-width="1" stroke-dasharray="2 2" class="flowDash" />
        <line x1="94" y1="43" x2="132" y2="43" stroke="${p.fg}" stroke-width="1.3" stroke-dasharray="3 2" class="flowDash" />
        <line x1="94" y1="43" x2="120" y2="63" stroke="${p.strongLine}" stroke-width="1" stroke-dasharray="2 2" class="flowDash" />
        <circle cx="94" cy="43" r="4.2" fill="${p.fg}" />
        <circle cx="120" cy="23" r="3.2" fill="${p.bg}" stroke="${p.fg}" stroke-width="1.2" />
        <circle class="blinkSlow" cx="132" cy="43" r="3.8" fill="${p.fg}" />
        <circle cx="120" cy="63" r="3.2" fill="${p.bg}" stroke="${p.fg}" stroke-width="1.2" />
      </g>`,
  });
}

function buildCTUScheduler(mode) {
  return buildWorkCard({
    mode,
    aria: 'CTU-Scheduler — CSP Timetable Solver',
    subtitle: 'CSP ENGINE — 100+ CTU STUDENTS',
    title: 'CTU-SCHEDULER',
    titleSize: 37,
    pipeline: 'COURSES → MRV HEURISTIC → FORWARD CHECK → 0 CLASHES',
    footer: 'C# / .NET 10 / AVALONIA UI / CSP BACKTRACKING',
    schematic: (p) => `
      <g transform="translate(410, 68)">
        <rect x="0" y="0" width="148" height="86" fill="${p.surface}" stroke="${p.hairline}" stroke-width="1" />
        <line x1="0" y1="19" x2="148" y2="19" stroke="${p.hairline}" stroke-width="1" />
        <line x1="37" y1="19" x2="37" y2="86" stroke="${p.hairline}" stroke-width="0.8" />
        <line x1="74" y1="19" x2="74" y2="86" stroke="${p.hairline}" stroke-width="0.8" />
        <line x1="111" y1="19" x2="111" y2="86" stroke="${p.hairline}" stroke-width="0.8" />
        <text x="18.5" y="13" text-anchor="middle" class="mono" font-size="7.5" fill="${p.subtle}">M</text>
        <text x="55.5" y="13" text-anchor="middle" class="mono" font-size="7.5" fill="${p.subtle}">T</text>
        <text x="92.5" y="13" text-anchor="middle" class="mono" font-size="7.5" fill="${p.subtle}">W</text>
        <text x="129.5" y="13" text-anchor="middle" class="mono" font-size="7.5" fill="${p.subtle}">T</text>
        <rect x="4" y="24" width="29" height="21" fill="${p.invBg}" />
        <rect x="41" y="47" width="29" height="32" fill="${p.bg}" stroke="${p.fg}" stroke-width="1.2" />
        <rect x="78" y="24" width="29" height="28" fill="${p.bg}" stroke="${p.strongLine}" stroke-width="1" />
        <rect x="115" y="44" width="29" height="25" fill="${p.invBg}" />
        <circle class="blinkSlow" cx="129.5" cy="30" r="2.4" fill="${p.fg}" />
      </g>`,
  });
}

function buildSmartHire(mode) {
  return buildWorkCard({
    mode,
    aria: 'SmartHire — ATS Recruitment Platform',
    subtitle: 'ATS SCORING — SE-PROJECT-CTU',
    title: 'SMARTHIRE',
    pipeline: 'CV PARSE → TOKENIZER → WEIGHT MATRIX → ATS RANK',
    footer: 'ASP.NET CORE / REACT / TS / POSTGRESQL / DOCKER',
    schematic: (p) => `
      <g transform="translate(410, 68)">
        <rect x="0" y="0" width="148" height="86" fill="${p.surface}" stroke="${p.hairline}" stroke-width="1" />
        <rect x="12" y="18" width="56" height="4.5" fill="${p.hairline}" />
        <rect x="12" y="18" width="50" height="4.5" fill="${p.fg}" />
        <rect x="12" y="33" width="56" height="4.5" fill="${p.hairline}" />
        <rect x="12" y="33" width="43" height="4.5" fill="${p.fg}" />
        <rect x="12" y="48" width="56" height="4.5" fill="${p.hairline}" />
        <rect x="12" y="48" width="53" height="4.5" fill="${p.fg}" />
        <rect x="12" y="63" width="56" height="4.5" fill="${p.hairline}" />
        <rect x="12" y="63" width="33" height="4.5" fill="${p.strongLine}" />
        <circle cx="109" cy="43" r="25" fill="none" stroke="${p.hairline}" stroke-width="3.8" />
        <circle cx="109" cy="43" r="25" fill="none" stroke="${p.fg}" stroke-width="3.8" stroke-dasharray="147.6 157.1" transform="rotate(-90 109 43)" />
        <text x="109" y="43" text-anchor="middle" dominant-baseline="central" class="mono" font-size="12" font-weight="700" fill="${p.fg}">94%</text>
      </g>`,
  });
}

function buildNimdora(mode) {
  return buildWorkCard({
    mode,
    aria: 'Nimdora — Bouton XOR Game AI',
    subtitle: 'BOUTON XOR — GAME AI',
    title: 'NIMDORA',
    pipeline: 'PILE VECTOR → BITWISE XOR (P1 ⊕ P2 ⊕ P3) → N-POSITION',
    footer: 'TYPESCRIPT / COMBINATORIAL GAME THEORY',
    schematic: (p) => {
      const rows = [
        ['0', '1', '1'],
        ['1', '0', '1'],
        ['1', '1', '0'],
      ];
      const cells = rows
        .map((r, ri) =>
          r
            .map((bit, ci) => {
              const x = 16 + ci * 23;
              const y = 13 + ri * 21;
              const active = bit === '1';
              return `
        <rect x="${x}" y="${y}" width="19" height="17" fill="${active ? p.invBg : p.bg}" stroke="${active ? p.fg : p.hairline}" stroke-width="1" />
        <text x="${x + 9.5}" y="${y + 12}" text-anchor="middle" class="mono" font-size="10" font-weight="700" fill="${active ? p.invFg : p.subtle}">${bit}</text>`;
            })
            .join('')
        )
        .join('');
      return `
      <g transform="translate(410, 68)">
        <rect x="0" y="0" width="148" height="86" fill="${p.surface}" stroke="${p.hairline}" stroke-width="1" />
        ${cells}
        <text x="92" y="25" class="mono" font-size="8.5" fill="${p.subtle}">P1=3</text>
        <text x="92" y="46" class="mono" font-size="8.5" fill="${p.subtle}">P2=5</text>
        <text x="92" y="67" class="mono" font-size="8.5" fill="${p.subtle}">P3=6</text>
        <line x1="92" y1="74" x2="136" y2="74" stroke="${p.fg}" stroke-width="1" />
        <text x="114" y="82.5" text-anchor="middle" class="mono" font-size="7.5" font-weight="700" fill="${p.fg}">⊕ = 0</text>
      </g>`;
    },
  });
}

// ---------------------------------------------------------------------------
// 8. FOOTER / DIRECT UPLINK (1200 x 185)
// ---------------------------------------------------------------------------
function buildFooter(mode) {
  const p = PALETTES[mode];
  const W = 1200;
  const H = 185;

  const wavePoints = [];
  const startX = 940;
  const span = 216;
  const midY = 78;
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const x = startX + t * span;
    const env = Math.sin(t * Math.PI);
    const y = midY + Math.sin(t * Math.PI * 5) * 22 * env;
    wavePoints.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  const wavePath = wavePoints.join(' ');

  const bars = [];
  const heights = [6, 12, 22, 16, 28, 34, 24, 38, 28, 20, 32, 24, 16, 22, 12, 6];
  for (let i = 0; i < heights.length; i++) {
    const x = startX + 10 + i * 13;
    const h = heights[i];
    bars.push(
      `<rect class="fftBar" style="animation-delay:${(i * 0.08).toFixed(2)}s" x="${x}" y="${(midY - h / 2).toFixed(1)}" width="2.4" height="${h}" fill="${p.fg}" fill-opacity="0.22" />`
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Direct Uplink — trantrongphuc1501@gmail.com">
  <defs>
    <clipPath id="footerClip_${mode}">
      <rect x="1" y="1" width="${W - 2}" height="${H - 2}" />
    </clipPath>
    <style>
      ${FONT_DEFS}
      @keyframes waveShift {
        0%, 100% { transform: scaleY(1); }
        50% { transform: scaleY(0.55); }
      }
      @keyframes fftPulse {
        0%, 100% { opacity: 0.16; }
        50% { opacity: 0.6; }
      }
      .wave { transform-origin: 1048px 78px; animation: waveShift 3.2s ease-in-out infinite; }
      .fftBar { animation: fftPulse 2.4s ease-in-out infinite; }
    </style>
  </defs>

  ${plateFrame(W, H, p, 12)}

  <!-- Oversized Ghost Watermark -->
  <g clip-path="url(#footerClip_${mode})">
    <text x="20" y="120" class="sans" font-size="96" font-weight="900" fill="${p.ghost}" letter-spacing="-3">BACKEND ARCHITECTURE / CLEAN CODE / CAN THO /</text>
  </g>

  <!-- Main Email Headline -->
  <text x="42" y="96" class="sans" font-size="50" font-weight="900" fill="${p.fg}" letter-spacing="-1.8">trantrongphuc1501@gmail.com</text>

  <!-- Animated FFT / Audio Waveform -->
  <g>
    <line x1="${startX}" y1="${midY}" x2="${startX + span}" y2="${midY}" stroke="${p.hairline}" stroke-width="1" />
    ${bars.join('\n    ')}
    <path class="wave" d="${wavePath}" fill="none" stroke="${p.fg}" stroke-width="1.6" />
    <text x="${startX + span}" y="${midY + 38}" text-anchor="end" class="mono" font-size="11" fill="${p.subtle}" letter-spacing="0.9">SIGNAL — 64-BIN FFT</text>
  </g>

  <!-- Bottom Bar -->
  <line x1="44" y1="134" x2="${W - 44}" y2="134" stroke="${p.hairline}" stroke-width="1" />
  <text x="44" y="160" class="mono" font-size="12.5" fill="${p.muted}" letter-spacing="1.1">OPEN FOR COLLABORATION — 0923521277 — CAN THO, VIETNAM</text>
  <text x="${W - 44}" y="160" text-anchor="end" class="mono" font-size="12.5" font-weight="700" fill="${p.fg}" letter-spacing="1">GITHUB.COM/PHUCTRAN1501 ↗</text>
</svg>
`;
}

const GENERATORS = [
  ['hero', buildHero],
  ['signal', buildSignal],
  ['work-rendvyn', buildRendVyn],
  ['work-newshub', buildNewsHub],
  ['work-ctu', buildCTUScheduler],
  ['work-smarthire', buildSmartHire],
  ['work-nimdora', buildNimdora],
  ['footer', buildFooter],
];

let count = 0;
for (const [name, fn] of GENERATORS) {
  for (const mode of ['light', 'dark']) {
    const file = path.join(OUT_DIR, `${name}-${mode}.svg`);
    const content = fn(mode);
    fs.writeFileSync(file, content, 'utf8');
    count++;
  }
}

console.log(`Generated ${count} monochrome SVG plates in ${OUT_DIR}`);
