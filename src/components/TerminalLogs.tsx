/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Terminal, ShieldAlert, CheckCircle2, Info } from "lucide-react";
import { LogLine } from "../types.js";

interface TerminalLogsProps {
  logs: LogLine[];
}

export default function TerminalLogs({ logs }: TerminalLogsProps) {
  
  const formatTime = (isoString: string): string => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    } catch {
      return "";
    }
  };

  return (
    <div id="terminal-logs" className="bg-sophisticated-card border border-sophisticated-border rounded-sm p-6 shadow-xl shadow-black/45 flex flex-col h-[350px]">
      
      {/* Header */}
      <div className="flex items-center gap-2.5 mb-4 shrink-0 border-b border-sophisticated-border-light pb-3">
        <Terminal className="w-5 h-5 text-brand-orange" />
        <div>
          <h2 className="text-sm font-bold text-white tracking-tight">گزارش‌های سیستم (Live System Logs)</h2>
          <p className="text-[10px] text-[#555] font-semibold mt-0.5">مشاهده لحظه‌ای رخدادهای ماژول آپلودر</p>
        </div>
      </div>

      {/* Terminal Body */}
      <div className="flex-1 overflow-y-auto font-mono text-xs space-y-2 pr-1 select-text scrollbar-none bg-black border border-sophisticated-border-light rounded-sm p-3.5">
        {logs.length === 0 ? (
          <div className="text-[#555] text-center py-12">
            در حال بارگذاری گزارش‌ها از سرور...
          </div>
        ) : (
          logs.map((log) => {
            let typeColor = "text-[#999]";
            let prefix = <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />;
            
            if (log.type === "success") {
              typeColor = "text-brand-green";
              prefix = <CheckCircle2 className="w-3.5 h-3.5 text-brand-green shrink-0" />;
            } else if (log.type === "warning") {
              typeColor = "text-brand-orange";
              prefix = <ShieldAlert className="w-3.5 h-3.5 text-brand-orange shrink-0" />;
            } else if (log.type === "error") {
              typeColor = "text-rose-400 font-bold";
              prefix = <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0" />;
            }

            return (
              <div 
                key={log.id} 
                className="flex items-start gap-2.5 p-1 rounded hover:bg-sophisticated-card-hover/20 transition-colors"
                dir="rtl"
              >
                <span className="text-[10px] text-[#444] font-semibold shrink-0 select-none">
                  [{formatTime(log.timestamp)}]
                </span>
                
                <div className="flex items-center gap-1.5 overflow-hidden">
                  {prefix}
                  <span className={`leading-relaxed text-[11px] ${typeColor}`}>
                    {log.message}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

    </div>
  );
}
