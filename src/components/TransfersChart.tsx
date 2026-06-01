import React, { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { TransferItem } from "../types.js";
import { Activity } from "lucide-react";

interface TransfersChartProps {
  transfers: TransferItem[];
}

export default function TransfersChart({ transfers }: TransfersChartProps) {
  const chartData = useMemo(() => {
    // Collect stats for the last 7 days including today
    const data: Record<string, number> = {};
    const now = new Date();
    
    // Initialize last 7 days in order
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateString = d.toLocaleDateString('fa-IR', { month: 'short', day: 'numeric' });
      data[dateString] = 0;
    }

    transfers.forEach((item) => {
      // Only count completed items or you can count all
      if (item.status === 'completed' && item.createdAt) {
        const itemDate = new Date(item.createdAt);
        // Only count if within the last 7 days
        const diffTime = Math.abs(now.getTime() - itemDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays <= 7) {
            const dateString = itemDate.toLocaleDateString('fa-IR', { month: 'short', day: 'numeric' });
            if (data[dateString] !== undefined) {
              // Store as MB for easier reading on the chart
              data[dateString] += item.size / (1024 * 1024);
            }
        }
      }
    });

    return Object.keys(data).map(key => ({
      name: key,
      volume: parseFloat(data[key].toFixed(2)),
    }));
  }, [transfers]);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-black/90 border border-sophisticated-border p-2 rounded-sm shadow-xl font-sans text-xs">
          <p className="text-[#888] mb-1">{label}</p>
          <p className="text-brand-orange font-bold font-mono">
            {payload[0].value} MB
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-sophisticated-card border border-sophisticated-border rounded-sm p-4 shadow-xl flex flex-col mb-4 ring-1 ring-white/5">
      <div className="flex items-center gap-2 mb-4 border-b border-sophisticated-border-light pb-2">
        <Activity className="w-4 h-4 text-brand-orange" />
        <h2 className="text-xs font-bold text-white tracking-tight">حجم انتقال ۷ روز گذشته</h2>
      </div>
      <div className="h-[120px] w-full" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 5, right: 0, left: -25, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#666', fontFamily: 'Inter' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: '#666', fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} tickFormatter={(val) => `${val}M`} />
            <Tooltip cursor={{ fill: '#ffffff0a' }} content={<CustomTooltip />} />
            <Bar dataKey="volume" fill="#ff9543" radius={[2, 2, 0, 0]} maxBarSize={30} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
