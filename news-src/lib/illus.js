// Generated line illustrations from cardiac anatomy and physiology.
// Deterministic: the same DOI always gives the same drawing and palette.
'use strict';

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let a = seed || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f1 = (n) => Math.round(n * 10) / 10;

// Three palettes per topic: [background tint, main line, accent]
const PALETTES = {
  guide:  [['#fbeef0', '#b4233c', '#1f4e79'], ['#f6f1ea', '#7d1a2c', '#c98a3a'], ['#f2f0f6', '#b4233c', '#5b4b8a']],
  gen:    [['#eef3f9', '#1f4e79', '#c2571a'], ['#f3f1ea', '#29445f', '#b4233c'], ['#ecf5f4', '#1f4e79', '#2b7a3d']],
  interv: [['#fbf0e7', '#b14f14', '#1f4e79'], ['#f5efe9', '#8a3c10', '#b4233c'], ['#eef2f6', '#b14f14', '#0b6e7c']],
  ep:     [['#f3eefa', '#6b3fa0', '#b4233c'], ['#eef1f8', '#4a2d78', '#0b6e7c'], ['#f8f1ee', '#6b3fa0', '#c2571a']],
  hf:     [['#fbeef3', '#a61e4d', '#1f4e79'], ['#f6efe9', '#7e1739', '#c98a3a'], ['#eef3f6', '#a61e4d', '#0b6e7c']],
  img:    [['#e9f5f6', '#0b6e7c', '#a61e4d'], ['#eef1f8', '#0a5560', '#6b3fa0'], ['#f4f2ea', '#0b6e7c', '#b14f14']],
  prev:   [['#edf6ef', '#2b7a3d', '#c2571a'], ['#f3f4e8', '#1f5b2c', '#b4233c'], ['#ecf3f6', '#2b7a3d', '#1f4e79']],
  rehab:  [['#f7f3e6', '#7a5f12', '#b4233c'], ['#eef4ef', '#5e4a0e', '#2b7a3d'], ['#f2f0f6', '#7a5f12', '#6b3fa0']],
};

const MOTIFS = {
  guide: ['valve', 'heart', 'coronary'],
  gen: ['heart', 'coronary', 'ecg'],
  interv: ['coronary', 'valve', 'vessel'],
  ep: ['ecg', 'conduction', 'heart'],
  hf: ['pvloop', 'heart', 'ecg'],
  img: ['echo', 'heart', 'vessel'],
  prev: ['vessel', 'particles', 'coronary'],
  rehab: ['ecg', 'pvloop', 'heart'],
};

const W = 320, H = 180;

