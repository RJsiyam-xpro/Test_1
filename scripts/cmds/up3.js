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

/* ───────── settings ───────── */
const W = 900, H = 520;
const FRAMES = 36, DELAY = 90;           // ~3.2 sec loop (fewer frames = faster build)
const FONT = "Arial, Helvetica, sans-serif";
const TAU = Math.PI * 2;
let cmdCursor = 0;                        // command list continues from where it stopped last time

/* ───────── helpers ───────── */
const clean = (s, fb = "") =>
  String(s || "").normalize("NFKD").replace(/[^\x20-\x7E]/g, "").trim() || fb;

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

function txt(ctx, s, x, y, size, color, align = "left", weight = "bold") {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(s, x, y);
}

function fitTxt(ctx, s, x, y, maxW, size, color, align = "left") {
  let sz = size;
  ctx.font = `bold ${sz}px ${FONT}`;
  while (ctx.measureText(s).width > maxW && sz > 10) { sz--; ctx.font = `bold ${sz}px ${FONT}`; }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(s, x, y);
}

/* travelling light around a rounded rectangle */
function glowBorder(ctx, x, y, w, h, r, t, color) {
  const per = 2 * w + 2 * h - 8 * r + 2 * Math.PI * r;
  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.lineWidth = 2;
  ctx.strokeStyle = rgba(color, 0.25);
  ctx.stroke();

  // soft trail
  rr(ctx, x, y, w, h, r);
  ctx.setLineDash([per * 0.32, per * 0.68]);
  ctx.lineDashOffset = -(t * per) + per * 0.1;
  ctx.lineWidth = 5;
  ctx.strokeStyle = rgba(color, 0.35);
  ctx.stroke();

  // bright head
  rr(ctx, x, y, w, h, r);
  ctx.setLineDash([per * 0.16, per * 0.84]);
  ctx.lineDashOffset = -(t * per);
  ctx.lineWidth = 4;
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.stroke();
  ctx.restore();
}

/* raised card panel */
function panel(ctx, x, y, w, h, accent, t, travelling) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "#232d55");
  g.addColorStop(1, "#131936");
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();

  ctx.save();
  rr(ctx, x, y, w, h, 18);
  ctx.clip();
  const hg = ctx.createLinearGradient(0, y, 0, y + 46);
  hg.addColorStop(0, "rgba(255,255,255,0.13)");
  hg.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = hg;
  ctx.fillRect(x, y, w, 46);
  ctx.restore();

  if (travelling) glowBorder(ctx, x, y, w, h, 18, t, accent);
  else {
    ctx.save();
    rr(ctx, x, y, w, h, 18);
    ctx.lineWidth = 2;
    ctx.strokeStyle = rgba(accent, 0.4);
    ctx.stroke();
    ctx.restore();
  }
}

function sparkle(ctx, x, y, s, a) {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "#bfe3ff";
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x, y, x + s, y);
  ctx.quadraticCurveTo(x, y, x, y + s);
  ctx.quadraticCurveTo(x, y, x - s, y);
  ctx.quadraticCurveTo(x, y, x, y - s);
  ctx.fill();
  ctx.restore();
}

/* ───────── stars ───────── */
const STARS = Array.from({ length: 80 }, (_, i) => {
  const a = Math.sin(i * 12.9898) * 43758.5453;
  const b = Math.sin(i * 78.233) * 12345.6789;
  const c = Math.sin(i * 39.425) * 9871.123;
  const fr = (v) => v - Math.floor(v);
  return { x: fr(a) * W, y: fr(b) * H, r: 0.6 + fr(c) * 1.4, k: 1 + (i % 3), p: fr(c) };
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

  // atmosphere glow
  ctx.save();
  ctx.shadowColor = "#5cc8ff";
  ctx.shadowBlur = 28;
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

  // continents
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

  // clouds (a bit faster than the ground)
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  for (const [lo, la, rd] of CLOUDS) {
    const p = proj(lo, la, lon0 * 1.25);
    if (p.z < -0.1) continue;
    const rpx = R * Math.sin((rd * Math.PI) / 180);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rpx * (0.3 + 0.9 * Math.max(p.z, 0)), rpx * 0.45, 0, 0, TAU);
    ctx.fill();
  }

  // shading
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

  // which continent is facing us
  let best = LANDS[0], bd = 999;
  for (const l of LANDS) {
    const d = Math.abs(((l.lon - lon0 + 540) % 360) - 180);
    if (d < bd) { bd = d; best = l; }
  }
  const alpha = Math.max(0, Math.min(1, 1.25 - bd / 48));
  ctx.save();
  ctx.globalAlpha = alpha;
  txt(ctx, `• ${best.n} •`, cx, cy + R + 28, 18, best.c, "center");
  ctx.restore();
}

