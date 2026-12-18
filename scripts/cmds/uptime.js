const os = require('os');
const moment = require('moment-timezone');
const mongoose = require('mongoose');
const Canvas = require('canvas');
const { createCanvas, loadImage } = Canvas;
const fs = require('fs-extra');
const path = require('path');
const axios = require('axios');

let GIFEncoder = null;
try {
  GIFEncoder = require('gifencoder');
} catch (e) {
  GIFEncoder = null;
}

let si = null;
try {
  si = require('systeminformation');
} catch (e) {
  si = null;
}

const AUTHOR_NAME = "𝐒𝐈𝐘𝐀𝐌-𝐇𝐀𝐒𝐀𝐍";
const userHistory = new Map();

const statsPath = path.join(__dirname, 'cache', 'command_stats.json');

function readCommandStats() {
  try {
    return fs.readJsonSync(statsPath);
  } catch (e) {
    return {};
  }
}

function writeCommandStats(data) {
  try {
    fs.ensureDirSync(path.dirname(statsPath));
    fs.writeJsonSync(statsPath, data);
  } catch (e) {}
}

function pickRandomFlow(userId) {
  const flows = [
    "uptime_animated",
    "uptime2_style1",
    "uptime2_style2",
    "uptime2_style3",
    "up_hud"
  ];
  const key = String(userId || "global");
  const prev = userHistory.get(key);
  const candidates = prev ? flows.filter((f) => f !== prev) : flows;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  userHistory.set(key, chosen);
  return chosen;
}

/* ============================================================================
 * SOURCE 1: uptime.js (VERBATIM LOGIC & RENDERING)
 * ========================================================================== */
const FONT_1 = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const C_1 = {
  cyan: "#00f0ff",
  pink: "#ff2bd6",
  violet: "#7b61ff",
  green: "#00ff9d",
  amber: "#ffb020",
  red: "#ff3d6e",
  blue: "#2f8bff"
};

const W_1 = 1200;
const H_1 = 885;
const FRAMES_1 = 36;
const INTRO_1 = 14;
const DELAY_1 = 70;
const GIF_SCALE_1 = 0.68;

function rgba1(hex, alpha) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function setFont1(ctx, size, weight = "bold") {
  ctx.font = `${weight} ${size}px ${FONT_1}`;
}

function fitText1(ctx, text, maxWidth, size, weight = "bold", minSize = 12) {
  text = String(text);
  let s = size;
  setFont1(ctx, s, weight);
  while (ctx.measureText(text).width > maxWidth && s > minSize) {
    s -= 1;
    setFont1(ctx, s, weight);
  }
  if (ctx.measureText(text).width > maxWidth) {
    let t = text;
    while (t.length > 1 && ctx.measureText(t + "...").width > maxWidth) t = t.slice(0, -1);
    return t + "...";
  }
  return text;
}

function roundRectPath1(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glowStroke1(ctx, color, width, blur) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.stroke();
  ctx.restore();
}

function neonText1(ctx, text, x, y, color, blur = 22, core = "#ffffff") {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
  ctx.fillStyle = core;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function levelColor1(pct) {
  if (pct < 60) return C_1.green;
  if (pct < 85) return C_1.amber;
  return C_1.red;
}

function easeOut1(t) {
  return 1 - Math.pow(1 - t, 3);
}

function makeRng1(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawBackground1(ctx) {
  const g = ctx.createLinearGradient(0, 0, W_1, H_1);
  g.addColorStop(0, "#06060f");
  g.addColorStop(0.5, "#0c0a1f");
  g.addColorStop(1, "#04040a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W_1, H_1);

  const glow = (x, y, r, color, a) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, rgba1(color, a));
    rg.addColorStop(1, rgba1(color, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W_1, H_1);
  };
  glow(0, 0, 650, C_1.cyan, 0.26);
  glow(W_1, H_1, 750, C_1.pink, 0.26);
  glow(W_1, 0, 480, C_1.violet, 0.2);
  glow(0, H_1, 480, C_1.blue, 0.18);

  ctx.strokeStyle = rgba1(C_1.cyan, 0.045);
  ctx.lineWidth = 1;
  for (let x = 0; x < W_1; x += 45) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H_1);
    ctx.stroke();
  }
  for (let y = 0; y < H_1; y += 45) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W_1, y);
    ctx.stroke();
  }
}

function drawFrameBorder1(ctx) {
  roundRectPath1(ctx, 14, 14, W_1 - 28, H_1 - 28, 30);
  glowStroke1(ctx, C_1.cyan, 4, 30);
  roundRectPath1(ctx, 26, 26, W_1 - 52, H_1 - 52, 24);
  ctx.strokeStyle = rgba1(C_1.pink, 0.45);
  ctx.lineWidth = 2;
  ctx.stroke();

  const o = 40;
  const L = 56;
  const corners = [[o, o, 1, 1], [W_1 - o, o, -1, 1], [o, H_1 - o, 1, -1], [W_1 - o, H_1 - o, -1, -1]];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * L);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * L, cy);
    glowStroke1(ctx, C_1.pink, 4, 20);
  }
}

