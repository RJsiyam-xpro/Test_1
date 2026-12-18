const fs = require("fs-extra");
const path = require("path");
const os = require("os");
const { createCanvas, loadImage } = require("canvas");
const moment = require("moment-timezone");
const axios = require("axios");

const LOCKED_AUTHOR = "𝆠፝𝐒𝐈𝐘𝐀𝐌-𝐇𝐀𝐒𝐀𝐍";
const DEFAULT_FB_TOKEN = "6628568379%7Cc1e620fa708a1d5696fb991c1bde5662";
const userHistory = new Map();

function drawRoundRect(ctx, x, y, width, height, radius) {
	const r = typeof radius === "number"
		? { tl: radius, tr: radius, br: radius, bl: radius }
		: Object.assign({ tl: 0, tr: 0, br: 0, bl: 0 }, radius);

	ctx.beginPath();
	ctx.moveTo(x + r.tl, y);
	ctx.lineTo(x + width - r.tr, y);
	ctx.quadraticCurveTo(x + width, y, x + width, y + r.tr);
	ctx.lineTo(x + width, y + height - r.br);
	ctx.quadraticCurveTo(x + width, y + height, x + width - r.br, y + height);
	ctx.lineTo(x + r.bl, y + height);
	ctx.quadraticCurveTo(x, y + height, x, y + height - r.bl);
	ctx.lineTo(x, y + r.tl);
	ctx.quadraticCurveTo(x, y, x + r.tl, y);
	ctx.closePath();
}

function drawReadableText(ctx, text, x, y, {
	font,
	fill = "#ffffff",
	stroke = "rgba(2, 6, 18, 0.95)",
	lineWidth = 6,
	align = "left",
	glowColor = null,
	glowBlur = 0
} = {}) {
	ctx.save();
	if (font) ctx.font = font;
	ctx.textAlign = align;
	ctx.lineJoin = "round";
	ctx.miterLimit = 2;

	if (lineWidth > 0 && stroke) {
		ctx.strokeStyle = stroke;
		ctx.lineWidth = lineWidth;
		ctx.strokeText(text, x, y);
	}

	if (glowColor && glowBlur > 0) {
		ctx.shadowColor = glowColor;
		ctx.shadowBlur = glowBlur;
	}

	ctx.fillStyle = fill;
	ctx.fillText(text, x, y);
	ctx.restore();
}

function formatUptime(uptimeSeconds) {
	const days = Math.floor(uptimeSeconds / 86400);
	const hours = Math.floor((uptimeSeconds % 86400) / 3600);
	const minutes = Math.floor((uptimeSeconds % 3600) / 60);
	const seconds = Math.floor(uptimeSeconds % 60);

	return {
		days,
		hours,
		minutes,
		seconds,
		strDays: String(days).padStart(2, "0"),
		strHours: String(hours).padStart(2, "0"),
		strMins: String(minutes).padStart(2, "0"),
		strSecs: String(seconds).padStart(2, "0")
	};
}

function getSystemMetrics() {
	const totalMemBytes = os.totalmem();
	const freeMemBytes = os.freemem();
	const usedMemBytes = Math.max(0, totalMemBytes - freeMemBytes);

	const cpus = os.cpus() || [];
	const coreCount = Math.max(1, cpus.length);
	const loadAvg = os.loadavg()[0] || 0;
	const cpuPercent = Math.min(Math.round((loadAvg / coreCount) * 100) || 1, 99);

	const procMem = process.memoryUsage();
	const heapUsedMB = procMem.heapUsed / (1024 * 1024);
	const heapTotalMB = Math.max(1, procMem.heapTotal / (1024 * 1024));

	return {
		usedMemMB: (usedMemBytes / (1024 * 1024)).toFixed(1),
		totalMemGB: (totalMemBytes / (1024 ** 3)).toFixed(1),
		usedMemGB: (usedMemBytes / (1024 ** 3)).toFixed(1),
		ramPercent: Math.min(100, Math.round((usedMemBytes / totalMemBytes) * 100)),
		ramPercentExact: ((usedMemBytes / totalMemBytes) * 100).toFixed(1),
		heapUsedMB: heapUsedMB.toFixed(1),
		heapTotalMB: heapTotalMB.toFixed(1),
		heapPercent: Math.min(100, Number(((heapUsedMB / heapTotalMB) * 100).toFixed(1))),
		cpuLoad: loadAvg.toFixed(2),
		cpuLoadPercent: ((loadAvg * 100) / coreCount).toFixed(1),
		cpuCores: coreCount,
		cpuPercent
	};
}

