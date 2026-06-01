/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { Play, Square, Activity, Send, CheckCircle2, CloudLightning, RefreshCw, Loader2, AlertCircle } from "lucide-react";
import { BotStatus } from "../types.js";

interface BotControlDeckProps {
  status: BotStatus;
  onRefresh: () => void;
  stats: {
    totalFiles: number;
    totalBytes: number;
    activeCount: number;
  };
}

export default function BotControlDeck({ status, onRefresh, stats }: BotControlDeckProps) {
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; folderName?: string; error?: string } | null>(null);
  const [isTestingDrive, setIsTestingDrive] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);

  const startTelegramBot = async () => {
    setIsActionLoading(true);
    setActionError(null);
    try {
      const res = await fetch("/api/bot/start", { method: "POST" });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "شروع ربات ناموفق بود.");
      }
      onRefresh();
    } catch (err: any) {
      setActionError(`خطا در راه‌اندازی: ${err.message}`);
    } finally {
      setIsActionLoading(false);
    }
  };

  const stopTelegramBot = async () => {
    setIsActionLoading(true);
    setActionError(null);
    try {
      const res = await fetch("/api/bot/stop", { method: "POST" });
      onRefresh();
    } catch (err: any) {
      setActionError(`خطا در متوقف ساختن: ${err.message}`);
    } finally {
      setIsActionLoading(false);
    }
  };

  const runTestDrive = async () => {
    setIsTestingDrive(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/test-drive", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.success) {
        setTestResult({ success: true, folderName: data.folderName });
      } else {
        setTestResult({ success: false, error: data.error });
      }
    } catch (err: any) {
      setTestResult({ success: false, error: err.message || "خطا در اتصال به سرور" });
    } finally {
      setIsTestingDrive(false);
    }
  };

  // Bytes Formatter helper
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  return (
    <div id="bot-control-deck" className="bg-sophisticated-card border border-sophisticated-border rounded-sm p-6 shadow-xl space-y-6">
      
      {/* Dynamic Status Section */}
      {actionError && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 p-3 rounded-sm text-sm font-medium">
          {actionError}
        </div>
      )}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-black p-4 border border-sophisticated-border-light rounded-sm">
        <div className="flex items-center gap-3">
          <div className="relative flex h-3 w-3 shrink-0">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
              status.isRunning ? "bg-brand-green" : "bg-rose-400"
            }`}></span>
            <span className={`relative inline-flex rounded-full h-3 w-3 ${
              status.isRunning ? "bg-brand-green" : "bg-rose-500"
            }`}></span>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#555] block font-bold">وضعیت موتور آپلودر</span>
            <h3 className="text-xs font-bold text-white">
              {status.isRunning ? "ربات فعال و به صورت آنلاین آماده انتقال است" : "ربات موقتاً خاموش است"}
            </h3>
          </div>
        </div>

        {/* Start/Stop Buttons */}
        <div className="flex gap-2">
          {status.isRunning ? (
            <button
              onClick={stopTelegramBot}
              disabled={isActionLoading || !status.configLoaded}
              className="py-1.5 px-4 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-400 rounded-sm text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {isActionLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Square className="w-3.5 h-3.5" />
              )}
              <span>توقف ربات</span>
            </button>
          ) : (
            <button
              onClick={startTelegramBot}
              disabled={isActionLoading || !status.configLoaded}
              className="py-1.5 px-4 bg-brand-green/10 hover:bg-brand-green/20 border border-brand-green/25 text-brand-green rounded-sm text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {isActionLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>شروع عملکرد خودکار</span>
            </button>
          )}

          <button
            onClick={onRefresh}
            className="p-2 bg-[#111] hover:bg-black border border-sophisticated-border-light rounded-sm text-[#555] hover:text-white cursor-pointer transition-colors"
            title="بروزرسانی وضعیت"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Checklist Connections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Telegram State */}
        <div className="flex items-center gap-3 p-4 bg-black border border-sophisticated-border-light rounded-sm">
          <Send className={`w-5 h-5 ${status.telegramConnected ? "text-brand-green" : "text-[#444]"}`} />
          <div>
            <div className="text-[10px] text-[#555] uppercase tracking-wider font-bold">پروتکل ارتباطی تلگرام Client</div>
            <div className="text-xs font-bold text-[#999]">
              {status.telegramConnected ? (
                <span className="text-brand-green flex items-center gap-1 font-sans">
                  <CheckCircle2 className="w-3 h-3 text-brand-green" /> متصل (MTProto V2.0)
                </span>
              ) : (
                <span className="text-[#555]">بدون ارتباط (روی شروع ضربه بزنید)</span>
              )}
            </div>
          </div>
        </div>

        {/* Google Drive State */}
        <div className="flex items-center gap-3 p-4 bg-black border border-sophisticated-border-light rounded-sm">
          <CloudLightning className={`w-5 h-5 ${status.driveConnected ? "text-brand-orange" : "text-[#444]"}`} />
          <div>
            <div className="text-[10px] text-[#555] uppercase tracking-wider font-bold">احراز هویت گوگل درایو API</div>
            <div className="text-xs font-bold text-[#999]">
              {status.driveConnected ? (
                <span className="text-brand-orange flex items-center gap-1 font-sans">
                  <CheckCircle2 className="w-3 h-3 text-brand-orange" /> کلید معتبر است
                </span>
              ) : (
                <span className="text-[#555]">بدون اعتبار گوگل (از فرم زیر ست کنید)</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Drive connectivity quick test */}
      {status.configLoaded && (
        <div className="bg-black p-4 rounded-sm border border-sophisticated-border-light space-y-4">
          
          <div className="flex items-center justify-between border-b border-sophisticated-border-light pb-3">
            <span className="text-xs text-[#888]">بررسی دسترسی‌های فایل مشترک گوگل‌درایو</span>
            <button
              onClick={runTestDrive}
              disabled={isTestingDrive}
              className="py-1 px-3 bg-brand-orange/10 hover:bg-brand-orange/20 border border-brand-orange/25 text-brand-orange text-[10px] font-bold rounded-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              {isTestingDrive ? (
                <span className="flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin text-brand-orange" /> در حال تست...
                </span>
              ) : (
                "آزمایش دسترسی پوشه"
              )}
            </button>
          </div>

          {testResult && (
            <div className={`p-2.5 rounded-sm text-xs flex items-start gap-2 border ${
              testResult.success 
                ? "bg-brand-green/5 border-brand-green/15 text-brand-green" 
                : "bg-rose-500/5 border-rose-500/15 text-rose-400"
            }`}>
              {testResult.success ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>تست عالی بود! پوشه یافت شد و ربات در پوشه **"{testResult.folderName}"** دسترسی ادیتور کامل دارد.</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>خطای عدم دسترسی: پوشه یافت نشد یا shared نشده است. جزئیات: {testResult.error}</span>
                </>
              )}
            </div>
          )}

          {/* Telegram Visual Menu Instruction */}
          <div className="bg-[#111] p-3 rounded-sm border border-[#222]">
            <div className="flex items-center gap-2 text-brand-green text-xs font-bold mb-2">
              <Send className="w-4 h-4 shrink-0" />
              <span>نحوه استارت در تلگرام</span>
            </div>
            <ul className="text-[11px] text-[#888] space-y-2 list-none">
               <li className="flex gap-2 items-start"><span className="text-[#555] font-bold">۱.</span> ابتدا با زدن دکمه <strong>شروع عملکرد خودکار</strong> (سبز رنگ در بالا) موتور را روشن کنید.</li>
               <li className="flex gap-2 items-start"><span className="text-[#555] font-bold">۲.</span> به تلگرام رفته و آیدی ربات خود را پیدا کنید.</li>
               <li className="flex gap-2 items-start"><span className="text-[#555] font-bold">۳.</span> دستور <code className="bg-black border border-[#333] px-1 py-0.5 rounded text-white cursor-pointer select-all">/start</code> را ارسال کنید. منوی زیبا و ابری ربات با گزینه‌های کنترل خودکار برای شما ظاهر می‌شود!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Transfer Statistics Dashboard */}
      <div className="border border-sophisticated-border-light bg-[#0a0a0a] rounded-sm grid grid-cols-2 gap-px divide-x divide-x-reverse divide-sophisticated-border-light">
        {/* Total Files Stat */}
        <div className="bg-black p-5 flex flex-col justify-center">
          <span className="text-[10px] text-[#555] uppercase tracking-widest font-bold mb-1">تعداد فایل بایگانی شده</span>
          <span className="text-xl font-light text-white font-mono">{stats.totalFiles} <span className="text-[10px] text-[#444]">فایل</span></span>
        </div>

        {/* Total Bytes Transferred */}
        <div className="bg-black p-5 flex flex-col justify-center">
          <span className="text-[10px] text-[#555] uppercase tracking-widest font-bold mb-1">داده انتقال یافته</span>
          <span className="text-xl font-light text-white font-mono">{formatBytes(stats.totalBytes)}</span>
        </div>
      </div>

    </div>
  );
}
