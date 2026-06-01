/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { google } from "googleapis";
import {
  getConfig,
  saveConfig,
  getBotStatus,
  testDriveConnection,
  getTransfers,
  getLogs,
  clearTransferHistory,
  startBot,
  stopBot,
  addLog,
  troubleshootSystem,
  saveOAuthTokens,
} from "./server/bot-worker.js";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware to parse JSON bodies
  app.use(express.json({ limit: "50mb" }));

  // API Routes
  app.get("/api/config", (req, res) => {
    try {
      const config = getConfig();
      if (config) {
        res.json({
          botToken: config.botToken,
          folderId: config.folderId,
          authType: config.authType || "service_account",
          hasServiceAccount: !!config.serviceAccount,
          oauthClientId: config.oauthClientId || "",
          oauthClientSecret: config.oauthClientSecret ? "********" : "",
          hasOauthTokens: !!(config.oauthTokens && config.oauthTokens.refresh_token),
        });
      } else {
        res.json(null);
      }
    } catch (err: any) {
      console.error("Error in GET /api/config:", err);
      res.status(500).json({ error: err.message || "خطا در دریافت تنظیمات" });
    }
  });

  app.post("/api/config", (req, res) => {
    const { botToken, folderId, serviceAccount, authType, oauthClientId, oauthClientSecret } = req.body;
    if (!botToken || !folderId) {
      res.status(400).json({ error: "فیلدهای توکن ربات و شناسه پوشه الزامی هستند." });
      return;
    }

    try {
      const email = saveConfig({
        botToken,
        folderId,
        authType: authType || "service_account",
        serviceAccount: serviceAccount || "",
        oauthClientId: oauthClientId || "",
        oauthClientSecret: oauthClientSecret || "",
      });
      res.json({ success: true, email });
    } catch (err: any) {
      res.status(400).json({ error: err.message || "خطا در ثبت تنظیمات" });
    }
  });

  app.get("/api/status", (req, res) => {
    try {
      res.json(getBotStatus());
    } catch (err: any) {
      console.error("Error in GET /api/status:", err);
      res.status(500).json({ error: err.message || "خطا در دریافت وضعیت ربات" });
    }
  });

  app.get("/api/logs", (req, res) => {
    try {
      res.json(getLogs());
    } catch (err: any) {
      console.error("Error in GET /api/logs:", err);
      res.status(500).json({ error: err.message || "خطا در دریافت لاگ‌ها" });
    }
  });

  app.get("/api/transfers", (req, res) => {
    try {
      res.json(getTransfers());
    } catch (err: any) {
      console.error("Error in GET /api/transfers:", err);
      res.status(500).json({ error: err.message || "خطا در دریافت لیست انتقالات" });
    }
  });

  app.post("/api/bot/clear-history", (req, res) => {
    try {
      clearTransferHistory();
      res.json({ success: true });
    } catch (err: any) {
      console.error("Error in POST /api/bot/clear-history:", err);
      res.status(500).json({ error: err.message || "خطا در پاکسازی تاریخچه" });
    }
  });

  app.post("/api/bot/start", async (req, res) => {
    try {
      await startBot();
      res.json({ success: true, status: getBotStatus() });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "خطا در راه‌اندازی ربات" });
    }
  });

  app.post("/api/bot/stop", async (req, res) => {
    try {
      await stopBot();
      res.json({ success: true, status: getBotStatus() });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "خطا در متوقف ساختن ربات" });
    }
  });

  app.post("/api/test-drive", async (req, res) => {
    try {
      const result = await testDriveConnection();
      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || "خطا در آزمایش اتصال گوگل درایو" });
    }
  });

  app.post("/api/bot/troubleshoot", async (req, res) => {
    try {
      const result = await troubleshootSystem();
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "خطا در فرآیند اشکال‌یابی خودکار سیستم" });
    }
  });

  // Helper to generate redirect URI matching the outer proxy URL
  const getRedirectUri = (req: express.Request) => {
    const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol || "http";
    let host = (req.headers["x-forwarded-host"] as string) || req.get("host") || "localhost:3000";
    // Check if running on cloud run dev environment (which is always HTTPS externally)
    const isCloudRun = host.includes("run.app") || host.includes("google.com") || proto === "https";
    const finalProto = isCloudRun ? "https" : proto;
    return `${finalProto}://${host}/api/oauth/google/callback`;
  };

  // Google OAuth Auth URL endpoint
  app.get("/api/oauth/google/auth-url", (req, res) => {
    try {
      const config = getConfig();
      if (!config || !config.oauthClientId || !config.oauthClientSecret) {
        res.status(400).json({ error: "لطفاً ابتدا کدهای Client ID و Client Secret را ذخیره کنید." });
        return;
      }
      const redirectUri = getRedirectUri(req);
      const oauth2Client = new google.auth.OAuth2(
        config.oauthClientId,
        config.oauthClientSecret,
        redirectUri
      );
      const authUrl = oauth2Client.generateAuthUrl({
        access_type: "offline",
        prompt: "consent", // Force Google to return a refresh_token
        scope: ["https://www.googleapis.com/auth/drive"],
      });
      res.json({ url: authUrl });
    } catch (err: any) {
      console.error("Error generating OAuth URL:", err);
      res.status(500).json({ error: err.message || "خطا در تولید پیوند احراز هویت" });
    }
  });

  // Google OAuth Callback endpoint
  app.get("/api/oauth/google/callback", async (req, res) => {
    const { code } = req.query;
    if (!code) {
      res.status(400).send("کد تایید Google OAuth دریافت نشد.");
      return;
    }
    try {
      const config = getConfig();
      if (!config || !config.oauthClientId || !config.oauthClientSecret) {
        res.status(400).send("تنظیمات کلاینت یافت نشد.");
        return;
      }
      const redirectUri = getRedirectUri(req);
      const oauth2Client = new google.auth.OAuth2(
        config.oauthClientId,
        config.oauthClientSecret,
        redirectUri
      );
      
      const { tokens } = await oauth2Client.getToken(code as string);
      
      // Save tokens to config
      saveOAuthTokens(tokens);
      
      // Send beautiful success page in Persian that closes itself
      res.send(`
        <html>
          <head>
            <meta charset="utf-8"/>
            <title>اتصال موفقیت‌آمیز حساب گوگل شخصی</title>
          </head>
          <body style="background: #121212; color: #fff; font-family: system-ui, -apple-system, sans-serif; text-align: center; padding: 60px 20px; direction: rtl;">
            <div style="background: #1e1e1e; border: 1px solid #333; padding: 40px; border-radius: 12px; display: inline-block; max-width: 500px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
              <div style="font-size: 60px; margin-bottom: 20px;">🎉</div>
              <h2 style="color: #22c55e; margin-top: 0; font-weight: 800; font-size: 24px;">اتصال موفقیت‌آمیز به گوگل درایو!</h2>
              <p style="color: #bbb; line-height: 1.6; font-size: 15px;">حساب گوگل شخصی شما با موفقیت به ربات متصل شد تا فایل‌ها مستقیماً در درایو شما ذخیره شوند.</p>
              <p style="color: #eab308; font-weight: bold; font-size: 13px; margin-top: 20px; background: rgba(234,179,8,0.1); padding: 10px; border-radius: 6px; border: 1px dashed rgba(234,179,8,0.2);">
                حالا می‌توانید این پنجره را ببندید و در پنل مدیریت ربات، آزمایش سطح دسترسی یا دکمه شروع ربات را کلیک کنید.
              </p>
              <p style="color: #666; font-size: 12px; margin-top: 30px;">این پنجره تا چند ثانیه دیگر به طور خودکار بسته خواهد شد...</p>
            </div>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'GOOGLE_OAUTH_SUCCESS' }, '*');
                setTimeout(() => window.close(), 2000);
              } else {
                setTimeout(() => window.location.href = '/', 3000);
              }
            </script>
          </body>
        </html>
      `);
    } catch (err: any) {
      console.error("OAuth Exchange failure:", err);
      res.status(500).send("خطا در تبادل توکن گوگل: " + (err.message || err));
    }
  });

  // Google OAuth Manual Code or Refresh Token submission endpoint
  app.post("/api/oauth/google/manual", async (req, res) => {
    const { authCode, refreshToken } = req.body;
    try {
      const config = getConfig();
      if (!config || !config.oauthClientId || !config.oauthClientSecret) {
        res.status(400).json({ error: "لطفاً ابتدا کدهای Client ID و Client Secret را تکمیل و ذخیره کنید تا ارتباط دستی برقرار شود." });
        return;
      }

      if (refreshToken) {
        const tokens = {
          access_token: "",
          refresh_token: refreshToken.trim(),
          expiry_date: 0,
        };
        saveOAuthTokens(tokens);
        res.json({ success: true, message: "توکن نوسازی دائم (Refresh Token) دستی با موفقیت ثبت شد." });
        return;
      }

      if (authCode) {
        const redirectUri = getRedirectUri(req);
        const oauth2Client = new google.auth.OAuth2(
          config.oauthClientId,
          config.oauthClientSecret,
          redirectUri
        );
        const { tokens } = await oauth2Client.getToken(authCode.trim());
        saveOAuthTokens(tokens);
        res.json({ success: true, message: "کد تایید دستی با موفقیت تبادل و فعال‌سازی انجام شد." });
        return;
      }

      res.status(400).json({ error: "لطفاً کد تایید یا توکن بازنشانی دستی را وارد نمایید." });
    } catch (err: any) {
      console.error("Manual token register error:", err);
      res.status(500).json({ error: err.message || "خطا در تبادل یا ثبت دستی اطلاعات" });
    }
  });

  // Serve Vite Frontend in Dev or Production Build in Deployed environment
  if (process.env.NODE_ENV !== "production") {
    addLog("در حال راه‌اندازی سرور توسعه Vite...", "info");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    addLog("در حال راه‌اندازی سرور توزیع محصول (Production).", "info");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", async () => {
    console.log(`[Server] Running on http://localhost:${PORT}`);
    addLog(`سرور وب با موفقیت روی پورت ${PORT} راه‌اندازی شد.`, "success");
    try {
      const config = getConfig();
      if (config && config.botToken) {
        addLog("در حال راه‌اندازی خودکار ربات در استارت‌آپ...", "info");
        await startBot();
      }
    } catch (e: any) {
      console.error("Auto-start bot failed:", e);
    }
  });
}

startServer().catch((err) => {
  console.error("Critical server crash:", err);
});