function drawDivider1(ctx, x1, x2, y) {
  const g = ctx.createLinearGradient(x1, 0, x2, 0);
  g.addColorStop(0, rgba1(C_1.cyan, 0));
  g.addColorStop(0.25, C_1.cyan);
  g.addColorStop(0.75, C_1.pink);
  g.addColorStop(1, rgba1(C_1.pink, 0));
  ctx.save();
  ctx.strokeStyle = g;
  ctx.lineWidth = 3;
  ctx.shadowColor = C_1.cyan;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();

  const cx = (x1 + x2) / 2;
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = C_1.pink;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(cx, y - 8);
  ctx.lineTo(cx + 8, y);
  ctx.lineTo(cx, y + 8);
  ctx.lineTo(cx - 8, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPanel1(ctx, x, y, w, h, title, color) {
  ctx.save();
  roundRectPath1(ctx, x, y, w, h, 18);
  ctx.fillStyle = "rgba(10,10,28,0.82)";
  ctx.fill();
  glowStroke1(ctx, color, 2.2, 14);
  ctx.restore();

  ctx.save();
  roundRectPath1(ctx, x + 18, y + 18, 5, 22, 2.5);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  setFont1(ctx, 18);
  neonText1(ctx, title, x + 34, y + 36, color, 12, "#ffffff");
}

function drawRow1(ctx, x, y, label, value, valueColor, maxWidth, size = 19) {
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  setFont1(ctx, 16, "normal");
  ctx.fillStyle = rgba1("#ffffff", 0.55);
  ctx.fillText(label, x, y);

  const fitted = fitText1(ctx, value, maxWidth, size);
  ctx.fillStyle = valueColor || "#ffffff";
  ctx.fillText(fitted, x + 150, y);
}

function buildLayout1(data) {
  const px = 60;
  const pw = W_1 - 120;
  const midGap = 30;
  const midW = (pw - midGap * 2) / 3;
  const bGap = 22;
  const bW = (pw - 36 - bGap * 3) / 4;

  const totalGB = parseFloat(data.totalRam) || 0;
  const freeGB = parseFloat(data.freeRam) || 0;
  const usedGB = Math.max(totalGB - freeGB, 0);
  const ramPct = totalGB > 0 ? (usedGB / totalGB) * 100 : 0;
  const cores = Math.max(parseInt(data.cpuCores) || 1, 1);
  const load = parseFloat(data.cpuUsage) || 0;
  const loadPct = Math.min((load / cores) * 100, 100);
  const lat = Math.max(Number(data.latency) || 0, 0);

  return {
    px, pw, midGap, midW, bGap, bW,
    midY: 382, midH: 232,
    botY: 640, botH: 170,
    totalGB, freeGB, usedGB, ramPct, loadPct, lat,
    latColor: lat < 150 ? C_1.green : lat < 400 ? C_1.amber : C_1.red,
    boxes: [
      { n: data.days, l: "DAYS", c: C_1.cyan },
      { n: data.hours, l: "HOURS", c: C_1.pink },
      { n: data.mins, l: "MINUTES", c: C_1.violet },
      { n: data.secs, l: "SECONDS", c: C_1.green }
    ],
    pill: { w: 170, h: 46, x: W_1 - 70 - 170, y: 58 }
  };
}

function drawStatic1(ctx, data, L) {
  drawBackground1(ctx);
  drawFrameBorder1(ctx);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  setFont1(ctx, 50);
  neonText1(ctx, "SYSTEM ANALYTICS", 70, 92, C_1.cyan, 34);
  setFont1(ctx, 17, "normal");
  ctx.fillStyle = rgba1("#ffffff", 0.55);
  ctx.fillText("GOAT BOT UPDATED  |  PREMIUM EDITION", 72, 122);

  const pl = L.pill;
  ctx.save();
  roundRectPath1(ctx, pl.x, pl.y, pl.w, pl.h, pl.h / 2);
  ctx.fillStyle = "rgba(10,10,26,0.9)";
  ctx.fill();
  glowStroke1(ctx, C_1.green, 2.5, 18);
  ctx.restore();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  setFont1(ctx, 20);
  neonText1(ctx, "ONLINE", pl.x + 50, pl.y + pl.h / 2 + 1, C_1.green, 12);

  drawDivider1(ctx, 70, W_1 - 70, 150);

  drawPanel1(ctx, L.px, 172, L.pw, 186, "UPTIME", C_1.cyan);
  L.boxes.forEach((b, i) => {
    const bx = L.px + 18 + i * (L.bW + L.bGap);
    const by = 226;
    ctx.save();
    roundRectPath1(ctx, bx, by, L.bW, 118, 14);
    ctx.fillStyle = "rgba(4,4,16,0.75)";
    ctx.fill();
    glowStroke1(ctx, b.c, 2, 12);
    ctx.restore();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    setFont1(ctx, 15);
    ctx.fillStyle = rgba1("#ffffff", 0.6);
    ctx.fillText(b.l, bx + L.bW / 2, by + 96);
  });

  const x1 = L.px;
  const x2 = L.px + L.midW + L.midGap;
  const x3 = L.px + (L.midW + L.midGap) * 2;
  const midY = L.midY;

  drawPanel1(ctx, x1, midY, L.midW, L.midH, "MEMORY", C_1.pink);
  drawPanel1(ctx, x2, midY, L.midW, L.midH, "CPU LOAD", C_1.violet);
  drawPanel1(ctx, x3, midY, L.midW, L.midH, "LATENCY", C_1.green);

  [x1, x2].forEach((gx) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(gx + 92, midY + 134, 56, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.restore();
  });

  const sideRows = (x, rows) => {
    rows.forEach((r, i) => {
      const ry = midY + 92 + i * 32;
      setFont1(ctx, 15, "normal");
      ctx.fillStyle = rgba1("#ffffff", 0.55);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(r[0], x + 172, ry);
      const t = fitText1(ctx, r[1], 90, 18);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "right";
      ctx.fillText(t, x + L.midW - 22, ry);
      ctx.textAlign = "left";
    });
  };
  sideRows(x1, [
    ["Used", `${L.usedGB.toFixed(1)} GB`],
    ["Free", `${L.freeGB.toFixed(1)} GB`],
    ["Total", `${L.totalGB.toFixed(1)} GB`],
    ["Process", `${data.usedRam} MB`]
  ]);
  sideRows(x2, [
    ["Load", `${data.cpuUsage}`],
    ["Cores", `${data.cpuCores}`],
    ["Speed", `${data.cpuSpeed} MHz`],
    ["Arch", `${data.architecture}`]
  ]);

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  setFont1(ctx, 24);
  ctx.fillStyle = rgba1("#ffffff", 0.7);
  ctx.fillText("ms", x3 + L.midW / 2 + 36, midY + 124);

  ctx.save();
  roundRectPath1(ctx, x3 + 28, midY + 156, L.midW - 56, 12, 6);
  ctx.fillStyle = "rgba(255,255,255,0.1)";
  ctx.fill();
  ctx.restore();

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  setFont1(ctx, 15, "normal");
  ctx.fillStyle = rgba1("#ffffff", 0.55);
  ctx.fillText("Platform", x3 + 28, midY + 204);
  const plat = fitText1(ctx, `${data.platform} (${data.osType})`, L.midW - 28 - 110 - 20, 18);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(plat, x3 + 110, midY + 204);

  const leftW = 560;
  const rightW = L.pw - leftW - 30;
  drawPanel1(ctx, L.px, L.botY, leftW, L.botH, "PROCESSOR & SYSTEM", C_1.amber);
  [
    ["CPU Model", data.cpuModel || "Unknown", C_1.green],
    ["Node.js", data.nodeVersion, C_1.pink],
    ["OS Release", data.osRelease, "#ffffff"],
    ["Hostname", data.hostname, "#ffffff"]
  ].forEach((r, i) => {
    drawRow1(ctx, L.px + 24, L.botY + 72 + i * 28, r[0], r[1], r[2], leftW - 24 - 150 - 22, 17);
  });

  const rx = L.px + leftW + 30;
  drawPanel1(ctx, rx, L.botY, rightW, L.botH, "DATABASE & TIME", C_1.blue);
  [
    ["Database", `● ${data.dbStatus}`, data.dbStatusColor],
    ["Mongoose", `v${data.mongooseVersion}`, C_1.green],
    ["Timezone", data.timezone, C_1.amber],
    ["Date / Time", `${data.dateNow}  ${data.timeNow}`, "#ffffff"]
  ].forEach((r, i) => {
    drawRow1(ctx, rx + 24, L.botY + 72 + i * 28, r[0], r[1], r[2], rightW - 24 - 150 - 22, 17);
  });

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  setFont1(ctx, 14, "normal");
  ctx.fillStyle = rgba1("#ffffff", 0.5);
  ctx.fillText(`© Create by ${AUTHOR_NAME}  |  All Systems Operational`, 116, H_1 - 38);
  ctx.textAlign = "right";
  ctx.fillText(`Generated: ${moment().format('HH:mm:ss')}`, W_1 - 116, H_1 - 38);
}

function makeParticles1() {
  const rnd = makeRng1(210);
  const list = [];
  for (let i = 0; i < 70; i++) {
    list.push({
      x: rnd() * W_1,
      y0: rnd() * H_1,
      c: rnd() > 0.5 ? 2 : 1,
      r: rnd() * 2 + 0.7,
      a: rnd() * 0.5 + 0.25,
      amp: rnd() * 8 + 2,
      ph: rnd() * Math.PI * 2,
      color: rnd() > 0.5 ? C_1.cyan : C_1.pink
    });
  }
  return list;
}

function drawGaugeDynamic1(ctx, cx, cy, r, pct, color, ph) {
  const start = -Math.PI / 2;
  const clamped = Math.max(0, Math.min(100, pct));

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 15, ph, ph + Math.PI * 0.45);
  ctx.strokeStyle = rgba1(color, 0.55);
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 15, ph + Math.PI, ph + Math.PI * 1.45);
  ctx.stroke();
  ctx.restore();

  if (clamped > 0.4) {
    const end = start + (clamped / 100) * Math.PI * 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, end);
    ctx.lineCap = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur = 22;
    ctx.strokeStyle = color;
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx + Math.cos(end) * r, cy + Math.sin(end) * r, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.fill();
    ctx.restore();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  setFont1(ctx, 32);
  neonText1(ctx, `${Math.round(clamped)}%`, cx, cy - 2, color, 14);
}

