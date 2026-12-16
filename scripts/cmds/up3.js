const fs = require("fs-extra");
const path = require("path");
const os = require("os");

/* ───────── optional libs (canvas + gif encoder) ───────── */
let createCanvas;
try { ({ createCanvas } = require("canvas")); }
catch (e) { try { ({ createCanvas } = require("@napi-rs/canvas")); } catch (e2) { /* handled later */ } }

let GIFEncoder, GIF_MODE;
try { GIFEncoder = require("gif-encoder-2"); GIF_MODE = 2; }
catch (e) { try { GIFEncoder = require("gifencoder"); GIF_MODE = 1; } catch (e2) { /* handled later */ } }

/* ═════════ EDIT HERE ═════════ */
const OWNER_NAME = "SIYAM HASAN";      // big title on top
const BOT_NAME = "NIJHUM CHATBOT";     // bot name in the card ("" = use the real Facebook name)
/* ═════════════════════════════ */

const W = 1000, H = 600;
const INTRO = 24, MAIN = 26, FRAMES = INTRO + MAIN;   // fire intro + card loop
const DELAY_INTRO = 80, DELAY_MAIN = 90;
const FONT = "Arial, Helvetica, sans-serif";
const TAU = Math.PI * 2;
const LINE = 60, SPEED = 20;                           // command list row height / scroll px per frame
let cmdCursor = 0;                                     // command list continues where it stopped last time

/* layout */
const PY = 100, PH = 476;
const LX = 24, LW = 270, LH = 336;
const CX = 310, CW = 350;
const RX = 676, RW = 300;

/* ───────── helpers ───────── */
const clean = (s, fb = "") =>
  String(s || "").normalize("NFKD").replace(/[^\x20-\x7E]/g, "").trim() || fb;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - r);
  ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  ctx.lineTo(x + r, y + h);
  ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + r);
  ctx.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  ctx.closePath();
}

/* txt(ctx, text, x, y, size, color, align) */
function txt(ctx, s, x, y, size, color, align) {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align || "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(s, x, y);
}

/* fit(ctx, text, x, y, maxWidth, size, color, align) - shrinks the font so the text fits */
function fit(ctx, s, x, y, maxW, size, color, align) {
  const sz = Math.max(12, Math.min(size, Math.floor(maxW / (Math.max(1, s.length) * 0.6))));
  txt(ctx, s, x, y, sz, color, align);
}

/* light running around a rounded rectangle */
function glowBorder(ctx, x, y, w, h, r, t, color) {
  const per = 2 * w + 2 * h - 8 * r + 2 * Math.PI * r;
  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.lineWidth = 2;
  ctx.strokeStyle = rgba(color, 0.3);
  ctx.stroke();

  rr(ctx, x, y, w, h, r);
  ctx.setLineDash([per * 0.3, per * 0.7]);
  ctx.lineDashOffset = -(t * per) + per * 0.1;
  ctx.lineWidth = 6;
  ctx.strokeStyle = rgba(color, 0.3);
  ctx.stroke();

  rr(ctx, x, y, w, h, r);
  ctx.setLineDash([per * 0.15, per * 0.85]);
  ctx.lineDashOffset = -(t * per);
  ctx.lineWidth = 4;
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.stroke();
  ctx.restore();
}

/* raised glass panel */
function panel(ctx, x, y, w, h, accent, t, travelling) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 12;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "#1f2a58");
  g.addColorStop(1, "#10163a");
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();

  ctx.save();
  rr(ctx, x, y, w, h, 18);
  ctx.clip();
  const hg = ctx.createLinearGradient(0, y, 0, y + 50);
  hg.addColorStop(0, "rgba(255,255,255,0.14)");
  hg.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = hg;
  ctx.fillRect(x, y, w, 50);
  ctx.restore();

  if (travelling) glowBorder(ctx, x, y, w, h, 18, t, accent);
  else {
    ctx.save();
    rr(ctx, x, y, w, h, 18);
    ctx.lineWidth = 2;
    ctx.strokeStyle = rgba(accent, 0.45);
    ctx.stroke();
    ctx.restore();
  }
}

/* ───────── stars ───────── */
const STARS = Array.from({ length: 60 }, (_, i) => {
  const a = Math.sin(i * 12.9898) * 43758.5453;
  const b = Math.sin(i * 78.233) * 12345.6789;
  const c = Math.sin(i * 39.425) * 9871.123;
  const fr = (v) => v - Math.floor(v);
  return { x: fr(a) * W, y: fr(b) * H, r: 0.6 + fr(c) * 1.3, k: 1 + (i % 3), p: fr(c) };
});