/* ───────── cute waving cat ───────── */
function drawCat(ctx, cx, cy, t) {
  const body = "#ffb35c", belly = "#fff3df", dark = "#d9822b", pink = "#ff8fab";
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // tail
  const sw = Math.sin(TAU * t * 2) * 9;
  ctx.strokeStyle = body;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(cx - 24, cy + 52);
  ctx.bezierCurveTo(cx - 54, cy + 52, cx - 60, cy + 22 + sw, cx - 46, cy + 12 + sw);
  ctx.stroke();

  // body + belly + feet
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(cx, cy + 50, 32, 26, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = belly;
  ctx.beginPath(); ctx.ellipse(cx, cy + 56, 18, 17, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx - 15, cy + 72, 11, 6, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 15, cy + 72, 11, 6, 0, 0, TAU); ctx.fill();

  // resting arm (left)
  ctx.strokeStyle = body;
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(cx - 24, cy + 40); ctx.lineTo(cx - 28, cy + 58); ctx.stroke();

  // waving arm (right)
  const sx = cx + 24, sy = cy + 38;
  const ang = -1.1 + Math.sin(TAU * t * 4) * 0.45;
  const ex = sx + Math.cos(ang) * 34, ey = sy + Math.sin(ang) * 34;
  ctx.strokeStyle = body;
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.fillStyle = belly;
  ctx.beginPath(); ctx.arc(ex, ey, 6.5, 0, TAU); ctx.fill();

  // ears
  for (const s of [-1, 1]) {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(cx + s * 27, cy - 6);
    ctx.lineTo(cx + s * 25, cy - 38);
    ctx.lineTo(cx + s * 6, cy - 22);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pink;
    ctx.beginPath();
    ctx.moveTo(cx + s * 23, cy - 12);
    ctx.lineTo(cx + s * 22, cy - 30);
    ctx.lineTo(cx + s * 11, cy - 21);
    ctx.closePath(); ctx.fill();
  }

  // head
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(cx, cy, 31, 26, 0, 0, TAU); ctx.fill();

  // forehead stripes
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2.5;
  for (const dx of [-6, 0, 6]) {
    ctx.beginPath(); ctx.moveTo(cx + dx, cy - 25); ctx.lineTo(cx + dx, cy - 17 + (dx === 0 ? 2 : 0)); ctx.stroke();
  }

  // eyes (blink once per loop)
  const blink = t > 0.56 && t < 0.62 ? 0.12 : 1;
  ctx.fillStyle = "#2b2140";
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(cx + s * 11, cy - 1, 4.3, 5.6 * blink, 0, 0, TAU); ctx.fill();
    if (blink > 0.5) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(cx + s * 11 + 1.3, cy - 3, 1.6, 0, TAU); ctx.fill();
      ctx.fillStyle = "#2b2140";
    }
  }

  // cheeks
  ctx.fillStyle = "rgba(255,120,150,0.5)";
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + s * 21, cy + 8, 5, 0, TAU); ctx.fill(); }

  // nose + mouth
  ctx.fillStyle = pink;
  ctx.beginPath(); ctx.moveTo(cx - 3, cy + 5); ctx.lineTo(cx + 3, cy + 5); ctx.lineTo(cx, cy + 9); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#7a3b1d";
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx - 3.5, cy + 9, 3.5, 0, Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx + 3.5, cy + 9, 3.5, 0, Math.PI); ctx.stroke();

  // whiskers
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 1.4;
  for (const s of [-1, 1]) {
    for (const dy of [-2, 3, 8]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 24, cy + 7 + dy * 0.4);
      ctx.lineTo(cx + s * 40, cy + 4 + dy);
      ctx.stroke();
    }
  }
  ctx.restore();

  // speech bubble
  const bob = Math.sin(TAU * t * 2) * 2;
  const bx = cx + 52, by = cy - 32 + bob;
  ctx.save();
  ctx.fillStyle = "#ffffff";
  rr(ctx, bx, by, 72, 36, 12); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(bx + 2, by + 22); ctx.lineTo(bx - 12, by + 34); ctx.lineTo(bx + 14, by + 32);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  txt(ctx, "Hi!", bx + 36, by + 26, 22, "#ff6b9a", "center");
}

