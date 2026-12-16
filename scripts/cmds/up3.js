
const { createCanvas } = require("canvas");
const GIFEncoder = require("gifencoder");
const { Readable } = require("stream");

module.exports = {
  config: {
    name: "up3",
    aliases: ["upt3"],
    version: "3.0",
    author: "SIYAM-HASAN",
    role: 0,
    category: "general",
    guide: {
      en: "{p}up3 - Show animated bot dashboard"
    }
  },

  onStart: async function ({ api, event }) {
    try {
      const W = 800;
      const H = 600;
      const FRAMES = 32;
      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");

      // Bot information
      let botName = "SIYAM BOT";
      let botID = null;

      try {
        botID = await api.getCurrentUserID();
        const info = await api.getUserInfo(botID);
        botName = info[botID]?.name || botName;
      } catch (e) {}

      const config = global.GoatBot?.config || {};
      const prefix = config.prefix || config.PREFIX || ".";

      const commands = global.GoatBot?.commands;
      const commandList = commands
        ? Array.from(commands.keys()).sort()
        : [];

      const totalCommands = commandList.length;
      const startTime = Date.now();
      const uptime = process.uptime();

      const encoder = new GIFEncoder(W, H);
      encoder.start();
      encoder.setRepeat(0);
      encoder.setDelay(110);
      encoder.setQuality(10);

      // Background
      function background() {
        const bg = ctx.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, "#080d20");
        bg.addColorStop(0.5, "#10142e");
        bg.addColorStop(1, "#071b29");

        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Stars
        for (let i = 0; i < 65; i++) {
          const x = (i * 137) % W;
          const y = (i * 83) % H;

          ctx.fillStyle = `rgba(160,210,255,${0.2 + Math.abs(Math.sin(i)) * 0.5})`;
          ctx.beginPath();
          ctx.arc(x, y, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Glowing panel
      function panel(x, y, w, h, color, angle) {
        ctx.save();

        ctx.shadowBlur = 16;
        ctx.shadowColor = color;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 15);
        ctx.stroke();

        // Moving light
        const px = x + w / 2 + Math.cos(angle) * w / 2;
        const py = y + h / 2 + Math.sin(angle) * h / 2;

        ctx.fillStyle = "#ffffff";
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        ctx.fillStyle = "rgba(15,25,48,0.91)";
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 15);
        ctx.fill();
      }

      // Rotating Earth
      function drawEarth(x, y, radius, angle) {
        ctx.save();

        ctx.shadowColor = "#21cfff";
        ctx.shadowBlur = 25;

        const globe = ctx.createRadialGradient(
          x - 15, y - 20, 2,
          x, y, radius
        );

        globe.addColorStop(0, "#6eeaff");
        globe.addColorStop(0.4, "#1675bd");
        globe.addColorStop(1, "#04162e");

        ctx.fillStyle = globe;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.clip();

        // Rotating longitude
        ctx.strokeStyle = "rgba(130,240,255,0.8)";
        ctx.lineWidth = 1.5;

        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.ellipse(
            x,
            y,
            Math.abs(Math.sin(angle + i * Math.PI / 4)) * radius,
            radius,
            0,
            0,
            Math.PI * 2
          );
          ctx.stroke();
        }

        // Latitude
        for (let i = -1; i <= 1; i++) {
          const yy = y + i * radius * 0.4;
          const width = Math.sqrt(
            Math.max(0, radius * radius - (yy - y) ** 2)
          );

          ctx.beginPath();
          ctx.ellipse(x, yy, width, radius * 0.16, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Decorative continents
        ctx.fillStyle = "rgba(65,220,150,0.65)";

        for (let i = 0; i < 6; i++) {
          const xx = x + Math.sin(angle + i * 1.8) * radius * 0.55;
          const yy = y + Math.cos(i * 2.1) * radius * 0.5;

          ctx.beginPath();
          ctx.ellipse(xx, yy, 7, 13, angle, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
        ctx.restore();

        // Orbit
        ctx.strokeStyle = "rgba(60,220,255,0.5)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(x, y, radius + 10, radius * 0.35, -0.3, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Cute waving cat
      function drawCat(x, y, frame) {
        ctx.save();

        ctx.font = "38px sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = "#ff9bd6";
        ctx.shadowBlur = 14;

        ctx.fillText("🐱", x, y);

        ctx.font = "12px sans-serif";
        ctx.fillStyle = "#ffb6df";
        ctx.fillText(
          frame % 12 < 6 ? "Hiii! ♡" : "Welcome! ✨",
          x,
          y + 19
        );

        ctx.restore();
      }

      // Progress bars
      function progressBar(x, y, w, color, phase, label) {
        ctx.fillStyle = "#26344d";
        ctx.beginPath();
        ctx.roundRect(x, y, w, 9, 5);
        ctx.fill();

        const value = (Math.sin(phase) + 1) / 2;
        const width = Math.max(2, w * value);

        const grad = ctx.createLinearGradient(x, y, x + w, y);
        grad.addColorStop(0, color);
        grad.addColorStop(1, "#ffffff");

        ctx.fillStyle = grad;
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;

        ctx.beginPath();
        ctx.roundRect(x, y, width, 9, 5);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.font = "12px sans-serif";
        ctx.fillStyle = "#d8eaff";
        ctx.fillText(label, x, y - 7);
      }

      // Live uptime
      function getUptime() {
        const seconds = Math.floor(process.uptime());

        const d = Math.floor(seconds / 86400);
        const h = Math.floor((seconds % 86400) / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;

        return { d, h, m, s };
      }

      // Command scrolling
      function drawCommands(frame) {
        panel(555, 205, 220, 350, "#a66bff", frame * 0.16);

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(565, 215, 200, 330, 10);
        ctx.clip();

        ctx.font = "bold 19px sans-serif";
        ctx.fillStyle = "#d8baff";
        ctx.fillText("⌨ COMMAND CENTER", 575, 240);

        ctx.font = "13px sans-serif";
        ctx.fillStyle = "#78eaff";
        ctx.fillText(
          `TOTAL: ${totalCommands} COMMANDS`,
          575,
          263
        );

        const visible = 18;
        const offset = (frame * 0.65) % Math.max(1, commandList.length);

        if (commandList.length) {
          for (let i = 0; i < visible; i++) {
            const index = Math.floor(offset + i) % commandList.length;
            const name = commandList[index];

            const y = 292 + i * 19 - (offset % 1) * 19;

            ctx.fillStyle = i % 2 ? "#b5c8ff" : "#ffffff";
            ctx.fillText(
              `› ${String(name).slice(0, 22)}`,
              578,
              y
            );
          }
        } else {
          ctx.fillStyle = "#ffffff";
          ctx.fillText("Commands unavailable", 575, 300);
        }

        ctx.restore();
      }

      // Animation frames
      for (let frame = 0; frame < FRAMES; frame++) {
        background();

        const t = frame * 0.2;

        // Header
        ctx.textAlign = "center";
        ctx.font = "bold 29px sans-serif";
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = "#25dfff";
        ctx.shadowBlur = 16;
        ctx.fillText("✦ SIYAM BOT DASHBOARD ✦", 400, 43);
        ctx.shadowBlur = 0;

        ctx.font = "13px sans-serif";
        ctx.fillStyle = "#8edcff";
        ctx.fillText("LIVE SYSTEM MONITOR • ANIMATED EDITION", 400, 66);

        // Four information cards
        const cards = [
          { x: 25, title: "BOT NAME", value: botName, color: "#00eaff" },
          { x: 220, title: "PREFIX", value: prefix, color: "#b879ff" },
          { x: 415, title: "COMMANDS", value: totalCommands, color: "#ffb84d" },
          { x: 610, title: "STATUS", value: "● ONLINE", color: "#4dffae" }
        ];

        cards.forEach((card, i) => {
          panel(card.x, 88, 165, 85, card.color, t + i * 1.5);

          ctx.textAlign = "center";
          ctx.font = "bold 13px sans-serif";
          ctx.fillStyle = "#aabbdc";
          ctx.fillText(card.title, card.x + 82, 115);

          ctx.font = "bold 17px sans-serif";
          ctx.fillStyle = card.color;
          ctx.fillText(
            String(card.value).slice(0, 15),
            card.x + 82,
            145
          );
        });

        // Main uptime area
        panel(25, 190, 510, 365, "#27cfff", t);

        ctx.textAlign = "center";
        ctx.font = "bold 20px sans-serif";
        ctx.fillStyle = "#7deaff";
        ctx.fillText("✦ SYSTEM UPTIME ✦", 280, 226);

        const up = getUptime();

        ctx.font = "bold 29px sans-serif";
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = "#30dfff";
        ctx.shadowBlur = 14;

        ctx.fillText(
          `${up.d} DAYS   ${up.h} HOURS`,
          280,
          275
        );

        ctx.font = "bold 28px sans-serif";
        ctx.fillText(
          `${up.m} MIN   ${up.s} SEC`,
          280,
          316
        );

        ctx.shadowBlur = 0;

        // Earth
        drawEarth(280, 416, 64, t);

        ctx.font = "12px sans-serif";
        ctx.fillStyle = "#a9eaff";
        ctx.fillText("OUR DIGITAL UNIVERSE", 280, 502);

        // Three progress bars
        progressBar(70, 525, 125, "#00eaff", t, "SYSTEM");
        progressBar(220, 525, 125, "#b879ff", t + 2, "NETWORK");
        progressBar(370, 525, 125, "#ffbd59", t + 4, "BOT CORE");

        // Command panel
        drawCommands(frame);

        // Cat
        drawCat(680, 575, frame);

        // Footer
        ctx.textAlign = "left";
        ctx.font = "11px sans-serif";
        ctx.fillStyle = "#8da9d0";
        ctx.fillText("POWERED BY SIYAM-HASAN", 28, 580);

        ctx.textAlign = "right";
        ctx.fillText(
          `FRAME ${frame + 1}/${FRAMES}`,
          770,
          580
        );

        encoder.addFrame(ctx);
      }

      encoder.finish();

      // Collect GIF buffer
      const chunks = [];

      const gifStream = encoder.createReadStream();

      gifStream.on("data", chunk => chunks.push(chunk));

      gifStream.on("end", () => {
        const gifBuffer = Buffer.concat(chunks);

        api.sendMessage(
          {
            body:
              `👑 ${botName}\n` +
              `✨ LIVE BOT DASHBOARD\n` +
              `🟢 Status: ONLINE\n` +
              `⚙️ Prefix: ${prefix}\n` +
              `📜 Commands: ${totalCommands}\n` +
              `🌍 Animated Uptime Dashboard`,
            attachment: Readable.from(gifBuffer)
          },
          event.threadID,
          event.messageID
        );
      });

      gifStream.on("error", error => {
        console.error("UP3 GIF STREAM ERROR:", error);
        api.sendMessage(
          "❌ GIF generation failed.",
          event.threadID,
          event.messageID
        );
      });

    } catch (error) {
      console.error("UP3 ERROR:", error);

      api.sendMessage(
        "❌ UP3 Dashboard Error: " + error.message,
        event.threadID,
        event.messageID
      );
    }
  }
};
