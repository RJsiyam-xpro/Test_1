const { createCanvas, loadImage } = require("canvas");
const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

async function fetchAvatarBuffer(uid, api) {
  const graphUrl = `https://graph.facebook.com/${uid}/picture?width=512&height=512&access_token=6628568379%7Cc1e620fa708a1d5696fb991c1bde5662`;
  try {
    const res = await axios.get(graphUrl, {
      responseType: "arraybuffer",
      timeout: 12000
    });
    if (res.data && res.data.byteLength > 1000) {
      return Buffer.from(res.data);
    }
  } catch {}

  if (api && typeof api.getUserInfo === "function") {
    try {
      const info = await api.getUserInfo(uid);
      const userObj = info?.[uid];
      const thumbUrl = userObj?.thumbSrc || userObj?.profileUrl;
      if (thumbUrl) {
        const res = await axios.get(thumbUrl, {
          responseType: "arraybuffer",
          timeout: 12000
        });
        if (res.data) return Buffer.from(res.data);
      }
    } catch {}
  }

  throw new Error("Could not fetch user profile picture");
}

async function resolveUserName(uid, event, api, usersData) {
  if (event.mentions && event.mentions[uid]) {
    return event.mentions[uid].replace(/^@/, "").trim();
  }
  if (usersData && typeof usersData.getName === "function") {
    try {
      const name = await usersData.getName(uid);
      if (name) return name;
    } catch {}
  }
  if (api && typeof api.getUserInfo === "function") {
    try {
      const info = await api.getUserInfo(uid);
      if (info?.[uid]?.name) return info[uid].name;
    } catch {}
  }
  return "YouTube Viewer";
}

function wrapTextLines(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(word).width > maxWidth) {
        let chunk = "";
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width <= maxWidth) {
            chunk += ch;
          } else {
            lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 6);
}

// Super Chat টাকার পরিমাণ অনুযায়ী YouTube-এর আসল কালার টিয়ার বেছে নেওয়া
function getSuperChatPalette(amountStr) {
  const num = parseFloat(String(amountStr).replace(/[^0-9.]/g, "")) || 5;
  if (num >= 100) {
    return {
      headerBg: "#d00000",
      bodyBg: "#e62117",
      headerText: "#ffffff",
      subText: "rgba(255,255,255,0.85)",
      bodyText: "#ffffff"
    };
  }
  if (num >= 50) {
    return {
      headerBg: "#c2185b",
      bodyBg: "#e91e63",
      headerText: "#ffffff",
      subText: "rgba(255,255,255,0.85)",
      bodyText: "#ffffff"
    };
  }
  if (num >= 20) {
    return {
      headerBg: "#e65100",
      bodyBg: "#f57c00",
      headerText: "#ffffff",
      subText: "rgba(255,255,255,0.85)",
      bodyText: "#ffffff"
    };
  }
  if (num >= 10) {
    return {
      headerBg: "#ffb300",
      bodyBg: "#ffca28",
      headerText: "#111111",
      subText: "rgba(0,0,0,0.72)",
      bodyText: "#111111"
    };
  }
  if (num >= 5) {
    return {
      headerBg: "#00bfa5",
      bodyBg: "#1de9b6",
      headerText: "#0f172a",
      subText: "rgba(15,23,42,0.75)",
      bodyText: "#0f172a"
    };
  }
  return {
    headerBg: "#1565c0",
    bodyBg: "#1e88e5",
    headerText: "#ffffff",
    subText: "rgba(255,255,255,0.85)",
    bodyText: "#ffffff"
  };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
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

function drawTopRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawBottomRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.closePath();
}

