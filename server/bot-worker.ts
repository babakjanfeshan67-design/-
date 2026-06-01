/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from "fs";
import path from "path";
import { TelegramClient, Api } from "telegram";
import { StringSession } from "telegram/sessions";
import { NewMessage } from "telegram/events/index.js";
import { google } from "googleapis";
import { AppConfig, BotStatus, TransferItem, LogLine, TransferStats } from "../src/types.js";

// Make sure the data directory exists
const DATA_DIR = path.join(process.cwd(), "data");
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// File paths for persistence
const CONFIG_FILE = path.join(DATA_DIR, "config.json");
const TRANSFERS_FILE = path.join(DATA_DIR, "transfers.json");
const LOGS_FILE = path.join(DATA_DIR, "logs.json");

// Public Telegram API details from official Android App (bypasses users needing their own API keys)
const API_ID = 6;
const API_HASH = "eb06d4abfb49dc3eeb1aeb98ae0f581e";

// In-memory states
let currentConfig: AppConfig | null = null;
let currentTransfers: TransferItem[] = [];
let currentLogs: LogLine[] = [];
let telegramClient: TelegramClient | null = null;
let isBotRunning = false;
let driveService: any = null;

// Load persisted data
function initData() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      currentConfig = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf-8"));
      if (currentConfig && !currentConfig.authType) {
        currentConfig.authType = "service_account";
      }
    }
  } catch (err) {
    console.error("Failed to load config:", err);
  }

  try {
    if (fs.existsSync(TRANSFERS_FILE)) {
      currentTransfers = JSON.parse(fs.readFileSync(TRANSFERS_FILE, "utf-8"));
    }
  } catch (err) {
    console.error("Failed to load transfers:", err);
  }

  try {
    if (fs.existsSync(LOGS_FILE)) {
      currentLogs = JSON.parse(fs.readFileSync(LOGS_FILE, "utf-8"));
    }
  } catch (err) {
    console.error("Failed to load logs:", err);
  }
}

// Call initialization
initData();

// Helper to add log line
export function addLog(message: string, type: LogLine["type"] = "info") {
  const newLog: LogLine = {
    id: Math.random().toString(36).substring(2, 9),
    timestamp: new Date().toISOString(),
    message,
    type,
  };
  currentLogs.unshift(newLog); // newer log first
  if (currentLogs.length > 200) {
    currentLogs = currentLogs.slice(0, 200);
  }
  try {
    fs.writeFileSync(LOGS_FILE, JSON.stringify(currentLogs, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to write logs:", err);
  }
}

// Helpers to sanitize input and repair common mistakes
function extractFolderIdFromUrl(input: string): string {
  const trimmed = input.trim();
  // Match drive folder URL formats:
  // e.g., https://drive.google.com/drive/folders/1_xyzABC-DEF...
  // e.g., https://drive.google.com/open?id=1_xyz...
  const foldersRegex = /\/folders\/([a-zA-Z0-9_\-]+)/;
  const idParamRegex = /[?&]id=([a-zA-Z0-9_\-]+)/;
  
  const foldersMatch = trimmed.match(foldersRegex);
  if (foldersMatch && foldersMatch[1]) {
    return foldersMatch[1];
  }
  
  const idParamMatch = trimmed.match(idParamRegex);
  if (idParamMatch && idParamMatch[1]) {
    return idParamMatch[1];
  }
  
  return trimmed;
}

function attemptRepairJson(jsonStr: string): string {
  let cleaned = jsonStr.trim();
  // Match curly quotes typical of copy-pastes and convert to normal ones
  cleaned = cleaned.replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '"');
  cleaned = cleaned.replace(/[\u2018\u2019\u201A\u201B\u2032\u2035]/g, "'");
  return cleaned;
}

// Get client email from service account JSON
function extractClientEmail(saJson: string): string {
  try {
    const repaired = attemptRepairJson(saJson);
    const parsed = JSON.parse(repaired);
    return parsed.client_email || "";
  } catch {
    return "";
  }
}

// Save config
export function saveConfig(config: AppConfig): string {
  try {
    const repairedFolderId = extractFolderIdFromUrl(config.folderId);
    let repairedSA = config.serviceAccount || "";
    let email = "";
    
    const authType = config.authType || "service_account";

    if (authType === "service_account") {
      if (repairedSA.trim().startsWith("********")) {
        if (currentConfig && currentConfig.serviceAccount) {
          repairedSA = currentConfig.serviceAccount;
        } else {
          throw new Error("سرویس اکانتی از قبل ذخیره نشده است. لطفاً کلید معتبر آپلود یا پیست کنید.");
        }
      }

      repairedSA = attemptRepairJson(repairedSA);
      email = extractClientEmail(repairedSA);
      if (!email) {
        throw new Error("فایل سرویس اکانت نامعتبر است. ساختار کلید JSON خراب شده یا مشخصه client_email یافت نشد.");
      }
    }

    let oauthClientId = config.oauthClientId || "";
    let oauthClientSecret = config.oauthClientSecret || "";

    if (oauthClientSecret === "********") {
      if (currentConfig && currentConfig.oauthClientSecret) {
        oauthClientSecret = currentConfig.oauthClientSecret;
      } else {
        oauthClientSecret = "";
      }
    }
    
    currentConfig = {
      botToken: config.botToken.trim(),
      folderId: repairedFolderId,
      authType: authType,
      serviceAccount: repairedSA,
      oauthClientId: oauthClientId.trim(),
      oauthClientSecret: oauthClientSecret.trim(),
      oauthTokens: currentConfig?.oauthTokens, // Preserve existing tokens
    };
    
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(currentConfig, null, 2), "utf-8");
    addLog("تنظیمات برنامه با موفقیت ذخیره شد.", "success");
    
    // Quick authentication reload
    initDriveService(currentConfig);
    
    return authType === "service_account" ? email : "اکانت شخصی گوگل فعال گردید";
  } catch (err: any) {
    addLog(`خطا در ذخیره تنظیمات: ${err.message}`, "error");
    throw err;
  }
}

export function getConfig(): AppConfig | null {
  return currentConfig;
}

