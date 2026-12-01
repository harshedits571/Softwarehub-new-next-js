"use client";

import React, { useEffect, useState } from "react";
import { ref, get } from "firebase/database";
import { db } from "../../../utils/firebase";
import { motion } from "framer-motion";
import { Monitor, Smartphone, Tablet, Info } from "lucide-react";

export default function AnalyticsTab() {
  const [totalViews, setTotalViews] = useState(0);
  const [uniqueVisitors, setUniqueVisitors] = useState(0);
  const [todayViews, setTodayViews] = useState(0);
  const [todayUnique, setTodayUnique] = useState(0);

  const [dailyChart, setDailyChart] = useState<any[]>([]);
  const [deviceBreakdown, setDeviceBreakdown] = useState<Record<string, number>>({});
  const [regionBreakdown, setRegionBreakdown] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];

    const fetchAnalytics = async () => {
      try {
        const totalViewsSnap = await get(ref(db, "analytics/totalPageViews"));
        setTotalViews(totalViewsSnap.val() || 0);

        const uniqueVisitorsSnap = await get(ref(db, "analytics/uniqueVisitors"));
        setUniqueVisitors(uniqueVisitorsSnap.val() || 0);

        const todayViewsSnap = await get(ref(db, `analytics/daily/${today}/pageViews`));
        setTodayViews(todayViewsSnap.val() || 0);

        const todayUniqueSnap = await get(ref(db, `analytics/daily/${today}/uniqueVisitors`));
        setTodayUnique(todayUniqueSnap.val() || 0);

        const dailySnap = await get(ref(db, "analytics/daily"));
        const dailyVal = dailySnap.val() || {};
        const days = [];
        for (let i = 6; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          const key = d.toISOString().split("T")[0];
          const label = d.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          });
          days.push({
            label,
            views: dailyVal[key]?.pageViews || 0,
            isToday: i === 0,
          });
        }
        setDailyChart(days);

        const deviceSnap = await get(ref(db, "analytics/byDevice"));
        setDeviceBreakdown(deviceSnap.val() || {});

        const regionSnap = await get(ref(db, "analytics/byRegion"));
        setRegionBreakdown(regionSnap.val() || {});
      } catch (err) {
        console.error("Error loading analytics:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-xl bg-[#19191b] border border-white/[0.08] skeleton-shimmer"
            />
          ))}
        </div>
        <div className="h-64 rounded-xl bg-[#19191b] border border-white/[0.08] skeleton-shimmer" />
      </div>
    );
  }

  const maxViews = Math.max(...dailyChart.map((d) => d.views), 1);
  const totalDeviceViews =
    Object.values(deviceBreakdown).reduce((a, b) => a + b, 0) || 1;
  const regionList = Object.entries(regionBreakdown)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const maxRegionViews = regionList[0] ? regionList[0][1] : 1;

  const deviceIcons: Record<string, React.ComponentType<any>> = {
    desktop: Monitor,
    mobile: Smartphone,
    tablet: Tablet,
  };

  return (
    <div className="space-y-6 text-[#ededed]">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-medium tracking-[-0.01em]">
            Visitor analytics
          </h2>
          <p className="text-[#a1a1a6] text-xs mt-1">
            Real-time page views and unique session counts
          </p>
        </div>
        <span className="inline-flex items-center gap-2 font-mono text-xs text-[#4cc38a] bg-[#19191b] px-3 py-1.5 rounded-lg border border-white/[0.08]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
          Live
        </span>
      </div>

      {/* Top Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total page views", val: totalViews },
          { label: "Unique visitors", val: uniqueVisitors },
          { label: "Views today", val: todayViews, accent: true },
          { label: "Unique today", val: todayUnique },
        ].map((item, idx) => (
          <div
            key={idx}
            className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5"
          >
            <div className="text-xs text-[#a1a1a6] mb-2">{item.label}</div>
            <div
              className={`text-[28px] font-medium leading-none tabular-nums ${
                item.accent ? "text-[#4f8df5]" : "text-[#ededed]"
              }`}
            >
              {item.val.toLocaleString()}
            </div>
          </div>
        ))}
      </div>

      {/* Charts section: 2/3 primary 7-day trend + 1/3 device list */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Last 7 Days Daily Views */}
        <div className="lg:col-span-8 bg-[#19191b] border border-white/[0.08] p-5 rounded-xl space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <h3 className="text-sm font-medium text-[#ededed]">
              Page views (last 7 days)
            </h3>
            <span className="font-mono text-xs text-[#85858b]">Daily</span>
          </div>
          <div className="space-y-3 pt-1">
            {dailyChart.map((d, i) => (
              <div key={i} className="flex items-center gap-4">
                <span className="font-mono text-xs text-[#85858b] w-14 shrink-0 tabular-nums">
                  {d.label}
                </span>
                <div className="flex-1 bg-[#141415] h-2 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(d.views / maxViews) * 100}%` }}
                    transition={{
                      duration: 0.45,
                      delay: i * 0.04,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`h-full rounded-full ${
                      d.isToday ? "bg-[#4f8df5]" : "bg-[#3f3f46]"
                    }`}
                  />
                </div>
                <span className="font-mono text-xs text-[#a1a1a6] w-12 text-right tabular-nums shrink-0">
                  {d.views.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Device breakdown */}
        <div className="lg:col-span-4 bg-[#19191b] border border-white/[0.08] p-5 rounded-xl space-y-4">
          <div className="border-b border-white/[0.08] pb-3">
            <h3 className="text-sm font-medium text-[#ededed]">Devices</h3>
          </div>
          <div className="space-y-3.5 pt-1">
            {Object.entries(deviceBreakdown).length > 0 ? (
              Object.entries(deviceBreakdown).map(([device, val]) => {
                const Icon = deviceIcons[device] || Monitor;
                const pct = Math.round((val / totalDeviceViews) * 100);
                return (
                  <div key={device} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#a1a1a6] capitalize flex items-center gap-2">
                        <Icon className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
                        {device}
                      </span>
                      <span className="font-mono text-[#ededed] tabular-nums">
                        {pct}%
                      </span>
                    </div>
                    <div className="bg-[#141415] h-1.5 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(val / totalDeviceViews) * 100}%` }}
                        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                        className="bg-[#4f8df5] h-full rounded-full"
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-[#85858b] py-6">
                No device logs recorded yet.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Top Visitor Regions */}
      <div className="bg-[#19191b] border border-white/[0.08] p-5 rounded-xl space-y-4">
        <div className="border-b border-white/[0.08] pb-3">
          <h3 className="text-sm font-medium text-[#ededed]">Top regions</h3>
        </div>
        <div className="space-y-3">
          {regionList.length > 0 ? (
            regionList.map(([region, val], idx) => (
              <div key={region} className="flex items-center gap-4">
                <span className="text-xs text-[#a1a1a6] w-36 shrink-0 truncate capitalize">
                  {region.replace(/_/g, " ")}
                </span>
                <div className="flex-1 bg-[#141415] h-2 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(val / maxRegionViews) * 100}%` }}
                    transition={{
                      duration: 0.45,
                      delay: idx * 0.03,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`h-full rounded-full ${
                      idx === 0 ? "bg-[#4f8df5]" : "bg-[#3f3f46]"
                    }`}
                  />
                </div>
                <span className="font-mono text-xs text-[#a1a1a6] w-12 text-right tabular-nums shrink-0">
                  {val.toLocaleString()}
                </span>
              </div>
            ))
          ) : (
            <p className="text-xs text-[#85858b] py-4">
              No regional logs recorded yet.
            </p>
          )}
        </div>
      </div>

      {/* Info Note */}
      <div className="bg-[#19191b] border border-white/[0.08] p-4 rounded-xl flex gap-3 items-start">
        <Info className="w-4 h-4 text-[#85858b] shrink-0 mt-0.5" strokeWidth={1.5} />
        <p className="text-xs text-[#a1a1a6] leading-relaxed">
          Analytics are compiled when visitors load storefront pages. Unique visitors are counted daily using a one-way hashed session fingerprint.
        </p>
      </div>
    </div>
  );
}