function drawDynamic1(ctx, k, L, particles) {
  const phase = (k / FRAMES_1) * Math.PI * 2;
  const loop = k / FRAMES_1;
  const p = easeOut1(Math.min(k / INTRO_1, 1));

  particles.forEach((pt) => {
    const y = (((pt.y0 - pt.c * H_1 * loop) % H_1) + H_1) % H_1;
    const x = pt.x + Math.sin(phase * pt.c + pt.ph) * pt.amp;
    const a = pt.a * (0.55 + 0.45 * Math.sin(phase * pt.c * 2 + pt.ph));
    ctx.fillStyle = rgba1(pt.color, Math.max(a, 0.05));
    ctx.beginPath();
    ctx.arc(x, y, pt.r, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.save();
  roundRectPath1(ctx, 14, 14, W_1 - 28, H_1 - 28, 30);
  ctx.strokeStyle = rgba1(C_1.cyan, 0.35 + 0.35 * Math.sin(phase));
  ctx.lineWidth = 4;
  ctx.shadowColor = C_1.cyan;
  ctx.shadowBlur = 20 + 14 * (0.5 + 0.5 * Math.sin(phase));
  ctx.stroke();
  ctx.restore();

  const pl = L.pill;
  const dotX = pl.x + 28;
  const dotY = pl.y + pl.h / 2;
  const ringFrac = (loop * 2) % 1;
  ctx.save();
  ctx.beginPath();
  ctx.arc(dotX, dotY, 7 + 12 * ringFrac, 0, Math.PI * 2);
  ctx.strokeStyle = rgba1(C_1.green, 0.8 * (1 - ringFrac));
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(dotX, dotY, 7 + Math.sin(phase * 2) * 1.2, 0, Math.PI * 2);
  ctx.fillStyle = C_1.green;
  ctx.shadowColor = C_1.green;
  ctx.shadowBlur = 14 + 8 * Math.sin(phase * 2);
  ctx.fill();
  ctx.restore();

  L.boxes.forEach((b, i) => {
    const bx = L.px + 18 + i * (L.bW + L.bGap);
    const by = 226;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    setFont1(ctx, 62);
    const val = String(Math.round(Number(b.n) * p)).padStart(2, "0");
    neonText1(ctx, val, bx + L.bW / 2, by + 50, b.c, 26 + 6 * Math.sin(phase + i));
  });

  const x1 = L.px;
  const x2 = L.px + L.midW + L.midGap;
  const x3 = L.px + (L.midW + L.midGap) * 2;
  const midY = L.midY;

  drawGaugeDynamic1(ctx, x1 + 92, midY + 134, 56, L.ramPct * p, levelColor1(L.ramPct), phase);
  drawGaugeDynamic1(ctx, x2 + 92, midY + 134, 56, L.loadPct * p, levelColor1(L.loadPct), -phase);

  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  setFont1(ctx, 64);
  neonText1(ctx, `${Math.round(L.lat * p)}`, x3 + L.midW / 2 + 28, midY + 112, L.latColor, 26);

  const barX = x3 + 28;
  const barW = L.midW - 56;
  const barPct = Math.min(L.lat / 500, 1) * p;
  ctx.save();
  roundRectPath1(ctx, barX, midY + 156, Math.max(barW * barPct, 12), 12, 6);
  ctx.shadowColor = L.latColor;
  ctx.shadowBlur = 16;
  ctx.fillStyle = L.latColor;
  ctx.fill();
  ctx.restore();

  setFont1(ctx, 50);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const band = 70 - 160 + loop * (560 + 320);
  const sg = ctx.createLinearGradient(band - 90, 0, band + 90, 0);
  sg.addColorStop(0, rgba1(C_1.pink, 0));
  sg.addColorStop(0.5, rgba1(C_1.pink, 0.95));
  sg.addColorStop(1, rgba1(C_1.pink, 0));
  ctx.fillStyle = sg;
  ctx.fillText("SYSTEM ANALYTICS", 70, 92);

  const hx = 70 + loop * (W_1 - 140);
  const dg = ctx.createLinearGradient(hx - 90, 0, hx + 90, 0);
  dg.addColorStop(0, "rgba(255,255,255,0)");
  dg.addColorStop(0.5, "rgba(255,255,255,0.95)");
  dg.addColorStop(1, "rgba(255,255,255,0)");
  ctx.save();
  ctx.strokeStyle = dg;
  ctx.lineWidth = 3;
  ctx.shadowColor = C_1.cyan;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(Math.max(hx - 90, 70), 150);
  ctx.lineTo(Math.min(hx + 90, W_1 - 70), 150);
  ctx.stroke();
  ctx.restore();

  const sweepY = 26 + (H_1 - 52) * loop;
  ctx.save();
  roundRectPath1(ctx, 26, 26, W_1 - 52, H_1 - 52, 24);
  ctx.clip();
  const swg = ctx.createLinearGradient(0, sweepY - 90, 0, sweepY + 90);
  swg.addColorStop(0, rgba1(C_1.cyan, 0));
  swg.addColorStop(0.5, rgba1(C_1.cyan, 0.1));
  swg.addColorStop(1, rgba1(C_1.cyan, 0));
  ctx.fillStyle = swg;
  ctx.fillRect(26, sweepY - 90, W_1 - 52, 180);
  ctx.fillStyle = rgba1(C_1.cyan, 0.28);
  ctx.fillRect(26, sweepY - 1, W_1 - 52, 2);
  ctx.restore();
}

function renderFrame1(canvas, staticCanvas, scale, k, L, particles) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(staticCanvas, 0, 0);
  ctx.save();
  ctx.scale(scale, scale);
  drawDynamic1(ctx, k, L, particles);
  ctx.restore();
  return ctx;
}

async function generateUptimeImage1(data) {
  const animated = !!GIFEncoder;
  const scale = animated ? GIF_SCALE_1 : 1;
  const outW = Math.round(W_1 * scale);
  const outH = Math.round(H_1 * scale);

  const L = buildLayout1(data);
  const particles = makeParticles1();

  const staticCanvas = Canvas.createCanvas(outW, outH);
  const sctx = staticCanvas.getContext('2d');
  sctx.scale(scale, scale);
  drawStatic1(sctx, data, L);

  const canvas = Canvas.createCanvas(outW, outH);

  const cacheDir = path.join(__dirname, 'cache');
  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }

  if (!animated) {
    renderFrame1(canvas, staticCanvas, scale, INTRO_1 + 2, L, particles);
    const pngPath = path.join(cacheDir, `uptime_${Date.now()}.png`);
    fs.writeFileSync(pngPath, canvas.toBuffer('image/png'));
    return pngPath;
  }

  const gifPath = path.join(cacheDir, `uptime_${Date.now()}.gif`);
  const encoder = new GIFEncoder(outW, outH);
  const output = fs.createWriteStream(gifPath);
  const finished = new Promise((resolve, reject) => {
    output.on('finish', resolve);
    output.on('error', reject);
  });
  encoder.createReadStream().pipe(output);
  encoder.start();
  encoder.setRepeat(0);
  encoder.setDelay(DELAY_1);
  encoder.setQuality(12);

  for (let k = 0; k < FRAMES_1; k++) {
    const ctx = renderFrame1(canvas, staticCanvas, scale, k, L, particles);
    encoder.addFrame(ctx);
  }
  encoder.finish();
  await finished;

  return gifPath;
}

async function runSource1Uptime({ api, event }) {
  const { threadID, messageID } = event;
  const sendLoading = await api.sendMessage("⏳ Generating animated system analytics...", threadID);

  const uptime = process.uptime();
  const days = Math.floor(uptime / (3600 * 24));
  const hours = Math.floor((uptime % (3600 * 24)) / 3600);
  const mins = Math.floor((uptime % 3600) / 60);
  const secs = Math.floor(uptime % 60);

  const usedRam = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
  const totalRam = (os.totalmem() / 1024 / 1024 / 1024).toFixed(1);
  const freeRam = (os.freemem() / 1024 / 1024 / 1024).toFixed(1);
  const cpuUsage = os.loadavg()[0].toFixed(2);
  const cpuCores = os.cpus().length;
  const cpuModel = os.cpus()[0].model;
  const cpuSpeed = os.cpus()[0].speed;
  const architecture = os.arch();

  const dbStatus = mongoose.connection.readyState === 1 ? "Connected" : "Disconnected";
  const dbStatusColor = mongoose.connection.readyState === 1 ? "#00ff88" : "#ff3366";

  const timeNow = moment.tz("Asia/Dhaka").format("hh:mm:ss A");
  const dateNow = moment.tz("Asia/Dhaka").format("DD/MM/YYYY");
  const timezone = "Asia/Dhaka (GMT+6)";
  const latency = Date.now() - event.timestamp;

  const imagePath = await generateUptimeImage1({
    days, hours, mins, secs,
    usedRam, totalRam, freeRam,
    cpuUsage, cpuCores, cpuModel, cpuSpeed, architecture,
    dbStatus, dbStatusColor,
    timeNow, dateNow, timezone,
    latency,
    nodeVersion: process.version,
    mongooseVersion: mongoose.version,
    platform: os.platform(),
    hostname: os.hostname(),
    osType: os.type(),
    osRelease: os.release()
  });

  if (sendLoading && sendLoading.messageID) {
    await api.unsendMessage(sendLoading.messageID, threadID).catch(() => {});
  }

  return api.sendMessage({
    body: "𝐒𝐘𝐒𝐓𝐄𝐌 𝐀𝐍𝐀𝐋𝐘𝐓𝐈𝐂𝐒",
    attachment: fs.createReadStream(imagePath)
  }, threadID, () => {
    try {
      if (fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
    } catch (err) {
      console.error(err);
    }
  }, messageID);
}

/* ============================================================================
 * SOURCE 2: uptime_2.js (VERBATIM STYLE 1, 2, 3)
 * ========================================================================== */
function drawRoundRect2(ctx, x, y, width, height, radius) {
  if (typeof radius === 'number') {
    radius = { tl: radius, tr: radius, br: radius, bl: radius };
  } else {
    radius = Object.assign({ tl: 0, tr: 0, br: 0, bl: 0 }, radius);
  }
  ctx.beginPath();
  ctx.moveTo(x + radius.tl, y);
  ctx.lineTo(x + width - radius.tr, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius.tr);
  ctx.lineTo(x + width, y + height - radius.br);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius.br, y + height);
  ctx.lineTo(x + radius.bl, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius.bl);
  ctx.lineTo(x, y + radius.tl);
  ctx.quadraticCurveTo(x, y, x + radius.tl, y);
  ctx.closePath();
}

function roundRect2(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function executeStyle1({ api, message, event }) {
  const cacheDir = path.join(__dirname, "cache");
  if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });
  const imgPath = path.join(cacheDir, `halftime_${event.senderID}_${Date.now()}.png`);

  try {
    const uptimeSeconds = process.uptime();
    const days = Math.floor(uptimeSeconds / (3600 * 24));
    const hours = Math.floor((uptimeSeconds % (3600 * 24)) / 3600);
    const minutes = Math.floor((uptimeSeconds % 3600) / 60);
    const seconds = Math.floor(uptimeSeconds % 60);

    const strDays = String(days).padStart(2, '0');
    const strHours = String(hours).padStart(2, '0');
    const strMins = String(minutes).padStart(2, '0');
    const strSecs = String(seconds).padStart(2, '0');

    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const memMB = (usedMem / (1024 * 1024)).toFixed(1);
    const ramPercent = Math.min(Math.round((usedMem / totalMem) * 100), 100);

    const cpus = os.cpus();
    const loadAvg = os.loadavg()[0];
    const cpuPercent = Math.min(Math.round((loadAvg / cpus.length) * 100) || 12, 99);

    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-US', { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateStr = now.toLocaleDateString('en-US', { day: '2-digit', month: 'long', year: 'numeric' }).toUpperCase();
    const dayStr = now.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();

    const width = 1920, height = 1080;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");

    const bgGrad = ctx.createRadialGradient(width / 2, height / 2, 100, width / 2, height / 2, 1200);
    bgGrad.addColorStop(0, "#0e1329"); bgGrad.addColorStop(0.5, "#080a18"); bgGrad.addColorStop(1, "#03040a");
    ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, width, height);

    ctx.save();
    for (let i = 0; i < 80; i++) {
      const px = (Math.sin(i * 99) * 0.5 + 0.5) * width;
      const py = (Math.cos(i * 33) * 0.5 + 0.5) * height;
      const pr = (i % 3) + 1.5;
      ctx.fillStyle = i % 2 === 0 ? "rgba(0, 210, 255, 0.2)" : "rgba(157, 78, 221, 0.2)";
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    ctx.save(); drawRoundRect2(ctx, 30, 30, width - 60, height - 60, 28); ctx.strokeStyle = "rgba(0, 210, 255, 0.35)"; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
    ctx.save(); ctx.fillStyle = "rgba(11, 16, 38, 0.85)"; drawRoundRect2(ctx, 50, 45, width - 100, 115, 20); ctx.fill(); ctx.strokeStyle = "rgba(0, 210, 255, 0.45)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = "bold 42px 'Segoe UI', Arial, sans-serif"; ctx.fillStyle = "#ffffff"; ctx.shadowColor = "#00d2ff"; ctx.shadowBlur = 18; ctx.fillText(`👑 ${AUTHOR_NAME} 👑`, 85, 110);
    ctx.shadowBlur = 0; ctx.font = "bold 20px 'Segoe UI', Arial, sans-serif"; ctx.fillStyle = "#ff9e00"; ctx.fillText("BOT HALF TIME • LIVE SYSTEM STATUS", 85, 142);

    ctx.save(); ctx.fillStyle = "rgba(0, 255, 136, 0.2)"; drawRoundRect2(ctx, width - 520, 75, 130, 45, 22); ctx.fill(); ctx.strokeStyle = "#00ff88"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#00ff88"; ctx.shadowColor = "#00ff88"; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(width - 495, 97, 7, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0; ctx.font = "bold 18px 'Segoe UI', Arial, sans-serif"; ctx.fillStyle = "#00ff88"; ctx.fillText("LIVE", width - 475, 103); ctx.restore();

    ctx.font = "bold 32px 'Segoe UI', Arial, sans-serif"; ctx.fillStyle = "#ffd700"; ctx.shadowColor = "#ffd700"; ctx.shadowBlur = 12; ctx.textAlign = "right"; ctx.fillText(timeStr, width - 85, 102);
    ctx.shadowBlur = 0; ctx.font = "bold 16px 'Segoe UI', Arial, sans-serif"; ctx.fillStyle = "#a5b0e8"; ctx.fillText(`${dateStr}  •  ${dayStr}`, width - 85, 136); ctx.restore();

    const centerX = width / 2, centerY = 530, radius = 260;
    ctx.save();
    ctx.beginPath(); ctx.arc(centerX, centerY, radius + 30, 0, Math.PI * 2); ctx.fillStyle = "rgba(0, 210, 255, 0.04)"; ctx.fill();
    ctx.lineWidth = 22; ctx.strokeStyle = "rgba(255, 255, 255, 0.06)"; ctx.beginPath(); ctx.arc(centerX, centerY, radius, 0, Math.PI * 2); ctx.stroke();
    const ringGrad = ctx.createLinearGradient(centerX - radius, centerY - radius, centerX + radius, centerY + radius);
    ringGrad.addColorStop(0, "#00d2ff"); ringGrad.addColorStop(0.35, "#9d4edd"); ringGrad.addColorStop(0.7, "#ff7b00"); ringGrad.addColorStop(1, "#ffd700");
    ctx.shadowColor = "#00d2ff"; ctx.shadowBlur = 30; ctx.strokeStyle = ringGrad; ctx.lineWidth = 20; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(centerX, centerY, radius, -Math.PI * 0.75, Math.PI * 1.15); ctx.stroke();
    ctx.shadowBlur = 0; ctx.fillStyle = "rgba(8, 11, 26, 0.9)"; ctx.beginPath(); ctx.arc(centerX, centerY, radius - 18, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "rgba(0, 210, 255, 0.4)"; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.textAlign = "center"; ctx.font = "bold 22px 'Segoe UI', Arial, sans-serif"; ctx.fillStyle = "#00d2ff"; ctx.fillText("BOT IS RUNNING", centerX, centerY - 120);
    ctx.font = "bold 40px 'Segoe UI', Arial, sans-serif"; ctx.fillStyle = "#ffd700"; ctx.fillText("HALF TIME UPTIME", centerX, centerY - 68);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.2)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(centerX - 150, centerY - 48); ctx.lineTo(centerX + 150, centerY - 48); ctx.stroke();

    const boxW = 100, boxH = 85, gap = 12, startX = centerX - ((boxW * 4 + gap * 3) / 2), boxY = centerY - 22;
    [{ val: strDays, label: "DAYS", color: "#00d2ff" }, { val: strHours, label: "HOURS", color: "#9d4edd" }, { val: strMins, label: "MINUTES", color: "#ff7b00" }, { val: strSecs, label: "SECONDS", color: "#ffd700" }].forEach((tb, i) => {
      const bx = startX + i * (boxW + gap);
      ctx.save(); ctx.fillStyle = "rgba(18, 24, 48, 0.95)"; drawRoundRect2(ctx, bx, boxY, boxW, boxH, 12); ctx.fill(); ctx.strokeStyle = tb.color; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = "bold 36px 'Segoe UI', Arial, sans-serif"; ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.fillText(tb.val, bx + boxW / 2, boxY + 48);
      ctx.font = "bold 13px 'Segoe UI', Arial, sans-serif"; ctx.fillStyle = tb.color; ctx.fillText(tb.label, bx + boxW / 2, boxY + 71); ctx.restore();
    });
    ctx.restore();

    ctx.save();
    ctx.fillStyle = "rgba(8, 11, 24, 0.9)"; drawRoundRect2(ctx, 50, 980, width - 100, 60, 16); ctx.fill(); ctx.strokeStyle = "rgba(0, 210, 255, 0.3)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.font = "bold 22px 'Segoe UI', Arial, sans-serif"; ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
    ctx.fillText(`👑 ${AUTHOR_NAME} CHAT BOT  ⚡  LIGHTING SYSTEM • LIVE MONITOR (${cpuPercent}% • ${memMB}MB • ${ramPercent}%) 👑`, width / 2, 1018);
    ctx.restore();

    await fs.writeFile(imgPath, canvas.toBuffer("image/png"));
    const replyMsg = await message.reply({ body: "", attachment: fs.createReadStream(imgPath) });
    setTimeout(() => { if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath); }, 5000);
    return replyMsg;
  } catch (err) {
    console.error("Uptcard Command Error:", err);
    return message.reply("❌ Dashboard Card তৈরি করতে ব্যর্থ হয়েছে!");
  }
}