function ecg(r, c) {
  const beats = 3 + Math.floor(r() * 3);
  const amp = 50 + r() * 25, base = H * (0.5 + r() * 0.1);
  const bw = W / beats;
  let d = `M0 ${f1(base)}`;
  for (let i = 0; i < beats; i++) {
    const x = i * bw, q = bw * (0.30 + r() * 0.06);
    d += ` L${f1(x + bw * 0.12)} ${f1(base)} q${f1(bw * 0.05)} -${f1(amp * 0.18)} ${f1(bw * 0.1)} 0`;
    d += ` L${f1(x + q)} ${f1(base)} l${f1(bw * 0.03)} ${f1(amp * 0.12)} l${f1(bw * 0.04)} -${f1(amp)} l${f1(bw * 0.04)} ${f1(amp * 1.25)} l${f1(bw * 0.03)} -${f1(amp * 0.37)}`;
    d += ` L${f1(x + bw * 0.6)} ${f1(base)} q${f1(bw * 0.09)} -${f1(amp * 0.3)} ${f1(bw * 0.18)} 0 L${f1(x + bw)} ${f1(base)}`;
  }
  let grid = '';
  for (let x = 0; x <= W; x += 20) grid += `<line x1="${x}" y1="0" x2="${x}" y2="${H}"/>`;
  for (let y = 0; y <= H; y += 20) grid += `<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`;
  return `<g stroke="${c[2]}" stroke-opacity=".18" stroke-width=".6">${grid}</g>
<path d="${d}" fill="none" stroke="${c[1]}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
}

function heart(r, c) {
  const s = 0.85 + r() * 0.25, cx = W / 2 + (r() - 0.5) * 60, cy = H / 2 + 8;
  const tf = `translate(${f1(cx)} ${f1(cy)}) scale(${f1(s)}) rotate(${f1(-18 + r() * 14)})`;
  return `<g transform="${tf}" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M0 70 C-40 50 -78 20 -76 -18 C-74 -50 -44 -66 -18 -56 C-8 -52 -2 -44 0 -38 C4 -48 18 -62 42 -60 C70 -56 82 -26 74 4 C66 34 34 56 0 70 Z" stroke="${c[1]}" stroke-width="2.6"/>
<path d="M-2 -36 C2 -6 -4 30 0 66" stroke="${c[1]}" stroke-width="1.6"/>
<path d="M-72 -8 C-40 -4 -20 -10 -2 -14 M4 -14 C26 -6 50 -10 74 -2" stroke="${c[1]}" stroke-width="1.2" stroke-dasharray="3 4"/>
<path d="M-18 -56 C-20 -76 -10 -90 6 -92 M18 -60 C20 -80 36 -88 52 -84" stroke="${c[2]}" stroke-width="2.2"/>
<path d="M-40 18 C-30 30 -18 40 -4 46 M40 16 C30 34 18 42 4 48" stroke="${c[2]}" stroke-width="1.4"/>
</g>`;
}

function coronary(r, c) {
  let out = '';
  function branch(x, y, ang, len, w, depth) {
    if (depth === 0 || len < 8) return;
    const bend = (r() - 0.5) * 0.6;
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    const mx = x + Math.cos(ang + bend) * len * 0.5, my = y + Math.sin(ang + bend) * len * 0.5;
    out += `<path d="M${f1(x)} ${f1(y)} Q${f1(mx)} ${f1(my)} ${f1(x2)} ${f1(y2)}" stroke="${depth > 3 ? c[1] : c[2]}" stroke-width="${f1(w)}"/>`;
    const n = r() < 0.7 ? 2 : 3;
    for (let i = 0; i < n; i++) branch(x2, y2, ang + (r() - 0.5) * 1.3, len * (0.62 + r() * 0.15), Math.max(0.8, w * 0.68), depth - 1);
  }
  branch(30 + r() * 30, 30 + r() * 20, 0.5 + r() * 0.4, 70 + r() * 20, 5, 6);
  if (r() < 0.6) out += `<circle cx="${f1(120 + r() * 120)}" cy="${f1(60 + r() * 70)}" r="${f1(8 + r() * 6)}" fill="none" stroke="${c[2]}" stroke-width="1.4" stroke-dasharray="2 3"/>`;
  return `<g fill="none" stroke-linecap="round">${out}</g>`;
}

function valve(r, c) {
  const cx = W / 2 + (r() - 0.5) * 80, cy = H / 2, R = 58 + r() * 14, rot = r() * 120;
  let cusps = '';
  for (let i = 0; i < 3; i++) {
    const a = (rot + i * 120) * Math.PI / 180;
    const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
    const open = 6 + r() * 14;
    cusps += `<path d="M${f1(cx)} ${f1(cy)} Q${f1(cx + Math.cos(a + 0.5) * open)} ${f1(cy + Math.sin(a + 0.5) * open)} ${f1(x)} ${f1(y)}" stroke="${c[1]}" stroke-width="2"/>`;
  }
  let rings = '';
  for (let k = 1; k <= 3; k++) rings += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(R + k * 9)}" stroke="${c[2]}" stroke-opacity="${f1(0.55 - k * 0.12)}" stroke-width="1"/>`;
  return `<g fill="none" stroke-linecap="round"><circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(R)}" stroke="${c[1]}" stroke-width="2.6"/>${cusps}${rings}</g>`;
}

