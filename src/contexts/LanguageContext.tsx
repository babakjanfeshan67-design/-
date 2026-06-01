import React, { createContext, useContext, useState, ReactNode } from "react";

type Language = "fa" | "en";

interface Translations {
  [key: string]: {
    en: string;
    fa: string;
  };
}

const translations: Translations = {
  // App.tsx
  app_title: {
    fa: "سنجاق طلایی",
    en: "Golden Pin",
  },
  app_subtitle: {
    fa: "منتقل‌کننده هوشمند و تمام اتوماتیک فایل‌های تلگرام به فضای گوگل درایو ابری",
    en: "Smart & Fully Automated Telegram File Uploader to Google Drive",
  },
  manual_sync: {
    fa: "همگام‌سازی دستی",
    en: "Manual Sync",
  },
  syncing: {
    fa: "در حال دریافت آخرین وضعیت...",
    en: "Fetching latest status...",
  },
  open_new_tab: {
    fa: "باز کردن در مرورگر جدید (برای احراز هویت)",
    en: "Open in new browser tab (for OAuth)",
  },
  cloud_active: {
    fa: "Cloud Automation Active",
    en: "Cloud Automation Active",
  },
  hero_title: {
    fa: "سامانه تمام اتوماتیک بایگانی فایل‌های تلگرام بدون انقضا و بدون نیاز به روشن نگه داشتن سیستم شما!",
    en: "Fully automated Telegram archiving system with no expiry and no need to keep your PC on!",
  },
  hero_desc: {
    fa: "دیگر نیازی به استفاده از سیستم‌های دستی، دانلود و آپلود مجدد یا باز نگه داشتن تب‌های گوگل کولب نیست. این پنل ابری به صورت **۲۴ ساعته آنلاین است**؛ با بهره‌گیری از پروتکل MTProto محدودیت دانلود ۲۰ مگابایت ربات‌های تلگرامی را دور زده و فایل‌های شما را با بالاترین سرعت مستقیماً تا سقف حجم هر فایل **۲ گیگابایت** به گوگل درایو شخصی شما منتقل می‌کند.",
    en: "No need for manual systems, re-downloading/uploading, or keeping Google Colab tabs open. This cloud panel is **online 24/7**; leveraging the MTProto protocol to bypass proxy 20MB bot limits and transfers files up to **2GB** at maximum speed directly to your personal Google Drive.",
  },
  footer_status: {
    fa: "Engine Status: Nominal",
    en: "Engine Status: Nominal",
  },
  footer_desc: {
    fa: "نه نیازی به سیستم، نه کنترل دستی",
    en: "No PC required, no manual control",
  },
  // Add other shared strings...
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("fa");

  const t = (key: string): string => {
    if (translations[key]) {
      return translations[key][language];
    }
    return key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