async function executeStyle2({ api, message, event }) {
  const sendMsg = message && typeof message.reply === "function"
    ? (content) => message.reply(content)
    : (content) => api.sendMessage(content, event.threadID, event.messageID);
  const start = Date.now();
  try {
    const uptime = process.uptime();
    const days = Math.floor(uptime / 86400), hours = Math.floor((uptime % 86400) / 3600), minutes = Math.floor((uptime % 3600) / 60), seconds = Math.floor(uptime % 60);
    const memory = process.memoryUsage(), usedRAM = (memory.heapUsed / 1024 / 1024).toFixed(1), totalHeap = (memory.heapTotal / 1024 / 1024).toFixed(1), ping = Date.now() - start;
    const cpuLoad = os.loadavg()[0].toFixed(2), cpuCores = os.cpus().length;
    const totalMemGB = (os.totalmem() / 1024 / 1024 / 1024).toFixed(1), freeMemGB = (os.freemem() / 1024 / 1024 / 1024).toFixed(1), usedMemGB = (totalMemGB - freeMemGB).toFixed(1);
    const memPercent = ((1 - os.freemem() / os.totalmem()) * 100).toFixed(1), heapPercent = ((memory.heapUsed / memory.heapTotal) * 100).toFixed(1);

    const width = 980, height = 640, canvas = createCanvas(width, height), ctx = canvas.getContext("2d");
    const bg = ctx.createLinearGradient(0, 0, width, height); bg.addColorStop(0, "#05050c"); bg.addColorStop(0.5, "#0b0b16"); bg.addColorStop(1, "#070710");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, width, height);

    ctx.save(); ctx.shadowColor = "rgba(139, 92, 246, 0.35)"; ctx.shadowBlur = 30; roundRect2(ctx, 35, 35, 910, 570, 28); ctx.fillStyle = "rgba(12, 12, 24, 0.96)"; ctx.fill(); ctx.restore();
    ctx.strokeStyle = "rgba(167, 139, 250, 0.4)"; ctx.lineWidth = 2.5; roundRect2(ctx, 35, 35, 910, 570, 28); ctx.stroke();

    const headerGrad = ctx.createLinearGradient(55, 55, 925, 55); headerGrad.addColorStop(0, "#7c3aed"); headerGrad.addColorStop(1, "#06b6d4");
    ctx.fillStyle = headerGrad; roundRect2(ctx, 55, 55, 870, 68, 16); ctx.fill();
    ctx.font = "bold 30px Arial"; ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.fillText(`${AUTHOR_NAME}  •  BOT STATUS`, 490, 98);

    ctx.fillStyle = "rgba(24, 24, 46, 0.95)"; roundRect2(ctx, 60, 145, 860, 90, 14); ctx.fill();
    ctx.font = "bold 16px Arial"; ctx.fillStyle = "#c4b5fd"; ctx.fillText("BOT UPTIME", 490, 175);
    ctx.font = "bold 34px Arial"; ctx.fillStyle = "#ffffff"; ctx.fillText(`${days}d   ${hours}h   ${minutes}m   ${seconds}s`, 490, 215);

    [{ title: "PING", value: `${ping} ms`, x: 60, color: "#34d399" }, { title: "PROCESS RAM", value: `${usedRAM} MB`, x: 280, color: "#fbbf24" }, { title: "CPU LOAD", value: cpuLoad, x: 500, color: "#22d3ee" }, { title: "CPU CORES", value: `${cpuCores}`, x: 720, color: "#a78bfa" }].forEach((box) => {
      ctx.fillStyle = "rgba(24, 24, 46, 0.95)"; roundRect2(ctx, box.x, 255, 200, 85, 12); ctx.fill();
      ctx.fillStyle = box.color; ctx.fillRect(box.x, 255, 200, 4);
      ctx.font = "bold 13px Arial"; ctx.fillStyle = "#a5b4fc"; ctx.textAlign = "center"; ctx.fillText(box.title, box.x + 100, 287);
      ctx.font = "bold 22px Arial"; ctx.fillStyle = "#ffffff"; ctx.fillText(box.value, box.x + 100, 317);
    });

    ctx.fillStyle = "rgba(24, 24, 46, 0.95)"; roundRect2(ctx, 60, 360, 860, 100, 12); ctx.fill();
    ctx.font = "bold 14px Arial"; ctx.fillStyle = "#a5b4fc"; ctx.textAlign = "left";
    ctx.fillText(`Process RAM  ${heapPercent}%`, 85, 395); ctx.fillText(`System RAM  ${memPercent}%`, 500, 395);
    ctx.font = "12px Arial"; ctx.fillStyle = "#94a3b8"; ctx.fillText(`${usedRAM} / ${totalHeap} MB`, 85, 445); ctx.fillText(`${usedMemGB} / ${totalMemGB} GB`, 500, 445);

    ctx.textAlign = "right"; ctx.font = "bold 14px Arial"; ctx.fillStyle = "#c4b5fd"; ctx.fillText(AUTHOR_NAME, 890, 530);
    ctx.font = "12px Arial"; ctx.fillStyle = "#7c3aed"; ctx.fillText("Premium Real-time Card", 890, 555);

    const cachePath = path.join(__dirname, "cache"); await fs.ensureDir(cachePath);
    const filePath = path.join(cachePath, `status_${Date.now()}.png`);
    await fs.writeFile(filePath, canvas.toBuffer("image/png"));
    await sendMsg({ body: "BOT STATUS CARD", attachment: fs.createReadStream(filePath) });
    setTimeout(() => fs.unlink(filePath).catch(() => {}), 30000);
  } catch (err) {
    console.log(err);
    return sendMsg("Failed to generate status card.");
  }
}