export function saveOAuthTokens(tokens: any) {
  if (!currentConfig) return;
  
  currentConfig.oauthTokens = {
    ...currentConfig.oauthTokens,
    ...tokens,
  };
  
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(currentConfig, null, 2), "utf-8");
    // Re-initialize drive so it uses new credentials
    initDriveService(currentConfig);
  } catch (err) {
    console.error("Failed to save oauth tokens:", err);
  }
}

// Initialize google drive service
export function initDriveService(config: AppConfig) {
  try {
    const authType = config.authType || "service_account";
    if (authType === "user_oauth") {
      if (!config.oauthClientId || !config.oauthClientSecret || !config.oauthTokens) {
        driveService = null;
        addLog("توکن یا تنظیمات اکانت گوگل شخصی یافت نشد. لطفاً وارد حساب شخصی گوگل شوید.", "warning");
        return;
      }
      const oauth2Client = new google.auth.OAuth2(
        config.oauthClientId,
        config.oauthClientSecret
      );
      oauth2Client.setCredentials(config.oauthTokens);
      
      // Auto save refreshed tokens!
      oauth2Client.on("tokens", (newTokens) => {
        addLog("توکن‌های دسترسی گوگل با موفقیت در پس‌زمینه نوسازی (Refresh) شدند.", "info");
        saveOAuthTokens(newTokens);
      });
      
      driveService = google.drive({ version: "v3", auth: oauth2Client });
      addLog("اتصال گوگل درایو شخصی (OAuth2) در پس‌زمینه فعال شد.", "success");
    } else {
      if (!config.serviceAccount) {
        driveService = null;
        addLog("سرویس اکانت گوگل درایو پیکربندی نشده است.", "warning");
        return;
      }
      const creds = JSON.parse(config.serviceAccount);
      const auth = new google.auth.GoogleAuth({
        credentials: creds,
        scopes: ["https://www.googleapis.com/auth/drive"],
      });
      driveService = google.drive({ version: "v3", auth });
      addLog("ارتباط با سرویس اکانت گوگل درایور در پس‌زمینه برقرار شد.", "success");
    }
  } catch (err: any) {
    driveService = null;
    addLog(`خطا در مقداردهی اولیه سرویس گوگل درایور: ${err.message}`, "error");
  }
}

// Auto-init drive if config exists
if (currentConfig && (currentConfig.serviceAccount || currentConfig.oauthTokens)) {
  initDriveService(currentConfig);
}

// Test Drive Connection
export async function testDriveConnection(): Promise<{ success: boolean; folderName?: string; error?: string }> {
  if (!currentConfig) {
    return { success: false, error: "تنظیماتی ذخیره نشده است." };
  }
  
  try {
    let drive;
    const authType = currentConfig.authType || "service_account";
    if (authType === "user_oauth") {
      if (!currentConfig.oauthClientId || !currentConfig.oauthClientSecret || !currentConfig.oauthTokens) {
        return { success: false, error: "توکن یا تنظیمات اکانت گوگل شخصی یافت نشد. ابتدا فرآیند اتصال به حساب شخصی گوگل را تکمیل کنید." };
      }
      const oauth2Client = new google.auth.OAuth2(
        currentConfig.oauthClientId,
        currentConfig.oauthClientSecret
      );
      oauth2Client.setCredentials(currentConfig.oauthTokens);
      drive = google.drive({ version: "v3", auth: oauth2Client });
    } else {
      if (!currentConfig.serviceAccount) {
        return { success: false, error: "سرویس اکانت هنوز پیکربندی نشده است." };
      }
      const creds = JSON.parse(currentConfig.serviceAccount);
      const authCtx = new google.auth.GoogleAuth({
        credentials: creds,
        scopes: ["https://www.googleapis.com/auth/drive"],
      });
      drive = google.drive({ version: "v3", auth: authCtx });
    }
    
    const response = await drive.files.get({
      fileId: currentConfig.folderId,
      fields: "id, name, capabilities",
      supportsAllDrives: true,
    });
    
    const folderName = response.data.name || "Folder";
    addLog(`تست ارتباط با پوشه "${folderName}" در گوگل درایو موفقیت‌آمیز بود.`, "success");
    return { success: true, folderName };
  } catch (err: any) {
    const errMsg = err.message || "خطای ناشناخته در اتصال به گوگل درایو";
    addLog(`تست ارتباط با گوگل درایو شکست خورد: ${errMsg}`, "error");
    return { success: false, error: errMsg };
  }
}

