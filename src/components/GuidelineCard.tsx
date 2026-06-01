/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { KeyRound, Cloud, CheckSquare, MessageSquare, ExternalLink, HelpCircle } from "lucide-react";

export default function GuidelineCard() {
  const [activeTab, setActiveTab] = useState<"telegram" | "google" | "connect" | "keepalive">("telegram");

  return (
    <div id="guideline-card" className="bg-sophisticated-card border border-sophisticated-border rounded-sm p-6 shadow-xl">
      <div className="flex items-center gap-3 mb-5 border-b border-sophisticated-border-light pb-4">
        <HelpCircle className="w-5 h-5 text-brand-orange shrink-0" />
        <div>
          <h2 className="text-sm font-bold text-white tracking-tight">راهنمای راه‌اندازی سریع و ۲ دقیقه‌ای</h2>
          <p className="text-[10px] text-[#555] font-semibold mt-0.5">اتصال اتوماتیک ربات تلگرامی به درایو شخصی شما</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 p-1 bg-black border border-sophisticated-border rounded-sm mb-6 flex-wrap">
        <button
          onClick={() => setActiveTab("telegram")}
          className={`flex-1 py-1 px-2.5 text-xs font-semibold rounded-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer min-w-[30%] ${
            activeTab === "telegram"
              ? "bg-brand-orange/10 text-brand-orange border border-brand-orange/20 shadow-sm"
              : "text-[#888] hover:text-white hover:bg-sophisticated-card-hover/50"
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5 hidden sm:block" />
          <span>۱: تلگرام</span>
        </button>
        <button
          onClick={() => setActiveTab("google")}
          className={`flex-1 py-1 px-2.5 text-xs font-semibold rounded-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer min-w-[30%] ${
            activeTab === "google"
              ? "bg-brand-orange/10 text-brand-orange border border-brand-orange/20 shadow-sm"
              : "text-[#888] hover:text-white hover:bg-sophisticated-card-hover/50"
          }`}
        >
          <Cloud className="w-3.5 h-3.5 hidden sm:block" />
          <span>۲: درایو</span>
        </button>
        <button
          onClick={() => setActiveTab("connect")}
          className={`flex-1 py-1 px-2.5 text-xs font-semibold rounded-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer min-w-[30%] ${
            activeTab === "connect"
              ? "bg-brand-orange/10 text-brand-orange border border-brand-orange/20 shadow-sm"
              : "text-[#888] hover:text-white hover:bg-sophisticated-card-hover/50"
          }`}
        >
          <KeyRound className="w-3.5 h-3.5 hidden sm:block" />
          <span>۳: راه‌اندازی</span>
        </button>
        <button
          onClick={() => setActiveTab("keepalive")}
          className={`flex-1 py-1 px-2.5 text-xs font-semibold rounded-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer min-w-[30%] ${
            activeTab === "keepalive"
              ? "bg-brand-orange/10 text-brand-orange border border-brand-orange/20 shadow-sm"
              : "text-[#888] hover:text-white hover:bg-sophisticated-card-hover/50"
          }`}
        >
          <CheckSquare className="w-3.5 h-3.5 hidden sm:block" />
          <span>فعالی ۲۴ ساعته</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="space-y-4 text-[#999] text-xs leading-relaxed">
        {activeTab === "telegram" && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">1</span>
              <div>
                <p>در تلگرام به آیدی <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="text-brand-orange hover:underline inline-flex items-center gap-1 font-mono">@BotFather<ExternalLink className="w-3 h-3" /></a> بروید.</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">2</span>
              <div>
                <p>دستور <code className="bg-black border border-sophisticated-border-light px-1.5 py-0.5 rounded-sm font-mono text-amber-500">/newbot</code> را بنویسید و ارسال کنید.</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">3</span>
              <div>
                <p>ابتدا یک **نام** دلخواه برای ربات (مثلاً: آپلودر من) و سپس یک **آیدی** برای ربات که حتما باید به <code className="bg-black border border-sophisticated-border-light px-1 py-0.5 rounded-sm font-mono text-slate-500">bot</code> یا <code className="bg-black border border-sophisticated-border-light px-1 py-0.5 rounded-sm font-mono text-slate-500">_bot</code> ختم شود را انتخاب کنید.</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">4</span>
              <div>
                <p>در پایان، ربات پدر یک **توکن طولانی** (API Token) مانند <code className="bg-black border border-sophisticated-border-light px-1 py-0.5 rounded-sm font-mono text-brand-orange font-bold">123456:ABC-DEF...</code> به شما می‌دهد. آن توکن را کپی کنید.</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === "google" && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">1</span>
              <div>
                <p>ابتدا وارد <a href="https://console.cloud.google.com" target="_blank" rel="noreferrer" className="text-brand-orange hover:underline inline-flex items-center gap-1">Google Cloud Console<ExternalLink className="w-3 h-3" /></a> با جیمیل خود شوید و یک پروژه بسازید.</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">2</span>
              <div>
                <p>از منوی سرچ بالا عبارت <code className="bg-black border border-sophisticated-border-light px-1.5 py-0.5 rounded-sm font-mono text-[#E0E0E0]">Google Drive API</code> را جستجو کرده و دکمه **Enable** را بزنید.</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">3</span>
              <div>
                <p>به بخش **Credentials** در سمت چپ بروید. روی **Create Credentials** کلیک کرده و **Service Account** را بسازید.</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">4</span>
              <div>
                <p>در جدول به روی ایمیل ساخته شده کلیک کنید. به تب **Keys** رفته، روی **Add Key / Create New Key** کلیک کرده و نوع آن را **JSON** بگذارید تا فایل کلید در سیستمتان دانلود شود.</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === "connect" && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">1</span>
              <div>
                <p>یک پوشه دلخواه در گوگل درایو خود بسازید (برای مثال <code className="bg-black border border-sophisticated-border px-1 py-0.5 rounded-sm text-brand-orange font-semibold">MyTelegramFiles</code>).</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">2</span>
              <div>
                <p>پوشه را با ایمیل <code className="bg-black border border-sophisticated-border-light px-1.5 py-0.5 rounded-sm font-mono text-indigo-300 break-all select-all font-bold">client_email</code> (که درون فایل JSON دانلود شده شما نوشته شده است) **Share** کنید و دسترسی را روی **Editor** بگذارید.</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">3</span>
              <div>
                <p>شناسه پوشه (Folder ID) را از آدرس مرورگر کپی کنید (آدرس شبیه <code className="bg-black border border-sophisticated-border-light px-1 py-0.5 rounded-sm font-mono text-slate-500">...folders/1xyz...</code> است که همان عبارت <code className="bg-black border border-sophisticated-border px-1 py-0.5 text-xs rounded-sm text-brand-orange">1xyz...</code> شناسه پوشه شماست).</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">4</span>
              <div>
                <p>هر ۳ فیلد را در فرم زیر وارد کنید و دکمه ذخیره تنظیمات را بزنید. سپس برای کارکرد آنلاین همیشگی، دکمه **شروع ربات** بالا را کلیک کنید!</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === "keepalive" && (
          <div className="space-y-3 animate-fade-in text-xs">
            <p className="text-amber-500 font-semibold mb-2">برای فعال ماندن ۲۴ ساعته ربات باید جلوی به خواب رفتن سرور ابری را بگیرید.</p>
            
            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">1</span>
              <div>
                <p>آدرس پنل فعلی خود را با استفاده از دکمه <ExternalLink className="w-3 h-3 inline" /> (در نوار بالای پنل) در مرورگر باز کنید و لینک کامل را کپی کنید.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">2</span>
              <div>
                <p>وارد سایت رایگان <a href="https://cron-job.org/" target="_blank" rel="noreferrer" className="text-brand-orange hover:underline inline-flex items-center gap-1 font-mono">cron-job.org<ExternalLink className="w-3 h-3" /></a> شوید و یک حساب کاربری بسازید.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">3</span>
              <div>
                <p>یک **Cronjob** جدید بسازید. در بخش آدرس URL، لینکی که کپی کرده بودید را قرار دهید.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="bg-[#111] text-[#666] border border-sophisticated-border-light w-5 h-5 rounded-sm flex items-center justify-center text-[10px] shrink-0 font-mono mt-0.5">4</span>
              <div>
                <p>زمان (Schedule) را روی **هر ۱ دقیقه (Every 1 minute)** تنظیم کرده و ذخیره کنید. بدین ترتیب ربات شما هیچ‌وقت نمی‌خوابد!</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