async function executeStyle3({ api, message, event }) {
  const sendMsg = message && typeof message.reply === "function"
    ? (content, callback) => message.reply(content, callback)
    : (content, callback) => api.sendMessage(content, event.threadID, callback, event.messageID);
  const startTime = Date.now();
  const uptimeSeconds = process.uptime();
  const days = Math.floor(uptimeSeconds / 86400), hours = Math.floor((uptimeSeconds % 86400) / 3600), minutes = Math.floor((uptimeSeconds % 3600) / 60), seconds = Math.floor(uptimeSeconds % 60);
  const totalMem = (os.totalmem() / 1024 / 1024 / 1024).toFixed(2), freeMem = (os.freemem() / 1024 / 1024 / 1024).toFixed(2), usedMem = (totalMem - freeMem).toFixed(2);
  const ramPercent = Math.min(100, Math.round((usedMem / totalMem) * 100));
  const currentTime = moment().tz("Asia/Dhaka").format("DD/MM/YYYY");
  const ping = Date.now() - startTime;

  const width = 1920, height = 1080, canvas = createCanvas(width, height), ctx = canvas.getContext("2d");
  const bgGrad = ctx.createRadialGradient(width / 2, height / 2, 100, width / 2, height / 2, 1100);
  bgGrad.addColorStop(0, "#121722"); bgGrad.addColorStop(0.6, "#080b11"); bgGrad.addColorStop(1, "#020305");
  ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "#00f0ff"; ctx.lineWidth = 8; ctx.strokeRect(60, 60, width - 120, height - 120);
  ctx.fillStyle = "#00f0ff"; ctx.font = "bold 48px Arial, sans-serif"; ctx.fillText(`[${AUTHOR_NAME}]  |  ${currentTime}`, 140, 178);

  [[260, `${days}d`, "DAYS", "#00f0ff"], [410, `${hours}h`, "HOURS", "#ff007f"], [560, `${minutes}m`, "MINUTES", "#ffd700"], [710, `${seconds}s`, "SECONDS", "#00ff66"]].forEach(([y, valText, labelText, color]) => {
    ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.strokeRect(140, y, 420, 120);
    ctx.font = "bold 46px Arial, sans-serif"; ctx.fillStyle = "#ffffff"; ctx.fillText(valText, 170, y + 55);
    ctx.font = "bold 22px Arial, sans-serif"; ctx.fillStyle = color; ctx.fillText(labelText, 170, y + 90);
  });

  const avatarUrl = `https://graph.facebook.com/${event.senderID}/picture?height=1000&width=1000&access_token=6628568379%7Cc1e620fa708a1d5696fb991c1bde5662`;
  try {
    const imgRes = await axios.get(avatarUrl, { responseType: "arraybuffer", timeout: 6000 });
    const userImg = await loadImage(Buffer.from(imgRes.data));
    ctx.drawImage(userImg, 680, 260, 580, 580);
  } catch (e) {}

  ctx.fillStyle = "#ffd700"; ctx.font = "bold 42px Arial, sans-serif"; ctx.textAlign = "center"; ctx.fillText(`Developed by: ${AUTHOR_NAME}`, width / 2, 910);
  ctx.fillStyle = "#00ff66"; ctx.font = "bold 46px Arial, sans-serif"; ctx.fillText(`SYSTEM STATUS: ACTIVE  •  RAM ${ramPercent}% • PING ${ping}ms`, width / 2, 975);

  const cacheDir = path.join(__dirname, "cache");
  if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });
  const imagePath = path.join(cacheDir, `upt_hd_${Date.now()}.png`);
  fs.writeFileSync(imagePath, canvas.toBuffer("image/png"));

  return sendMsg({ attachment: fs.createReadStream(imagePath) }, () => {
    if (fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
  });
}