// Update transfer item and persist
function updateTransfer(item: Partial<TransferItem> & { id: string }) {
  const index = currentTransfers.findIndex((t) => t.id === item.id);
  const now = new Date().toISOString();
  
  if (index > -1) {
    currentTransfers[index] = {
      ...currentTransfers[index],
      ...item,
      updatedAt: now,
    };
  } else {
    const newItem: TransferItem = {
      id: item.id,
      name: item.name || "Unknown File",
      size: item.size || 0,
      progress: item.progress || 0,
      speed: item.speed || "0 KB/s",
      status: item.status || "downloading",
      createdAt: now,
      updatedAt: now,
      ...item,
    };
    currentTransfers.unshift(newItem);
  }
  
  if (currentTransfers.length > 50) {
    currentTransfers = currentTransfers.slice(0, 50);
  }
  
  try {
    fs.writeFileSync(TRANSFERS_FILE, JSON.stringify(currentTransfers, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to write transfers history:", err);
  }
}

export function getTransfers(): TransferItem[] {
  return currentTransfers;
}

// Clear transfers
export function clearTransferHistory() {
  currentTransfers = [];
  try {
    fs.writeFileSync(TRANSFERS_FILE, JSON.stringify([], null, 2), "utf-8");
    addLog("تاریخچه جابجایی‌ها پاکسازی شد.", "info");
  } catch (err) {
    console.error("Failed to clear transfers:", err);
  }
}

export function getLogs(): LogLine[] {
  return currentLogs;
}

export function getBotStatus(): BotStatus {
  const email = (currentConfig && currentConfig.serviceAccount) ? extractClientEmail(currentConfig.serviceAccount) : "";
  
  return {
    isRunning: isBotRunning,
    telegramConnected: !!telegramClient && telegramClient.connected,
    driveConnected: !!driveService,
    clientEmail: email,
    configLoaded: !!currentConfig && !!currentConfig.botToken,
    authType: currentConfig?.authType || "service_account",
    hasOauthTokens: !!(currentConfig?.oauthTokens && currentConfig.oauthTokens.refresh_token),
  };
}

// Formatter helper for sizes
export function formatSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

// Helpers for filename and sizes
function getFilename(message: any): string {
  if (message.document) {
    if (message.document.attributes) {
      for (const attr of message.document.attributes) {
        if (attr.className === "DocumentAttributeFilename" || attr.fileName) {
          return attr.fileName;
        }
      }
    }
  }
  
  if (message.photo) {
    return `photo_${message.photo.id || Date.now()}.jpg`;
  }
  if (message.video) {
    return `video_${message.id || Date.now()}.mp4`;
  }
  if (message.audio) {
    return `audio_${message.id || Date.now()}.mp3`;
  }
  
  return `telegram_file_${message.id || Date.now()}.bin`;
}

function getMediaSize(message: any): number {
  if (message.document) {
    return Number(message.document.size || 0);
  }
  if (message.photo && message.photo.sizes) {
    const largest = message.photo.sizes[message.photo.sizes.length - 1];
    return Number(largest.size || (largest.w * largest.h * 0.2) || 0);
  }
  return 0;
}

// Progress bar helper for Telegram
function getProgressBar(progress: number): string {
  const totalBlocks = 10;
  const filledBlocks = Math.min(totalBlocks, Math.max(0, Math.round((progress / 100) * totalBlocks)));
  const emptyBlocks = totalBlocks - filledBlocks;
  return "█".repeat(filledBlocks) + "░".repeat(emptyBlocks);
}

// Main Telegram message handler
async function handleNewMessage(event: any) {
  const message = event.message;
  if (!message) return;
  
  // Check if there is media
  if (!message.media) {
    try {
      if (message.message && message.message.startsWith("/start")) {
        const buttons = [
          [
            new Api.KeyboardButtonCallback({
              text: "📊 آمار و وضعیت آنلاین",
              data: Buffer.from("stats"),
            }),
            new Api.KeyboardButtonCallback({
              text: "⚠️ رفع خطای فضا (Quota)",
              data: Buffer.from("quota_help"),
            })
          ],
          [
            new Api.KeyboardButtonCallback({
              text: "📝 دریافت آخرین لاگ‌ها",
              data: Buffer.from("recent_logs"),
            })
          ]
        ];

        await message.reply({
          message: `🌟 **به ربات سنجاق طلایی خوش آمدید!** 🌟\n\n` +
            `من یک موتور انتقال اطلاعات ابری هوشمند هستم که فایل‌ها، فیلم‌ها، موزیک‌ها و عکس‌های ارسالی یا فورواردی شما را بدون محدودیت دانلود قرار داده و مستقیم به گوگل درایو شما منتقل می‌کنم.\n\n` +
            `🔹 **بدون نیاز به روشن بودن کامپیوتر یا موبایل شما**\n` +
            `🔹 **پشتیبانی از حجم‌های بالا طبق استانداردهای تلگرام**\n\n` +
            `👇 از منوی شیشه‌ای زیر برای پایش، عیب‌یابی و دریافت آمار زنده استفاده کنید:`,
          buttons,
        });
        return;
      }

      if (message.message && !message.message.startsWith("/")) {
        // Ignored. We only react to commands or media to avoid spamming the chat.
      }
    } catch (err) {
      console.error("Failed to reply with guide:", err);
    }
    return;
  }
  
  const filename = getFilename(message);
  const size = getMediaSize(message);
  
  const transferId = Math.random().toString(36).substring(2, 9);
  addLog(`فایل جدید دریافت شد: "${filename}" (${formatSize(size)})`, "info");
  
  updateTransfer({
    id: transferId,
    name: filename,
    size,
    progress: 0,
    speed: "0 KB/s",
    status: "downloading",
  });
  
  const tempPath = path.join(process.cwd(), "data", `temp_${transferId}_${filename}`);
  let replyMsg: any = null;
  
  try {
    // Reply to user on telegram to show startup
    replyMsg = await message.reply({
      message: "📥 ارسال شروع شد...",
    });
  } catch (err) {
    console.error("Failed to send reply status on telegram:", err);
  }

  try {
    // Step 1: Download from Telegram
    let lastUpdate = Date.now();
    let lastBytes = 0;
    let lastTgUpdate = 0;
    let lastTgPercent = -1;
    
    addLog(`در حال دانلود "${filename}" روی سرور...`, "info");
    
    await telegramClient!.downloadMedia(message.media, {
      outputFile: tempPath,
      progressCallback: (downloaded: any, total: any) => {
        const dlNum = Number(downloaded);
        const totNum = Number(total) || size;
        const progress = totNum > 0 ? Math.round((dlNum / totNum) * 100) : 0;
        
        const now = Date.now();
        const timeDiff = (now - lastUpdate) / 1000; // in seconds
        
        let speedStr = "محاسبه سرعت...";
        if (timeDiff >= 0.5) {
          const bytesDiff = dlNum - lastBytes;
          const speedBytes = bytesDiff / timeDiff;
          speedStr = `${formatSize(speedBytes)}/s`;
          lastUpdate = now;
          lastBytes = dlNum;
        }
        
        updateTransfer({
          id: transferId,
          progress,
          speed: speedStr,
          status: "downloading",
        });
        
        // Quietly update Telegram state occasionally to keep user posted. Throttled to 3.5s to avoid BAN.
        if (replyMsg && (progress >= lastTgPercent + 15 || progress === 100 || now - lastTgUpdate >= 3500)) {
          lastTgUpdate = now;
          lastTgPercent = progress;
          
          const progressBar = getProgressBar(progress);
          const formattedDone = formatSize(dlNum);
          const formattedTotal = formatSize(totNum);
          
          replyMsg.edit({
            message: `📥 **ارسال شروع شد**\n\n` +
              `📁 **نام فایل:** \`${filename}\`\n` +
              `📊 **پیشرفت:** \`[${progressBar}] ${progress}%\`\n` +
              `📦 **حجم فایل دانلود شده:** \`${formattedDone} / ${formattedTotal}\`\n` +
              `⚡ **سرعت دانلود:** \`${speedStr}\`\n\n` +
              `⚠️ _تا پایان فرآیند صبور باشید..._`,
          }).catch(() => {});
        }
      },
    });
    
    addLog(`دانلود فایل "${filename}" به پایان رسید. در حال آماده‌سازی برای آپلود...`, "success");
    updateTransfer({
      id: transferId,
      progress: 0,
      speed: "شروع آپلود...",
      status: "uploading",
    });
    
    if (replyMsg) {
      await replyMsg.edit({
        message: "📤 در حال آپلود فایل به گوگل درایور شما...",
      }).catch(() => {});
    }
    
    // Step 2: Upload to Google Drive
    if (!driveService) {
      if (currentConfig) {
        initDriveService(currentConfig);
      }
      if (!driveService) {
        throw new Error("سرویس گوگل درایو مقداردهی اولیه نشده است. لطفاً فایل JSON را آپلود کنید.");
      }
    }
    
    const fileMetadata = {
      name: filename,
      parents: [currentConfig!.folderId],
    };
    
    lastUpdate = Date.now();
    lastBytes = 0;
    let lastTgUploadUpdate = 0;
    let lastTgUploadPercent = -1;
    
    const fileStats = fs.statSync(tempPath);
    const totalSize = fileStats.size;
    
    const uploadRes = await driveService.files.create({
      requestBody: fileMetadata,
      media: {
        body: fs.createReadStream(tempPath),
      },
      fields: "id, name, webViewLink",
      supportsAllDrives: true,
    }, {
      onUploadProgress: (evt: any) => {
        const uploaded = Number(evt.bytesRead || 0);
        const progress = totalSize > 0 ? Math.round((uploaded / totalSize) * 100) : 0;
        
        const now = Date.now();
        const timeDiff = (now - lastUpdate) / 1000;
        
        let speedStr = "محاسبه سرعت...";
        if (timeDiff >= 0.5) {
          const bytesDiff = uploaded - lastBytes;
          const speedBytes = bytesDiff / timeDiff;
          speedStr = `${formatSize(speedBytes)}/s`;
          lastUpdate = now;
          lastBytes = uploaded;
        }
        
        updateTransfer({
          id: transferId,
          progress,
          speed: speedStr,
          status: "uploading",
        });
        
        // Update user on telegram. Throttled to 3.5s to avoid BAN.
        if (replyMsg && (progress >= lastTgUploadPercent + 15 || progress === 100 || now - lastTgUploadUpdate >= 3500)) {
          lastTgUploadUpdate = now;
          lastTgUploadPercent = progress;
          
          const progressBar = getProgressBar(progress);
          const formattedDone = formatSize(uploaded);
          const formattedTotal = formatSize(totalSize);
          
          replyMsg.edit({
            message: `📤 **در حال آپلود مستقیم به گوگل درایو ابری...**\n\n` +
              `📁 **نام فایل:** \`${filename}\`\n` +
              `📊 **پیشرفت:** \`[${progressBar}] ${progress}%\`\n` +
              `📦 **حجم فایل آپلود شده:** \`${formattedDone} / ${formattedTotal}\`\n` +
              `⚡ **سرعت آپلود پیوسته:** \`${speedStr}\`\n\n` +
              `🔄 _فایل شما مستقیم از سرور ابری با بالاترین سرعت آپلود می‌شود..._`,
          }).catch(() => {});
        }
      }
    });
    
    addLog(`فایل "${filename}" با موفقیت در گوگل درایو آپلود شد. شناسه فایل: ${uploadRes.data.id}`, "success");
    
    updateTransfer({
      id: transferId,
      progress: 100,
      speed: "تموم شد!",
      status: "completed",
    });
    
    if (replyMsg) {
      const fileLink = uploadRes.data.webViewLink || `https://drive.google.com/open?id=${uploadRes.data.id}`;
      await replyMsg.edit({
        message: `⚡ **ارسال با موفقیت به پایان رسید**\n\n` +
          `📁 **نام فایل:** \`${filename}\`\n` +
          `📦 **اندازه نهایی:** \`${formatSize(totalSize)}\`\n\n` +
          `📥 **لینک مستقیم فایل شما در درایو:**\n` +
          `🔗 **[دانلود و مشاهده فایل در گوگل درایو](${fileLink})**\n\n` +
          `📂 شناسه فایل: \`${uploadRes.data.id}\``,
      }).catch(() => {});
    }
    
  } catch (err: any) {
    const errorMsg = err.message || "خطای نامشخص";
    let userFriendlyError = errorMsg;
    const isQuotaError = errorMsg.toLowerCase().includes("storage quota") || errorMsg.toLowerCase().includes("quota");
    
    if (isQuotaError) {
      const email = currentConfig ? extractClientEmail(currentConfig.serviceAccount) : "ایمیل سرویس اکانت شما";
      userFriendlyError = `⚠️ **خطای عدم وجود فضا در سرویس اکانت گوگل درایو (Quota Limit)**\n\n` +
        `توضیح: گوگل فضای مستقل سرویس‌اکانت‌ها را صفر (0) بایت قرار داده است، بنابراین مستقیماً نمی‌توان روی آن فایل آپلود کرد.\n\n` +
        `💡 **راهکار قطعی و آسان حل مشکل:**\n` +
        `۱. در گوگل درایو خود یک «درایو مشترک» (Shared Drive یا همان Team Drive) ایجاد کنید.\n` +
        `۲. پوشه‌ای درون این Shared Drive ساخته و شناسه آن را به عنوان شناسه پوشه در ربات ذخیره کنید.\n` +
        `۳. ایمیل سرویس اکانت ربات خود یعنی:\n` +
        `  \`${email}\`\n` +
        `  را به عنوان عضو (با دسترسی Editor یا Content Manager) به آن Shared Drive اضافه کنید.\n\n` +
        `با این کار، ربات فایل‌ها را با استفاده از حجم حساب اصلی شما ذخیره کرده و خطا کاملاً برطرف می‌شود!`;
    }

    addLog(`خطا در انتقال فایل "${filename}": ${errorMsg}`, "error");
    
    updateTransfer({
      id: transferId,
      status: "failed",
      error: isQuotaError ? "خطای فضای دیسک سرویس اکانت گوگل" : errorMsg,
    });
    
    if (replyMsg) {
      await replyMsg.edit({
        message: isQuotaError ? userFriendlyError : `❌ متاسفانه در انتقال فایل خطایی رخ داد:\n\n\`${errorMsg}\``,
      }).catch(() => {});
    }
    
  } finally {
    // Step 3: Clean up temp files
    try {
      if (fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath);
      }
    } catch (err) {
      console.error("Failed to clean temporary file:", err);
    }
  }
}

// Start bot
export async function startBot(): Promise<void> {
  if (isBotRunning || telegramClient) {
    addLog("ربات هم‌اکنون در حال اجرا است.", "warning");
    return;
  }
  
  if (!currentConfig || !currentConfig.botToken) {
    throw new Error("تنظیمات توکن ربات موجود نیست.");
  }
  
  if (currentConfig.floodWaitUntil && Date.now() < currentConfig.floodWaitUntil) {
    const remainingMinutes = Math.ceil((currentConfig.floodWaitUntil - Date.now()) / 60000);
    addLog(`⛔ به دلیل مسدودیت قبلی توسط تلگرام، راه‌اندازی ربات تا ${remainingMinutes} دقیقه دیگر موقتاً مسدود است. لطفاً از کلید استارت پیاپی پرهیز کنید.`, "error");
    return;
  }
  
  addLog("در حال راه‌اندازی ربات تلگرام مجهز به پروتکل MTProto...", "info");
  
  try {
    const sessionString = currentConfig.telegramSession || "";
    telegramClient = new TelegramClient(new StringSession(sessionString), API_ID, API_HASH, {
      connectionRetries: 5,
    });
    
    await telegramClient.start({
      botAuthToken: currentConfig.botToken,
    });
    
    // Save session string to avoid FloodWait from botAuthToken repeatedly
    if (telegramClient.session.save) {
        const newSessionStr = telegramClient.session.save() as unknown as string;
        if (newSessionStr && newSessionStr !== sessionString) {
          currentConfig.telegramSession = newSessionStr;
          try {
             const fs = require("fs");
             const CONFIG_FILE = require("path").join(process.cwd(), "data", "config.json");
             fs.writeFileSync(CONFIG_FILE, JSON.stringify(currentConfig, null, 2), "utf-8");
          } catch(e) {}
        }
    }
    
    addLog("اتصال ربات به تلگرام با موفقیت برقرار شد!", "success");
    
    // Register message handler
    telegramClient.addEventHandler(handleNewMessage, new NewMessage({}));

    // Register callback query handler for glassy inline buttons
    telegramClient.addEventHandler(async (event: any) => {
      try {
        if (event && event.className === "UpdateBotCallbackQuery") {
          const query = event;
          const data = query.data ? query.data.toString() : "";
          const peer = query.peer;
          const msgId = query.msgId;
          
          // Let's acknowledge the callback immediately so it doesn't spin
          await telegramClient!.invoke(
            new Api.messages.SetBotCallbackAnswer({
              queryId: query.queryId,
              cacheTime: 1,
            })
          ).catch(() => {});
          
          if (!data) return;
          
          if (data === "stats") {
            const stats = getBotStatus();
            const saEmail = stats.clientEmail || "ثبت نشده";
            const totalFiles = currentTransfers.length;
            const activeTransfersCount = currentTransfers.filter(t => t.status === "downloading" || t.status === "uploading").length;
            
            await telegramClient!.sendMessage(peer, {
              message: `📊 **آمار و وضعیت فعلی سیستم سنجاق طلایی**\n\n` +
                `🟢 **وضعیت ربات:** در حال اجرا و آنلاین\n` +
                `🔗 **اتصال تلگرام:** برقرار ✅\n` +
                `☁️ **اتصال درایو گوگل:** ${stats.driveConnected ? "برقرار ✅" : "ناموفق ❌"}\n` +
                `📧 **مسئول درایو (سرویس اکانت):** \`${saEmail}\`\n\n` +
                `📥 **آمار انتقالات:**\n` +
                `• تعداد انتقالات کل: \`${totalFiles}\` فایل\n` +
                `• در حال انتقال همزمان: \`${activeTransfersCount}\` فایل\n\n` +
                `💡 برای انتقال، کافیست هر فایل یا ویدیو یا عکسی را مستقیماً برای من فوروارد کنید!`,
              replyTo: msgId,
            }).catch(() => {});
            
          } else if (data === "quota_help") {
            const stats = getBotStatus();
            const saEmail = stats.clientEmail || "ایمیل سرویس اکانت";
            
            await telegramClient!.sendMessage(peer, {
              message: `⚠️ **راهنمای جامع حل خطای Quota Limit (فضای هارد گوگل درایو)**\n\n` +
                `گوگل به حساب‌های سرویس اکانت (Service Account) به طور پیش‌فرض فضای مستقل با حجم صفر (0) بایت تخصیص می‌دهد. به همین دلیل آپلود مستقیم روی درایو شخصی آن‌ها بلافاصله با شکست مواجه می‌شود.\n\n` +
                `*💡 راه حل نهایی و ۱۰۰٪ تضمینی:* \n` +
                `۱. در گوگل درایو خود یک **Shared Drive (درایو مشترک / تیم درایو)** بسازید.\n` +
                `۲. یک پوشه مقصد در آن بسازید یا خود مسیر روت آن Shared Drive را انتخاب کنید.\n` +
                `۳. آدرس جیمیل سرویس اکانت ربات خود یعنی:\n` +
                `   \`${saEmail}\`\n` +
                `   را به عنوان عضو با دسترسی **Editor (ویرایشگر) یا Content Manager** به آن Shared Drive اضافه کنید.\n` +
                `۴. شناسه پوشه (Folder ID) را در پنل وب دشبورد ذخیره نمایید.\n\n` +
                `با این کار فرآیند انتقال بدون کسر فضا از سرویس اکانت انجام خواهد شد!`,
              replyTo: msgId,
            }).catch(() => {});
            
          } else if (data === "recent_logs") {
            const briefLogs = currentLogs.slice(0, 5).map(l => {
              const emoji = l.type === "success" ? "✅" : l.type === "error" ? "❌" : "ℹ️";
              return `${emoji} [${new Date(l.timestamp).toLocaleTimeString("fa-IR")}] ${l.message}`;
            }).join("\n\n");
            
            await telegramClient!.sendMessage(peer, {
              message: `📝 **آخرین گزارش‌های ثبت شده در سیستم:**\n\n${briefLogs || "هیچ لاگی ثبت نشده است."}`,
              replyTo: msgId,
            }).catch(() => {});
          }
        }
      } catch (err) {
        console.error("Error in Callback Query handler:", err);
      }
    });
    
    isBotRunning = true;
    addLog("ربات فعال شد و آماده دریافت فایل‌ها می‌باشد.", "success");
  } catch (err: any) {
    isBotRunning = false;
    telegramClient = null;
    let errMsg = err.message || "خطا در برقراری ارتباط با پلتفرم تلگرام";
    
    if (errMsg.includes("A wait of") || errMsg.includes("FloodWaitError")) {
      const waitMatch = errMsg.match(/A wait of (\d+) seconds/i);
      const seconds = waitMatch ? parseInt(waitMatch[1]) : 0;
      const minutes = Math.ceil(seconds / 60);
      
      if (seconds > 0) {
        currentConfig.floodWaitUntil = Date.now() + (seconds * 1000);
        try {
          const fs = require("fs");
          const CONFIG_FILE = require("path").join(process.cwd(), "data", "config.json");
          fs.writeFileSync(CONFIG_FILE, JSON.stringify(currentConfig, null, 2), "utf-8");
        } catch(e) {}
      }

      errMsg = `⛔ تلگرام به دلیل تلاش‌های مکرر، اتصال شما را موقتاً مسدود کرده است. سیستم تا ${minutes > 0 ? minutes + " دقیقه" : "کمی"} دیگر قفل شد. لطفاً به هیچ وجه دکمه استارت را نزنید و صبر کنید.`;
    }

    addLog(`خطا در راه‌اندازی ربات تلگرام: ${errMsg}`, "error");
    throw err;
  }
}

// Stop bot
export async function stopBot(): Promise<void> {
  if (!isBotRunning && !telegramClient) {
    return;
  }
  
  addLog("در حال متوقف‌سازی ربات تلگرام...", "info");
  
  try {
    if (telegramClient) {
      await telegramClient.destroy();
      telegramClient = null;
    }
    isBotRunning = false;
    addLog("ربات تلگرام با موفقیت متوقف شد.", "info");
  } catch (err: any) {
    addLog(`خطا در متوقف ساختن ربات: ${err.message}`, "error");
  }
}

// Auto start bot on server startup if configurations already exist
setTimeout(async () => {
  if (currentConfig && currentConfig.botToken && (currentConfig.serviceAccount || currentConfig.oauthTokens) && currentConfig.folderId) {
    try {
      await startBot();
    } catch {
      // already logged
    }
  }
}, 1000);

// Auto-Troubleshooter Implementation
export interface DiagnosticItem {
  id: string;
  name: string;
  status: "success" | "warning" | "error";
  message: string;
  remedy: string;
}

export interface TroubleshootResult {
  success: boolean;
  repaired: boolean;
  issuesFixed: string[];
  diagnostics: DiagnosticItem[];
}

export async function troubleshootSystem(): Promise<TroubleshootResult> {
  const diagnostics: DiagnosticItem[] = [];
  const issuesFixed: string[] = [];
  let repaired = false;

  if (!currentConfig) {
    return {
      success: false,
      repaired: false,
      issuesFixed: [],
      diagnostics: [
        {
          id: "config_loaded",
          name: "بررسی وجود تنظیمات سیستم",
          status: "error",
          message: "هیچ تنظیماتی در سرور ثبت نشده است.",
          remedy: "لطفاً مقادیر خواسته شده را در پنل پایین وارد کرده و بر روی دکمه ذخیره کلیک کنید."
        }
      ]
    };
  }

  const authType = currentConfig.authType || "service_account";
  let credentialsValid = false;
  let clientEmail = "";

  if (authType === "service_account") {
    // 1. Service Account JSON Validation & Repair
    let saValid = false;
    try {
      const rawSA = currentConfig.serviceAccount;
      const repairedSA = attemptRepairJson(rawSA);
      
      if (rawSA !== repairedSA) {
        currentConfig.serviceAccount = repairedSA;
        repaired = true;
        issuesFixed.push("فرمت ترتیبی گیومه‌ها (Curly Quotes) در فایل سرویس اکانت به صورت خودکار اصلاح شد.");
      }

      const parsed = JSON.parse(repairedSA);
      clientEmail = parsed.client_email || "";
      if (clientEmail) {
        saValid = true;
        credentialsValid = true;
        diagnostics.push({
          id: "sa_json",
          name: "فرمت کلید سرویس اکانت گوگل درایو",
          status: "success",
          message: `فایل اعتبارسنجی جیمیل با موفقیت تحلیل شد. ایمیل مسئول: ${clientEmail}`,
          remedy: ""
        });
      } else {
        diagnostics.push({
          id: "sa_json",
          name: "فرمت کلید سرویس اکانت گوگل درایو",
          status: "error",
          message: "فرمت کلید معتبر است اما مشخصه client_email در آن یافت نشد.",
          remedy: "لطفاً فایل JSON معتبری که مستقیماً از بخش Keys در گوگل کنسول کلود دانلود نموده‌اید را مجدداً آپلود یا کپی نمایید."
        });
      }
    } catch (err: any) {
      diagnostics.push({
        id: "sa_json",
        name: "فرمت کلید سرویس اکانت گوگل درایو",
        status: "error",
        message: `خطا در خواندن فایل کلید JSON: ${err.message}`,
        remedy: "کد کپی شده در کادر سرویس اکانت اشکال املایی دارد. مطمئن شوید متن کامل کلید با تمام کروشه‌ها {} کپی شده باشد."
      });
    }
  } else {
    // User OAuth 2.0 validation
    if (currentConfig.oauthClientId && currentConfig.oauthClientSecret) {
      diagnostics.push({
        id: "oauth_config",
        name: "پیکربندی کلاینت اکانت شخصی (OAuth)",
        status: "success",
        message: "شناسه (Client ID) و رمز (Client Secret) اکانت شخصی وارد شده است.",
        remedy: ""
      });
      
      if (currentConfig.oauthTokens && currentConfig.oauthTokens.refresh_token) {
        credentialsValid = true;
        diagnostics.push({
          id: "oauth_token_conn",
          name: "وضعیت اتصال به حساب گوگل من",
          status: "success",
          message: "ورود به حساب گوگل با موفقیت انجام شده و توکن‌های دسترسی دائم فعال هستند. ✅",
          remedy: ""
        });
      } else {
        diagnostics.push({
          id: "oauth_token_conn",
          name: "وضعیت اتصال به حساب گوگل من",
          status: "error",
          message: "لطفاً دکمه «ورود به حساب گوگل و ثبت دسترسی» را کلیک کنید تا ربات دسترسی پیدا کند.",
          remedy: "ابتدا تنظیمات کلاینت را ذخیره کنید، سپس از طریق دکمه ورود در صفحه کلیک کرده و مجوز دهید."
        });
      }
    } else {
      diagnostics.push({
        id: "oauth_config",
        name: "پیکربندی کلاینت اکانت شخصی (OAuth)",
        status: "error",
        message: "شناسه (Client ID) یا رمز (Client Secret) وارد نشده است.",
        remedy: "به منظور فعال‌سازی اتصال با حساب گوگل واقعی خود، ابتدا جفت‌کلیدهای کلاینت آیدی و سکرت را بسازید."
      });
    }
  }

  // 2. Google Drive Folder ID Validation & URL Auto-repair
  let folderIdValid = false;
  if (currentConfig.folderId) {
    const rawFolderId = currentConfig.folderId;
    const cleanedFolderId = extractFolderIdFromUrl(rawFolderId);
    
    if (rawFolderId !== cleanedFolderId) {
      currentConfig.folderId = cleanedFolderId;
      repaired = true;
      issuesFixed.push(`آدرس کامل پوشه به شناسه ناب و صحیح تبدیل گردید: "${cleanedFolderId}"`);
    }

    if (/^[a-zA-Z0-9_\-]+$/.test(cleanedFolderId) && cleanedFolderId.length >= 10) {
      folderIdValid = true;
      diagnostics.push({
        id: "folder_id_format",
        name: "فرمت ساختاری شناسه پوشه درایو",
        status: "success",
        message: `شناسه پوشه معتبر است: ${cleanedFolderId}`,
        remedy: ""
      });
    } else {
      diagnostics.push({
        id: "folder_id_format",
        name: "فرمت ساختاری شناسه پوشه درایو",
        status: "error",
        message: "شناسه پوشه وارد شده حاوی مقادیر یا کاراکترهای غیرمجاز است.",
        remedy: "پوشه ایجاد شده در درایو را باز کنید و فقط بخش شناسه (رشته بعد از folders/) را قرار دهید."
      });
    }
  } else {
    diagnostics.push({
      id: "folder_id_format",
      name: "فرمت ساختاری شناسه پوشه درایو",
      status: "error",
      message: "شناسه پوشه خالی است.",
      remedy: "لطفاً شناسه پوشه خود در گوگل درایو را وارد کنید."
    });
  }

  // If auto-healed things exist, save them back
  if (repaired) {
    try {
      fs.writeFileSync(CONFIG_FILE, JSON.stringify(currentConfig, null, 2), "utf-8");
      addLog("سیستم عیب‌یاب پلتفرم پرونده‌ها را برای اعمال اصلاحات خودکار بازنویسی کرد.", "success");
      initDriveService(currentConfig);
    } catch {
      // ignore
    }
  }

  // 3. Drive Active Connection & Permissions Check
  if (credentialsValid && folderIdValid) {
    try {
      let drive;
      if (authType === "user_oauth") {
        const oauth2Client = new google.auth.OAuth2(
          currentConfig.oauthClientId,
          currentConfig.oauthClientSecret
        );
        oauth2Client.setCredentials(currentConfig.oauthTokens!);
        drive = google.drive({ version: "v3", auth: oauth2Client });
      } else {
        const creds = JSON.parse(currentConfig.serviceAccount);
        const auth = new google.auth.GoogleAuth({
          credentials: creds,
          scopes: ["https://www.googleapis.com/auth/drive"],
        });
        drive = google.drive({ version: "v3", auth });
      }
      
      const response = await drive.files.get({
        fileId: currentConfig.folderId,
        fields: "id, name, capabilities",
        supportsAllDrives: true,
      });

      // Try to create a tiny temporary test file to verify quota/write support
      let quotaCheckPassed = false;
      let testFileId = "";
      try {
        const testUpload = await drive.files.create({
          requestBody: {
            name: "health_check_temp.txt",
            parents: [currentConfig.folderId],
          },
          media: {
            mimeType: "text/plain",
            body: "health_check_verification",
          },
          fields: "id",
          supportsAllDrives: true,
        });
        testFileId = testUpload.data.id || "";
        quotaCheckPassed = true;
        
        // Clean up the test file
        if (testFileId) {
          await drive.files.delete({
            fileId: testFileId,
            supportsAllDrives: true,
          }).catch(() => {});
        }
      } catch (uploadErr: any) {
        const upMsg = uploadErr.message || "";
        if (upMsg.toLowerCase().includes("quota") || upMsg.toLowerCase().includes("storage quota")) {
          throw new Error("storage_quota_limit");
        } else {
          throw uploadErr;
        }
      }
      
      diagnostics.push({
        id: "drive_api_conn",
        name: "بررسی زنده ارتباط و سطح دسترسی با گوگل درایو",
        status: "success",
        message: `ارتباط برقرار است! دسترسی خواندن و نوشتن پوشه "${response.data.name}" با موفقیت تایید شد.`,
        remedy: ""
      });
    } catch (err: any) {
      const errMsg = err.message || "";
      let remedyTip = authType === "service_account"
        ? "لطفاً ایمیل اختصاصی سرویس را کپی کرده و پوشه گوگل درایو را با آن Share و روی Editor تنظیم کنید."
        : "خطای دسترسی درایو: لطفا بررسی کنید پوشه با آدرس درایو شناسه یکسانی دارد و به صورت عمومی یا متعلق به شما تنظیم شده است.";
      
      if (errMsg === "storage_quota_limit" || errMsg.toLowerCase().includes("quota") || errMsg.toLowerCase().includes("storage quota")) {
        if (authType === "service_account") {
          remedyTip = `❌ **خطای عدم وجود فضا در سرویس اکانت (Service Agent Quota Limit):** شما از پوشه عادی My Drive استفاده می‌کنید. گوگل حجم درایو سرویس‌اکانت‌ها را صفر قرار داده است.\n\n` +
            `**راه حل ۱۰۰٪ تضمینی:**\n` +
            `۱. در گوگل درایو خود یک **Shared Drive (درایو مشترک)** با زدن دکمه New > Shared Drive بسازید.\n` +
            `۲. ایمیل سرویس ربات یعنی \`${clientEmail}\` را به عنوان عضو با دسترسی **Editor (ویرایشگر)** به این Shared Drive اضافه کنید.\n` +
            `۳. یک پوشه در آن ساخته و ID آن پوشه را در پنل پایین به عنوان شناسه پوشه تنظیم و ذخیره نمایید.\n\n` +
            `💡 **یا جایگزین راحت‌تر:** تب پیکربندی بالا را روی «حساب شخصی گوگل (OAuth)» قرار دهید تا فایل‌ها مستقیم در حساب شخصی خودتان بدون محدودیت آپلود شوند!`;
        } else {
          remedyTip = `❌ **خطای کمبود فضا در درایو شخصی شما:** فضای ذخیره‌سازی گوگل درایو شخصی شما پر شده است. لطفاً فایل‌های بدون استفاده را پاک کنید تا فضا آزاد شود.`;
        }
      } else if (errMsg.includes("invalid_grant") || errMsg.includes("auth")) {
        remedyTip = authType === "service_account"
          ? "کلید گوگل درایو منقضی شده یا اشتباه است. لطفاً کدهای محتوای credentials.json را برسی نمایید."
          : "کلیدهای OAuth یا توکن در دسترسی منقضی شده‌اند. لطفاً مجدداً دکمه ورود به حساب گوگل را کلیک کنید تا توکنی تازه دریافت شود.";
      } else if (err.status === 404 || errMsg.toLowerCase().includes("not found")) {
        remedyTip = authType === "service_account"
          ? `خطای پوشه ۴۰۴: این پوشه متعلق به حساب شماست و ربات هیچ دسترسی به آن ندارد. علت اصلی: شما پوشه را با ایمیل سرویس یعنی "${clientEmail}" به عنوان Editor به اشتراک نذاشته‌اید! لطفاً دسترسی اشتراک‌گذاری پوشه درایو را به این ایمیل اعطا فرمایید.`
          : `خطای پوشه ۴۰۴: پوشه مشخص شده یافت نشد یا حساب شما حق دسترسی به آن را ندارد. لطفاً شناسه فرم ویرایشگر را به درستی بررسی فرمایید.`;
      }
      
      diagnostics.push({
        id: "drive_api_conn",
        name: "بررسی زنده ارتباط و سطح دسترسی با گوگل درایو",
        status: "error",
        message: errMsg === "storage_quota_limit"
          ? `خطای محدودیت فضا (Quota Limit) شناسایی شد.`
          : `عدم برقراری ارتباط زنده با گوگل درایور: ${errMsg}`,
        remedy: remedyTip
      });
    }
  } else {
    diagnostics.push({
      id: "drive_api_conn",
      name: "بررسی زنده ارتباط و سطح دسترسی با گوگل درایو",
      status: "warning",
      message: "به علت وجود نقص در فیلدهای اصلی یا عدم لاگین، آزمایش سطح دسترسی امکان‌پذیر نیست.",
      remedy: "ابتدا خطاهای فایل سرویس اکانت / گوگل شخصی یا شناسه پوشه را برطرف کنید."
    });
  }

  // 4. Telegram Bot Token Syntax Check
  if (currentConfig.botToken) {
    const isTokenFormatOk = /^\d+:[a-zA-Z0-9_\-]+$/.test(currentConfig.botToken.trim());
    if (isTokenFormatOk) {
      diagnostics.push({
        id: "tg_token_format",
        name: "فرمت ساختاری توکن ربات تلگرام",
        status: "success",
        message: "فرمت توکن صحیح است و با استانداردهای تلگرام همخوانی دارد.",
        remedy: ""
      });
    } else {
      diagnostics.push({
        id: "tg_token_format",
        name: "فرمت ساختاری توکن ربات تلگرام",
        status: "error",
        message: "فرمت توکن نامعتبر است.",
        remedy: "توکن ربات تلگرام باید شامل شناسه عددی به همراه علامت دونقطه و رشته متنی باشد. لطفاً از پیام @BotFather به طور دقیق کپی کنید."
      });
    }
  } else {
    diagnostics.push({
      id: "tg_token_format",
      name: "فرمت ساختاری توکن ربات تلگرام",
      status: "error",
      message: "توکن تلگرام خالی است.",
      remedy: "توکن اخذ شده از @BotFather را در فیلدهای تنظیمات پایین وارد و ثبت کنید."
    });
  }

  // 5. Telegram Live Connection Status
  if (isBotRunning && telegramClient && telegramClient.connected) {
    diagnostics.push({
      id: "tg_live_conn",
      name: "وضعیت آنلاین بودن موتور MTProto تلگرام",
      status: "success",
      message: "پروتکل MTProto با موفقیت متصل است! ربات فعال و آماده انتقال فایل‌هاست.",
      remedy: ""
    });
  } else {
    diagnostics.push({
      id: "tg_live_conn",
      name: "وضعیت آنلاین بودن موتور MTProto تلگرام",
      status: "warning",
      message: "در حال حاضر موتور ارتباطی ربات به تلگرام فعال نیست.",
      remedy: "پس از اصلاح تنظیمات فوق، بر روی دکمه «شروع ربات» کلیک کنید تا متصل و آماده شود."
    });
  }

  return {
    success: diagnostics.every(d => d.status !== "error"),
    repaired,
    issuesFixed,
    diagnostics
  };
}