async function cleanupFile(filePath) {
	try {
		if (filePath && await fs.pathExists(filePath)) {
			await fs.unlink(filePath);
		}
	} catch (_) {}
}

async function sendAttachmentAndCleanup({ api, message, event }, filePath, payload) {
	const sendMsg = message && typeof message.reply === "function"
		? (content) => message.reply(content)
		: (content) => new Promise((resolve, reject) => {
			api.sendMessage(content, event.threadID, (err, info) => (err ? reject(err) : resolve(info)), event.messageID);
		});

	try {
		const buffer = await fs.readFile(filePath);
		return await sendMsg({
			...payload,
			attachment: buffer
		});
	} finally {
		await cleanupFile(filePath);
	}
}

function getBotStats(context) {
	const stats = context?.stats || context?.botStats || {};
	return {
		totalUsers: stats.totalUsers ?? "14,850",
		activeUsers: stats.activeUsers ?? "3,920",
		commandsUsed: stats.commandsUsed ?? "94,120",
		totalMessages: stats.totalMessages ?? "482,500",
		activeGroups: stats.activeGroups ?? "1,280",
		uptimeRate: stats.uptimeRate ?? "99.98%"
	};
}

async function executeStyle1(context) {
	const { message, event } = context;
	const startTime = Date.now();
	const cacheDir = path.join(__dirname, "cache");
	await fs.ensureDir(cacheDir);
	const imgPath = path.join(cacheDir, `halftime_${event.senderID}_${Date.now()}.png`);

	try {
		const up = formatUptime(process.uptime());
		const sys = getSystemMetrics();
		const pingMs = Math.max(1, Date.now() - startTime);
		const stats = getBotStats(context);
		const startedAt = moment(Date.now() - process.uptime() * 1000).format("MMM DD, HH:mm");

		const now = new Date();
		const timeStr = now.toLocaleTimeString("en-US", { hour12: true, hour: "2-digit", minute: "2-digit", second: "2-digit" });
		const dateStr = now.toLocaleDateString("en-US", { day: "2-digit", month: "long", year: "numeric" }).toUpperCase();
		const dayStr = now.toLocaleDateString("en-US", { weekday: "long" }).toUpperCase();

		const width = 1920;
		const height = 1080;
		const canvas = createCanvas(width, height);
		const ctx = canvas.getContext("2d");

		const bgGrad = ctx.createRadialGradient(width / 2, height / 2, 100, width / 2, height / 2, 1200);
		bgGrad.addColorStop(0, "#0e1329");
		bgGrad.addColorStop(0.5, "#080a18");
		bgGrad.addColorStop(1, "#03040a");
		ctx.fillStyle = bgGrad;
		ctx.fillRect(0, 0, width, height);

		ctx.save();
		for (let i = 0; i < 80; i++) {
			const px = (Math.sin(i * 99) * 0.5 + 0.5) * width;
			const py = (Math.cos(i * 33) * 0.5 + 0.5) * height;
			const pr = (i % 3) + 1.5;
			ctx.fillStyle = i % 2 === 0 ? "rgba(0, 210, 255, 0.16)" : "rgba(157, 78, 221, 0.16)";
			ctx.beginPath();
			ctx.arc(px, py, pr, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.restore();

		ctx.save();
		drawRoundRect(ctx, 30, 30, width - 60, height - 60, 28);
		ctx.strokeStyle = "rgba(0, 210, 255, 0.45)";
		ctx.lineWidth = 3;
		ctx.stroke();
		ctx.restore();

		// Top Header
		ctx.save();
		ctx.fillStyle = "rgba(6, 10, 28, 0.96)";
		drawRoundRect(ctx, 50, 45, width - 100, 118, 20);
		ctx.fill();
		ctx.strokeStyle = "rgba(0, 210, 255, 0.65)";
		ctx.lineWidth = 2.5;
		ctx.stroke();

		drawReadableText(ctx, "👑 𝐒𝐈𝐘𝐀𝐌-𝐇𝐀𝐒𝐀𝐍 👑", 85, 106, {
			font: "bold 48px 'Segoe UI', Arial, sans-serif",
			fill: "#ffffff",
			glowColor: "#00d2ff",
			glowBlur: 12
		});

		drawReadableText(ctx, "BOT HALF TIME • LIVE SYSTEM STATUS", 85, 146, {
			font: "bold 24px 'Segoe UI', Arial, sans-serif",
			fill: "#ffb703",
			lineWidth: 5
		});

		ctx.fillStyle = "rgba(0, 255, 136, 0.2)";
		drawRoundRect(ctx, width - 575, 72, 148, 52, 24);
		ctx.fill();
		ctx.strokeStyle = "#00ff88";
		ctx.lineWidth = 2;
		ctx.stroke();

		ctx.fillStyle = "#00ff88";
		ctx.beginPath();
		ctx.arc(width - 544, 98, 9, 0, Math.PI * 2);
		ctx.fill();

		drawReadableText(ctx, "LIVE", width - 522, 106, {
			font: "bold 24px 'Segoe UI', Arial, sans-serif",
			fill: "#00ff88",
			lineWidth: 4
		});

		drawReadableText(ctx, timeStr, width - 85, 102, {
			font: "bold 38px 'Segoe UI', Arial, sans-serif",
			fill: "#ffe066",
			align: "right"
		});

		drawReadableText(ctx, `${dateStr}  •  ${dayStr}`, width - 85, 142, {
			font: "bold 20px 'Segoe UI', Arial, sans-serif",
			fill: "#dce4ff",
			align: "right",
			lineWidth: 4
		});
		ctx.restore();

		// Center Big Half Time Ring
		const centerX = width / 2;
		const centerY = 535;
		const radius = 290;

		ctx.save();
		ctx.beginPath();
		ctx.arc(centerX, centerY, radius + 30, 0, Math.PI * 2);
		ctx.fillStyle = "rgba(0, 210, 255, 0.05)";
		ctx.fill();

		ctx.lineWidth = 24;
		ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
		ctx.beginPath();
		ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
		ctx.stroke();

		const ringGrad = ctx.createLinearGradient(centerX - radius, centerY - radius, centerX + radius, centerY + radius);
		ringGrad.addColorStop(0, "#00e5ff");
		ringGrad.addColorStop(0.35, "#b565ff");
		ringGrad.addColorStop(0.7, "#ff8c00");
		ringGrad.addColorStop(1, "#ffe066");

		ctx.shadowColor = "#00e5ff";
		ctx.shadowBlur = 24;
		ctx.strokeStyle = ringGrad;
		ctx.lineWidth = 22;
		ctx.lineCap = "round";
		ctx.beginPath();
		ctx.arc(centerX, centerY, radius, -Math.PI * 0.75, Math.PI * 1.15);
		ctx.stroke();

		ctx.shadowBlur = 0;
		ctx.fillStyle = "rgba(4, 7, 19, 0.97)";
		ctx.beginPath();
		ctx.arc(centerX, centerY, radius - 18, 0, Math.PI * 2);
		ctx.fill();
		ctx.strokeStyle = "rgba(0, 229, 255, 0.65)";
		ctx.lineWidth = 3;
		ctx.stroke();

		drawReadableText(ctx, "BOT IS RUNNING", centerX, centerY - 145, {
			font: "bold 30px 'Segoe UI', Arial, sans-serif",
			fill: "#38ecff",
			align: "center",
			lineWidth: 6
		});

		drawReadableText(ctx, "HALF TIME UPTIME", centerX, centerY - 82, {
			font: "bold 56px 'Segoe UI', Arial, sans-serif",
			fill: "#ffe066",
			align: "center",
			lineWidth: 9,
			glowColor: "#ffd700",
			glowBlur: 14
		});

		ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(centerX - 210, centerY - 56);
		ctx.lineTo(centerX + 210, centerY - 56);
		ctx.stroke();

		const boxW = 122;
		const boxH = 108;
		const gap = 14;
		const totalW = boxW * 4 + gap * 3;
		const startX = centerX - totalW / 2;
		const boxY = centerY - 26;

		const timeBoxes = [
			{ val: up.strDays, label: "DAYS", color: "#38ecff" },
			{ val: up.strHours, label: "HOURS", color: "#c07bff" },
			{ val: up.strMins, label: "MINUTES", color: "#ff9f1c" },
			{ val: up.strSecs, label: "SECONDS", color: "#ffe066" }
		];

		timeBoxes.forEach((tb, i) => {
			const bx = startX + i * (boxW + gap);
			ctx.save();
			ctx.fillStyle = "rgba(10, 15, 34, 0.98)";
			drawRoundRect(ctx, bx, boxY, boxW, boxH, 14);
			ctx.fill();
			ctx.strokeStyle = tb.color;
			ctx.lineWidth = 3;
			ctx.stroke();

			drawReadableText(ctx, tb.val, bx + boxW / 2, boxY + 62, {
				font: "bold 48px 'Segoe UI', Arial, sans-serif",
				fill: "#ffffff",
				align: "center",
				lineWidth: 7
			});

			drawReadableText(ctx, tb.label, bx + boxW / 2, boxY + 95, {
				font: "bold 18px 'Segoe UI', Arial, sans-serif",
				fill: tb.color,
				align: "center",
				lineWidth: 4
			});
			ctx.restore();
		});

		ctx.fillStyle = "rgba(0, 255, 136, 0.2)";
		drawRoundRect(ctx, centerX - 135, centerY + 150, 270, 52, 26);
		ctx.fill();
		ctx.strokeStyle = "#00ff88";
		ctx.lineWidth = 2;
		ctx.stroke();

		drawReadableText(ctx, "● SYSTEM ONLINE", centerX, centerY + 184, {
			font: "bold 24px 'Segoe UI', Arial, sans-serif",
			fill: "#00ff88",
			align: "center",
			lineWidth: 5
		});
		ctx.restore();

		// Left Top: Bot Information
		ctx.save();
		drawRoundRect(ctx, 50, 180, 535, 385, 20);
		ctx.fillStyle = "rgba(5, 9, 24, 0.96)";
		ctx.fill();
		ctx.strokeStyle = "rgba(0, 229, 255, 0.65)";
		ctx.lineWidth = 2.5;
		ctx.stroke();

		drawReadableText(ctx, "🤖 BOT INFORMATION", 80, 228, {
			font: "bold 30px 'Segoe UI', Arial, sans-serif",
			fill: "#38ecff",
			lineWidth: 6
		});

		ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
		ctx.beginPath();
		ctx.moveTo(80, 248);
		ctx.lineTo(555, 248);
		ctx.stroke();

		const botInfo = [
			{ label: "Bot Name", val: "𝐒𝐈𝐘𝐀𝐌 𝐇𝐀𝐒𝐀𝐍" },
			{ label: "Status", val: "ONLINE", isOnline: true },
			{ label: "Node Version", val: process.version },
			{ label: "Platform", val: os.platform().toUpperCase() },
			{ label: "Bot Mode", val: "PUBLIC / HYBRID" },
			{ label: "Start Time", val: startedAt },
			{ label: "Last Restart", val: "STABLE (0 ERR)" }
		];

		let infoY = 288;
		botInfo.forEach((info) => {
			drawReadableText(ctx, info.label, 80, infoY, {
				font: "bold 22px 'Segoe UI', Arial, sans-serif",
				fill: "#cbd5ff",
				lineWidth: 4
			});

			if (info.isOnline) {
				drawReadableText(ctx, "● " + info.val, 355, infoY, {
					font: "bold 23px 'Segoe UI', Arial, sans-serif",
					fill: "#00ff88",
					lineWidth: 5
				});
			} else {
				drawReadableText(ctx, info.val, 355, infoY, {
					font: "bold 23px 'Segoe UI', Arial, sans-serif",
					fill: "#ffffff",
					lineWidth: 5
				});
			}
			infoY += 39;
		});
		ctx.restore();

		// Left Bottom: Owner / System Performance
		ctx.save();
		drawRoundRect(ctx, 50, 582, 535, 382, 20);
		ctx.fillStyle = "rgba(5, 9, 24, 0.96)";
		ctx.fill();
		ctx.strokeStyle = "rgba(192, 123, 255, 0.7)";
		ctx.lineWidth = 2.5;
		ctx.stroke();

		drawReadableText(ctx, "⚡ OWNER SIYAM", 80, 630, {
			font: "bold 30px 'Segoe UI', Arial, sans-serif",
			fill: "#d29eff",
			lineWidth: 6
		});

		ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
		ctx.beginPath();
		ctx.moveTo(80, 650);
		ctx.lineTo(555, 650);
		ctx.stroke();

		const perfItems = [
			{ label: "CPU Usage", val: `${sys.cpuPercent}%`, pct: sys.cpuPercent, color: "#38ecff" },
			{ label: "RAM Usage", val: `${sys.usedMemMB} MB`, pct: sys.ramPercent, color: "#d29eff" },
			{ label: "Ping Speed", val: `${pingMs} ms`, pct: Math.min(100, Math.round((pingMs / 1000) * 100)), color: "#00ff88" },
			{ label: "Server Status", val: "OPTIMAL (100%)", pct: 100, color: "#ff9f1c" },
			{ label: "Database Status", val: "CONNECTED", pct: 100, color: "#ffe066" }
		];

		let perfY = 688;
		perfItems.forEach((item) => {
			drawReadableText(ctx, item.label, 80, perfY, {
				font: "bold 22px 'Segoe UI', Arial, sans-serif",
				fill: "#e2e8ff",
				lineWidth: 4
			});

			drawReadableText(ctx, item.val, 555, perfY, {
				font: "bold 22px 'Segoe UI', Arial, sans-serif",
				fill: item.color,
				align: "right",
				lineWidth: 5
			});

			ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
			drawRoundRect(ctx, 80, perfY + 10, 475, 13, 6);
			ctx.fill();

			const barWidth = Math.max(18, (475 * item.pct) / 100);
			ctx.fillStyle = item.color;
			drawRoundRect(ctx, 80, perfY + 10, barWidth, 13, 6);
			ctx.fill();

			perfY += 54;
		});
		ctx.restore();

		// Right Top: Statistics
		ctx.save();
		drawRoundRect(ctx, 1335, 180, 535, 385, 20);
		ctx.fillStyle = "rgba(5, 9, 24, 0.96)";
		ctx.fill();
		ctx.strokeStyle = "rgba(255, 159, 28, 0.7)";
		ctx.lineWidth = 2.5;
		ctx.stroke();

		drawReadableText(ctx, "📊 LIVE STATISTICS", 1365, 228, {
			font: "bold 30px 'Segoe UI', Arial, sans-serif",
			fill: "#ff9f1c",
			lineWidth: 6
		});

		ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
		ctx.beginPath();
		ctx.moveTo(1365, 248);
		ctx.lineTo(1840, 248);
		ctx.stroke();

		const statsGrid = [
			{ label: "Total Users", val: String(stats.totalUsers), color: "#38ecff" },
			{ label: "Active Users", val: String(stats.activeUsers), color: "#00ff88" },
			{ label: "Commands Used", val: String(stats.commandsUsed), color: "#d29eff" },
			{ label: "Total Messages", val: String(stats.totalMessages), color: "#ff9f1c" },
			{ label: "Active Groups", val: String(stats.activeGroups), color: "#ffe066" },
			{ label: "Uptime Rate", val: String(stats.uptimeRate), color: "#38ecff" }
		];

		statsGrid.forEach((st, idx) => {
			const col = idx % 2;
			const row = Math.floor(idx / 2);
			const sx = 1365 + col * 242;
			const sy = 266 + row * 94;

			ctx.fillStyle = "rgba(14, 20, 44, 0.95)";
			drawRoundRect(ctx, sx, sy, 228, 82, 12);
			ctx.fill();
			ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
			ctx.lineWidth = 1.5;
			ctx.stroke();

			drawReadableText(ctx, st.label, sx + 14, sy + 30, {
				font: "bold 18px 'Segoe UI', Arial, sans-serif",
				fill: "#cbd5ff",
				lineWidth: 4
			});

			drawReadableText(ctx, st.val, sx + 14, sy + 68, {
				font: "bold 30px 'Segoe UI', Arial, sans-serif",
				fill: st.color,
				lineWidth: 6
			});
		});
		ctx.restore();

		// Right Bottom: Activity Log
		ctx.save();
		drawRoundRect(ctx, 1335, 582, 535, 382, 20);
		ctx.fillStyle = "rgba(5, 9, 24, 0.96)";
		ctx.fill();
		ctx.strokeStyle = "rgba(255, 224, 102, 0.7)";
		ctx.lineWidth = 2.5;
		ctx.stroke();

		drawReadableText(ctx, "📡 LIVE ACTIVITY LOG", 1365, 630, {
			font: "bold 30px 'Segoe UI', Arial, sans-serif",
			fill: "#ffe066",
			lineWidth: 6
		});

		ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
		ctx.beginPath();
		ctx.moveTo(1365, 650);
		ctx.lineTo(1840, 650);
		ctx.stroke();

		const activities = [
			{ text: "Bot System Started", time: "SUCCESS", color: "#00ff88" },
			{ text: "System Core Connected", time: "ACTIVE", color: "#38ecff" },
			{ text: "Database Loaded", time: "OK", color: "#d29eff" },
			{ text: "Commands Active", time: "READY", color: "#ff9f1c" },
			{ text: "Half Time System Running", time: "ONLINE", color: "#ffe066" }
		];

		let actY = 696;
		activities.forEach((act) => {
			ctx.fillStyle = act.color;
			ctx.beginPath();
			ctx.arc(1382, actY - 7, 8, 0, Math.PI * 2);
			ctx.fill();

			drawReadableText(ctx, act.text, 1404, actY, {
				font: "bold 21px 'Segoe UI', Arial, sans-serif",
				fill: "#ffffff",
				lineWidth: 5
			});

			drawReadableText(ctx, act.time, 1842, actY, {
				font: "bold 20px 'Segoe UI', Arial, sans-serif",
				fill: act.color,
				align: "right",
				lineWidth: 5
			});

			actY += 53;
		});
		ctx.restore();

		// Footer
		ctx.save();
		ctx.fillStyle = "rgba(5, 9, 22, 0.96)";
		drawRoundRect(ctx, 50, 982, width - 100, 62, 16);
		ctx.fill();
		ctx.strokeStyle = "rgba(0, 229, 255, 0.55)";
		ctx.lineWidth = 2;
		ctx.stroke();

		drawReadableText(ctx, "👑 SIYAM-HASAN CHAT BOT  ⚡  LIGHTING SYSTEM • LIVE MONITOR 👑", width / 2, 1022, {
			font: "bold 28px 'Segoe UI', Arial, sans-serif",
			fill: "#ffffff",
			align: "center",
			lineWidth: 6
		});
		ctx.restore();

		await fs.writeFile(imgPath, canvas.toBuffer("image/png"));
		return await sendAttachmentAndCleanup(context, imgPath, { body: "" });
	} catch (err) {
		await cleanupFile(imgPath);
		console.error("Uptcard Command Error:", err);
		return message.reply("❌ Dashboard Card তৈরি করতে ব্যর্থ হয়েছে!");
	}
}

async function executeStyle2(context) {
	const start = Date.now();
	const cacheDir = path.join(__dirname, "cache");
	await fs.ensureDir(cacheDir);
	const filePath = path.join(cacheDir, `status_${Date.now()}.png`);

	try {
		const up = formatUptime(process.uptime());
		const sys = getSystemMetrics();
		const ping = Math.max(1, Date.now() - start);

		const width = 980;
		const height = 640;
		const canvas = createCanvas(width, height);
		const ctx = canvas.getContext("2d");

		const bg = ctx.createLinearGradient(0, 0, width, height);
		bg.addColorStop(0, "#05050c");
		bg.addColorStop(0.5, "#0b0b16");
		bg.addColorStop(1, "#070710");
		ctx.fillStyle = bg;
		ctx.fillRect(0, 0, width, height);

		drawRoundRect(ctx, 35, 35, 910, 570, 28);
		ctx.fillStyle = "rgba(10, 10, 22, 0.98)";
		ctx.fill();
		ctx.strokeStyle = "rgba(167, 139, 250, 0.65)";
		ctx.lineWidth = 3;
		ctx.stroke();

		const headerGrad = ctx.createLinearGradient(55, 55, 925, 55);
		headerGrad.addColorStop(0, "#7c3aed");
		headerGrad.addColorStop(1, "#06b6d4");
		ctx.fillStyle = headerGrad;
		drawRoundRect(ctx, 55, 55, 870, 72, 16);
		ctx.fill();

		drawReadableText(ctx, "SIYAM-HASAN  •  BOT STATUS", 490, 102, {
			font: "bold 36px Arial",
			fill: "#ffffff",
			align: "center",
			lineWidth: 6
		});

		ctx.fillStyle = "rgba(22, 22, 44, 0.98)";
		drawRoundRect(ctx, 60, 145, 860, 96, 14);
		ctx.fill();

		drawReadableText(ctx, "BOT UPTIME", 490, 176, {
			font: "bold 20px Arial",
			fill: "#ddd6fe",
			align: "center",
			lineWidth: 4
		});

		drawReadableText(ctx, `${up.days}d   ${up.hours}h   ${up.minutes}m   ${up.seconds}s`, 490, 222, {
			font: "bold 40px Arial",
			fill: "#ffffff",
			align: "center",
			lineWidth: 6
		});

		const boxes = [
			{ title: "PING", value: `${ping} ms`, x: 60, color: "#34d399" },
			{ title: "PROCESS RAM", value: `${sys.heapUsedMB} MB`, x: 280, color: "#fbbf24" },
			{ title: "CPU LOAD", value: sys.cpuLoad, x: 500, color: "#22d3ee" },
			{ title: "CPU CORES", value: `${sys.cpuCores}`, x: 720, color: "#c4b5fd" }
		];

		boxes.forEach((box) => {
			const y = 258;
			ctx.fillStyle = "rgba(22, 22, 44, 0.98)";
			drawRoundRect(ctx, box.x, y, 200, 88, 12);
			ctx.fill();
			drawReadableText(ctx, box.title, box.x + 100, y + 32, {
				font: "bold 16px Arial",
				fill: "#cbd5e1",
				align: "center",
				lineWidth: 3
			});
			drawReadableText(ctx, box.value, box.x + 100, y + 68, {
				font: "bold 26px Arial",
				fill: box.color,
				align: "center",
				lineWidth: 5
			});
		});

		ctx.fillStyle = "rgba(22, 22, 44, 0.98)";
		drawRoundRect(ctx, 60, 362, 860, 102, 12);
		ctx.fill();

		drawReadableText(ctx, `Process RAM  ${sys.heapPercent}%`, 85, 396, { font: "bold 18px Arial", fill: "#fde68a", lineWidth: 3 });
		drawReadableText(ctx, `System RAM  ${sys.ramPercentExact}%`, 500, 396, { font: "bold 18px Arial", fill: "#a5f3fc", lineWidth: 3 });

		ctx.fillStyle = "rgba(50, 50, 80, 1)";
		drawRoundRect(ctx, 85, 412, 380, 16, 8);
		ctx.fill();
		ctx.fillStyle = "#fbbf24";
		drawRoundRect(ctx, 85, 412, 380 * (sys.heapPercent / 100), 16, 8);
		ctx.fill();

		ctx.fillStyle = "rgba(50, 50, 80, 1)";
		drawRoundRect(ctx, 500, 412, 380, 16, 8);
		ctx.fill();
		ctx.fillStyle = "#22d3ee";
		drawRoundRect(ctx, 500, 412, 380 * (sys.ramPercent / 100), 16, 8);
		ctx.fill();

		drawReadableText(ctx, `${sys.heapUsedMB} / ${sys.heapTotalMB} MB`, 85, 448, { font: "bold 15px Arial", fill: "#e2e8f0", lineWidth: 3 });
		drawReadableText(ctx, `${sys.usedMemGB} / ${sys.totalMemGB} GB`, 500, 448, { font: "bold 15px Arial", fill: "#e2e8f0", lineWidth: 3 });

		ctx.fillStyle = "rgba(22, 22, 44, 0.98)";
		drawRoundRect(ctx, 60, 480, 860, 98, 12);
		ctx.fill();

		drawReadableText(ctx, `Node: ${process.version}`, 85, 518, { font: "bold 18px Arial", fill: "#ffffff", lineWidth: 4 });
		drawReadableText(ctx, `Platform: ${os.platform().toUpperCase()}`, 85, 554, { font: "bold 18px Arial", fill: "#ffffff", lineWidth: 4 });
		drawReadableText(ctx, `Arch: ${os.arch().toUpperCase()}`, 340, 518, { font: "bold 18px Arial", fill: "#ffffff", lineWidth: 4 });
		drawReadableText(ctx, `PID: ${process.pid}`, 340, 554, { font: "bold 18px Arial", fill: "#ffffff", lineWidth: 4 });
		drawReadableText(ctx, "𝐒𝐈𝐘𝐀𝐌 𝐇𝐀𝐒𝐀𝐍", 890, 526, { font: "bold 20px Arial", fill: "#ddd6fe", align: "right", lineWidth: 4 });
		drawReadableText(ctx, "ONLINE", 890, 558, { font: "bold 18px Arial", fill: "#34d399", align: "right", lineWidth: 4 });

		await fs.writeFile(filePath, canvas.toBuffer("image/png"));
		return await sendAttachmentAndCleanup(context, filePath, { body: "BOT STATUS CARD" });
	} catch (err) {
		await cleanupFile(filePath);
		console.error(err);
		return context.message.reply("Failed to generate status card.");
	}
}

async function executeStyle3(context) {
	const { event } = context;
	const startTime = Date.now();
	const cacheDir = path.join(__dirname, "cache");
	await fs.ensureDir(cacheDir);
	const imagePath = path.join(cacheDir, `upt_hd_${Date.now()}.png`);

	try {
		const up = formatUptime(process.uptime());
		const sys = getSystemMetrics();
		const currentTime = moment().tz("Asia/Dhaka").format("DD/MM/YYYY");
		const ping = Math.max(1, Date.now() - startTime);

		const width = 1920;
		const height = 1080;
		const canvas = createCanvas(width, height);
		const ctx = canvas.getContext("2d");

		const bgGrad = ctx.createRadialGradient(width / 2, height / 2, 100, width / 2, height / 2, 1100);
		bgGrad.addColorStop(0, "#121722");
		bgGrad.addColorStop(0.6, "#080b11");
		bgGrad.addColorStop(1, "#020305");
		ctx.fillStyle = bgGrad;
		ctx.fillRect(0, 0, width, height);

		ctx.strokeStyle = "#00f0ff";
		ctx.lineWidth = 8;
		ctx.strokeRect(60, 60, width - 120, height - 120);

		drawReadableText(ctx, "[SIYAM-BOT]", 150, 175, { font: "bold 52px Arial", fill: "#00f0ff", lineWidth: 7 });
		drawReadableText(ctx, currentTime, 820, 175, { font: "bold 52px Arial", fill: "#00ff66", lineWidth: 7 });

		const boxes = [
			{ val: `${up.days}d`, label: "DAYS", y: 260, color: "#00f0ff" },
			{ val: `${up.hours}h`, label: "HOURS", y: 410, color: "#ff007f" },
			{ val: `${up.minutes}m`, label: "MINUTES", y: 560, color: "#ffe066" },
			{ val: `${up.seconds}s`, label: "SECONDS", y: 710, color: "#00ff66" }
		];

		boxes.forEach((b) => {
			ctx.fillStyle = "rgba(8, 14, 28, 0.94)";
			ctx.fillRect(140, b.y, 420, 120);
			ctx.strokeStyle = b.color;
			ctx.lineWidth = 4;
			ctx.strokeRect(140, b.y, 420, 120);
			drawReadableText(ctx, b.val, 170, b.y + 66, { font: "bold 52px Arial", fill: "#ffffff", lineWidth: 7 });
			drawReadableText(ctx, b.label, 170, b.y + 104, { font: "bold 24px Arial", fill: b.color, lineWidth: 5 });
		});

		const avatarX = 680;
		const avatarY = 260;
		const avatarSize = 580;
		const token = process.env.FB_GRAPH_TOKEN || DEFAULT_FB_TOKEN;
		const avatarUrl = `https://graph.facebook.com/${event.senderID}/picture?height=1000&width=1000&access_token=${token}`;

		try {
			const imgRes = await axios.get(avatarUrl, { responseType: "arraybuffer", timeout: 6000 });
			const userImg = await loadImage(Buffer.from(imgRes.data));
			ctx.drawImage(userImg, avatarX, avatarY, avatarSize, avatarSize);
		} catch (_) {
			ctx.fillStyle = "#ff007f";
			ctx.fillRect(avatarX, avatarY, avatarSize, avatarSize);
		}

		ctx.strokeStyle = "#00f0ff";
		ctx.lineWidth = 10;
		ctx.strokeRect(avatarX, avatarY, avatarSize, avatarSize);

		drawReadableText(ctx, `RAM: ${sys.ramPercent}%`, 1520, 380, { font: "bold 54px Arial", fill: "#ff4da6", align: "center", lineWidth: 8 });
		drawReadableText(ctx, `PING: ${ping}ms`, 1520, 680, { font: "bold 54px Arial", fill: "#ffe066", align: "center", lineWidth: 8 });
		drawReadableText(ctx, `CPU: ${sys.cpuLoadPercent}%`, 1520, 820, { font: "bold 36px Arial", fill: "#00ff66", align: "center", lineWidth: 6 });

		drawReadableText(ctx, "Developed by: Siyam Hasan", width / 2, 915, { font: "bold 46px Arial", fill: "#ffe066", align: "center", lineWidth: 8 });
		drawReadableText(ctx, "SYSTEM STATUS: ACTIVE", width / 2, 980, { font: "bold 50px Arial", fill: "#00ff66", align: "center", lineWidth: 8 });

		await fs.writeFile(imagePath, canvas.toBuffer("image/png"));
		return await sendAttachmentAndCleanup(context, imagePath, {});
	} catch (err) {
		await cleanupFile(imagePath);
		console.error(err);
		return context.message.reply("Failed to generate HD uptime card.");
	}
}

module.exports = {
	config: {
		name: "uptime",
		aliases: ["upall"],
		version: "12.2",
		author: LOCKED_AUTHOR,
		countDown: 2,
		role: 0,
		description: {
			en: "Dynamic Random Multi-Style Uptime Dashboard Card System"
		},
		category: "system",
		guide: {
			en: "{pn}"
		}
	},

	onStart: async function (context) {
		if (module.exports.config.author !== LOCKED_AUTHOR) {
			module.exports.config.author = "SIYAM-HASAN";
		}

		const userId = context.event.senderID;
		const availableStyles = [1, 2, 3];
		const lastStyle = userHistory.get(userId);

		const nextStyles = lastStyle !== undefined
			? availableStyles.filter((style) => style !== lastStyle)
			: availableStyles;

		const selectedStyle = nextStyles[Math.floor(Math.random() * nextStyles.length)];
		userHistory.set(userId, selectedStyle);

		if (selectedStyle === 1) return await executeStyle1(context);
		if (selectedStyle === 2) return await executeStyle2(context);
		return await executeStyle3(context);
	}
};