/* ============================================================================
 * SOURCE 3: up.js (VERBATIM HUD)
 * ========================================================================== */
const C_3 = {
  bg: '#02060d', grid: '#0a1830', panel: '#050f20', panelAlt: 'rgba(255,255,255,0.03)',
  border: '#1c6fe0', glow: 'rgba(45,150,255,0.6)', cyan: '#38ecff', green: '#39ffb8',
  blue: '#4a90ff', purple: '#c07bff', dim: '#82aee0', white: '#f5faff'
};

function roundRect3(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function drawPanel3(ctx, x, y, w, h, r = 20) {
  ctx.save(); ctx.shadowColor = C_3.glow; ctx.shadowBlur = 18; roundRect3(ctx, x, y, w, h, r);
  ctx.fillStyle = C_3.panel; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = C_3.border; ctx.stroke(); ctx.restore();
}
function spacedText3(ctx, text, x, y, spacing = 2) {
  let cx = x;
  for (const ch of text) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + spacing; }
}
function drawProgressBar3(ctx, x, y, w, h, pct, color) {
  roundRect3(ctx, x, y, w, h, h / 2); ctx.fillStyle = '#0b1b33'; ctx.fill();
  const fillW = Math.max(h, (w * Math.min(pct, 100)) / 100);
  roundRect3(ctx, x, y, fillW, h, h / 2); ctx.fillStyle = color; ctx.fill();
}
function drawGauge3(ctx, cx, cy, radius, pct, color, fontSize = 30) {
  const start = -Math.PI / 2, end = start + (Math.PI * 2 * Math.min(pct, 100)) / 100;
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.strokeStyle = '#0b1b33'; ctx.lineWidth = 26; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, radius, start, end); ctx.strokeStyle = color; ctx.lineWidth = 26; ctx.lineCap = 'round'; ctx.stroke();
  ctx.fillStyle = C_3.white; ctx.font = `bold ${fontSize}px Sans`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(`${pct.toFixed(2)}%`, cx, cy);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}
