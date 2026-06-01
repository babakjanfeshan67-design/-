/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo } from "react";
import { ArrowDownCircle, ArrowUpCircle, CheckCircle, XCircle, Trash2, Library, Loader2, Search, Filter } from "lucide-react";
import { TransferItem } from "../types.js";

interface TransfersListProps {
  transfers: TransferItem[];
  onClear: () => void;
}

export default function TransfersList({ transfers, onClear }: TransfersListProps) {
  const [isClearing, setIsClearing] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const filteredTransfers = useMemo(() => {
    return transfers.filter((item) => {
      const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === "all" || item.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [transfers, searchTerm, statusFilter]);

  // Bytes formatter helper
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const handleClearHistory = async () => {
    const confirmClear = window.confirm("آیا مایل به پاک کردن تاریخچه انتقال‌های قبلی هستید؟ این مورد فایل‌ها را از درایو پاک نمی‌کند.");
    if (!confirmClear) return;
    
    setIsClearing(true);
    try {
      const res = await fetch("/api/bot/clear-history", { method: "POST" });
      if (res.ok) {
        onClear();
      }
    } catch (err) {
      console.error("Failed to clear transfers:", err);
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div id="transfers-list" className="bg-sophisticated-card border border-sophisticated-border rounded-sm p-6 shadow-xl flex flex-col h-[400px]">
      
      {/* Header */}
      <div className="flex flex-col gap-3 justify-between border-b border-sophisticated-border-light pb-4 mb-4 shrink-0 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <Library className="w-5 h-5 text-brand-orange" />
          <div>
            <h2 className="text-sm font-bold text-white tracking-tight">لیست انتقال‌های خودکار اخیر</h2>
            <p className="text-[10px] text-[#555] font-semibold mt-0.5">فایل‌های در حال دانلود یا منتقل شده به گوگل درایو</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          {/* Search box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 text-[#555]" />
            <input 
              type="text" 
              placeholder="جستجوی نام فایل..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-black border border-sophisticated-border-light rounded-sm text-xs text-white pr-7 pl-2 py-1.5 focus:border-brand-orange outline-none w-36 placeholder:text-[#555]"
            />
          </div>
          
          {/* Status filter */}
          <div className="relative">
            <Filter className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 text-[#555]" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-black border border-sophisticated-border-light rounded-sm text-[10px] text-white pr-7 pl-2 py-1.5 focus:border-brand-orange outline-none appearance-none w-24 cursor-pointer"
            >
              <option value="all">همه موارد</option>
              <option value="completed">موفق‌ها</option>
              <option value="failed">خطادار</option>
              <option value="downloading">درایو دانلود</option>
              <option value="uploading">در حال آپلود</option>
            </select>
          </div>

          {transfers.length > 0 && (
            <button
              onClick={handleClearHistory}
              disabled={isClearing}
              className="text-[#555] hover:text-rose-400 p-1.5 hover:bg-rose-500/5 border border-transparent hover:border-rose-500/10 rounded-sm transition-all flex items-center justify-center cursor-pointer disabled:opacity-50"
              title="پاکسازی لیست"
            >
              {isClearing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* List content area */}
      <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 font-sans">
        {filteredTransfers.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-2 p-4">
            <div className="w-10 h-10 bg-black border border-sophisticated-border-light rounded-sm flex items-center justify-center">
              <Library className="w-5 h-5 text-[#444]" />
            </div>
            <p className="text-xs text-[#888]">{transfers.length === 0 ? "هیچ جابجایی ثبت نشده است." : "موردی یافت نشد."}</p>
            <p className="text-[10px] text-[#555] max-w-xs leading-relaxed">
              {transfers.length === 0 ? "هر فایلی را در تلگرام به آیدی ربات خود ارسال کنید؛ روند به طور زنده در این قسمت رصد خواهد شد." : "فیلترها را تغییر دهید تا نتایج بهتری ببینید."}
            </p>
          </div>
        ) : (
          filteredTransfers.map((item) => (
            <div 
              key={item.id} 
              className="bg-black border border-sophisticated-border-light rounded-sm p-3.5 space-y-3 hover:border-sophisticated-border transition-colors animate-fade-in"
            >
              <div className="flex items-start justify-between gap-3">
                {/* File Details (Name, Size, State) */}
                <div className="flex items-start gap-3 overflow-hidden">
                  <div className="mt-1 shrink-0">
                    {item.status === "downloading" && (
                      <ArrowDownCircle className="w-5 h-5 text-brand-orange animate-bounce" />
                    )}
                    {item.status === "uploading" && (
                      <ArrowUpCircle className="w-5 h-5 text-brand-green animate-pulse" />
                    )}
                    {item.status === "completed" && (
                      <CheckCircle className="w-5 h-5 text-brand-green" />
                    )}
                    {item.status === "failed" && (
                      <XCircle className="w-5 h-5 text-rose-500" />
                    )}
                  </div>
                  <div className="overflow-hidden">
                    <h4 className="text-xs font-semibold text-white truncate select-all" title={item.name}>
                      {item.name}
                    </h4>
                    <p className="text-[10px] text-[#555] font-mono mt-0.5">
                      {formatBytes(item.size)} • {item.speed}
                    </p>
                  </div>
                </div>

                {/* Status text indicator */}
                <div className="text-left font-semibold shrink-0">
                  {item.status === "downloading" && (
                    <span className="text-[10px] px-2 py-0.5 bg-brand-orange/10 text-brand-orange border border-brand-orange/20 rounded-sm">در حال دریافت</span>
                  )}
                  {item.status === "uploading" && (
                    <span className="text-[10px] px-2 py-0.5 bg-brand-green/10 text-brand-green border border-brand-green/20 rounded-sm font-bold">در حال آپلود</span>
                  )}
                  {item.status === "completed" && (
                    <span className="text-[10px] px-2 py-0.5 bg-brand-green/20 text-brand-green border border-brand-green/30 rounded-sm">موفقیت‌آمیز</span>
                  )}
                  {item.status === "failed" && (
                    <span className="text-[10px] px-2 py-0.5 bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded-sm" title={item.error}>خطا خورده</span>
                  )}
                </div>
              </div>

              {/* Progress bar info for running tasks */}
              {(item.status === "downloading" || item.status === "uploading") && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-[#666]">
                    <span>پیشرفت: {item.progress}%</span>
                    <span>{item.status === "downloading" ? "از تلگرام به سرور" : "آپلود به گوگل‌درایو ابری"}</span>
                  </div>
                  <div className="w-full bg-[#111] border border-sophisticated-border-light h-1 rounded-sm overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-300 rounded-sm ${
                        item.status === "downloading" ? "bg-brand-orange" : "bg-brand-green shadow-[0_0_6px_var(--color-brand-green)]"
                      }`}
                      style={{ width: `${item.progress}%` }}
                    ></div>
                  </div>
                </div>
              )}

              {/* Error label if failed */}
              {item.status === "failed" && item.error && (
                <div className="text-[10px] bg-rose-500/5 border border-rose-500/10 p-2.5 rounded-sm font-sans leading-relaxed select-text">
                  {item.error.toLowerCase().includes("storage quota") || item.error.toLowerCase().includes("quota") ? (
                    <div className="space-y-1">
                      <span className="font-bold text-rose-400 block pb-1 border-b border-rose-500/10">❌ خطای محدودیت فضا در حساب سرویس اکانت گوگل (Service Account Quota Limit)</span>
                      <p className="text-[9.5px] text-[#888] leading-relaxed pt-1">
                        توضیح: گوگل به سرویس‌اکانت‌ها فضای ذخیره‌سازی صفر (0) بایت تخصیص می‌دهد. به همین دلیل آپلود مستقیم بر روی پوشه‌های عادی درایو شخصی شما مسدود می‌شود.
                      </p>
                      <div className="bg-[#111] p-2 border border-brand-orange/20 rounded-sm text-brand-orange space-y-1.5 mt-2">
                        <p className="font-bold text-[10px]">💡 راه حل نهایی و ۱۰۰٪ تضمینی:</p>
                        <p className="text-[9.5px] leading-relaxed text-[#aaa]">
                          ۱. در گوگل درایو خود یک <b className="text-white font-bold">Shared Drive (درایو مشترک)</b> بسازید.<br />
                          ۲. جیمیل سرویس اکانت در قسمت راهنمای پایین را با نقش دسترسی <b className="text-white font-bold">Editor (ویرایشگر)</b> به آن درایو مشترک دعوت کنید.<br />
                          ۳. یک فولد درون آن درایو مشترک بسازید و آیدی آن را در کادر تنظیمات بالا ذخیره کنید.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <span className="text-rose-400 font-mono">جزئیات خطا: {item.error}</span>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

    </div>
  );
}