/* ───────── earth ───────── */
const LANDS = [
  { n: "AFRICA", c: "#fbbf24", lon: 20, col: "#4cc46f", b: [[15, 22, 13], [18, 8, 15], [22, -8, 13], [24, -22, 9], [38, 8, 7]] },
  { n: "EUROPE", c: "#60a5fa", lon: 15, col: "#58c970", b: [[5, 48, 9], [20, 52, 9], [30, 56, 8], [12, 41, 5]] },
  { n: "ASIA", c: "#f472b6", lon: 85, col: "#4cc46f", b: [[60, 50, 16], [90, 55, 18], [112, 50, 14], [80, 28, 14], [105, 30, 12], [77, 15, 7], [100, 12, 6]] },
  { n: "AUSTRALIA", c: "#fb923c", lon: 135, col: "#d6b04c", b: [[133, -25, 12], [146, -30, 6], [150, -20, 6]] },
  { n: "NORTH AMERICA", c: "#34d399", lon: -100, col: "#4cc46f", b: [[-105, 55, 17], [-95, 40, 14], [-115, 40, 10], [-80, 45, 10], [-100, 22, 8], [-85, 15, 5]] },
  { n: "SOUTH AMERICA", c: "#a78bfa", lon: -60, col: "#3fb765", b: [[-65, -5, 12], [-58, -20, 12], [-68, -38, 9], [-72, -50, 6]] },
  { n: "ANTARCTICA", c: "#bae6fd", lon: 0, col: "#eaf6ff", b: [[0, -82, 14], [90, -82, 14], [180, -82, 14], [-90, -82, 14]] },
];
const CLOUDS = [[30, 20, 14], [100, -10, 12], [200, 35, 16], [280, 0, 11], [330, -30, 13], [150, 50, 10]];

function drawEarth(ctx, cx, cy, R, t) {
  const lon0 = t * 360;
  const tilt = 0.32;
  const proj = (lon, lat, lo) => {
    const dl = ((lon - lo) * Math.PI) / 180;
    const ph = (lat * Math.PI) / 180;
    const x = cx + R * Math.cos(ph) * Math.sin(dl);
    const y = cy - R * (Math.sin(ph) * Math.cos(tilt) - Math.cos(ph) * Math.cos(dl) * Math.sin(tilt));
    const z = Math.sin(ph) * Math.sin(tilt) + Math.cos(ph) * Math.cos(dl) * Math.cos(tilt);
    return { x, y, z };
  };

  ctx.save();
  ctx.shadowColor = "#5cc8ff";
  ctx.shadowBlur = 30;
  ctx.fillStyle = "#1b5fc9";
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.clip();

  const og = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.1, cx, cy, R);
  og.addColorStop(0, "#43a0ff");
  og.addColorStop(1, "#0b2f7a");
  ctx.fillStyle = og;
  ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);

  for (const land of LANDS) {
    ctx.fillStyle = land.col;
    for (const [lo, la, rd] of land.b) {
      const p = proj(lo, la, lon0);
      if (p.z < -0.15) continue;
      const rpx = R * Math.sin((rd * Math.PI) / 180) * 1.05;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rpx * (0.25 + 0.75 * Math.max(p.z, 0)), rpx, 0, 0, TAU);
      ctx.fill();
    }
  }

  ctx.fillStyle = "rgba(255,255,255,0.35)";
  for (const [lo, la, rd] of CLOUDS) {
    const p = proj(lo, la, lon0 * 1.25);
    if (p.z < -0.1) continue;
    const rpx = R * Math.sin((rd * Math.PI) / 180);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rpx * (0.3 + 0.9 * Math.max(p.z, 0)), rpx * 0.45, 0, 0, TAU);
    ctx.fill();
  }

  const sg = ctx.createRadialGradient(cx - R * 0.45, cy - R * 0.45, R * 0.2, cx, cy, R * 1.05);
  sg.addColorStop(0, "rgba(0,10,40,0)");
  sg.addColorStop(0.65, "rgba(0,10,40,0.18)");
  sg.addColorStop(1, "rgba(0,10,40,0.7)");
  ctx.fillStyle = sg;
  ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);

  const hl = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.45, 1, cx - R * 0.4, cy - R * 0.45, R * 0.4);
  hl.addColorStop(0, "rgba(255,255,255,0.35)");
  hl.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = hl;
  ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(150,215,255,0.7)";
  ctx.stroke();
  ctx.restore();

  let best = LANDS[0], bd = 999;
  for (const l of LANDS) {
    const d = Math.abs(((l.lon - lon0 + 540) % 360) - 180);
    if (d < bd) { bd = d; best = l; }
  }
  const alpha = clamp(1.25 - bd / 48, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  txt(ctx, best.n, cx, cy + R + 30, 20, best.c, "center");
  ctx.restore();
}

