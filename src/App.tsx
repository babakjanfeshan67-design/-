/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { Cloud, Send, Cpu, Github, RefreshCw, ExternalLink, Globe } from "lucide-react";

import GuidelineCard from "./components/GuidelineCard.jsx";
import ConfigForm from "./components/ConfigForm.jsx";
import BotControlDeck from "./components/BotControlDeck.jsx";
import TransfersChart from "./components/TransfersChart.jsx";
import TransfersList from "./components/TransfersList.jsx";
import TerminalLogs from "./components/TerminalLogs.jsx";
import AutoTroubleshooter from "./components/AutoTroubleshooter.jsx";
import { BotStatus, TransferItem, LogLine } from "./types.js";
import { LanguageProvider, useLanguage } from "./contexts/LanguageContext.jsx";

function AppContent() {
  const { language, setLanguage, t } = useLanguage();
  const [status, setStatus] = useState<BotStatus>({
    isRunning: false,
    telegramConnected: false,
    driveConnected: false,
    clientEmail: "",
    configLoaded: false,
  });

  const [transfers, setTransfers] = useState<TransferItem[]>([]);
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);

  // Helper stats calculated from transfers list
  const getTransferStats = () => {
    const completed = transfers.filter((t) => t.status === "completed");
    const totalBytes = completed.reduce((acc, curr) => acc + curr.size, 0);
    const activeCount = transfers.filter((t) => t.status === "downloading" || t.status === "uploading").length;
    
    return {
      totalFiles: completed.length,
      totalBytes,
      activeCount,
    };
  };

  const fetchBackendData = async () => {
    setIsSyncing(true);
    try {
      const [statusRes, transfersRes, logsRes] = await Promise.all([
        fetch("/api/status"),
        fetch("/api/transfers"),
        fetch("/api/logs"),
      ]);

      if (statusRes.ok) {
        const statusData = await statusRes.json();
        setStatus(statusData);
      }
      if (transfersRes.ok) {
        const transfersData = await transfersRes.json();
        setTransfers(transfersData);
      }
      if (logsRes.ok) {
        const logsData = await logsRes.json();
        setLogs(logsData);
      }
    } catch (err: any) {
      // Suppress logging network errors that occur naturally during dev server restarts
      if (err.message !== "Failed to fetch") {
        console.error("Error updates from server:", err);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  // Poll backend every 1 hour to heavily reduce requests as requested by user
  useEffect(() => {
    fetchBackendData();
    const interval = setInterval(fetchBackendData, 3600000);
    return () => clearInterval(interval);
  }, []);

  const handleConfigSaved = (email: string) => {
    setStatus((prev) => ({
      ...prev,
      clientEmail: email,
      configLoaded: true,
      driveConnected: true,
    }));
    fetchBackendData();
  };

  return (
    <div className="min-h-screen bg-sophisticated-dark text-[#E0E0E0] flex flex-col selection:bg-brand-orange selection:text-white" dir={language === 'fa' ? 'rtl' : 'ltr'}>
      
      {/* Premium Header */}
      <header id="app-header" className="h-20 border-b border-sophisticated-border bg-sophisticated-card flex items-center sticky top-0 z-50 transition-all">
        <div className="max-w-7xl mx-auto w-full px-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-3.5 h-3.5 rounded-full bg-brand-green animate-pulse shadow-[0_0_8px_var(--color-brand-green)] shrink-0"></div>
            <div>
              <h1 className="text-base font-medium tracking-tight text-white flex items-center gap-2">
                {t("app_title")} <span className="text-brand-orange">ORCHESTRATOR</span>
                <span className="text-[10px] font-mono text-[#555] bg-sophisticated-border-light/40 px-1.5 py-0.5 border border-sophisticated-border-light rounded-md">v4.0.2</span>
              </h1>
              <p className="text-[10px] text-[#666] font-semibold mt-0.5">{t("app_subtitle")}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Syncing loader indicator */}
            <button 
              onClick={fetchBackendData}
              disabled={isSyncing}
              className="flex items-center gap-2 text-[10px] text-[#888] bg-[#111] border border-sophisticated-border-light py-1.5 px-3 rounded-lg hover:bg-[#222] transition-colors cursor-pointer disabled:opacity-50"
              title={t("manual_sync")}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin text-brand-green" : "text-[#555]"}`} />
              <span className="font-semibold hidden sm:inline">{isSyncing ? t("syncing") : t("manual_sync")}</span>
            </button>
            
            <button 
              onClick={() => window.open(window.location.href, '_blank')}
              className="p-2 bg-sophisticated-card-hover hover:bg-black border border-sophisticated-border-light rounded-lg text-[#555] hover:text-[#fff] transition-colors"
              title={t("open_new_tab")}
            >
              <ExternalLink className="w-4 h-4" />
            </button>

            <button 
              onClick={() => setLanguage(language === 'fa' ? 'en' : 'fa')}
              className="p-2 flex items-center justify-center gap-1 bg-sophisticated-card-hover hover:bg-black border border-brand-orange/50 rounded-lg text-brand-orange transition-colors"
              title="Toggle Language"
            >
              <Globe className="w-4 h-4" />
              <span className="text-[10px] font-bold uppercase">{language}</span>
            </button>

            <a 
              href="https://github.com" 
              target="_blank" 
              rel="noreferrer" 
              className="p-2 bg-sophisticated-card-hover hover:bg-black border border-sophisticated-border-light rounded-lg text-[#555] hover:text-[#fff] transition-colors"
            >
              <Github className="w-4 h-4" />
            </a>
          </div>
        </div>
      </header>

      {/* Main Content Layout */}
      <main id="app-workspace" className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        
        {/* Status bar description card */}
        <div className="bg-sophisticated-card border border-sophisticated-border-light rounded-sm p-6 mb-8 space-y-2.5 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-widest text-brand-orange font-bold">{t("cloud_active")}</span>
          </div>
          <h2 className="text-sm font-bold text-white">{t("hero_title")}</h2>
          <p className="text-xs text-[#888] leading-relaxed max-w-5xl">
            {t("hero_desc")}
          </p>
        </div>

        {/* Dashboard grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Column: Instructions & Configurations */}
          <div className="lg:col-span-5 space-y-6 flex flex-col">
            <GuidelineCard />
            <ConfigForm onSaveSuccess={handleConfigSaved} savedEmail={status.clientEmail} />
          </div>

          {/* Right Column: Bot Controls, Active Streams, Live Terminal Logs */}
          <div className="lg:col-span-7 space-y-6">
            <AutoTroubleshooter onDiagnosticsExecuted={fetchBackendData} />
            
            <BotControlDeck 
              status={status} 
              onRefresh={fetchBackendData} 
              stats={getTransferStats()} 
            />
            
            <TransfersChart transfers={transfers} />
            
            <TransfersList 
              transfers={transfers} 
              onClear={fetchBackendData} 
            />
            
            <TerminalLogs 
              logs={logs} 
            />
          </div>

        </div>

      </main>

      {/* Humble Footer */}
      <footer id="app-footer" className="h-12 bg-[#000] border-t border-sophisticated-border flex items-center px-6 justify-between text-[10px] font-medium tracking-widest text-[#444] uppercase">
        <div>{t("footer_status")}</div>
        <div className="flex items-center space-x-6 space-x-reverse">
          <span>{t("footer_desc")}</span>
          <span className="text-brand-orange">Cloud Automated Instance</span>
        </div>
      </footer>

    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}