function drawSparkline3(ctx, x, y, w, h, data, color) {
  if (!data || data.length < 2) return;
  const max = Math.max(...data, 1), step = w / (data.length - 1);
  ctx.beginPath();
  data.forEach((v, i) => { const px = x + i * step, py = y + h - (v / max) * h; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
  ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.stroke();
}
function fmtBytes3(bytes) { return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB'; }
function fmtUptime3(seconds) {
  const d = Math.floor(seconds / 86400), h = Math.floor((seconds % 86400) / 3600), m = Math.floor((seconds % 3600) / 60), sec = Math.floor(seconds % 60);
  return `${d}d ${h}h ${m}m ${sec}s`;
}

async function generateHUD3({ timestamp }) {
  const totalMem = os.totalmem(), freeMem = os.freemem(), usedMem = totalMem - freeMem;
  const ramPct = (usedMem / totalMem) * 100;
  const cpuPct = Math.min(100, (os.loadavg()[0] / os.cpus().length) * 100);
  const ping = Date.now() - timestamp;
  const cpuHistory = Array.from({ length: 30 }, () => Math.max(3, cpuPct + (Math.random() * 16 - 8)));
  let storage = [], processes = [];
  if (si) {
    const [fsSize, procs] = await Promise.all([si.fsSize().catch(() => []), si.processes().catch(() => null)]);
    storage = fsSize.slice(0, 3).map((d) => ({ name: d.mount, used: d.used, size: d.size, pct: d.use }));
    if (procs && procs.list) processes = procs.list.sort((a, b) => b.cpu - a.cpu).slice(0, 5).map((p) => ({ name: p.name, cpu: p.cpu.toFixed(2) + '%', mem: (p.memRss / 1024).toFixed(1) + ' MB' }));
  }
  const rawStats = readCommandStats();
  const topCommands = Object.entries(rawStats).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, count]) => ({ name, count }));
  const maxCount = topCommands.length ? topCommands[0].count : 1;

  const W = 3400, H = 2000, canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#03080f'; ctx.fillRect(0, 0, W, H);
  drawPanel3(ctx, 30, 30, W - 60, H - 60, 34);
  ctx.fillStyle = C_3.cyan; ctx.font = 'bold 78px Sans'; spacedText3(ctx, '● SYSTEM OVERVIEW', 110, 150, 2);

  drawPanel3(ctx, 110, 230, 1900, 1050);
  [['BOT UPTIME', fmtUptime3(process.uptime())], ['PING', `${ping} ms`], ['RAM', `${fmtBytes3(usedMem)} / ${fmtBytes3(totalMem)}`], ['CPU LOAD', `${cpuPct.toFixed(2)}%`], ['PLATFORM', `${os.platform()} (${os.arch()})`], ['NODE.JS', process.version], ['HOSTNAME', os.hostname()]]
    .forEach(([label, value], i) => {
      const ry = 350 + i * 140;
      ctx.fillStyle = C_3.green; ctx.font = 'bold 40px monospace'; ctx.fillText(label, 210, ry);
      ctx.fillStyle = C_3.white; ctx.font = '40px monospace'; ctx.fillText(':  ' + value, 690, ry);
      if (label === 'RAM') drawProgressBar3(ctx, 690, ry + 30, 950, 30, ramPct, C_3.cyan);
      if (label === 'CPU LOAD') drawSparkline3(ctx, 690, ry - 45, 750, 65, cpuHistory, C_3.green);
    });

  drawPanel3(ctx, 2060, 230, 1230, 500);
  ctx.fillStyle = C_3.cyan; ctx.font = 'bold 36px Sans'; ctx.fillText('● CPU USAGE', 2105, 290);
  drawGauge3(ctx, 2290, 490, 145, cpuPct, C_3.blue, 50);

  drawPanel3(ctx, 2060, 780, 1230, 500);
  ctx.fillStyle = C_3.cyan; ctx.font = 'bold 36px Sans'; ctx.fillText('● RAM USAGE', 2105, 840);
  drawGauge3(ctx, 2290, 1040, 145, ramPct, C_3.green, 50);

  drawPanel3(ctx, 110, 1330, 1026, 500);
  (storage.length ? storage : [{ name: '/', used: 0, size: 1, pct: 0 }]).forEach((d, i) => {
    const sy = 1480 + i * 115; ctx.fillStyle = C_3.white; ctx.font = 'bold 30px monospace'; ctx.fillText(d.name, 155, sy); drawProgressBar3(ctx, 410, sy - 26, 380, 22, d.pct, C_3.blue);
  });

  drawPanel3(ctx, 1186, 1330, 1026, 500);
  (topCommands.length ? topCommands : [{ name: 'N/A', count: 0 }]).forEach((c, i) => {
    const cy = 1485 + i * 82; ctx.fillStyle = C_3.white; ctx.font = 'bold 30px monospace'; ctx.fillText(`${i + 1}. ${c.name}`, 1231, cy); drawProgressBar3(ctx, 1231, cy + 18, 860, 18, (c.count / maxCount) * 100, C_3.green);
  });

  drawPanel3(ctx, 2262, 1330, 1026, 500);
  (processes.length ? processes : [{ name: 'node', cpu: '—', mem: '—' }]).forEach((p, i) => {
    const py = 1475 + i * 72; ctx.fillStyle = C_3.white; ctx.font = 'bold 30px monospace'; ctx.fillText(`${p.name}  ${p.cpu}  ${p.mem}`, 2307, py);
  });

  return canvas.toBuffer('image/png');
}

