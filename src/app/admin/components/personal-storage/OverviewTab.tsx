"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  IndianRupee,
  ShoppingBag,
  Users,
  KeyRound,
  Percent,
  PieChart,
  TrendingUp,
  Filter,
  BarChart3,
  UserPlus,
  CreditCard,
  ArrowRight,
} from "lucide-react";

interface OverviewTabProps {
  stats: {
    totalRevenue: number;
    totalSales: number;
    totalLeads: number;
    activeLicenses: number;
    conversionRate: number;
    avgOrderValue: number;
    interestedCount: number;
    verifiedCount: number;
    cancelledCount: number;
  };
  recentPayments: any[];
  recentLeads: any[];
  onNavigateTab: (tabId: string) => void;
}

export default function OverviewTab({
  stats,
  recentPayments,
  recentLeads,
  onNavigateTab,
}: OverviewTabProps) {
  return (
    <div className="space-y-6 text-[#ededed]">
      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* Total Revenue */}
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4 hover:border-white/[0.14] transition-colors">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[12px] text-[#85858b] font-medium">Total revenue</span>
            <div className="w-7 h-7 rounded-lg bg-[#141415] border border-white/[0.06] text-[#4cc38a] flex items-center justify-center">
              <IndianRupee className="w-3.5 h-3.5" strokeWidth={1.5} />
            </div>
          </div>
          <div className="text-[20px] font-medium tracking-tight tabular-nums text-[#ededed]">
            ₹{stats.totalRevenue.toLocaleString("en-IN")}
          </div>
          <p className="text-[11px] text-[#4cc38a] mt-1 flex items-center gap-1">
            <TrendingUp className="w-3 h-3" strokeWidth={1.5} />
            <span>Real-time earnings</span>
          </p>
        </div>

        {/* Total Sales */}
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4 hover:border-white/[0.14] transition-colors">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[12px] text-[#85858b] font-medium">Total sales</span>
            <div className="w-7 h-7 rounded-lg bg-[#141415] border border-white/[0.06] text-[#4f8df5] flex items-center justify-center">
              <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.5} />
            </div>
          </div>
          <div className="text-[20px] font-medium tracking-tight tabular-nums text-[#ededed]">
            {stats.totalSales}
          </div>
          <p className="text-[11px] text-[#85858b] mt-1">Paid licenses issued</p>
        </div>

        {/* Total Leads */}
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4 hover:border-white/[0.14] transition-colors">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[12px] text-[#85858b] font-medium">Total leads</span>
            <div className="w-7 h-7 rounded-lg bg-[#141415] border border-white/[0.06] text-[#e5a93c] flex items-center justify-center">
              <Users className="w-3.5 h-3.5" strokeWidth={1.5} />
            </div>
          </div>
          <div className="text-[20px] font-medium tracking-tight tabular-nums text-[#ededed]">
            {stats.totalLeads}
          </div>
          <p className="text-[11px] text-[#a1a1a6] mt-1 tabular-nums">
            {stats.interestedCount} interested · {stats.verifiedCount} verified
          </p>
        </div>

        {/* Active Licenses */}
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4 hover:border-white/[0.14] transition-colors">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[12px] text-[#85858b] font-medium">Active licenses</span>
            <div className="w-7 h-7 rounded-lg bg-[#141415] border border-white/[0.06] text-[#4f8df5] flex items-center justify-center">
              <KeyRound className="w-3.5 h-3.5" strokeWidth={1.5} />
            </div>
          </div>
          <div className="text-[20px] font-medium tracking-tight tabular-nums text-[#ededed]">
            {stats.activeLicenses}
          </div>
          <p className="text-[11px] text-[#85858b] mt-1">Hardware-locked keys</p>
        </div>

        {/* Conversion Rate */}
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4 hover:border-white/[0.14] transition-colors">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[12px] text-[#85858b] font-medium">Conversion</span>
            <div className="w-7 h-7 rounded-lg bg-[#141415] border border-white/[0.06] text-[#4cc38a] flex items-center justify-center">
              <Percent className="w-3.5 h-3.5" strokeWidth={1.5} />
            </div>
          </div>
          <div className="text-[20px] font-medium tracking-tight tabular-nums text-[#ededed]">
            {stats.conversionRate}%
          </div>
          <p className="text-[11px] text-[#85858b] mt-1">Interested to paid</p>
        </div>

        {/* Avg Order Value */}
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4 hover:border-white/[0.14] transition-colors">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[12px] text-[#85858b] font-medium">Avg order</span>
            <div className="w-7 h-7 rounded-lg bg-[#141415] border border-white/[0.06] text-[#a1a1a6] flex items-center justify-center">
              <PieChart className="w-3.5 h-3.5" strokeWidth={1.5} />
            </div>
          </div>
          <div className="text-[20px] font-medium tracking-tight tabular-nums text-[#ededed]">
            ₹{stats.avgOrderValue.toLocaleString("en-IN")}
          </div>
          <p className="text-[11px] text-[#85858b] mt-1">Per transaction</p>
        </div>
      </div>

      {/* Conversion Funnel & Quick Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Customer Conversion Funnel */}
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[14px] font-medium text-[#ededed] flex items-center gap-2">
                <Filter className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
                Conversion Funnel
              </h3>
              <span className="text-[11px] text-[#85858b]">Pipeline</span>
            </div>

            <div className="space-y-4">
              {/* Step 1: Interested */}
              <div>
                <div className="flex justify-between text-[12px] mb-1.5">
                  <span className="text-[#a1a1a6] flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#e5a93c]" />
                    Interested (initiated checkout)
                  </span>
                  <span className="text-[#ededed] font-medium tabular-nums">{stats.interestedCount}</span>
                </div>
                <div className="w-full bg-[#141415] border border-white/[0.05] h-2 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${stats.totalLeads > 0 ? 100 : 0}%` }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    className="bg-[#e5a93c] h-full rounded-full"
                  />
                </div>
              </div>

              {/* Step 2: Verified / Converted */}
              <div>
                <div className="flex justify-between text-[12px] mb-1.5">
                  <span className="text-[#a1a1a6] flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
                    Verified (completed payment)
                  </span>
                  <span className="text-[#ededed] font-medium tabular-nums">{stats.verifiedCount}</span>
                </div>
                <div className="w-full bg-[#141415] border border-white/[0.05] h-2 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{
                      width: `${stats.totalLeads > 0 ? (stats.verifiedCount / stats.totalLeads) * 100 : 0}%`,
                    }}
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    className="bg-[#4cc38a] h-full rounded-full"
                  />
                </div>
              </div>

              {/* Step 3: Active Device Bound */}
              <div>
                <div className="flex justify-between text-[12px] mb-1.5">
                  <span className="text-[#a1a1a6] flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#4f8df5]" />
                    Active installed PCs
                  </span>
                  <span className="text-[#ededed] font-medium tabular-nums">{stats.activeLicenses}</span>
                </div>
                <div className="w-full bg-[#141415] border border-white/[0.05] h-2 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{
                      width: `${stats.totalSales > 0 ? Math.min(100, (stats.activeLicenses / stats.totalSales) * 100) : 0}%`,
                    }}
                    transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    className="bg-[#4f8df5] h-full rounded-full"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-3.5 border-t border-white/[0.06] flex items-center justify-between text-[12px] text-[#85858b]">
            <span>Overall conversion</span>
            <span className="text-[#4cc38a] font-medium text-[14px] tabular-nums">{stats.conversionRate}%</span>
          </div>
        </div>

        {/* Quick Growth Bar Chart */}
        <div className="lg:col-span-2 bg-[#19191b] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-[14px] font-medium text-[#ededed] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
                Revenue & Sales Momentum
              </h3>
              <p className="text-[12px] text-[#85858b] mt-0.5">
                Recent Personal Cloud Pro transactions
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-[#141415] border border-white/[0.06] text-[11px] text-[#a1a1a6]">
              Last {Math.min(recentPayments.length, 10)} orders
            </span>
          </div>

          {/* Visual Bar Graph */}
          <div className="relative h-44 w-full flex items-end gap-2 pt-6">
            {stats.totalSales === 0 ? (
              <div className="w-full h-full flex flex-col items-center justify-center text-[#85858b] text-[12px]">
                <TrendingUp className="w-5 h-5 mb-2 text-[#85858b]" strokeWidth={1.5} />
                <span>No purchase data recorded yet</span>
              </div>
            ) : (
              <div className="w-full h-full flex items-end justify-between gap-2.5 px-1">
                {recentPayments.slice(0, 10).reverse().map((pay, idx, arr) => {
                  const amt = Number(pay.amount) || 999;
                  const maxAmt = 2000;
                  const heightPct = Math.max(14, Math.min(100, (amt / maxAmt) * 100));
                  const isLatest = idx === arr.length - 1;
                  return (
                    <div key={idx} className="flex-1 h-full flex flex-col justify-end items-center gap-1.5 group relative">
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-2 bg-[#232325] border border-white/[0.1] px-2 py-0.5 rounded-md text-[11px] text-[#ededed] whitespace-nowrap pointer-events-none z-10 tabular-nums shadow-lg">
                        ₹{amt} · {pay.plan || "pro"}
                      </div>
                      <div className="w-full flex-1 flex items-end">
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${heightPct}%` }}
                          transition={{ duration: 0.4, delay: idx * 0.03, ease: [0.22, 1, 0.36, 1] }}
                          className={`w-full rounded-t-md transition-colors ${
                            isLatest
                              ? "bg-[#4f8df5]"
                              : "bg-[#3f3f46] group-hover:bg-[#4f8df5]/80"
                          }`}
                        />
                      </div>
                      <span className="text-[10px] text-[#85858b] truncate max-w-[44px] tabular-nums">
                        {pay.createdAt
                          ? new Date(pay.createdAt.toDate ? pay.createdAt.toDate() : pay.createdAt).toLocaleDateString(
                              "en-US",
                              { month: "short", day: "numeric" }
                            )
                          : `T${idx + 1}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3.5 border-t border-white/[0.06] flex items-center justify-between text-[12px] text-[#85858b]">
            <span>Recent transactions volume</span>
            <button
              onClick={() => onNavigateTab("payments")}
              className="text-[#4f8df5] hover:text-[#ededed] font-medium text-[12px] inline-flex items-center gap-1 transition-colors"
            >
              View all transactions
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Grid: Recent Leads & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recent Leads */}
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[14px] font-medium text-[#ededed] flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#e5a93c]" strokeWidth={1.5} />
              Recent Customer Leads
            </h3>
            <button
              onClick={() => onNavigateTab("leads")}
              className="text-[12px] text-[#4f8df5] hover:text-[#ededed] font-medium inline-flex items-center gap-1 transition-colors"
            >
              Manage leads ({stats.totalLeads})
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>

          <div className="space-y-2">
            {recentLeads.length === 0 ? (
              <div className="text-center py-8 text-[#85858b] text-[12px]">
                No customer leads logged yet.
              </div>
            ) : (
              recentLeads.slice(0, 5).map((lead, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-3 rounded-lg bg-[#141415] border border-white/[0.06] hover:border-white/[0.12] transition-colors"
                >
                  <div className="min-w-0 flex-1 pr-3">
                    <h4 className="text-[13px] font-medium text-[#ededed] truncate">
                      {lead.customerName || lead.name || "Customer"}
                    </h4>
                    <p className="text-[11px] text-[#85858b] truncate">{lead.email}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                        lead.leadStatus === "Verified" || lead.status === "Verified"
                          ? "bg-[#4cc38a]/10 text-[#4cc38a] border-[#4cc38a]/25"
                          : lead.leadStatus === "Interested" || lead.status === "Interested"
                          ? "bg-[#e5a93c]/10 text-[#e5a93c] border-[#e5a93c]/25"
                          : "bg-[#4f8df5]/10 text-[#4f8df5] border-[#4f8df5]/25"
                      }`}
                    >
                      {lead.leadStatus || lead.status || "Interested"}
                    </span>
                    <span className="text-[11px] text-[#85858b] font-mono">
                      {lead.plan || "pro"}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Payments */}
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[14px] font-medium text-[#ededed] flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
              Recent Purchases
            </h3>
            <button
              onClick={() => onNavigateTab("payments")}
              className="text-[12px] text-[#4f8df5] hover:text-[#ededed] font-medium inline-flex items-center gap-1 transition-colors"
            >
              View payments ({stats.totalSales})
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>

          <div className="space-y-2">
            {recentPayments.length === 0 ? (
              <div className="text-center py-8 text-[#85858b] text-[12px]">
                No payment transactions recorded yet.
              </div>
            ) : (
              recentPayments.slice(0, 5).map((pay, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-3 rounded-lg bg-[#141415] border border-white/[0.06] hover:border-white/[0.12] transition-colors"
                >
                  <div className="min-w-0 flex-1 pr-3">
                    <div className="flex items-center gap-2">
                      <h4 className="text-[13px] font-medium text-[#ededed] truncate">
                        {pay.customerName || pay.name || pay.email || "Customer"}
                      </h4>
                      <span className="text-[10px] font-mono text-[#85858b] bg-[#19191b] border border-white/[0.06] px-1.5 py-0.5 rounded shrink-0">
                        {pay.paymentId ? pay.paymentId.substring(0, 10) + "..." : "RAZORPAY"}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#85858b] truncate">{pay.email}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[13px] font-medium text-[#4cc38a] tabular-nums">
                      ₹{pay.amount || 999}
                    </div>
                    <span className="text-[11px] text-[#85858b] tabular-nums">
                      {pay.createdAt
                        ? new Date(pay.createdAt.toDate ? pay.createdAt.toDate() : pay.createdAt).toLocaleDateString()
                        : "Recent"}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
