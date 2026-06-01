import { useState, useEffect } from "react";
import { Wrench, CheckCircle2, AlertTriangle, ShieldAlert, Loader2, ArrowLeftRight, Check, Sparkles, ChevronDown, ChevronUp } from "lucide-react";
import { DiagnosticItem } from "../types.js"; 

interface AutoTroubleshooterProps {
  onDiagnosticsExecuted?: () => void;
}

export default function AutoTroubleshooter({ onDiagnosticsExecuted }: AutoTroubleshooterProps) {
  const [loading, setLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    repaired: boolean;
    issuesFixed: string[];
    diagnostics: DiagnosticItem[];
  } | null>(null);
  const [hasRun, setHasRun] = useState(false);

  const runTroubleshooter = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/bot/troubleshoot", {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setResult(data);
        setHasRun(true);
        if (onDiagnosticsExecuted) {
          onDiagnosticsExecuted();
        }
      } else {
        const errData = await res.json();
        console.error("Troubleshooter API error:", errData);
      }
    } catch (err) {
      console.error("Failed to run troubleshooter:", err);
    } finally {
      setLoading(false);
    }
  };

  // Run automatically on component load with a tiny delay to wait for server initialization
  useEffect(() => {
    const timer = setTimeout(() => {
      runTroubleshooter();
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

  // Helper to count issues and get average status
  const getSummaryBadgesCount = () => {
    if (!result || !result.diagnostics) return { success: 0, warning: 0, error: 0 };
    const stats = { success: 0, warning: 0, error: 0 };
    result.diagnostics.forEach(d => {
      stats[d.status]++;
    });
    return stats;
  };

  const counts = getSummaryBadgesCount();

  return (
    <div id="auto-troubleshooter" className="bg-sophisticated-card border border-sophisticated-border rounded-sm p-4 shadow-xl transition-all duration-300">
      
      {/* Mini Bar Header (Always Visible) */}
      <div className="flex flex-wrap items-center justify-between gap-3 font-sans">
        <div className="flex items-center gap-2">
          <Wrench className="w-4 h-4 text-brand-orange shrink-0" />
          <div>
            <h2 className="text-xs font-bold text-white tracking-tight flex items-center gap-1.5">
              <span>سامانه پایش هوشمند</span>
              {loading ? (
                <span className="text-[9px] font-normal text-[#666] animate-pulse">(در حال اسکن سیستم...)</span>
              ) : result ? (
                result.success ? (
                  <span className="text-[9px] font-bold text-brand-green bg-brand-green/10 px-1 rounded-sm">تمام بخش‌ها سالم</span>
                ) : (
                  <span className="text-[9px] font-bold text-rose-400 bg-rose-500/10 px-1 rounded-sm">نیاز به بازبینی ({counts.error} اشکال)</span>
                )
              ) : null}
            </h2>
          </div>
        </div>

        {/* Diagnostic Steps Dot Indicators */}
        {result && result.diagnostics && !loading && (
          <div className="flex items-center gap-2.5 bg-black/40 border border-sophisticated-border-light px-2.5 py-1 rounded-md text-[9px] font-semibold text-[#777]">
            {result.diagnostics.map((diag) => {
              const colorClass = 
                diag.status === "success" ? "bg-brand-green shadow-[0_0_5px_var(--color-brand-green)]" :
                diag.status === "warning" ? "bg-brand-orange shadow-[0_0_5px_var(--color-brand-orange)]" :
                "bg-rose-500 shadow-[0_0_5px_red]";
              return (
                <div key={diag.id} className="flex items-center gap-1" title={diag.name + ": " + diag.message}>
                  <span className={`w-1.5 h-1.5 rounded-full ${colorClass}`}></span>
                  <span className="text-[#999] hover:text-white transition-colors">{diag.name.split(" ").slice(0, 2).join(" ")}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={runTroubleshooter}
            disabled={loading}
            className="p-1 px-2 bg-brand-orange/10 hover:bg-brand-orange/20 border border-brand-orange/25 text-brand-orange text-[9px] font-bold rounded-sm transition-all cursor-pointer flex items-center gap-1 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="w-2.5 h-2.5 animate-spin" />
            ) : (
              <ArrowLeftRight className="w-2.5 h-2.5" />
            )}
            <span>پایش تفصیلی</span>
          </button>

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 text-[#666] hover:text-white transition-colors border border-sophisticated-border hover:border-brand-orange/40 rounded-sm"
            title={isExpanded ? "پنهان‌سازی جزئیات" : "نمایش جزئیات"}
          >
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Expanded View */}
      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-sophisticated-border-light space-y-4 animate-fade-in font-sans">
          
          {/* Auto Repair Banner */}
          {result && result.repaired && result.issuesFixed && result.issuesFixed.length > 0 && (
            <div className="bg-[#111] border border-brand-green/30 p-3 rounded-sm space-y-1 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-brand-green/5 blur-2xl rounded-full"></div>
              <div className="flex items-center gap-1.5 text-brand-green text-[10.5px] font-bold">
                <Sparkles className="w-3.5 h-3.5 text-brand-green shrink-0 animate-bounce" />
                <span>رفع خطای خودکار انجام شد</span>
              </div>
              <div className="text-[9.5px] text-[#888] leading-relaxed space-y-0.5">
                <p className="font-semibold text-white">لایه‌های خودکار سیستم موارد زیر را تصحیح کردند:</p>
                <ul className="list-disc list-inside text-brand-green space-y-0.5 font-mono text-[9px]">
                  {result.issuesFixed.map((fix, idx) => (
                    <li key={idx} className="flex items-center gap-1 leading-relaxed">
                      <Check className="w-2.5 h-2.5 text-brand-green shrink-0" />
                      <span>{fix}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Diagnostics Step list */}
          <div className="space-y-2.5">
            {loading && !hasRun ? (
              <div className="flex flex-col items-center justify-center py-6 text-center space-y-2">
                <Loader2 className="w-6 h-6 text-brand-orange animate-spin" />
                <p className="text-[10px] text-[#888]">سیستم در حال ارزیابی اتصالات گوگل و تلگرام است...</p>
              </div>
            ) : result && result.diagnostics ? (
              <div className="grid grid-cols-1 gap-2">
                {result.diagnostics.map((diag) => {
                  let statusStyle = "";
                  let statusIcon = null;
                  
                  if (diag.status === "success") {
                    statusStyle = "border-brand-green/10 bg-brand-green/5";
                    statusIcon = <CheckCircle2 className="w-3.5 h-3.5 text-brand-green shrink-0" />;
                  } else if (diag.status === "warning") {
                    statusStyle = "border-brand-orange/15 bg-brand-orange/5";
                    statusIcon = <AlertTriangle className="w-3.5 h-3.5 text-brand-orange shrink-0" />;
                  } else {
                    statusStyle = "border-rose-500/15 bg-rose-500/5";
                    statusIcon = <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0" />;
                  }

                  return (
                    <div key={diag.id} className={`border rounded-sm p-2.5 space-y-1.5 transition-all duration-300 ${statusStyle}`}>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-1.5">
                          {statusIcon}
                          <span className="text-[10.5px] font-bold text-white mt-0.5">{diag.name}</span>
                        </div>
                        <div>
                          {diag.status === "success" && (
                            <span className="text-[8px] px-1 bg-brand-green/15 text-brand-green font-bold rounded-sm uppercase">سالم</span>
                          )}
                          {diag.status === "warning" && (
                            <span className="text-[8px] px-1 bg-brand-orange/15 text-brand-orange font-bold rounded-sm uppercase">هشدار</span>
                          )}
                          {diag.status === "error" && (
                            <span className="text-[8px] px-1 bg-rose-500/20 text-rose-400 font-bold rounded-sm uppercase">خطا</span>
                          )}
                        </div>
                      </div>
                      
                      <p className="text-[10px] text-[#888] leading-relaxed pr-5">{diag.message}</p>
                      
                      {diag.status !== "success" && diag.remedy && (
                        <div className="mt-1.5 pr-5 border-t border-dashed border-sophisticated-border-light pt-1.5 text-[9.5px] text-white leading-relaxed">
                          <span className="font-bold text-brand-orange block mb-0.5">🔑 رفع قطعی مشکل:</span>
                          {diag.remedy}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-[10px] text-[#555] text-center py-4">
                آزمایش اولیه هنوز شروع نشده است.
              </div>
            )}
          </div>

        </div>
      )}

    </div>
  );
}
