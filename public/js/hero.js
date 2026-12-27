// Ana səhifənin böyük kitabxana səhnəsi — SVG ilə proseduralla çəkilir (xarici şəkil lazım deyil).
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const SPINES = ['#6e1a28', '#8a2433', '#a33a2c', '#1f4a37', '#2c5d45', '#1f2f57', '#2a4278', '#7a4a22', '#9a6a34', '#4f4a1f', '#52284f', '#1f5256', '#8f6b34', '#3a2a22', '#5b1a1a', '#a07a3c', '#27324a', '#6b5a2a'];

function bookcase(x0, x1, rnd) {
  let s = '';
  const rows = 6, top = 66, rowH = 130;
  s += `<rect x="${x0 - 14}" y="${top - 10}" width="${x1 - x0 + 28}" height="${rows * rowH + 20}" fill="url(#wood)"/>`;
  s += `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${rows * rowH}" fill="#140a05"/>`;
  for (let r = 0; r < rows; r++) {
    const base = top + r * rowH + rowH - 14;
    let x = x0 + 6;
    while (x < x1 - 14) {
      if (rnd() < 0.05) { x += 10 + rnd() * 26; continue; }          // boşluq
      const w = 12 + rnd() * 20, h = 66 + rnd() * 44;
      if (x + w > x1 - 4) break;
      const c = SPINES[Math.floor(rnd() * SPINES.length)];
      const lean = rnd() < 0.025 && x + w + 30 < x1;
      const tf = lean ? ` transform="rotate(${-8 - rnd() * 8} ${x + w} ${base})"` : '';
      s += `<g${tf}><rect x="${x.toFixed(1)}" y="${(base - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${c}"/>`
        + `<rect x="${x.toFixed(1)}" y="${(base - h).toFixed(1)}" width="2.5" height="${h.toFixed(1)}" fill="#fff" opacity=".13"/>`
        + `<rect x="${(x + w - 3).toFixed(1)}" y="${(base - h).toFixed(1)}" width="3" height="${h.toFixed(1)}" fill="#000" opacity=".28"/>`
        + `<rect x="${x.toFixed(1)}" y="${(base - h + 8).toFixed(1)}" width="${w.toFixed(1)}" height="2.2" fill="#d9b25a" opacity=".85"/>`
        + `<rect x="${x.toFixed(1)}" y="${(base - 10).toFixed(1)}" width="${w.toFixed(1)}" height="2.2" fill="#d9b25a" opacity=".7"/>`
        + (rnd() < 0.45 ? `<rect x="${(x + 3).toFixed(1)}" y="${(base - h * 0.62).toFixed(1)}" width="${(w - 6).toFixed(1)}" height="${(h * 0.2).toFixed(1)}" fill="#e8d6a3" opacity=".78"/>` : '')
        + '</g>';
      x += w + (rnd() < 0.2 ? 1 + rnd() * 3 : 0.4);
    }
    s += `<rect x="${x0 - 6}" y="${base + 0}" width="${x1 - x0 + 12}" height="14" fill="url(#plank)"/><rect x="${x0 - 6}" y="${base}" width="${x1 - x0 + 12}" height="2" fill="#c08a4a" opacity=".55"/>`;
  }
  return s;
}