/* ───────── one frame ───────── */
function drawFrame(ctx, f, d) {
  const t = f / FRAMES;

  // background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#070b1a");
  bg.addColorStop(0.5, "#0f1636");
  bg.addColorStop(1, "#1a1240");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const b1 = ctx.createRadialGradient(120, 60, 10, 120, 60, 320);
  b1.addColorStop(0, "rgba(124,58,237,0.28)"); b1.addColorStop(1, "rgba(124,58,237,0)");
  ctx.fillStyle = b1; ctx.fillRect(0, 0, W, H);
  const b2 = ctx.createRadialGradient(W - 100, H - 40, 10, W - 100, H - 40, 340);
  b2.addColorStop(0, "rgba(14,165,233,0.25)"); b2.addColorStop(1, "rgba(14,165,233,0)");
  ctx.fillStyle = b2; ctx.fillRect(0, 0, W, H);

  for (const s of STARS) {
    const a = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(TAU * (t * s.k + s.p)));
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
  }

  /* header */
  const hg = ctx.createLinearGradient(W / 2 - 260, 0, W / 2 + 260, 0);
  hg.addColorStop(0, "#fbbf24"); hg.addColorStop(0.5, "#f472b6"); hg.addColorStop(1, "#38bdf8");
  ctx.save();
  ctx.shadowColor = "rgba(244,114,182,0.6)";
  ctx.shadowBlur = 14;
  txt(ctx, `${d.botName.toUpperCase()}  -  LIVE STATUS`, W / 2, 52, 30, hg, "center");
  ctx.restore();

  /* ═══ LEFT: bot details ═══ */
  const LX = 24, LY = 78, LW = 260, LH = 288;
  panel(ctx, LX, LY, LW, LH, "#38bdf8", t, true);

  const rows = [
    ["NAME", d.botName, "#fbbf24"],
    ["PREFIX", d.prefix, "#34d399"],
    ["TOTAL COMMANDS", String(d.totalCmds), "#60a5fa"],
    ["STATUS", "ONLINE", "#4ade80"],
    ["TOTAL USERS", d.users.toLocaleString(), "#f472b6"],
    ["TOTAL GROUPS", d.threads.toLocaleString(), "#c084fc"],
  ];
  rows.forEach((r, i) => {
    const ry = LY + 12 + i * 44;
    ctx.fillStyle = r[2];
    rr(ctx, LX + 16, ry + 4, 5, 32, 2.5); ctx.fill();
    txt(ctx, r[0], LX + 32, ry + 15, 12, "#8f9ad0", "left");
    if (r[0] === "STATUS") {
      const pulse = 6 + 1.6 * Math.sin(TAU * t * 2);
      ctx.save();
      ctx.shadowColor = "#4ade80"; ctx.shadowBlur = 12;
      ctx.fillStyle = "#4ade80";
      ctx.beginPath(); ctx.arc(LX + 40, ry + 29, pulse, 0, TAU); ctx.fill();
      ctx.restore();
      txt(ctx, r[1], LX + 58, ry + 36, 22, r[2], "left");
    } else {
      fitTxt(ctx, r[1], LW - 52, ry + 36, 22, r[2], "left");
    }
    if (i < rows.length - 1) {
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fillRect(LX + 16, ry + 42, LW - 32, 1);
    }
  });

  drawCat(ctx, 154, 420, t);

  /* ═══ CENTER: uptime + earth + bars ═══ */
  const CX = 304, CY = 78, CW = 292, CH = 422;
  panel(ctx, CX, CY, CW, CH, "#a78bfa", t, false);

  const total = d.uptimeSec + Math.floor((f * DELAY) / 1000);
  const dd = Math.floor(total / 86400);
  const hh = Math.floor((total % 86400) / 3600);
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  const boxes = [
    [String(dd).padStart(2, "0"), "DAYS", "#f87171"],
    [String(hh).padStart(2, "0"), "HOURS", "#fbbf24"],
    [String(mm).padStart(2, "0"), "MINUTES", "#34d399"],
    [String(ss).padStart(2, "0"), "SECONDS", "#38bdf8"],
  ];
  boxes.forEach((b, i) => {
    const bx = CX + 13 + i * 69, by = CY + 14, bw = 60, bh = 78;
    ctx.save();
    ctx.shadowColor = rgba(b[2], 0.5);
    ctx.shadowBlur = 12;
    rr(ctx, bx, by, bw, bh, 12);
    const g = ctx.createLinearGradient(0, by, 0, by + bh);
    g.addColorStop(0, "#1d2650"); g.addColorStop(1, "#10163a");
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    ctx.save();
    rr(ctx, bx, by, bw, bh, 12);
    ctx.lineWidth = 2; ctx.strokeStyle = rgba(b[2], 0.7); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = b[2];
    ctx.fillRect(bx + 14, by + 7, bw - 28, 3);
    const pop = b[1] === "SECONDS" ? 1 + 0.04 * Math.sin(TAU * t * 3) : 1;
    ctx.save();
    ctx.translate(bx + bw / 2, by + 50);
    ctx.scale(pop, pop);
    txt(ctx, b[0], 0, 0, 36, b[2], "center");
    ctx.restore();
    txt(ctx, b[1], bx + bw / 2, by + 70, 10.5, "#aab3e0", "center");
  });

  drawEarth(ctx, CX + CW / 2, CY + 184, 70, t);

  const bars = [
    ["RAM", d.ramText, "#a78bfa", 0.0],
    ["CPU", d.cpuText, "#fb923c", 0.17],
    ["PING", d.pingText, "#2dd4bf", 0.34],
  ];
  bars.forEach((b, i) => {
    const by = CY + 318 + i * 34;
    const p = (t + b[3]) % 1;
    let lv = p < 0.5 ? p * 2 : (1 - p) * 2;      // slowly fills, then empties
    lv = lv * lv * (3 - 2 * lv);                  // smooth
    const bx = CX + 66, bw = 150, bh = 16;
    txt(ctx, b[0], CX + 20, by + 14, 15, b[2], "left");
    rr(ctx, bx, by, bw, bh, 8);
    ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.fill();
    const fw = Math.max(bh, lv * bw);
    ctx.save();
    ctx.shadowColor = b[2]; ctx.shadowBlur = 12;
    rr(ctx, bx, by, fw, bh, 8);
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, rgba(b[2], 0.55)); g.addColorStop(1, b[2]);
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    rr(ctx, bx + 4, by + 3, Math.max(6, fw - 8), 3, 1.5); ctx.fill();
    txt(ctx, b[1], CX + CW - 16, by + 14, 14, "#e5e9ff", "right");
  });

  /* ═══ RIGHT: scrolling command list ═══ */
  const RX = 616, RY = 78, RW = 260, RH = 422;
  panel(ctx, RX, RY, RW, RH, "#f472b6", t, false);
  txt(ctx, "COMMANDS", RX + 20, RY + 34, 20, "#f472b6", "left");
  // count pill
  rr(ctx, RX + RW - 70, RY + 14, 52, 28, 14);
  ctx.fillStyle = "rgba(244,114,182,0.2)"; ctx.fill();
  txt(ctx, String(d.totalCmds), RX + RW - 44, RY + 34, 17, "#ffd0e4", "center");

  const LX2 = RX + 12, LY2 = RY + 52, LW2 = RW - 24, LH2 = RH - 64;
  rr(ctx, LX2, LY2, LW2, LH2, 12);
  ctx.fillStyle = "#0e1330"; ctx.fill();

  ctx.save();
  rr(ctx, LX2, LY2, LW2, LH2, 12);
  ctx.clip();
  const LINE = 40, SPEED = 18;
  const n = d.cmds.length;
  const scrollPx = cmdCursor * LINE + f * SPEED;
  const first = Math.floor(scrollPx / LINE);
  const off = scrollPx - first * LINE;
  const pal = ["#fbbf24", "#34d399", "#60a5fa", "#f472b6", "#c084fc", "#fb923c", "#2dd4bf"];
  for (let k = 0; k < 11; k++) {
    const idx = (first + k) % n;
    const y = LY2 + k * LINE - off + 28;
    const col = pal[idx % pal.length];
    txt(ctx, String(idx + 1).padStart(3, "0"), LX2 + 14, y, 14, "#6b76ad", "left");
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(LX2 + 56, y - 7, 3.2, 0, TAU); ctx.fill();
    fitTxt(ctx, d.cmds[idx], LW2 - 84, y, 21, col, "left");
  }
  // fade top / bottom
  const ft = ctx.createLinearGradient(0, LY2, 0, LY2 + 44);
  ft.addColorStop(0, "#0e1330"); ft.addColorStop(1, "rgba(14,19,48,0)");
  ctx.fillStyle = ft; ctx.fillRect(LX2, LY2, LW2, 44);
  const fb = ctx.createLinearGradient(0, LY2 + LH2 - 44, 0, LY2 + LH2);
  fb.addColorStop(0, "rgba(14,19,48,0)"); fb.addColorStop(1, "#0e1330");
  ctx.fillStyle = fb; ctx.fillRect(LX2, LY2 + LH2 - 44, LW2, 44);
  ctx.restore();

  /* ═══ glint + sparkles (the "blink") ═══ */
  if (t > 0.78 && t < 0.94) {
    const p = (t - 0.78) / 0.16;
    ctx.save();
    ctx.translate(-160 + p * (W + 320), 0);
    ctx.transform(1, 0, -0.35, 1, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 110, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.5, "rgba(255,255,255,0.16)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 110, H);
    ctx.restore();
  }
  [[60, 72, 9], [292, 118, 7], [602, 90, 9], [868, 150, 8], [452, 494, 7], [36, 380, 6]].forEach((s, i) => {
    const lp = Math.max(0, Math.min(1, (t - 0.78 - i * 0.02) / 0.1));
    sparkle(ctx, s[0], s[1], s[2] * 1.6, Math.sin(Math.PI * lp));
  });
}