function vessel(r, c) {
  const cx = W / 2 + (r() - 0.5) * 90, cy = H / 2, R = 62 + r() * 8;
  const pa = r() * Math.PI * 2, pw = 0.9 + r() * 0.9, th = 14 + r() * 14;
  const p1 = [cx + Math.cos(pa - pw) * (R - 10), cy + Math.sin(pa - pw) * (R - 10)];
  const p2 = [cx + Math.cos(pa + pw) * (R - 10), cy + Math.sin(pa + pw) * (R - 10)];
  const ctrl = [cx + Math.cos(pa) * (R - 10 - th * 2), cy + Math.sin(pa) * (R - 10 - th * 2)];
  return `<g fill="none" stroke-linecap="round">
<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(R)}" stroke="${c[1]}" stroke-width="2.6"/>
<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(R - 10)}" stroke="${c[1]}" stroke-width="1.2"/>
<path d="M${f1(p1[0])} ${f1(p1[1])} Q${f1(ctrl[0])} ${f1(ctrl[1])} ${f1(p2[0])} ${f1(p2[1])} A${f1(R - 10)} ${f1(R - 10)} 0 0 0 ${f1(p1[0])} ${f1(p1[1])} Z" fill="${c[2]}" fill-opacity=".22" stroke="${c[2]}" stroke-width="2"/>
<path d="M${f1(cx - R - 60)} ${f1(cy)} L${f1(cx - R - 10)} ${f1(cy)} M${f1(cx + R + 10)} ${f1(cy)} L${f1(cx + R + 60)} ${f1(cy)}" stroke="${c[1]}" stroke-width="1" stroke-dasharray="4 5"/>
</g>`;
}

function conduction(r, c) {
  const sa = [70 + r() * 30, 40 + r() * 15], av = [150 + r() * 20, 95 + r() * 10];
  let out = `<path d="M${f1(sa[0])} ${f1(sa[1])} C${f1(sa[0] + 30)} ${f1(sa[1] + 40)} ${f1(av[0] - 40)} ${f1(av[1] - 30)} ${f1(av[0])} ${f1(av[1])}" stroke="${c[2]}" stroke-width="1.6" stroke-dasharray="3 4"/>`;
  out += `<circle cx="${f1(sa[0])}" cy="${f1(sa[1])}" r="6" fill="${c[2]}"/><circle cx="${f1(av[0])}" cy="${f1(av[1])}" r="5" fill="${c[1]}"/>`;
  function fan(x, y, ang, len, depth) {
    if (depth === 0) return;
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    out += `<path d="M${f1(x)} ${f1(y)} L${f1(x2)} ${f1(y2)}" stroke="${c[1]}" stroke-width="${f1(0.6 + depth * 0.4)}"/>`;
    fan(x2, y2, ang - 0.35 - r() * 0.2, len * 0.72, depth - 1);
    fan(x2, y2, ang + 0.35 + r() * 0.2, len * 0.72, depth - 1);
  }
  fan(av[0], av[1], 1.2 + r() * 0.3, 34, 4);
  fan(av[0], av[1], 0.3 + r() * 0.3, 34, 4);
  return `<g fill="none" stroke-linecap="round">${out}</g>`;
}