async function runSource3HUD({ api, event }) {
  const { threadID, messageID, timestamp } = event;
  const uptime = process.uptime();
  const uptimeStr = `${Math.floor(uptime / 86400)}d ${Math.floor((uptime % 86400) / 3600)}h ${Math.floor((uptime % 3600) / 60)}m ${Math.floor(uptime % 60)}s`;
  const ping = Date.now() - timestamp;
  const totalMem = os.totalmem(), usedMem = totalMem - os.freemem();

  const bodyMsg =
`✧━━━━━━━━━━━━━━━━━━━━✧
    𝗦𝗬𝗦𝗧𝗘𝗠 𝗢𝗩𝗘𝗥𝗩𝗜𝗘𝗪
✧━━━━━━━━━━━━━━━━━━━━✧
⏱ Uptime   : ${uptimeStr}
🏓 Ping    : ${ping} ms
📦 Node    : ${process.version}
🖥 Platform: ${os.platform()} (${os.arch()})
💾 Memory  : ${(usedMem / 1024 / 1024 / 1024).toFixed(2)} GB / ${(totalMem / 1024 / 1024 / 1024).toFixed(2)} GB
✧━━━━━━━━━━━━━━━━━━━━✧
⚡ Powered by ${AUTHOR_NAME}`;

  const cachePath = path.join(__dirname, 'cache', `up_hud_${Date.now()}.png`);
  fs.ensureDirSync(path.join(__dirname, 'cache'));
  const buffer = await generateHUD3({ timestamp });
  fs.writeFileSync(cachePath, buffer);

  return api.sendMessage(
    { body: bodyMsg, attachment: fs.createReadStream(cachePath) },
    threadID,
    () => fs.unlink(cachePath).catch(() => {}),
    messageID
  );
}

/* ============================================================================
 * EXPORTED UNIFIED COMMAND
 * ========================================================================== */
module.exports = {
  config: {
    name: "uptime",
    aliases: ["up", "upall"],
    version: "14.0",
    author: AUTHOR_NAME,
    role: 0,
    description: "Unified Random Multi-Source Uptime (3 files preserved)",
    category: "system",
    guide: "{pn}",
    countDown: 5
  },

  onChat: async function ({ event }) {
    const body = (event.body || '').trim();
    if (!body) return;
    const match = body.match(/^[^a-zA-Z0-9]*([a-zA-Z0-9_]+)/);
    if (!match) return;
    const cmd = match[1].toLowerCase();
    const data = readCommandStats();
    data[cmd] = (data[cmd] || 0) + 1;
    writeCommandStats(data);
  },

  onStart: async function (context) {
    const flow = pickRandomFlow(context.event && context.event.senderID);
    if (flow === "uptime_animated") return await runSource1Uptime(context);
    if (flow === "uptime2_style1") return await executeStyle1(context);
    if (flow === "uptime2_style2") return await executeStyle2(context);
    if (flow === "uptime2_style3") return await executeStyle3(context);
    return await runSource3HUD(context);
  }
};