/* ───────── cute cat ───────── */
function drawCat(ctx, cx, cy, t, o) {
  o = o || {};
  const sc = o.sc || 1;
  const arm = o.armAng !== undefined ? o.armAng : -1.1 + Math.sin(TAU * t * 4) * 0.45;
  const body = "#ffb35c", belly = "#fff3df", dark = "#d9822b", pink = "#ff8fab";

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sc, sc);
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // tail
  const sw = Math.sin(TAU * t * 2) * 9;
  ctx.strokeStyle = body;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(-24, 52);
  ctx.bezierCurveTo(-54, 52, -60, 22 + sw, -46, 12 + sw);
  ctx.stroke();

  // body, belly, feet
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 50, 32, 26, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = belly;
  ctx.beginPath(); ctx.ellipse(0, 56, 18, 17, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-15, 72, 11, 6, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(15, 72, 11, 6, 0, 0, TAU); ctx.fill();

  // resting arm
  ctx.strokeStyle = body;
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(-24, 40); ctx.lineTo(-28, 58); ctx.stroke();

  // raised arm
  const ex = 24 + Math.cos(arm) * 34, ey = 38 + Math.sin(arm) * 34;
  ctx.strokeStyle = body;
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(24, 38); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.fillStyle = belly;
  ctx.beginPath(); ctx.arc(ex, ey, 6.5, 0, TAU); ctx.fill();

  // ears
  for (const s of [-1, 1]) {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(s * 27, -6); ctx.lineTo(s * 25, -38); ctx.lineTo(s * 6, -22);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pink;
    ctx.beginPath();
    ctx.moveTo(s * 23, -12); ctx.lineTo(s * 22, -30); ctx.lineTo(s * 11, -21);
    ctx.closePath(); ctx.fill();
  }

  // head
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 0, 31, 26, 0, 0, TAU); ctx.fill();

  ctx.strokeStyle = dark;
  ctx.lineWidth = 2.5;
  for (const dx of [-6, 0, 6]) {
    ctx.beginPath(); ctx.moveTo(dx, -25); ctx.lineTo(dx, -17 + (dx === 0 ? 2 : 0)); ctx.stroke();
  }

  // eyes (blink)
  const blink = t > 0.56 && t < 0.62 ? 0.12 : 1;
  for (const s of [-1, 1]) {
    ctx.fillStyle = "#2b2140";
    ctx.beginPath(); ctx.ellipse(s * 11, -1, 4.3, 5.6 * blink, 0, 0, TAU); ctx.fill();
    if (blink > 0.5) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(s * 11 + 1.3, -3, 1.6, 0, TAU); ctx.fill();
    }
  }

  // cheeks, nose, mouth
  ctx.fillStyle = "rgba(255,120,150,0.5)";
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 21, 8, 5, 0, TAU); ctx.fill(); }
  ctx.fillStyle = pink;
  ctx.beginPath(); ctx.moveTo(-3, 5); ctx.lineTo(3, 5); ctx.lineTo(0, 9); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#7a3b1d";
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(-3.5, 9, 3.5, 0, Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(3.5, 9, 3.5, 0, Math.PI); ctx.stroke();

  // whiskers
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 1.4;
  for (const s of [-1, 1]) {
    for (const dy of [-2, 3, 8]) {
      ctx.beginPath();
      ctx.moveTo(s * 24, 7 + dy * 0.4);
      ctx.lineTo(s * 40, 4 + dy);
      ctx.stroke();
    }
  }

  // speech bubble
  if (o.bubble !== false) {
    const bob = Math.sin(TAU * t * 2) * 2;
    const bx = 52, by = -32 + bob;
    ctx.fillStyle = "#ffffff";
    rr(ctx, bx, by, 72, 36, 12); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx + 2, by + 22); ctx.lineTo(bx - 12, by + 34); ctx.lineTo(bx + 14, by + 32);
    ctx.closePath(); ctx.fill();
    txt(ctx, "Hi!", bx + 36, by + 26, 22, "#ff6b9a", "center");
  }
  ctx.restore();
  return { x: cx + ex * sc, y: cy + ey * sc };   // paw position
}

