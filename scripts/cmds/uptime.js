const os = require('os');
const { createCanvas } = require('canvas');
const fs = require('fs-extra');
const path = require('path');

const LOCKED_AUTHOR = '𝆠፝𝐒𝐈𝐘𝐀𝐌-𝐇𝐀𝐒𝐀𝐍';

let si = null;
try {
  si = require('systeminformation');
} catch (e) {
  si = null;
}

const C = {
  bg: '#02060d',
  grid: '#0a1830',
  panel: '#050f20',
  panelAlt: 'rgba(255,255,255,0.04)',
  border: '#1c6fe0',
  glow: 'rgba(45,150,255,0.6)',
  cyan: '#4ef2ff',
  green: '#4dffbe',
  blue: '#5ca0ff',
  purple: '#cf94ff',
  dim: '#a9cbf2',
  white: '#ffffff',
  outline: 'rgba(1, 4, 10, 0.96)',
};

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

function safeUnlink(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (e) {}
}

async function sendBotMessage({ api, message, event }, payload) {
  const { threadID, messageID } = event || {};

  if (message && typeof message.reply === 'function') {
    return await message.reply(payload);
  }

  return await new Promise((resolve, reject) => {
    api.sendMessage(
      payload,
      threadID,
      (err, info) => (err ? reject(err) : resolve(info)),
      messageID
    );
  });
}

