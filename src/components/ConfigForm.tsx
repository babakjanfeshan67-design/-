/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Save, Settings, Key, FolderOpen, ShieldCheck, Mail, ClipboardCopy, Loader2, CheckCircle, ChevronDown, ChevronUp } from "lucide-react";

interface ConfigFormProps {
  onSaveSuccess: (email: string) => void;
  savedEmail: string;
}

export default function ConfigForm({ onSaveSuccess, savedEmail }: ConfigFormProps) {
  const [botToken, setBotToken] = useState(() => localStorage.getItem("lastBotToken") || "");
  const [folderId, setFolderId] = useState(() => localStorage.getItem("lastFolderId") || "");
  const [authType, setAuthType] = useState<"service_account" | "user_oauth">(() => (localStorage.getItem("lastAuthType") as any) || "service_account");
  const [serviceAccountStr, setServiceAccountStr] = useState(() => localStorage.getItem("lastServiceAccountStr") || "");
  const [oauthClientId, setOauthClientId] = useState(() => localStorage.getItem("lastOauthClientId") || "");
  const [oauthClientSecret, setOauthClientSecret] = useState(() => localStorage.getItem("lastOauthClientSecret") || "");
  const [hasOauthTokens, setHasOauthTokens] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [clientEmail, setClientEmail] = useState(savedEmail);
  const [isCopied, setIsCopied] = useState(false);
  const [hasStoredSA, setHasStoredSA] = useState(false);
  const [manualRefreshToken, setManualRefreshToken] = useState("");
  const [manualAuthCode, setManualAuthCode] = useState("");
  const [isManualSubmitting, setIsManualSubmitting] = useState(false);

  const [isExpanded, setIsExpanded] = useState(false);

  // Load existing config on mount
  useEffect(() => {
    fetch("/api/config")
      .then((res) => {
        if (res.ok) return res.json();
        return null;
      })
      .then((data) => {
        if (data) {
          setBotToken(data.botToken || "");
          setFolderId(data.folderId || "");
          setAuthType(data.authType || "service_account");
          if (data.hasServiceAccount) {
            setHasStoredSA(true);
            setServiceAccountStr("********");
          }
          setOauthClientId(data.oauthClientId || "");
          if (data.oauthClientSecret === "********") {
            setOauthClientSecret("********");
          }
          setHasOauthTokens(data.hasOauthTokens || false);
          
          // Auto-collapse if we have tokens (setup complete)
          if (data.botToken && data.folderId && (data.hasServiceAccount || data.hasOauthTokens)) {
            setIsExpanded(false);
          } else {
            setIsExpanded(true);
          }
        } else {
          setIsExpanded(true);
        }
      })
      .catch((err) => console.error("Error loading config:", err));
  }, []);

  // Listen to Google OAuth Success Message from Popup
  useEffect(() => {
    const handleOAuthMessage = (event: MessageEvent) => {
      if (event.data?.type === "GOOGLE_OAUTH_SUCCESS") {
        setHasOauthTokens(true);
        setMessage({ text: "ورود به حساب تک کاره و تفویض سطح دسترسی با موفقیت تایید شد! 🎉", type: "success" });
        onSaveSuccess("اکانت شخصی گوگل فعال است");
      }
    };
    window.addEventListener("message", handleOAuthMessage);
    return () => window.removeEventListener("message", handleOAuthMessage);
  }, [onSaveSuccess]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        // Verify JSON type
        const parsed = JSON.parse(text);
        if (parsed.client_email) {
          setServiceAccountStr(text);
          setClientEmail(parsed.client_email);
          setHasStoredSA(true);
          setMessage({ text: "فایل سرویس اکانت با موفقیت آپلود و تایید شد.", type: "success" });
        } else {
          setMessage({ text: "فایل سرویس اکانت معتبر نیست. مقدار client_email موجود نیست.", type: "error" });
        }
      } catch {
        setMessage({ text: "فایل آپلود شده معتبر نیست (فرمت JSON نیست).", type: "error" });
      }
    };
    reader.readAsText(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);
    setIsSaved(false);

    if (!botToken || !folderId) {
      setMessage({ text: "لطفاً مقادیر توکن ربات و شناسه پوشه را وارد نمایید.", type: "error" });
      setIsLoading(false);
      return;
    }

    if (authType === "service_account" && !serviceAccountStr && !hasStoredSA) {
      setMessage({ text: "لطفاً فایل کلید سرویس اکانت را آپلود کرده یا کدهای آن را پیست کنید.", type: "error" });
      setIsLoading(false);
      return;
    }

    if (authType === "user_oauth" && (!oauthClientId || !oauthClientSecret)) {
      setMessage({ text: "لطفاً فیلدهای کلاینت آیدی و سکرت گوگل درایو شخصی را وارد نمایید.", type: "error" });
      setIsLoading(false);
      return;
    }

    let rawSa = serviceAccountStr;
    if (!rawSa && hasStoredSA) {
      rawSa = "********";
    }

    let rawSecret = oauthClientSecret;

    try {
      const res = await fetch("/api/config", {
         method: "POST",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify({
           botToken,
           folderId,
           authType,
           serviceAccount: authType === "service_account" ? rawSa : "",
           oauthClientId: authType === "user_oauth" ? oauthClientId : "",
           oauthClientSecret: authType === "user_oauth" ? rawSecret : "",
         }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "ذخیره تنظیمات با شکست مواجه شد.");
      }

      // Save to local storage to persist across container restarts
      localStorage.setItem("lastBotToken", botToken);
      localStorage.setItem("lastFolderId", folderId);
      localStorage.setItem("lastAuthType", authType);
      if (authType === "service_account" && rawSa !== "********") {
        localStorage.setItem("lastServiceAccountStr", rawSa);
      }
      if (authType === "user_oauth") {
        localStorage.setItem("lastOauthClientId", oauthClientId);
        if (rawSecret !== "********") {
          localStorage.setItem("lastOauthClientSecret", rawSecret);
        }
      }

      setIsSaved(true);
      setMessage({ text: "تنظیمات با موفقیت ذخیره و فعال شدند!", type: "success" });
      
      if (authType === "service_account") {
        setHasStoredSA(true);
        if (rawSa === "********") {
          setServiceAccountStr("********");
        }
        if (data.email) {
          setClientEmail(data.email);
          onSaveSuccess(data.email);
        }
      } else {
        setClientEmail("");
        onSaveSuccess("اکانت شخصی گوگل فعال است");
      }
    } catch (err: any) {
      setMessage({ text: err.message || "خطا در برقراری ارتباط با سرور", type: "error" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setIsSigningIn(true);
      setMessage(null);
      const res = await fetch("/api/oauth/google/auth-url");
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "خطا در برقراری ارتباط با گوگل جهت لاگین");
      }
      
      const width = 600;
      const height = 700;
      const left = window.screen.width / 2 - width / 2;
      const top = window.screen.height / 2 - height / 2;
      
      const popup = window.open(
        data.url,
        "google_oauth_popup",
        `width=${width},height=${height},left=${left},top=${top},status=no,resizable=yes,scrollbars=yes`
      );
      
      if (!popup) {
        setMessage({ text: "مرورگر شما جلوی باز شدن پنجره پاپ‌آپ را گرفت. لطفا پاپ‌آپ را برای این سایت مجاز کنید.", type: "error" });
      }
    } catch (err: any) {
      setMessage({ text: err.message || "خطا در بارگذاری لینک احراز هویت گوگل", type: "error" });
    } finally {
      setIsSigningIn(false);
    }
  };

  const submitManualRefreshToken = async () => {
    if (!manualRefreshToken.trim()) return;
    setIsManualSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch("/api/oauth/google/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: manualRefreshToken.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "خطا در ثبت دستی رفرش توکن");
      }
      setHasOauthTokens(true);
      setManualRefreshToken("");
      setMessage({ text: data.message || "توکن دائم دستی تحت عنوان Refresh Token به کلیدها معرفی و فعال شد! 🎉", type: "success" });
      onSaveSuccess("اکانت شخصی گوگل فعال است");
    } catch (err: any) {
      setMessage({ text: err.message || "خطا در ثبت دستی توکن نوسازی", type: "error" });
    } finally {
      setIsManualSubmitting(false);
    }
  };

  const submitManualAuthCode = async () => {
    if (!manualAuthCode.trim()) return;
    setIsManualSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch("/api/oauth/google/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authCode: manualAuthCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "خطا در معامله کد احراز هویت با سرور گوگل");
      }
      setHasOauthTokens(true);
      setManualAuthCode("");
      setMessage({ text: data.message || "کد تایید دستی به همراه کلاینت‌آیدی با موفقیت تایید و فعال گردید! 🎉", type: "success" });
      onSaveSuccess("اکانت شخصی گوگل فعال است");
    } catch (err: any) {
      setMessage({ text: err.message || "خطا در تبادل کد تایید موقت گوگل", type: "error" });
    } finally {
      setIsManualSubmitting(false);
    }
  };

  const copyEmailToClipboard = () => {
    if (!clientEmail) return;
    navigator.clipboard.writeText(clientEmail);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div id="config-form" className={`bg-sophisticated-card border border-sophisticated-border rounded-sm shadow-xl transition-all duration-300 ${isExpanded ? 'p-6' : 'p-4'}`}>
      <div 
        className={`flex items-center justify-between cursor-pointer group ${isExpanded ? 'mb-6 border-b border-sophisticated-border-light pb-4' : ''}`}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-3">
          <Settings className={`w-5 h-5 transition-colors ${isExpanded ? 'text-brand-orange' : 'text-[#888] group-hover:text-white'}`} />
          <div>
            <h2 className="text-sm font-bold text-white tracking-tight">پنل تنظیمات و احراز هویت (OAuth)</h2>
            {isExpanded && <p className="text-[10px] text-[#555] font-semibold mt-0.5">اطلاعات اتصال تلگرام و گوگل درایو را در فیلدهای زیر تکمیل کنید</p>}
            {!isExpanded && <p className="text-[10px] text-[#555] font-semibold mt-0.5">برای مشاهده یا ویرایش توکن‌ها کلیک کنید</p>}
          </div>
        </div>
        <div>
          {isExpanded ? (
            <ChevronUp className="w-5 h-5 text-[#888] group-hover:text-white transition-colors" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[#888] group-hover:text-white transition-colors" />
          )}
        </div>
      </div>

      {isExpanded && (
        <>
          {/* Auth Type Tab Switcher */}
          <div className="grid grid-cols-2 bg-black gap-1 p-1 border border-sophisticated-border rounded-sm mb-6">
        <button
          type="button"
          onClick={() => {
            setAuthType("service_account");
            setMessage(null);
          }}
          className={`py-2 text-[10px] px-2 font-bold rounded-sm transition-all cursor-pointer text-center ${
            authType === "service_account"
              ? "bg-brand-orange text-black font-extrabold"
              : "text-[#888] hover:text-white"
          }`}
        >
          🔑 اتصال با سرویس اکانت (Shared Drive)
        </button>
        <button
          type="button"
          onClick={() => {
            setAuthType("user_oauth");
            setMessage(null);
          }}
          className={`py-2 text-[10px] px-2 font-bold rounded-sm transition-all cursor-pointer text-center ${
            authType === "user_oauth"
              ? "bg-brand-orange text-black font-extrabold"
              : "text-[#888] hover:text-white"
          }`}
        >
          👤 اتصال با اکانت شخصی گوگل (OAuth)
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        {/* Telegram Bot Token */}
        <div>
          <label className="block text-[11px] font-semibold text-[#888] mb-2 flex items-center gap-1.5 label-persian">
            <Key className="w-3.5 h-3.5 text-[#555] shrink-0" />
            <span>توکن ربات تلگرام (Telegram Bot Token)</span>
          </label>
          <input
            type="text"
            required
            placeholder="مثال: 123456789:ABCDefGhIJKlmNoPQRsTuvwx..."
            value={botToken}
            onChange={(e) => setBotToken(e.target.value)}
            className="w-full bg-black border border-sophisticated-border rounded-sm py-2 px-3 text-xs text-white placeholder-[#444] focus:outline-none focus:border-brand-orange transition-colors font-mono"
          />
        </div>

        {/* Google Drive Folder ID */}
        <div>
          <label className="block text-[11px] font-semibold text-[#888] mb-2 flex items-center gap-1.5 label-persian">
            <FolderOpen className="w-3.5 h-3.5 text-[#555] shrink-0" />
            <span>شناسه پوشه گوگل درایو (Google Drive Folder ID)</span>
          </label>
          <input
            type="text"
            required
            placeholder="مثال: 1xyzABC123f_klfDAsklm12_..."
            value={folderId}
            onChange={(e) => setFolderId(e.target.value)}
            className="w-full bg-black border border-sophisticated-border rounded-sm py-2 px-3 text-xs text-white placeholder-[#444] focus:outline-none focus:border-brand-orange transition-colors font-mono"
          />
        </div>

        {authType === "service_account" ? (
          /* Google Service Account JSON Input Method */
          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-[#888] mb-2 flex items-center gap-1.5 label-persian">
                <ShieldCheck className="w-3.5 h-3.5 text-[#555] shrink-0" />
                <span>کلید سرویس اکانت گوگل (محتوای فایل JSON کلید)</span>
              </label>
              
              {/* File Upload zone */}
              <div className="border border-dashed border-sophisticated-border rounded-sm p-4 bg-black flex flex-col items-center justify-center text-center hover:border-brand-orange/40 transition-colors cursor-pointer relative">
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileUpload}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                {hasStoredSA ? (
                  <>
                    <p className="text-[11px] text-brand-green mb-1 font-bold">✅ کلید سرویس اکانت از قبل ذخیره شده و فعال است</p>
                    <p className="text-[10px] text-[#555]">برای تغییر پوشه یا توکن نیازی به آپلود مجدد کلید نیست. برای ویرایش کلید، فایل جدید را اینجا بکشید.</p>
                  </>
                ) : (
                  <>
                    <p className="text-[11px] text-[#888] mb-1">برای آپلود فایل کلید <code className="bg-[#111] px-1 py-0.5 rounded-sm border border-sophisticated-border-light text-brand-orange font-mono">credentials.json</code> را اینجا بکشید یا کلیک کنید</p>
                    <p className="text-[10px] text-[#555]">تنها کدهای استاندارد JSON کلید پذیرفته می‌شود</p>
                  </>
                )}
              </div>

              <textarea
                required={!hasStoredSA}
                rows={4}
                placeholder={hasStoredSA ? "🔑 کلید سرویس اکانت از قبل ذخیره شده است. برای حفظ آن، این کاردر را خالی بگذارید؛ برای تغییر کلید، متن کلید جدید را کپی و پیست نمایید..." : "یا کدهای فایل JSON را کپی کرده و به طور کامل در این فیلد پیست کنید..."}
                value={serviceAccountStr === "********" ? "" : serviceAccountStr}
                onChange={(e) => {
                  setServiceAccountStr(e.target.value);
                  try {
                    const parsed = JSON.parse(e.target.value);
                    if (parsed.client_email) {
                      setClientEmail(parsed.client_email);
                      setHasStoredSA(true);
                    }
                  } catch {}
                }}
                className="w-full bg-black border border-sophisticated-border rounded-sm py-2 px-3 text-xs text-[#E0E0E0] placeholder-[#555] focus:outline-none focus:border-brand-orange transition-colors font-mono mt-3 resize-none"
              />
            </div>

            {/* Dynamic client email sharing helper */}
            {clientEmail && (
              <div className="bg-brand-orange/5 border border-brand-orange/15 rounded-sm p-4 space-y-2.5 mt-4">
                <div className="flex items-center gap-2 text-brand-orange text-xs font-bold">
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>نکته مهم: به اشتراک‌گذاری پوشه در گوگل درایو</span>
                </div>
                <p className="text-[11px] text-[#888] leading-relaxed">
                  حتما مطمئن شوید پوشه موردنظر خود در گوگل درایو را به اشتراک (Share) با این ایمیل گذاشته‌اید و دسترسی را روی **Editor** داده‌اید تا ربات بتواند فایل آپلود کند:
                </p>
                <div className="flex bg-black border border-sophisticated-border rounded-sm p-1.5 pl-3 items-center justify-between gap-2 overflow-hidden">
                  <span className="font-mono text-[10px] text-brand-orange truncate select-all">{clientEmail}</span>
                  <button
                    type="button"
                    onClick={copyEmailToClipboard}
                    className={`py-1 px-2.5 rounded-sm text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                      isCopied
                        ? "bg-brand-green text-black"
                        : "bg-brand-orange/10 text-brand-orange hover:bg-brand-orange/20 border border-brand-orange/25"
                    }`}
                  >
                    {isCopied ? "کپی شد!" : "کپی آدرس"}
                    {!isCopied && <ClipboardCopy className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Google User OAuth 2.0 Input Method */
          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-[#888] mb-2 flex items-center gap-1.5 label-persian">
                <Key className="w-3.5 h-3.5 text-[#555] shrink-0" />
                <span>شناسه کلاینت گوگل شخصی (Google Client ID)</span>
              </label>
              <input
                type="text"
                required={authType === "user_oauth"}
                placeholder="مثال: 1234567890-abc123def456.apps.googleusercontent.com"
                value={oauthClientId}
                onChange={(e) => setOauthClientId(e.target.value)}
                className="w-full bg-black border border-sophisticated-border rounded-sm py-2 px-3 text-xs text-white placeholder-[#444] focus:outline-none focus:border-brand-orange transition-colors font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#888] mb-2 flex items-center gap-1.5 label-persian">
                <Key className="w-3.5 h-3.5 text-[#555] shrink-0" />
                <span>رمز کلاینت گوگل شخصی (Google Client Secret)</span>
              </label>
              <input
                type="password"
                required={authType === "user_oauth" && oauthClientSecret !== "********"}
                placeholder={oauthClientSecret === "********" ? "********" : "کلید محافظ کلاینت را اینجا وارد کنید..."}
                value={oauthClientSecret === "********" ? "" : oauthClientSecret}
                onChange={(e) => setOauthClientSecret(e.target.value)}
                className="w-full bg-black border border-sophisticated-border rounded-sm py-2 px-3 text-xs text-white placeholder-[#444] focus:outline-none focus:border-brand-orange transition-colors font-mono"
              />
            </div>

            {/* Direct Redirect URI helper block */}
            <div className="bg-brand-orange/5 border border-brand-orange/15 rounded-sm p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-brand-orange text-xs font-bold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>راهنمای راه‌اندازی و آدرس پاسخ (Redirect URI)</span>
              </div>
              <p className="text-[11px] text-[#888] leading-relaxed">
                لطفاً در کنسول گوگل خود، برای ساخت Client ID به بخش **Credentials** رفته و یک **Web application** بسازید و آدرس پاسخ زیر را در بخش **Authorized redirect URIs** ذخیره کنید:
              </p>
              <div className="flex bg-black border border-sophisticated-border rounded-sm p-1.5 pl-3 items-center justify-between gap-2 overflow-hidden">
                <span className="font-mono text-[9px] text-[#22c55e] truncate select-all">
                  {window.location.origin}/api/oauth/google/callback
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/api/oauth/google/callback`);
                    alert("آدرس ریدایرکت کپی شد! حالا آن را در کنسول گوگل ذخیره کنید.");
                  }}
                  className="py-1 px-2 bg-brand-orange/10 text-brand-orange rounded-sm text-[10px] font-bold shrink-0 hover:bg-brand-orange/20 border border-brand-orange/25 cursor-pointer"
                >
                  کپی آدرس
                </button>
              </div>
              
              {/* Step wise quick indicators */}
              <div className="text-[10px] text-[#555] space-y-2 mt-2 font-semibold">
                <p>۱. پس از ثبت آدرس فوق در گوگل، مشخصات آیدی و رمز کلاینت را بالا پر کنید.</p>
                <p>۲. دکمه نارنجی «ذخیره تنظیمات» زیر را بزنید تا کلیدها در سرور نصب شوند.</p>
                <div className="bg-red-900/20 border border-red-500/30 text-red-200/80 p-2 rounded-sm mt-1">
                  <strong>نکته مهم خطای 403 (Access Denied):</strong> اگر هنگام ورود ارور ۴۰۳ دریافت کردید، در گوگل کلود کنسول به بخش <strong>OAuth consent screen</strong> بروید. اگر وضعیت اپلیکیشن شما Testing است، باید ایمیل حساب گوگلی خود را در بخش <strong>Test users</strong> (کاربران آزمایشی) اضافه کنید.
                </div>
                <p>۳. برای اتصال حساب از دو روش زیر می‌توانید استفاده کنید (روش ورود خودکار یا روش واردسازی دستی):</p>
              </div>
            </div>

            {/* Manual OAuth Direct Connection Container */}
            <div className="border border-sophisticated-border-light rounded-sm p-4 bg-black/50 space-y-3">
              <div className="text-[11px] font-bold text-[#E0E0E0] flex items-center gap-1.5 label-persian">
                <Settings className="w-3.5 h-3.5 text-brand-orange shrink-0" />
                <span>روش اتصال دستی بدون نیاز به پاپ‌آپ (حل خطای گوگل)</span>
              </div>
              <p className="text-[10px] text-[#777] leading-relaxed">
                اگر با خطای سیاست‌گذاری گوگل (Google OAuth 2.0 Policy) یا بروز مشکل در باز شدن پنجره پاپ‌آپ مواجه می شوید، دیگر نیازی به تایید اتوماتیک ندارید. مستقیم از کادرهای زیر تایید کنید:
              </p>

              {/* Direct Refresh Token Field */}
              <div className="space-y-1">
                <label className="block text-[10.5px] font-semibold text-[#888] label-persian">
                  وارد کردن مستقیم رفرش توکن دائم (Refresh Token) 
                </label>
                <div className="flex gap-2">
                  <input
                    type="password"
                    placeholder="نمونه: 1//0gX_ABC123xyz_Ref-..."
                    value={manualRefreshToken}
                    onChange={(e) => setManualRefreshToken(e.target.value)}
                    className="flex-1 bg-black border border-sophisticated-border rounded-sm py-1.5 px-3 text-[11px] text-white placeholder-[#333] focus:outline-none focus:border-brand-orange transition-colors font-mono"
                  />
                  <button
                    type="button"
                    onClick={submitManualRefreshToken}
                    disabled={isManualSubmitting || !manualRefreshToken.trim()}
                    className="py-1.5 px-3.5 bg-brand-orange/10 text-brand-orange hover:bg-brand-orange/20 border border-brand-orange/20 rounded-sm text-[10px] font-bold shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    {isManualSubmitting ? "در حال ثبت..." : "ثبت توکن دائم"}
                  </button>
                </div>
                <p className="text-[9px] text-[#555]">
                  اگر توکن رفرش را از طریق Google OAuth Playground دریافت کرده‌اید، آن را جهت اتصال دائم اینجا پیست کنید.
                </p>
              </div>

              {/* Direct Auth Code Field */}
              <div className="border-t border-sophisticated-border-light pt-3 space-y-1">
                <label className="block text-[10.5px] font-semibold text-[#888] label-persian">
                  یا کد تایید کپی شده از آدرس بار (Auth Code)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="کد کپی شده بعد از پارامتر ?code= ..."
                    value={manualAuthCode}
                    onChange={(e) => setManualAuthCode(e.target.value)}
                    className="flex-1 bg-black border border-sophisticated-border rounded-sm py-1.5 px-3 text-[11px] text-white placeholder-[#333] focus:outline-none focus:border-brand-orange transition-colors font-mono"
                  />
                  <button
                    type="button"
                    onClick={submitManualAuthCode}
                    disabled={isManualSubmitting || !manualAuthCode.trim()}
                    className="py-1.5 px-3.5 bg-brand-green/10 text-brand-green hover:bg-brand-green/20 border border-brand-green/20 rounded-sm text-[10px] font-bold shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    {isManualSubmitting ? "در حال تایید..." : "فعال‌سازی کد تایید"}
                  </button>
                </div>
                <p className="text-[9px] text-[#555] leading-relaxed">
                  می‌توانید روی دکمه ورود خودکار زیر کلیک کنید؛ حتی اگر مرورگر خطا نشان داد، به این دلیل که ردایرکت موفق نبوده، کد امنیتی در آدرس‌بار مرورگر نمایان شده است. آن بخش از آدرس بار که با <code>code=4/...</code> شروع می‌شود را کپی کرده و در کادر بالا تزریق کنید.
                </p>
              </div>
            </div>

            {/* Active login trigger under OAuth */}
            <div className="pt-2 border-t border-sophisticated-border-light pt-4">
              <div className="text-[10px] font-bold text-[#bbb] mb-2 label-persian">
                روش اصلی: احراز هویت خودکار (نیازمند تنظیم صحیح Redirect URIs در گوگل کنسول)
              </div>
              {hasOauthTokens ? (
                <div className="bg-brand-green/5 border border-brand-green/20 rounded-sm p-3 flex items-center justify-between">
                  <span className="text-[11px] text-brand-green font-bold flex items-center gap-1.5">
                    <CheckCircle className="w-4 h-4" />
                    ورود به حساب گوگل شخصی فعال و متصل است! ✅
                  </span>
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    className="py-1 px-3 bg-brand-green/10 text-brand-green hover:bg-brand-green/20 border border-brand-green/20 rounded-sm text-[10px] font-bold cursor-pointer"
                  >
                    تغییر حساب گوگل
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isSigningIn || !oauthClientId || !oauthClientSecret}
                  className={`w-full py-2.5 px-4 rounded-sm text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    !oauthClientId || !oauthClientSecret
                      ? "bg-[#111] text-[#444] border border-[#222] cursor-not-allowed"
                      : "bg-[#22c55e] text-black hover:bg-[#1fa14f]"
                  }`}
                >
                  {isSigningIn ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>در حال تایید احراز هویت...</span>
                    </>
                  ) : (
                    <span>🔑 ورود به حساب گوگل شخصی و تایید دسترسی خودکار</span>
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Tips / Feedback messages */}
        {message && (
          <div className={`p-3 rounded-sm text-xs leading-relaxed border ${
            message.type === "success"
              ? "bg-brand-green/5 border-brand-green/20 text-brand-green"
              : "bg-rose-500/5 border-rose-500/20 text-rose-400"
          }`}>
            {message.text}
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className={`w-full py-2.5 px-4 rounded-sm text-xs uppercase tracking-widest font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
            isLoading
              ? "bg-[#222] text-[#444] border border-sophisticated-border cursor-not-allowed"
              : isSaved
              ? "bg-brand-green/10 text-brand-green border border-brand-green/20 hover:bg-brand-green/15"
              : "bg-brand-orange text-black font-bold hover:bg-[#ff9543] active:bg-[#d86616]"
          }`}
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>در حال برقراری اتصال و ذخیره‌سازی...</span>
            </>
          ) : isSaved ? (
            <>
              <CheckCircle className="w-4 h-4 text-brand-green" />
              <span>تنظیمات ذخیره شد!</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>ذخیره تنظیمات فعال</span>
            </>
          )}
        </button>
      </form>
        </>
      )}
    </div>
  );
}