/* ───────── the card (final interface) ───────── */
function drawUI(ctx, t, d, upExtra, scroll) {
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#05070f");
  bg.addColorStop(0.55, "#0b1130");
  bg.addColorStop(1, "#150f34");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const b1 = ctx.createRadialGradient(140, 90, 10, 140, 90, 380);
  b1.addColorStop(0, "rgba(124,58,237,0.26)"); b1.addColorStop(1, "rgba(124,58,237,0)");
  ctx.fillStyle = b1; ctx.fillRect(0, 0, W, H);
  const b2 = ctx.createRadialGradient(W - 120, H - 50, 10, W - 120, H - 50, 400);
  b2.addColorStop(0, "rgba(14,165,233,0.22)"); b2.addColorStop(1, "rgba(14,165,233,0)");
  ctx.fillStyle = b2; ctx.fillRect(0, 0, W, H);

  for (const s of STARS) {
    const a = 0.2 + 0.55 * (0.5 + 0.5 * Math.sin(TAU * (t * s.k + s.p)));
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
  }

  /* title */
  const hg = ctx.createLinearGradient(W / 2 - 200, 0, W / 2 + 200, 0);
  hg.addColorStop(0, "#fcd34d"); hg.addColorStop(0.5, "#f9a8d4"); hg.addColorStop(1, "#7dd3fc");
  ctx.save();
  ctx.shadowColor = "rgba(249,168,212,0.55)";
  ctx.shadowBlur = 16;
  txt(ctx, OWNER_NAME, W / 2, 56, 46, hg, "center");
  ctx.restore();
  txt(ctx, "LIVE BOT STATUS", W / 2, 84, 16, "#8f9ad0", "center");
  ctx.fillStyle = "rgba(143,154,208,0.35)";
  ctx.fillRect(W / 2 - 200, 79, 100, 1);
  ctx.fillRect(W / 2 + 100, 79, 100, 1);

  /* ═══ LEFT: bot details ═══ */
  panel(ctx, LX, PY, LW, LH, "#38bdf8", t, true);
  const rows = [
    ["BOT NAME", d.botName, "#fcd34d"],
    ["PREFIX", d.prefix, "#34d399"],
    ["TOTAL COMMANDS", String(d.totalCmds), "#60a5fa"],
    ["STATUS", "ONLINE", "#4ade80"],
    ["SERVER", d.server, "#fb923c"],
    ["TOTAL USERS", d.users.toLocaleString("en-US"), "#f472b6"],
    ["TOTAL GROUPS", d.threads.toLocaleString("en-US"), "#c4b5fd"],
  ];
  rows.forEach((r, i) => {
    const ry = PY + 10 + i * 46;
    ctx.fillStyle = r[2];
    rr(ctx, LX + 14, ry + 5, 5, 34, 2.5); ctx.fill();
    txt(ctx, r[0], LX + 30, ry + 15, 12, "#8f9ad0", "left");
    if (r[0] === "STATUS") {
      const pulse = 6 + 1.6 * Math.sin(TAU * t * 2);
      ctx.save();
      ctx.shadowColor = "#4ade80"; ctx.shadowBlur = 12;
      ctx.fillStyle = "#4ade80";
      ctx.beginPath(); ctx.arc(LX + 38, ry + 32, pulse, 0, TAU); ctx.fill();
      ctx.restore();
      txt(ctx, r[1], LX + 56, ry + 39, 24, r[2], "left");
    } else {
      fit(ctx, r[1], LX + 30, ry + 39, LW - 46, 24, r[2], "left");
    }
    if (i < rows.length - 1) {
      ctx.fillStyle = "rgba(255,255,255,0.07)";
      ctx.fillRect(LX + 14, ry + 44, LW - 28, 1);
    }
  });

  drawCat(ctx, LX + LW / 2, 508, t);

  /* ═══ CENTER: uptime, earth, meters ═══ */
  panel(ctx, CX, PY, CW, PH, "#a78bfa", t, false);

  const total = d.uptimeSec + upExtra;
  const dd = Math.floor(total / 86400);
  const hh = Math.floor((total % 86400) / 3600);
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  const boxes = [
    [String(dd).padStart(2, "0"), "DAYS", "#fb7185"],
    [String(hh).padStart(2, "0"), "HOURS", "#fbbf24"],
    [String(mm).padStart(2, "0"), "MINUTES", "#34d399"],
    [String(ss).padStart(2, "0"), "SECONDS", "#38bdf8"],
  ];
  boxes.forEach((b, i) => {
    const bw = 73, bh = 92;
    const bx = CX + 14 + i * (bw + 10), by = PY + 14;
    ctx.save();
    ctx.shadowColor = rgba(b[2], 0.5);
    ctx.shadowBlur = 12;
    rr(ctx, bx, by, bw, bh, 12);
    const g = ctx.createLinearGradient(0, by, 0, by + bh);
    g.addColorStop(0, "#1b2552"); g.addColorStop(1, "#0e1436");
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    ctx.save();
    rr(ctx, bx, by, bw, bh, 12);
    ctx.lineWidth = 2; ctx.strokeStyle = rgba(b[2], 0.75); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = b[2];
    ctx.fillRect(bx + 16, by + 8, bw - 32, 3);
    txt(ctx, b[0], bx + bw / 2, by + 60, 40, b[2], "center");
    txt(ctx, b[1], bx + bw / 2, by + 82, 11, "#aab3e0", "center");
  });

  drawEarth(ctx, CX + CW / 2, PY + 222, 74, t);

  const bars = [
    ["RAM", d.ramText, "#a78bfa", 0.0, d.ramLevel],
    ["CPU", d.cpuText, "#fb923c", 0.17, d.cpuLevel],
    ["PING", d.pingText, "#2dd4bf", 0.34, d.pingLevel],
  ];
  bars.forEach((b, i) => {
    const by = PY + 344 + i * 40;
    const p = (t + b[3]) % 1;
    let a = p < 0.4 ? p / 0.4 : p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;   // fills slowly, holds, empties slowly
    a = ease(a);
    const bx = CX + 84, bw = 140, bh = 16;
    txt(ctx, b[0], CX + 20, by + 14, 18, b[2], "left");
    rr(ctx, bx, by, bw, bh, 8);
    ctx.fillStyle = "rgba(255,255,255,0.09)"; ctx.fill();
    const fw = Math.max(bh, clamp(b[4], 0.06, 1) * a * bw);
    ctx.save();
    ctx.shadowColor = b[2]; ctx.shadowBlur = 12;
    rr(ctx, bx, by, fw, bh, 8);
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, rgba(b[2], 0.55)); g.addColorStop(1, b[2]);
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    rr(ctx, bx + 4, by + 3, Math.max(6, fw - 8), 3, 1.5); ctx.fill();
    txt(ctx, b[1], CX + CW - 16, by + 14, 16, "#e8ecff", "right");
  });

  /* ═══ RIGHT: scrolling command list ═══ */
  panel(ctx, RX, PY, RW, PH, "#f5c26b", t, false);
  txt(ctx, "COMMANDS", RX + 20, PY + 38, 24, "#f5c26b", "left");
  rr(ctx, RX + RW - 72, PY + 14, 54, 32, 16);
  ctx.fillStyle = "rgba(245,194,107,0.2)"; ctx.fill();
  txt(ctx, String(d.totalCmds), RX + RW - 45, PY + 37, 19, "#ffe2ae", "center");

  const LX2 = RX + 12, LY2 = PY + 58, LW2 = RW - 24, LH2 = PH - 70;
  rr(ctx, LX2, LY2, LW2, LH2, 12);
  ctx.fillStyle = "#0a0f28"; ctx.fill();

  ctx.save();
  rr(ctx, LX2, LY2, LW2, LH2, 12);
  ctx.clip();
  const n = d.cmds.length;
  const first = Math.floor(scroll / LINE);
  const off = scroll - first * LINE;
  const pal = ["#fcd34d", "#34d399", "#60a5fa", "#f472b6", "#c4b5fd", "#fb923c", "#2dd4bf"];
  for (let k = 0; k < 10; k++) {
    const idx = (first + k) % n;
    const top = LY2 + k * LINE - off;
    const col = pal[idx % pal.length];
    if ((first + k) % 2 === 0) {
      rr(ctx, LX2 + 6, top + 6, LW2 - 12, LINE - 12, 10);
      ctx.fillStyle = "rgba(255,255,255,0.045)"; ctx.fill();
    }
    txt(ctx, String(idx + 1).padStart(3, "0"), LX2 + 16, top + 36, 13, "#6b76ad", "left");
    fit(ctx, d.cmds[idx], LX2 + 62, top + 39, LW2 - 78, 28, col, "left");
  }
  const ft = ctx.createLinearGradient(0, LY2, 0, LY2 + 46);
  ft.addColorStop(0, "#0a0f28"); ft.addColorStop(1, "rgba(10,15,40,0)");
  ctx.fillStyle = ft; ctx.fillRect(LX2, LY2, LW2, 46);
  const fb = ctx.createLinearGradient(0, LY2 + LH2 - 46, 0, LY2 + LH2);
  fb.addColorStop(0, "rgba(10,15,40,0)"); fb.addColorStop(1, "#0a0f28");
  ctx.fillStyle = fb; ctx.fillRect(LX2, LY2 + LH2 - 46, LW2, 46);
  ctx.restore();

  /* soft glint sweeping across the card */
  if (t > 0.72 && t < 0.95) {
    const p = (t - 0.72) / 0.23;
    const x0 = -160 + p * (W + 320);
    const g = ctx.createLinearGradient(x0, 0, x0 + 150, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.5, "rgba(255,255,255,0.09)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0 + 40, 0); ctx.lineTo(x0 + 150, 0); ctx.lineTo(x0 + 110, H); ctx.lineTo(x0, H);
    ctx.closePath(); ctx.fill();
  }
}