function hudText(ctx, text, x, y, {
  font = 'bold 36px Sans',
  fill = C.white,
  stroke = C.outline,
  lineWidth = 8,
  align = 'left',
  baseline = 'alphabetic',
  spacing = 0,
} = {}) {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  if (!spacing) {
    if (lineWidth > 0 && stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.strokeText(text, x, y);
    }
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
    ctx.restore();
    return;
  }

  let cx = x;
  for (const ch of text) {
    if (lineWidth > 0 && stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.strokeText(ch, cx, y);
    }
    ctx.fillStyle = fill;
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
  ctx.restore();
}

module.exports = {
  config: {
    name: "update",
    version: "5.2",
    author: LOCKED_AUTHOR,
    countDown: 5,
    role: 0,
    description: "See bot uptime and most used commands in a large neon System Overview HUD",
    category: "system"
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
    const { api, event } = context;
    const { threadID, timestamp } = event;
    const refTime = typeof timestamp === 'number' ? timestamp : Date.now();

    const uptime = process.uptime();
    const days = Math.floor(uptime / 86400);
    const hours = Math.floor((uptime % 86400) / 3600);
    const minutes = Math.floor((uptime % 3600) / 60);
    const secs = Math.floor(uptime % 60);
    const uptimeStr = `${days}d ${hours}h ${minutes}m ${secs}s`;

    const ping = Math.max(0, Date.now() - refTime);
    const nodeVer = process.version;
    const platform = `${os.platform()} (${os.arch()})`;
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const usedMemStr = (usedMem / 1024 / 1024 / 1024).toFixed(2) + ' GB';
    const totalMemStr = (totalMem / 1024 / 1024 / 1024).toFixed(2) + ' GB';

    const bodyMsg =
`✧━━━━━━━━━━━━━━━━━━━━✧
    𝗦𝗬𝗦𝗧𝗘𝗠 𝗢𝗩𝗘𝗥𝗩𝗜𝗘𝗪
✧━━━━━━━━━━━━━━━━━━━━✧
⏱ Uptime   : ${uptimeStr}
🏓 Ping    : ${ping} ms
📦 Node    : ${nodeVer}
🖥 Platform: ${platform}
💾 Memory  : ${usedMemStr} / ${totalMemStr}
✧━━━━━━━━━━━━━━━━━━━━✧
⚡ Powered by SIYAM-HASAN`;

    const cachePath = path.join(__dirname, 'cache', `up_hud_${Date.now()}.png`);

    try {
      fs.ensureDirSync(path.dirname(cachePath));

      const buffer = await generateHUD({ timestamp: refTime });
      fs.writeFileSync(cachePath, buffer);

      const sent = await sendBotMessage(context, {
        body: bodyMsg,
        attachment: fs.createReadStream(cachePath)
      });

      setTimeout(() => safeUnlink(cachePath), 5000);
      return sent;
    } catch (e) {
      safeUnlink(cachePath);
      try {
        return await sendBotMessage(context, `Error: ${e.message}`);
      } catch (_) {
        api.sendMessage(`Error: ${e.message}`, threadID);
      }
    }
  }
};

async function generateHUD({ timestamp }) {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  const ramPct = (usedMem / totalMem) * 100;
  const cpuPct = Math.min(100, (os.loadavg()[0] / os.cpus().length) * 100);
  const ping = Math.max(0, Date.now() - timestamp);

  const cpuHistory = [];
  for (let i = 0; i < 30; i++) cpuHistory.push(Math.max(3, cpuPct + (Math.random() * 16 - 8)));

  let storage = [];
  let processes = [];

  if (si) {
    const [fsSize, procs] = await Promise.all([
      si.fsSize().catch(() => []),
      si.processes().catch(() => null),
    ]);
    storage = fsSize.slice(0, 3).map(d => ({ name: d.mount, used: d.used, size: d.size, pct: d.use }));
    if (procs && procs.list) {
      processes = procs.list.sort((a, b) => b.cpu - a.cpu).slice(0, 5)
        .map(p => ({ name: p.name, cpu: p.cpu.toFixed(2) + '%', mem: (p.memRss / 1024).toFixed(1) + ' MB' }));
    }
  }

  const rawStats = readCommandStats();
  const topCommands = Object.entries(rawStats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));
  const maxCount = topCommands.length ? topCommands[0].count : 1;

  const s = {
    botUptime: fmtUptime(process.uptime()),
    ping: `${ping} ms`,
    ramUsed: fmtBytes(usedMem),
    ramTotal: fmtBytes(totalMem),
    ramPct,
    cpuPct,
    cpuHistory,
    platform: `${os.platform()} (${os.arch()})`,
    nodeVersion: process.version,
    hostname: os.hostname(),
    storage,
    processes,
    topCommands,
    maxCount,
  };

  const W = 3400, H = 2000;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  const bgGrad = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, W * 0.75);
  bgGrad.addColorStop(0, '#071228');
  bgGrad.addColorStop(0.55, '#03080f');
  bgGrad.addColorStop(1, '#000103');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = C.grid;
  ctx.lineWidth = 1;
  for (let gx = 0; gx < W; gx += 60) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
  for (let gy = 0; gy < H; gy += 60) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

  drawPanel(ctx, 30, 30, W - 60, H - 60, 34);

  hudText(ctx, '● SYSTEM OVERVIEW', 110, 152, {
    font: 'bold 88px Sans',
    fill: C.cyan,
    lineWidth: 12,
    spacing: 2,
  });

  hudText(ctx, 'REAL-TIME MONITORING', 1275, 142, {
    font: 'bold 40px Sans',
    fill: C.white,
    lineWidth: 8,
    spacing: 4,
  });

  const now = new Date();
  hudText(ctx, now.toLocaleTimeString('en-GB'), W - 110, 144, {
    font: 'bold 56px Sans',
    fill: C.white,
    align: 'right',
    lineWidth: 9,
  });
  hudText(ctx, now.toDateString(), W - 110, 90, {
    font: 'bold 38px Sans',
    fill: C.dim,
    align: 'right',
    lineWidth: 7,
  });

  const leftX = 110, leftY = 230, leftW = 1900, leftH = 1050;
  drawPanel(ctx, leftX, leftY, leftW, leftH);

  const rows = [
    ['BOT UPTIME', s.botUptime],
    ['PING', s.ping],
    ['RAM', `${s.ramUsed} / ${s.ramTotal}`],
    ['CPU LOAD', `${s.cpuPct.toFixed(2)}%`],
    ['PLATFORM', s.platform],
    ['NODE.JS', s.nodeVersion],
    ['HOSTNAME', s.hostname],
  ];

  let ry = leftY + 120;
  const rowH = 140;
  rows.forEach(([label, value], i) => {
    if (i % 2 === 0) {
      ctx.fillStyle = C.panelAlt;
      ctx.fillRect(leftX + 30, ry - 70, leftW - 60, rowH - 16);
    }

    ctx.fillStyle = C.green;
    ctx.beginPath();
    ctx.arc(leftX + 68, ry - 12, 10, 0, Math.PI * 2);
    ctx.fill();

    hudText(ctx, label, leftX + 100, ry, {
      font: 'bold 48px monospace',
      fill: C.green,
      lineWidth: 9,
    });

    hudText(ctx, ':  ' + value, leftX + 580, ry, {
      font: 'bold 46px monospace',
      fill: C.white,
      lineWidth: 9,
    });

    if (label === 'RAM') {
      drawProgressBar(ctx, leftX + 580, ry + 28, 950, 32, s.ramPct, C.cyan);
      hudText(ctx, s.ramPct.toFixed(0) + '%', leftX + 1560, ry + 56, {
        font: 'bold 40px monospace',
        fill: C.white,
        lineWidth: 8,
      });
    }
    if (label === 'CPU LOAD') {
      drawSparkline(ctx, leftX + 580, ry - 45, 750, 65, s.cpuHistory, C.green);
    }

    if (i < rows.length - 1) {
      ctx.strokeStyle = '#123057';
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(leftX + 80, ry + 42);
      ctx.lineTo(leftX + leftW - 80, ry + 42);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ry += rowH;
  });

  const rightX = 2060, rightW = 1230;

  drawPanel(ctx, rightX, leftY, rightW, 500);
  hudText(ctx, '● CPU USAGE', rightX + 45, leftY + 64, {
    font: 'bold 44px Sans',
    fill: C.cyan,
    lineWidth: 8,
  });
  drawGauge(ctx, rightX + 230, leftY + 265, 145, s.cpuPct, C.blue, 56);
  drawSparkline(ctx, rightX + 420, leftY + 95, 760, 270, s.cpuHistory, C.blue);

  const ramY = leftY + 500 + 50;
  drawPanel(ctx, rightX, ramY, rightW, 500);
  hudText(ctx, '● RAM USAGE', rightX + 45, ramY + 64, {
    font: 'bold 44px Sans',
    fill: C.cyan,
    lineWidth: 8,
  });
  drawGauge(ctx, rightX + 230, ramY + 265, 145, s.ramPct, C.green, 56);
  hudText(ctx, `USED  ${s.ramUsed}`, rightX + 470, ramY + 200, {
    font: 'bold 42px monospace',
    fill: C.green,
    lineWidth: 8,
  });
  hudText(ctx, `TOTAL ${s.ramTotal}`, rightX + 470, ramY + 255, {
    font: 'bold 42px monospace',
    fill: C.white,
    lineWidth: 8,
  });
  drawProgressBar(ctx, rightX + 470, ramY + 288, 700, 32, s.ramPct, C.green);

  const botY = leftY + leftH + 50, botH = 500, colW = 1026, gap = 50;
  const col1 = 110, col2 = col1 + colW + gap, col3 = col2 + colW + gap;

  drawPanel(ctx, col1, botY, colW, botH);
  hudText(ctx, '☰  STORAGE', col1 + 45, botY + 68, {
    font: 'bold 42px Sans',
    fill: C.cyan,
    lineWidth: 8,
  });

  let sy = botY + 152;
  const storageData = s.storage.length ? s.storage : [{ name: '/', used: 0, size: 1, pct: 0 }];
  storageData.forEach(d => {
    hudText(ctx, d.name, col1 + 45, sy, {
      font: 'bold 36px monospace',
      fill: C.white,
      lineWidth: 7,
    });
    drawProgressBar(ctx, col1 + 300, sy - 28, 380, 24, d.pct, C.blue);
    hudText(ctx, `${d.pct.toFixed(0)}%`, col1 + 720, sy, {
      font: 'bold 34px monospace',
      fill: C.cyan,
      lineWidth: 7,
    });
    hudText(ctx, `${fmtBytes(d.used)} / ${fmtBytes(d.size)}`, col1 + 300, sy + 36, {
      font: 'bold 28px monospace',
      fill: C.white,
      lineWidth: 6,
    });
    sy += 115;
  });

  drawPanel(ctx, col2, botY, colW, botH);
  hudText(ctx, '★  TOP COMMANDS', col2 + 45, botY + 68, {
    font: 'bold 42px Sans',
    fill: C.cyan,
    lineWidth: 8,
  });

  let cy = botY + 155;
  const cmdData = s.topCommands.length ? s.topCommands : [{ name: 'N/A', count: 0 }];
  const cmdColors = [C.green, C.cyan, C.blue, C.purple, C.white];
  cmdData.forEach((c, i) => {
    const color = cmdColors[i % cmdColors.length];
    hudText(ctx, `${i + 1}.`, col2 + 45, cy, { font: 'bold 36px monospace', fill: color, lineWidth: 7 });
    hudText(ctx, c.name, col2 + 100, cy, { font: 'bold 36px monospace', fill: C.white, lineWidth: 7 });
    drawProgressBar(ctx, col2 + 45, cy + 18, colW - 200, 20, (c.count / s.maxCount) * 100, color);
    hudText(ctx, `${c.count}x`, col2 + colW - 45, cy, {
      font: 'bold 32px monospace',
      fill: C.white,
      align: 'right',
      lineWidth: 7,
    });
    cy += 82;
  });

  drawPanel(ctx, col3, botY, colW, botH);
  hudText(ctx, '☰  TOP PROCESSES', col3 + 45, botY + 68, {
    font: 'bold 42px Sans',
    fill: C.cyan,
    lineWidth: 8,
  });
  hudText(ctx, 'CPU', col3 + 680, botY + 68, { font: 'bold 30px monospace', fill: C.white, lineWidth: 6 });
  hudText(ctx, 'MEM', col3 + 830, botY + 68, { font: 'bold 30px monospace', fill: C.white, lineWidth: 6 });

  const procData = s.processes.length ? s.processes : [{ name: 'node', cpu: '—', mem: '—' }];
  let py = botY + 148;
  const dots = [C.green, C.green, C.blue, C.purple, C.purple];
  procData.forEach((p, i) => {
    if (i % 2 === 0) {
      ctx.fillStyle = C.panelAlt;
      ctx.fillRect(col3 + 30, py - 40, colW - 60, 60);
    }
    ctx.fillStyle = dots[i % dots.length];
    ctx.beginPath();
    ctx.arc(col3 + 68, py - 10, 10, 0, Math.PI * 2);
    ctx.fill();
    hudText(ctx, p.name, col3 + 100, py, { font: 'bold 36px monospace', fill: C.white, lineWidth: 7 });
    hudText(ctx, p.cpu, col3 + 670, py, { font: 'bold 33px monospace', fill: C.cyan, lineWidth: 7 });
    hudText(ctx, p.mem, col3 + 810, py, { font: 'bold 33px monospace', fill: C.white, lineWidth: 7 });
    py += 72;
  });

  const footY = H - 160, footW = W - 220;
  drawPanel(ctx, 110, footY, footW, 110);
  ctx.fillStyle = C.green;
  ctx.beginPath();
  ctx.arc(170, footY + 55, 12, 0, Math.PI * 2);
  ctx.fill();

  hudText(ctx, 'STATUS:', 200, footY + 68, { font: 'bold 36px monospace', fill: C.dim, lineWidth: 7 });
  hudText(ctx, 'ONLINE', 385, footY + 68, { font: 'bold 36px monospace', fill: C.white, lineWidth: 7 });

  hudText(ctx, 'LOAD AVG:', 680, footY + 68, { font: 'bold 36px monospace', fill: C.dim, lineWidth: 7 });
  hudText(ctx, os.loadavg().map(n => n.toFixed(2)).join(', '), 950, footY + 68, {
    font: 'bold 36px monospace',
    fill: C.white,
    lineWidth: 7,
  });

  hudText(ctx, 'COMMANDS TRACKED:', 1630, footY + 68, { font: 'bold 36px monospace', fill: C.dim, lineWidth: 7 });
  hudText(ctx, String(Object.keys(rawStats).length), 2035, footY + 68, {
    font: 'bold 36px monospace',
    fill: C.white,
    lineWidth: 7,
  });

  hudText(ctx, '🔒 SECURE', W - 160, footY + 68, {
    font: 'bold 36px monospace',
    fill: C.green,
    align: 'right',
    lineWidth: 7,
  });

  return canvas.toBuffer('image/png');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPanel(ctx, x, y, w, h, r = 20) {
  ctx.save();
  ctx.shadowColor = C.glow;
  ctx.shadowBlur = 18;
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = C.panel;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = C.border;
  ctx.stroke();
  ctx.restore();
}

function drawProgressBar(ctx, x, y, w, h, pct, color) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = '#0b1b33';
  ctx.fill();
  const fillW = Math.max(h, (w * Math.min(pct, 100)) / 100);
  roundRect(ctx, x, y, fillW, h, h / 2);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawGauge(ctx, cx, cy, radius, pct, color, fontSize = 36) {
  const start = -Math.PI / 2;
  const end = start + (Math.PI * 2 * Math.min(pct, 100)) / 100;

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#0b1b33';
  ctx.lineWidth = 26;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, start, end);
  ctx.strokeStyle = color;
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = 20;
  ctx.stroke();
  ctx.shadowBlur = 0;

  hudText(ctx, `${pct.toFixed(2)}%`, cx, cy, {
    font: `bold ${fontSize}px Sans`,
    fill: C.white,
    align: 'center',
    baseline: 'middle',
    lineWidth: 9,
  });
}

function drawSparkline(ctx, x, y, w, h, data, color) {
  if (!data || data.length < 2) return;
  const max = Math.max(...data, 1);
  const step = w / (data.length - 1);

  ctx.beginPath();
  data.forEach((v, i) => {
    const px = x + i * step;
    const py = y + h - (v / max) * h;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, color + '55');
  grad.addColorStop(1, color + '00');
  ctx.fillStyle = grad;
  ctx.fill();
}

function fmtBytes(bytes) {
  return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB';
}

function fmtUptime(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const sec = Math.floor(seconds % 60);
  return `${d}d ${h}h ${m}m ${sec}s`;
}