function pvloop(r, c) {
  const sk = r() * 30 - 15, sy = 0.85 + r() * 0.3;
  const x0 = 55 + r() * 55, x1 = 190 + r() * 90, yb = 150, yt = 30 + r() * 50, yd = 140 - r() * 30;
  const d = `M${f1(x1)} ${f1(yd)} L${f1(x1 - 4)} ${f1(yt + 30)} Q${f1((x0 + x1) / 2 + 20)} ${f1(yt - 10)} ${f1(x0 + 6)} ${f1(yt + 18)} L${f1(x0)} ${f1(yb - 8)} Q${f1((x0 + x1) / 2)} ${f1(yb + 4)} ${f1(x1)} ${f1(yd)} Z`;
  const d2 = `M${f1(x1 - 26)} ${f1(yd + 4)} L${f1(x1 - 32)} ${f1(yt + 46)} Q${f1((x0 + x1) / 2 + 10)} ${f1(yt + 16)} ${f1(x0 + 20)} ${f1(yt + 36)} L${f1(x0 + 16)} ${f1(yb - 10)} Z`;
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<g transform="translate(0 ${f1((1 - sy) * 90)}) scale(1 ${f1(sy)}) skewX(${f1(sk / 3)})"><path d="M40 20 L40 160 L300 160" stroke="${c[1]}" stroke-opacity=".5" stroke-width="1.2"/>
<path d="${d2}" stroke="${c[2]}" stroke-width="1.4" stroke-dasharray="4 4"/>
<path d="${d}" stroke="${c[1]}" stroke-width="2.6"/>
<path d="M${f1(x0 - 10)} ${f1(yb + 2)} L${f1(x1 + 30)} ${f1(yt - 20)}" stroke="${c[2]}" stroke-width="1"/>
</g></g>`;
}

function echo(r, c) {
  const ox = W / 2 + (r() - 0.5) * 40, oy = 12, span = 0.55 + r() * 0.2, R = 165;
  const a1 = Math.PI / 2 - span, a2 = Math.PI / 2 + span;
  let arcs = '';
  for (let k = 1; k <= 5; k++) {
    const rr = (R / 5) * k;
    arcs += `<path d="M${f1(ox + Math.cos(a1) * rr)} ${f1(oy + Math.sin(a1) * rr)} A${f1(rr)} ${f1(rr)} 0 0 1 ${f1(ox + Math.cos(a2) * rr)} ${f1(oy + Math.sin(a2) * rr)}" stroke="${c[1]}" stroke-opacity=".25" stroke-width=".8"/>`;
  }
  const cx = ox + (r() - 0.5) * 30, cy = 100 + r() * 15;
  return `<g fill="none" stroke-linecap="round">
<path d="M${f1(ox)} ${oy} L${f1(ox + Math.cos(a1) * R)} ${f1(oy + Math.sin(a1) * R)} M${f1(ox)} ${oy} L${f1(ox + Math.cos(a2) * R)} ${f1(oy + Math.sin(a2) * R)}" stroke="${c[1]}" stroke-width="1.6"/>
${arcs}
<ellipse cx="${f1(cx - 22)}" cy="${f1(cy)}" rx="${f1(18 + r() * 6)}" ry="${f1(30 + r() * 8)}" stroke="${c[1]}" stroke-width="2.2"/>
<ellipse cx="${f1(cx + 22)}" cy="${f1(cy + 4)}" rx="${f1(14 + r() * 6)}" ry="${f1(26 + r() * 6)}" stroke="${c[2]}" stroke-width="1.8"/>
</g>`;
}

function particles(r, c) {
  let out = '';
  const n = 9 + Math.floor(r() * 6);
  for (let i = 0; i < n; i++) {
    const x = 20 + r() * (W - 40), y = 20 + r() * (H - 40), rr = 5 + r() * 16;
    out += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(rr)}" stroke="${i % 3 ? c[1] : c[2]}" stroke-width="${i % 3 ? 1.8 : 1.2}"/>`;
    if (rr > 12) out += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(rr * 0.45)}" stroke="${c[1]}" stroke-opacity=".5" stroke-width="1"/>`;
  }
  return `<g fill="none">${out}<path d="M0 ${f1(H - 22)} C${W / 3} ${H - 36} ${W * 2 / 3} ${H - 8} ${W} ${H - 24}" stroke="${c[1]}" stroke-width="2"/></g>`;
}

const DRAW = { ecg, heart, coronary, valve, vessel, conduction, pvloop, echo, particles };

function illustration(topic, key, label) {
  const h = hash(String(key || label || topic));
  const r = rng(h);
  const motifs = MOTIFS[topic] || MOTIFS.gen;
  const pals = PALETTES[topic] || PALETTES.gen;
  const motif = motifs[hash(String(key) + '#m') % motifs.length];
  const c = pals[hash(String(key) + '#p') % pals.length];
  return `<svg class="illus" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label ? String(label).replace(/"/g, '&quot;') : 'Illustration'}" preserveAspectRatio="xMidYMid slice"><rect width="${W}" height="${H}" fill="${c[0]}"/>${DRAW[motif](r, c)}</svg>`;
}

module.exports = { illustration };