export function heroScene() {
  const rnd = rng(1913);
  const left = bookcase(34, 480, rnd), right = bookcase(1120, 1566, rnd);
  let motes = '';
  for (let i = 0; i < 22; i++) motes += `<circle class="mote" cx="${560 + rnd() * 480}" cy="${160 + rnd() * 560}" r="${(0.8 + rnd() * 1.8).toFixed(1)}" fill="#ffe3a0" style="animation-delay:${(-rnd() * 12).toFixed(1)}s;animation-duration:${(9 + rnd() * 9).toFixed(1)}s"/>`;
  let rungs = '';
  for (let y = 120; y < 830; y += 46) rungs += `<line x1="${452 + (y - 60) * 0.018}" y1="${y}" x2="${486 + (y - 60) * 0.018}" y2="${y}" stroke="#7a4a22" stroke-width="5" stroke-linecap="round"/>`;
  return `<svg class="hero-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b160b"/><stop offset="1" stop-color="#0f0703"/></linearGradient>
    <linearGradient id="wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3d1f0e"/><stop offset=".5" stop-color="#5a2f16"/><stop offset="1" stop-color="#34190b"/></linearGradient>
    <linearGradient id="plank" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a4624"/><stop offset=".4" stop-color="#4f2813"/><stop offset="1" stop-color="#25120a"/></linearGradient>
    <linearGradient id="alcove" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1608"/><stop offset=".55" stop-color="#170b05"/><stop offset="1" stop-color="#0b0502"/></linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d98b"/><stop offset=".5" stop-color="#b98a2e"/><stop offset="1" stop-color="#7a5a1c"/></linearGradient>
    <radialGradient id="glowTop" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".65"/><stop offset=".45" stop-color="#e8943a" stop-opacity=".18"/><stop offset="1" stop-color="#e8943a" stop-opacity="0"/></radialGradient>
    <radialGradient id="lampGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd98a" stop-opacity=".85"/><stop offset=".35" stop-color="#ffb347" stop-opacity=".32"/><stop offset="1" stop-color="#ff9a2e" stop-opacity="0"/></radialGradient>
    <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".30"/><stop offset="1" stop-color="#ffe2a0" stop-opacity="0"/></linearGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b1d0e"/><stop offset="1" stop-color="#120804"/></linearGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#wall)"/>
  ${left}${right}
  <!-- ladder -->
  <line x1="452" y1="60" x2="470" y2="846" stroke="#8a5a2c" stroke-width="7" stroke-linecap="round"/><line x1="486" y1="60" x2="504" y2="846" stroke="#8a5a2c" stroke-width="7" stroke-linecap="round"/>
  <g transform="translate(0 0)">${rungs}</g>
  <line x1="40" y1="58" x2="560" y2="58" stroke="url(#gold)" stroke-width="3"/><line x1="1040" y1="58" x2="1560" y2="58" stroke="url(#gold)" stroke-width="3"/>
  <!-- alcove -->
  <path d="M500 868 V392 A300 300 0 0 1 1100 392 V868 Z" fill="url(#alcove)"/>
  <path d="M500 868 V392 A300 300 0 0 1 1100 392 V868" fill="none" stroke="url(#gold)" stroke-width="7"/>
  <path d="M520 868 V392 A280 280 0 0 1 1080 392 V868" fill="none" stroke="#f3d98b" stroke-opacity=".28" stroke-width="2"/>
  <path d="M500 868 V392 A300 300 0 0 1 1100 392 V868 Z" fill="url(#glowTop)"/>
  <polygon points="720,120 880,120 1040,868 560,868" fill="url(#beam)"/>
  <!-- masa, açıq kitab, lampa -->
  <rect x="610" y="772" width="380" height="20" rx="3" fill="url(#plank)"/><rect x="610" y="772" width="380" height="3" fill="#d9a05a" opacity=".6"/>
  <rect x="628" y="792" width="344" height="76" fill="#1d0e06"/><rect x="640" y="800" width="320" height="52" fill="none" stroke="#7a4a22" stroke-opacity=".5"/>
  <path d="M690 772 L790 758 L790 772 Z M810 758 L910 772 L810 772 Z" fill="#e9dab0"/><path d="M690 772 Q740 750 800 762 Q860 750 910 772" fill="none" stroke="#c9b27a" stroke-width="2"/>
  <ellipse cx="880" cy="772" rx="38" ry="6" fill="#2a1a0e"/><rect x="876" y="726" width="8" height="46" fill="#b98a2e"/>
  <path d="M846 726 Q880 684 920 726 Z" fill="#1f5a3a"/><path d="M846 726 Q880 684 920 726" fill="none" stroke="#d9b25a" stroke-width="2"/>
  <ellipse cx="884" cy="742" rx="170" ry="120" fill="url(#lampGlow)"/>
  <!-- asma lampalar -->
  <g><line x1="300" y1="0" x2="300" y2="140" stroke="#b98a2e" stroke-width="3"/><path d="M262 188 L276 140 H324 L338 188 Z" fill="url(#gold)"/><ellipse cx="300" cy="196" rx="170" ry="150" fill="url(#lampGlow)"/></g>
  <g><line x1="1300" y1="0" x2="1300" y2="140" stroke="#b98a2e" stroke-width="3"/><path d="M1262 188 L1276 140 H1324 L1338 188 Z" fill="url(#gold)"/><ellipse cx="1300" cy="196" rx="170" ry="150" fill="url(#lampGlow)"/></g>
  <!-- karniz və döşəmə -->
  <rect x="0" y="0" width="1600" height="50" fill="url(#wood)"/><rect x="0" y="48" width="1600" height="4" fill="url(#gold)"/><rect x="0" y="52" width="1600" height="10" fill="#000" opacity=".35"/>
  <rect x="0" y="858" width="1600" height="42" fill="url(#floor)"/><rect x="0" y="858" width="1600" height="3" fill="#c08a4a" opacity=".45"/>
  ${motes}
</svg>`;
}
