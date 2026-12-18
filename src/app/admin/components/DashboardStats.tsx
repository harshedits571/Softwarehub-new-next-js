"use client";

import React, { useEffect, useState } from "react";
import { collection, getDocs, query, orderBy, limit } from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Disc,
  Puzzle,
  Code2,
  Film,
  Wrench,
  ListChecks,
  Plus,
  SlidersHorizontal,
  Images,
  Star,
} from "lucide-react";

interface DashboardStatsProps {
  setActiveTab: (tab: string) => void;
  isSuperAdmin: boolean;
}

export default function DashboardStats({
  setActiveTab,
  isSuperAdmin,
}: DashboardStatsProps) {
  const [stats, setStats] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);

    const loadStats = async () => {
      try {
        const statsData: Record<string, any> = {
          adobeSoftware: 0,
          plugins: 0,
          scripts: 0,
          assets: 0,
          utilities: 0,
          courses: 0,
          simplePluginsList: 0,
          banners: 0,
          unreadMessages: 0,
          totalMessages: 0,
          brokenLinks: 0,
          totalRevenue: 0,
          recentTxCount: 0,
          recentLogs: [],
          totalUsers: 0,
          paidUsers: 0,
        };

        const productsSnap = await getDocs(collection(firestore, "products"));
        productsSnap.forEach((docSnap) => {
          const cat = docSnap.data().Category || "plugins";
          if (statsData[cat] !== undefined) {
            statsData[cat]++;
          }
        });

        const bannersSnap = await getDocs(collection(firestore, "banners"));
        statsData.banners = bannersSnap.size;

        const msgsSnap = await getDocs(collection(firestore, "userMessages"));
        statsData.totalMessages = msgsSnap.size;
        let unread = 0;
        msgsSnap.forEach((docSnap) => {
          if (docSnap.data().status === "pending") unread++;
        });
        statsData.unreadMessages = unread;

        const reportsSnap = await getDocs(collection(firestore, "brokenLinkReports"));
        let activeReports = 0;
        reportsSnap.forEach((docSnap) => {
          if (docSnap.data().status !== "fixed") activeReports++;
        });
        statsData.brokenLinks = activeReports;

        const txSnap = await getDocs(collection(firestore, "transactions"));
        let paidTxCount = 0;
        let revenue = 0;
        txSnap.forEach((docSnap) => {
          const data = docSnap.data();
          const amt = Number(data.amount) || 0;
          const pid = String(data.paymentId || "");
          if (amt > 0 && !pid.startsWith("FREE_")) {
            paidTxCount++;
            revenue += amt;
          }
        });
        statsData.recentTxCount = paidTxCount;
        statsData.totalRevenue = revenue;

        const usersSnap = await getDocs(collection(firestore, "users"));
        statsData.totalUsers = usersSnap.size;
        let paid = 0;
        usersSnap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.isPaid === true || data.purchased?.["PRO_BUNDLE"] === true) {
            paid++;
          }
        });
        statsData.paidUsers = paid;

        const logsQuery = query(
          collection(firestore, "auditLogs"),
          orderBy("timestamp", "desc"),
          limit(6)
        );
        const logsSnap = await getDocs(logsQuery);
        const recentLogs: any[] = [];
        logsSnap.forEach((docSnap) => {
          const data = docSnap.data();
          let ts = data.timestamp;
          if (ts && typeof ts.toMillis === "function") ts = ts.toMillis();
          recentLogs.push({
            action: data.action || data.type || "Activity",
            adminEmail: data.adminEmail || data.user || "System",
            itemName: data.itemName || data.detail || "",
            timestamp: ts || Date.now(),
          });
        });
        statsData.recentLogs = recentLogs;

        setStats(statsData);
      } catch (err) {
        console.error("Error loading dashboard stats:", err);
      } finally {
        setLoading(false);
      }
    };

    loadStats();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl bg-[#19191b] border border-white/[0.08] p-5 space-y-3"
            >
              <div className="h-3 w-24 rounded bg-[#232325] skeleton-shimmer" />
              <div className="h-7 w-16 rounded bg-[#232325] skeleton-shimmer" />
            </div>
          ))}
        </div>
        <div className="h-64 rounded-xl bg-[#19191b] border border-white/[0.08] skeleton-shimmer" />
      </div>
    );
  }

  const contentCollections = [
    { name: "adobeSoftware", label: "Adobe Software", icon: Disc },
    { name: "plugins", label: "Plugins", icon: Puzzle },
    { name: "scripts", label: "Scripts", icon: Code2 },
    { name: "assets", label: "Assets", icon: Film },
    { name: "utilities", label: "Utilities", icon: Wrench },
    { name: "simplePluginsList", label: "100+ Plugins", icon: ListChecks },
  ];

  const primaryStats = [
    ...(isSuperAdmin
      ? [
          {
            label: "Total revenue",
            value: `₹${(stats.totalRevenue || 0).toLocaleString()}`,
            meta: `${stats.recentTxCount || 0} transactions`,
            tab: "revenueDashboard",
            highlight: true,
          },
          {
            label: "Registered users",
            value: (stats.totalUsers || 0).toLocaleString(),
            meta: `${stats.paidUsers || 0} Pro members`,
            tab: "revenueDashboard",
          },
        ]
      : []),
    {
      label: "Unread messages",
      value: (stats.unreadMessages || 0).toLocaleString(),
      meta: `${stats.totalMessages || 0} total threads`,
      tab: "userMessages",
    },
    {
      label: "Broken link reports",
      value: (stats.brokenLinks || 0).toLocaleString(),
      meta: "Pending resolution",
      tab: "brokenLinks",
    },
  ];

  const shortcuts = [
    { label: "Add asset", icon: Plus, tab: "assets" },
    { label: "Site settings", icon: SlidersHorizontal, tab: "siteSettings" },
    { label: "Manage banners", icon: Images, tab: "banners" },
    { label: "Review ratings", icon: Star, tab: "ratings" },
  ];

  return (
    <div className="space-y-8 text-[#ededed]">
      {/* Top Stat Cards (Numbers only, tabular-nums) */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 ${
          primaryStats.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-2"
        } gap-4`}
      >
        {primaryStats.map((stat, idx) => (
          <motion.button
            key={stat.label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.25,
              delay: idx * 0.04,
              ease: [0.22, 1, 0.36, 1],
            }}
            whileHover={{ y: -2 }}
            onClick={() => setActiveTab(stat.tab)}
            className="studio-card rounded-xl p-5 text-left flex flex-col justify-between gap-3 group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#a1a1a6]">{stat.label}</span>
              <ArrowRight
                className="w-3.5 h-3.5 text-[#85858b] group-hover:text-[#ededed] transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={1.5}
              />
            </div>
            <div>
              <p
                className={`text-[28px] font-medium leading-none tabular-nums tracking-[-0.02em] ${
                  stat.highlight ? "text-[#4cc38a]" : "text-[#ededed]"
                }`}
              >
                {stat.value}
              </p>
              <p className="font-mono text-xs text-[#85858b] mt-2 tabular-nums">
                {stat.meta}
              </p>
            </div>
          </motion.button>
        ))}
      </div>

      {/* Main Content Split: 2/3 Inventory + Shortcuts, 1/3 Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Resource Inventory */}
          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h3 className="text-sm font-medium text-[#ededed]">
                Catalog inventory
              </h3>
              <span className="font-mono text-xs text-[#85858b] tabular-nums">
                {stats.banners || 0} active banners
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {contentCollections.map((col) => {
                const Icon = col.icon;
                return (
                  <button
                    key={col.name}
                    onClick={() => setActiveTab(col.name)}
                    className="bg-[#141415] hover:bg-[#232325] border border-white/[0.06] hover:border-white/[0.14] rounded-lg p-3.5 text-left transition-colors flex items-center justify-between gap-2 group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className="w-4 h-4 text-[#85858b] group-hover:text-[#4f8df5] shrink-0 transition-colors"
                        strokeWidth={1.5}
                      />
                      <span className="text-xs font-medium text-[#ededed] truncate">
                        {col.label}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-[#a1a1a6] tabular-nums shrink-0">
                      {stats[col.name] || 0}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Management Shortcuts */}
          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-medium text-[#ededed]">Quick actions</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {shortcuts.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.label}
                    onClick={() => setActiveTab(act.tab)}
                    className="h-10 px-3 rounded-lg bg-[#141415] hover:bg-[#232325] border border-white/[0.06] hover:border-white/[0.14] flex items-center gap-2 text-xs font-medium text-[#a1a1a6] hover:text-[#ededed] transition-colors"
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                    <span className="truncate">{act.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Recent System Activity */}
        <div className="lg:col-span-4 bg-[#19191b] border border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3 mb-3">
            <h3 className="text-sm font-medium text-[#ededed]">Recent activity</h3>
            {isSuperAdmin && (
              <button
                onClick={() => setActiveTab("auditLogs")}
                className="text-xs text-[#85858b] hover:text-[#ededed] transition-colors"
              >
                View all
              </button>
            )}
          </div>

          {isSuperAdmin && stats.recentLogs && stats.recentLogs.length > 0 ? (
            <div className="divide-y divide-white/[0.06]">
              {stats.recentLogs.map((log: any, idx: number) => {
                const time = log.timestamp
                  ? new Date(log.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "—";
                return (
                  <div key={idx} className="py-3 first:pt-1 last:pb-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#ededed] truncate">
                        {log.action}
                      </span>
                      <span className="font-mono text-[11px] text-[#85858b] tabular-nums shrink-0">
                        {time}
                      </span>
                    </div>
                    <p className="text-xs text-[#85858b] truncate">
                      {log.itemName || log.adminEmail}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-[#85858b] py-6 text-center">
              No recent activity recorded.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