/* ───────── fire intro: the cat lights a fire, the card burns into view ───────── */
const OX = 560, OY = 330;                                     // where the fire starts
const RMAX = Math.hypot(Math.max(OX, W - OX), Math.max(OY, H - OY)) / 0.84 + 40;

function edgeR(th, R, f) {
  return R * (1 + 0.07 * Math.sin(5 * th + f * 0.7) + 0.05 * Math.sin(9 * th - f * 1.1) + 0.03 * Math.sin(17 * th + f * 1.7));
}

function tracePath(ctx, R, f) {
  ctx.beginPath();
  for (let i = 0; i <= 72; i++) {
    const th = (i / 72) * TAU, r = edgeR(th, R, f);
    const x = OX + Math.cos(th) * r, y = OY + Math.sin(th) * r;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

function flame(ctx, x, y, s, f, seed, alpha) {
  const sway = Math.sin(f * 0.9 + seed * 3.1) * s * 0.14;
  const tall = 1.5 + 0.25 * Math.sin(f * 1.3 + seed);
  const cols = [["#ff3d00", 1], ["#ff9a1a", 0.72], ["#ffe58a", 0.42]];
  ctx.save();
  ctx.globalAlpha = alpha;
  cols.forEach(([c, k], i) => {
    const w = s * 0.5 * k, h = s * tall * k;
    if (i === 0) { ctx.shadowColor = "#ff7a00"; ctx.shadowBlur = s * 0.8; } else ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.bezierCurveTo(x - w * 1.1, y - h * 0.45, x - w * 0.35, y - h * 0.7, x + sway * k, y - h);
    ctx.bezierCurveTo(x + w * 0.35, y - h * 0.7, x + w * 1.1, y - h * 0.45, x + w, y);
    ctx.closePath();
    ctx.fillStyle = c;
    ctx.fill();
  });
  ctx.restore();
}

function drawIntro(ctx, layer, f) {
  const g = ctx.createRadialGradient(OX, OY, 40, OX, OY, 700);
  g.addColorStop(0, "#1a0f10"); g.addColorStop(1, "#030409");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (const s of STARS) {
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.8, 0, TAU); ctx.fill();
  }

  const R = f < 7 ? 0 : ease((f - 7) / (INTRO - 8)) * RMAX;

  if (R > 2) {
    // the card appears inside the burnt area
    ctx.save();
    tracePath(ctx, R, f);
    ctx.clip();
    ctx.drawImage(layer, 0, 0, W, H);
    [[70, 0.35], [38, 0.45], [14, 0.55]].forEach(([lw, a]) => {
      tracePath(ctx, R, f);
      ctx.lineWidth = lw;
      ctx.strokeStyle = `rgba(12,4,0,${a})`;
      ctx.stroke();
    });
    ctx.restore();

    // glowing burn edge
    [[22, "rgba(255,90,0,0.30)"], [9, "rgba(255,160,30,0.75)"], [3, "rgba(255,240,170,0.95)"]].forEach(([lw, c]) => {
      tracePath(ctx, R, f);
      ctx.lineWidth = lw;
      ctx.strokeStyle = c;
      ctx.stroke();
    });

    // flames along the edge
    for (let k = 0; k < 46; k++) {
      const th = (k / 46) * TAU, r = edgeR(th, R, f);
      const px = OX + Math.cos(th) * r, py = OY + Math.sin(th) * r;
      if (px < -80 || px > W + 80 || py < -80 || py > H + 80) continue;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(th + Math.PI / 2);
      flame(ctx, 0, 4, 20 + 14 * Math.abs(Math.sin(f * 1.2 + k * 1.9)), f, k, 0.95);
      ctx.restore();
    }

    // rising embers
    for (let i = 0; i < 40; i++) {
      const th = ((i * 37) % 100) / 100 * TAU, r = edgeR(th, R, f) * (0.9 + ((i * 13) % 10) / 100);
      const rise = (f * 4 + i * 17) % 70;
      const ex = OX + Math.cos(th) * r + Math.sin(i * 3 + f * 0.5) * 6;
      const ey = OY + Math.sin(th) * r - rise;
      ctx.fillStyle = `rgba(255,${150 + (i % 5) * 20},60,${(1 - rise / 70).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(ex, ey, 1.4 + (i % 3) * 0.7, 0, TAU); ctx.fill();
    }
  }

  // the small fire the cat lit
  const so = ease((f - 3) / 11) * 64;
  const fade = 1 - ease((f - 13) / 8);
  if (so > 1 && fade > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const gl = ctx.createRadialGradient(OX, OY, 2, OX, OY, so * 3);
    gl.addColorStop(0, `rgba(255,120,20,${(0.5 * fade).toFixed(2)})`);
    gl.addColorStop(1, "rgba(255,120,20,0)");
    ctx.fillStyle = gl;
    ctx.fillRect(OX - so * 3, OY - so * 3, so * 6, so * 6);
    ctx.restore();
    ctx.fillStyle = `rgba(42,13,5,${fade.toFixed(2)})`;
    ctx.beginPath(); ctx.ellipse(OX, OY + 6, so * 1.1, so * 0.28, 0, 0, TAU); ctx.fill();
    [-0.9, -0.45, 0, 0.45, 0.9].forEach((o, i) => {
      flame(ctx, OX + o * so * 0.8, OY + 4, so * (0.55 + 0.45 * (1 - Math.abs(o))), f, i, fade);
    });
  }

  // the cat with a burning match
  const ca = f < 3 ? f / 3 : f < 13 ? 1 : 1 - (f - 13) / 5;
  if (ca > 0.01) {
    const ccx = OX - 200, ccy = OY - 24, sc = 1.7;
    const paw = drawCat(ctx, ccx, ccy, f / INTRO, { sc, armAng: -0.4, bubble: false, alpha: ca });
    const tipX = OX - 26, tipY = OY - 6;
    ctx.save();
    ctx.globalAlpha = ca;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#c8a46a";
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(paw.x, paw.y); ctx.lineTo(tipX, tipY); ctx.stroke();
    ctx.fillStyle = "#e11d48";
    ctx.beginPath(); ctx.arc(tipX, tipY, 5, 0, TAU); ctx.fill();
    ctx.restore();
    if (f < 12) flame(ctx, tipX + 2, tipY - 3, 11 + 3 * Math.sin(f * 2), f, 9, ca);
  }
}

/* one frame of the whole animation (used by the bot and by the web preview) */
function renderFrame(ctx, layer, f, d) {
  if (f < INTRO) {
    drawUI(layer.getContext("2d"), 0, d, 0, 0);
    drawIntro(ctx, layer, f);
  } else {
    const m = f - INTRO;
    drawUI(ctx, m / MAIN, d, Math.floor((m * DELAY_MAIN) / 1000), m * SPEED);
  }
}

/* ───────── real system numbers ───────── */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function cpuTimes() {
  let idle = 0, total = 0;
  for (const c of os.cpus()) {
    for (const k in c.times) total += c.times[k];
    idle += c.times.idle;
  }
  return { idle, total };
}

async function getCpu() {
  const a = cpuTimes();
  await sleep(300);
  const b = cpuTimes();
  const dt = b.total - a.total, di = b.idle - a.idle;
  return dt > 0 ? clamp((1 - di / dt) * 100, 0, 100) : 0;
}

async function getUptimeSec() {
  let saved = 0;
  try {
    const u = await require("../persistentUptime").getPersistentUptime();
    saved = (Number(u.days) || 0) * 86400 + (Number(u.hours) || 0) * 3600 + (Number(u.minutes) || 0) * 60 + (Number(u.seconds) || 0);
  } catch (e) { /* no saved uptime */ }
  return Math.max(saved, Math.floor(process.uptime()));
}

function getServer() {
  const e = process.env;
  if (e.RAILWAY_ENVIRONMENT || e.RAILWAY_PROJECT_ID || e.RAILWAY_STATIC_URL) return "Railway";
  if (e.RENDER || e.RENDER_SERVICE_ID) return "Render";
  if (e.REPL_ID || e.REPL_SLUG) return "Replit";
  if (e.DYNO) return "Heroku";
  if (e.KOYEB_APP_NAME) return "Koyeb";
  if (e.FLY_APP_NAME) return "Fly.io";
  if (e.VERCEL) return "Vercel";
  if (e.CODESPACES) return "Codespaces";
  if (e.GLITCH_PROJECT_NAME || e.PROJECT_DOMAIN) return "Glitch";
  if (e.TERMUX_VERSION || /com\.termux/.test(e.PREFIX || "")) return "Termux";
  const p = os.platform();
  return ({ win32: "Windows PC", darwin: "macOS", linux: "Linux VPS", android: "Android" })[p] || p;
}

/* ───────── gif builder ───────── */
async function buildGif(data) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const layer = createCanvas(W, H);

  let enc, chunks, done;
  if (GIF_MODE === 1) {
    enc = new GIFEncoder(W, H);
    const stream = enc.createReadStream();
    chunks = [];
    stream.on("data", (c) => chunks.push(c));
    done = new Promise((r) => stream.on("end", r));
    enc.start(); enc.setRepeat(0); enc.setQuality(22);
  } else {
    enc = new GIFEncoder(W, H, "neuquant", false);
    enc.start(); enc.setRepeat(0); enc.setQuality(22);
  }

  for (let f = 0; f < FRAMES; f++) {
    renderFrame(ctx, layer, f, data);
    enc.setDelay(f < INTRO ? DELAY_INTRO : DELAY_MAIN);
    enc.addFrame(ctx);
    if (f % 6 === 5) await new Promise((r) => setImmediate(r)); // keep the bot responsive
  }
  enc.finish();

  if (GIF_MODE === 1) { await done; return Buffer.concat(chunks); }
  return enc.out.getData();
}

/* ───────── command ───────── */
module.exports = {
  config: {
    name: "up3",
    aliases: [],
    version: "4.0",
    author: "𝆠፝𝐒𝐈𝐘𝐀𝐌-𝐇𝐀𝐒𝐀𝐍",
    role: 0,
    category: "general",
    guide: {
      en: "Use {p}up3 to see the animated bot status card."
    }
  },

  onStart: async function ({ api, event, usersData, threadsData }) {
    const { threadID, messageID } = event;

    if (!createCanvas || !GIFEncoder) {
      return api.sendMessage(
        "❌ Missing packages. Install:\n  npm i canvas gifencoder\n(or gif-encoder-2) and restart the bot.",
        threadID, messageID
      );
    }

    let tmp, loadingID;
    const removeLoading = () => {
      if (loadingID) { try { api.unsendMessage(loadingID); } catch (e) { /* ignore */ } loadingID = null; }
    };

    // loading message (its send time is also used as the ping)
    const t0 = Date.now();
    let pingMs = -1;
    try {
      loadingID = await new Promise((resolve) => {
        let settled = false;
        const finish = (v) => { if (!settled) { settled = true; resolve(v); } };
        api.sendMessage("⏳ Loading status card... please wait", threadID, (err, info) => finish(info && info.messageID), messageID);
        setTimeout(() => finish(null), 4000);
      });
      if (loadingID) pingMs = Date.now() - t0;
    } catch (e) { /* ignore */ }

    try {
      const [users, threads] = await Promise.all([usersData.getAll(), threadsData.getAll()]);

      let botName = clean(BOT_NAME);
      if (!botName) {
        botName = clean(global.GoatBot?.config?.nickNameBot, "Bot");
        try {
          const real = clean(await usersData.getName(api.getCurrentUserID()));
          if (real) botName = real;
        } catch (e) { /* keep nickname */ }
      }

      let prefix = global.GoatBot?.config?.prefix || ",";
      try { if (global.utils?.getPrefix) prefix = global.utils.getPrefix(threadID) || prefix; } catch (e) { /* ignore */ }

      const cmdMap = global.GoatBot?.commands;
      let cmds = cmdMap ? [...cmdMap.keys()].map((c) => clean(c)).filter(Boolean).sort() : [];
      if (!cmds.length) cmds = ["help", "up", "up2", "up3"];

      const cpu = await getCpu();
      const totalMem = os.totalmem(), usedMem = totalMem - os.freemem();
      const GB = 1073741824;

      const data = {
        botName,
        prefix: clean(prefix, ","),
        server: clean(getServer(), "Server"),
        totalCmds: cmds.length,
        cmds,
        users: users.length,
        threads: threads.length,
        uptimeSec: await getUptimeSec(),
        ramText: `${(usedMem / GB).toFixed(1)}/${(totalMem / GB).toFixed(1)} GB`,
        ramLevel: usedMem / totalMem,
        cpuText: `${cpu.toFixed(1)}%`,
        cpuLevel: cpu / 100,
        pingText: pingMs >= 0 ? `${pingMs} ms` : "N/A",
        pingLevel: pingMs >= 0 ? pingMs / 600 : 0.1,
      };

      const gif = await buildGif(data);
      cmdCursor = (cmdCursor + Math.round((MAIN * SPEED) / LINE)) % cmds.length; // next call continues the list

      tmp = path.join(os.tmpdir(), `up3_${Date.now()}.gif`);
      await fs.writeFile(tmp, gif);

      api.sendMessage(
        { body: "", attachment: fs.createReadStream(tmp) },
        threadID,
        () => { fs.remove(tmp).catch(() => {}); removeLoading(); },
        messageID
      );
    } catch (error) {
      console.error("UP3 ERROR:", error);
      if (tmp) fs.remove(tmp).catch(() => {});
      removeLoading();
      api.sendMessage(
        `───────────────
» ❌ Could not generate the status card.
» ${String(error.message || error).slice(0, 120)}
───────────────`,
        threadID,
        messageID
      );
    }
  }
};