async function renderYouTubeFakeChat({
  avatarBuffer,
  userName,
  chatText,
  mode, // "normal" | "superchat" | "member"
  superAmount,
  outputPath
}) {
  const width = 920;
  const paddingX = 36;
  const cardX = paddingX;
  const cardW = width - paddingX * 2;

  // টেক্সট মেজার করার জন্য টেম্পোরারি ক্যানভাস
  const measureCanvas = createCanvas(width, 200);
  const mCtx = measureCanvas.getContext("2d");

  const avatarImg = await loadImage(avatarBuffer);
  const now = new Date();
  const timeStr = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });

  if (mode === "superchat") {
    const palette = getSuperChatPalette(superAmount);
    mCtx.font = "28px Sans";
    const lines = wrapTextLines(mCtx, chatText, cardW - 64);

    const topBarH = 62;
    const headerH = 92;
    const bodyH = lines.length > 0 ? lines.length * 38 + 34 : 0;
    const height = topBarH + headerH + bodyH + 54;

    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");

    // YouTube Dark Live Panel Background
    ctx.fillStyle = "#0f0f0f";
    ctx.fillRect(0, 0, width, height);

    // Top "Top chat • LIVE" Header
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px Sans";
    ctx.fillText("Top chat", cardX + 6, 38);

    // LIVE লাল ডট ও ব্যাজ
    ctx.fillStyle = "#ff0000";
    ctx.beginPath();
    ctx.arc(width - cardX - 78, 31, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#aaaaaa";
    ctx.font = "bold 19px Sans";
    ctx.fillText("LIVE", width - cardX - 64, 38);

    const scY = topBarH;

    // Super Chat Header Box
    if (bodyH > 0) {
      drawTopRoundedRect(ctx, cardX, scY, cardW, headerH, 16);
    } else {
      drawRoundedRect(ctx, cardX, scY, cardW, headerH, 16);
    }
    ctx.fillStyle = palette.headerBg;
    ctx.fill();

    // Circular Avatar
    const avSize = 56;
    const avX = cardX + 22;
    const avY = scY + (headerH - avSize) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(avX + avSize / 2, avY + avSize / 2, avSize / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(avatarImg, avX, avY, avSize, avSize);
    ctx.restore();

    // Sender Name & Super Chat Amount
    const textStartX = avX + avSize + 18;
    ctx.fillStyle = palette.subText;
    ctx.font = "bold 22px Sans";
    ctx.fillText(userName, textStartX, scY + 38);

    ctx.fillStyle = palette.headerText;
    ctx.font = "bold 30px Sans";
    ctx.fillText(superAmount, textStartX, scY + 74);

    // Super Chat Message Body
    if (bodyH > 0) {
      const bodyY = scY + headerH;
      drawBottomRoundedRect(ctx, cardX, bodyY, cardW, bodyH, 16);
      ctx.fillStyle = palette.bodyBg;
      ctx.fill();

      ctx.fillStyle = palette.bodyText;
      ctx.font = "28px Sans";
      lines.forEach((line, idx) => {
        ctx.fillText(line, cardX + 24, bodyY + 42 + idx * 38);
      });
    }

    await fs.outputFile(outputPath, canvas.toBuffer("image/png"));
    return;
  }

  // Standard Live Chat অথবা Member Milestone মোড
  const isMember = mode === "member";
  mCtx.font = "27px Sans";
  const textMaxW = cardW - 140;
  const lines = wrapTextLines(mCtx, chatText, textMaxW);

  const topBarH = 62;
  const rowH = Math.max(96, lines.length * 38 + 56);
  const height = topBarH + rowH + 46;

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  // YouTube Dark Mode Chat Panel
  ctx.fillStyle = "#0f0f0f";
  ctx.fillRect(0, 0, width, height);

  // Subtle top bar separator
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 22px Sans";
  ctx.fillText("Live chat", cardX + 6, 38);

  ctx.fillStyle = "#ff0000";
  ctx.beginPath();
  ctx.arc(width - cardX - 78, 31, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#aaaaaa";
  ctx.font = "bold 19px Sans";
  ctx.fillText("LIVE", width - cardX - 64, 38);

  ctx.strokeStyle = "#272727";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cardX, topBarH - 6);
  ctx.lineTo(width - cardX, topBarH - 6);
  ctx.stroke();

  const rowY = topBarH + 10;

  if (isMember) {
    drawRoundedRect(ctx, cardX, rowY, cardW, rowH, 14);
    ctx.fillStyle = "#0f5132";
    ctx.fill();
    ctx.strokeStyle = "#198754";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Avatar
  const avSize = 52;
  const avX = cardX + 18;
  const avY = rowY + 18;
  ctx.save();
  ctx.beginPath();
  ctx.arc(avX + avSize / 2, avY + avSize / 2, avSize / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(avatarImg, avX, avY, avSize, avSize);
  ctx.restore();

  // Timestamp + Username + Verified/Member Badge
  const contentX = avX + avSize + 18;
  ctx.fillStyle = "#8e8e8e";
  ctx.font = "21px Sans";
  ctx.fillText(timeStr, contentX, rowY + 42);
  const timeW = ctx.measureText(timeStr).width;

  const nameX = contentX + timeW + 14;
  ctx.fillStyle = isMember ? "#2ba640" : "#aaaaaa";
  ctx.font = "bold 23px Sans";
  ctx.fillText(userName, nameX, rowY + 42);
  const nameW = ctx.measureText(userName).width;

  // Member Star Badge অথবা Verified Check
  const badgeX = nameX + nameW + 10;
  if (isMember) {
    ctx.fillStyle = "#2ba640";
    ctx.beginPath();
    ctx.arc(badgeX + 10, rowY + 34, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f0f0f";
    ctx.font = "bold 16px Sans";
    ctx.fillText("★", badgeX + 3, rowY + 40);
  } else {
    ctx.fillStyle = "#71717a";
    ctx.beginPath();
    ctx.arc(badgeX + 10, rowY + 34, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f0f0f";
    ctx.font = "bold 15px Sans";
    ctx.fillText("✓", badgeX + 4, rowY + 39);
  }

  // Chat Message Lines
  ctx.fillStyle = "#f1f1f1";
  ctx.font = "27px Sans";
  lines.forEach((line, idx) => {
    ctx.fillText(line, contentX, rowY + 80 + idx * 38);
  });

  await fs.outputFile(outputPath, canvas.toBuffer("image/png"));
}

module.exports = {
  config: {
    name: "ytchat",
    aliases: ["ytsc"],
    version: "1.0",
    author: "𝐒𝐈𝐘𝐀𝐌-𝐇𝐀𝐒𝐀𝐍",
    countDown: 4,
    role: 0,
    shortDescription: {
      en: "Generate a realistic YouTube Live Chat or Super Chat card",
      bn: "রিয়ালিস্টিক YouTube Live Chat বা Super Chat কার্ড তৈরি করে"
    },
    longDescription: {
      en: "Creates a high-resolution YouTube Dark Mode Live Chat, Member Chat, or Super Chat card using any user's profile picture and message",
      bn: "যেকোনো ইউজারের প্রোফাইল ছবি ও মেসেজ দিয়ে YouTube Live Chat, Member বা Super Chat কার্ড বানায়"
    },
    category: "fun",
    guide: {
      en:
        "{pn} <message> — standard YouTube live chat card (yourself)\n" +
        "{pn} @mention <message> — live chat card for mentioned user\n" +
        "Reply to a message with {pn} — convert replied message into YouTube live chat\n" +
        "{pn} --sc $50 <message> — YouTube Super Chat card with custom amount\n" +
        "{pn} --member <message> — YouTube Channel Member highlight card",
      bn:
        "{pn} <মেসেজ> — নিজের নামে YouTube লাইভ চ্যাট কার্ড\n" +
        "{pn} @মেনশন <মেসেজ> — মেনশন করা ইউজারের নামে লাইভ চ্যাট\n" +
        "কারো মেসেজে রিপ্লাই দিয়ে {pn} লিখুন\n" +
        "{pn} --sc $50 <মেসেজ> — টাকার অ্যামাউন্টসহ Super Chat কার্ড\n" +
        "{pn} --member <মেসেজ> — YouTube মেম্বার ব্যাজসহ কার্ড"
    }
  },

  onStart: async function ({ api, event, args, message, usersData }) {
    const { senderID, mentions, messageReply } = event;

    let targetUid = String(senderID);
    let mode = "normal";
    let superAmount = "$20.00";
    const cleanTokens = [];

    // মেনশন থাকলে টার্গেট ইউজার সেট করা
    const mentionIds = mentions ? Object.keys(mentions) : [];
    if (mentionIds.length > 0) {
      targetUid = String(mentionIds[0]);
    } else if (messageReply?.senderID) {
      targetUid = String(messageReply.senderID);
    }

    // আর্গুমেন্ট পার্স করা (--sc, --member, ও মেনশন টেক্সট বাদ দেওয়া)
    let rawJoined = args.join(" ");
    if (mentionIds.length > 0 && mentions[targetUid]) {
      const mentionName = mentions[targetUid];
      rawJoined = rawJoined.replace(mentionName, "").trim();
    }

    const tokens = rawJoined.split(/\s+/).filter(Boolean);
    for (let i = 0; i < tokens.length; i++) {
      const low = tokens[i].toLowerCase();
      if ((low === "--sc" || low === "-sc" || low === "--superchat") && tokens[i + 1]) {
        mode = "superchat";
        superAmount = tokens[i + 1];
        i++;
      } else if (low === "--member" || low === "-m") {
        mode = "member";
      } else {
        cleanTokens.push(tokens[i]);
      }
    }

    let chatText = cleanTokens.join(" ").trim();
    if (!chatText && messageReply?.body) {
      chatText = messageReply.body.trim();
    }

    if (!chatText) {
      return message.reply(
        "Please provide a message, reply to someone, or mention a user.\n" +
        "Example: ytfakechat --sc $50 Bhai big fan!"
      );
    }

    const cacheDir = path.join(__dirname, "cache");
    await fs.ensureDir(cacheDir);
    const outPath = path.join(cacheDir, `ytchat_${targetUid}_${Date.now()}.png`);

    try {
      const [avatarBuffer, userName] = await Promise.all([
        fetchAvatarBuffer(targetUid, api),
        resolveUserName(targetUid, event, api, usersData)
      ]);

      await renderYouTubeFakeChat({
        avatarBuffer,
        userName,
        chatText,
        mode,
        superAmount,
        outputPath: outPath
      });

      await message.reply({
        attachment: fs.createReadStream(outPath)
      });
    } catch (err) {
      const reason = err?.message ? `: ${err.message}` : "";
      return message.reply(`Failed to generate YouTube live chat card${reason}.`);
    } finally {
      setTimeout(() => {
        fs.remove(outPath).catch(() => {});
      }, 5000);
    }
  }
};