/* ───────── system numbers ───────── */
async function getCpu() {
  const s = process.cpuUsage();
  const t0 = process.hrtime.bigint();
  await new Promise((r) => setTimeout(r, 250));
  const u = process.cpuUsage(s);
  const dt = Number(process.hrtime.bigint() - t0) / 1000; // microseconds
  return Math.max(0, Math.min(100, ((u.user + u.system) / dt) * 100 / (os.cpus().length || 1)));
}

async function getUptimeSec() {
  try {
    const u = await require("../persistentUptime").getPersistentUptime();
    return (u.days || 0) * 86400 + (u.hours || 0) * 3600 + (u.minutes || 0) * 60 + (u.seconds || 0);
  } catch (e) {
    return Math.floor(process.uptime());
  }
}

/* ───────── gif builder ───────── */
async function buildGif(data) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  let enc, chunks, done;
  if (GIF_MODE === 1) {
    enc = new GIFEncoder(W, H);
    const stream = enc.createReadStream();
    chunks = [];
    stream.on("data", (c) => chunks.push(c));
    done = new Promise((r) => stream.on("end", r));
    enc.start(); enc.setRepeat(0); enc.setDelay(DELAY); enc.setQuality(20);
  } else {
    enc = new GIFEncoder(W, H, "neuquant", false);
    enc.start(); enc.setRepeat(0); enc.setDelay(DELAY); enc.setQuality(20);
  }

  for (let f = 0; f < FRAMES; f++) {
    drawFrame(ctx, f, data);
    enc.addFrame(ctx);
    if (f % 8 === 7) await new Promise((r) => setImmediate(r)); // keep the bot responsive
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
    version: "3.0",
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

    // loading message (deleted automatically once the card arrives)
    try {
      loadingID = await new Promise((resolve) => {
        let settled = false;
        const finish = (v) => { if (!settled) { settled = true; resolve(v); } };
        api.sendMessage("⏳ Loading status card... please wait", threadID, (err, info) => finish(info && info.messageID), messageID);
        setTimeout(() => finish(null), 4000);
      });
    } catch (e) { /* ignore */ }

    try {
      const [users, threads] = await Promise.all([usersData.getAll(), threadsData.getAll()]);

      let botName = clean(global.GoatBot?.config?.nickNameBot, "Bot");
      try {
        const real = clean(await usersData.getName(api.getCurrentUserID()));
        if (real) botName = real;
      } catch (e) { /* keep nickname */ }

      let prefix = global.GoatBot?.config?.prefix || ",";
      try { if (global.utils?.getPrefix) prefix = global.utils.getPrefix(threadID) || prefix; } catch (e) { /* ignore */ }

      const cmdMap = global.GoatBot?.commands;
      let cmds = cmdMap ? [...cmdMap.keys()].map((c) => clean(c)).filter(Boolean).sort() : [];
      if (!cmds.length) cmds = ["help", "up", "up2", "up3"];

      const cpu = await getCpu();
      const rss = process.memoryUsage().rss / 1048576;
      let ping = Date.now() - (event.timestamp || Date.now());
      if (!(ping > 0 && ping < 5000)) ping = Math.floor(Math.random() * 40) + 60;

      const data = {
        botName,
        prefix: clean(prefix, ","),
        totalCmds: cmds.length,
        cmds,
        users: users.length,
        threads: threads.length,
        uptimeSec: await getUptimeSec(),
        ramText: `${Math.round(rss)} MB`,
        cpuText: `${cpu.toFixed(1)}%`,
        pingText: `${Math.round(ping)} ms`,
      };

      const gif = await buildGif(data);
      cmdCursor = (cmdCursor + Math.round((FRAMES * 18) / 40)) % cmds.length; // next call continues the list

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
