"use client";

import React, { useEffect, useState } from "react";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { TrendingUp, IndianRupee, Wallet, Receipt } from "lucide-react";

interface CreatorPayoutsProps {
  currentUser: any;
}

interface Transaction {
  id: string;
  itemTitle: string;
  amount: number;
  currency: string;
  timestamp: number;
  paymentId: string;
  email: string;
  userName?: string;
}

export default function CreatorPayouts({ currentUser }: CreatorPayoutsProps) {
  const [sales, setSales] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser?.uid) return;

    setLoading(true);
    const q = query(
      collection(firestore, "transactions"),
      where("vendorId", "==", currentUser.uid)
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const list: Transaction[] = [];
      snap.forEach((docSnap) => {
        const val = docSnap.data();
        const amt = Number(val.amount) || 0;
        const pid = String(val.paymentId || "");
        if (amt <= 0 || pid.startsWith("FREE_")) return;
        let ts = val.timestamp;
        if (ts && typeof ts.toMillis === "function") ts = ts.toMillis();
        else if (ts && typeof ts === "object" && ts.seconds) ts = ts.seconds * 1000;
        else ts = Number(ts) || Date.now();

        list.push({
          id: docSnap.id,
          itemTitle: val.itemTitle || "Untitled Asset",
          amount: Number(val.amount) || 0,
          currency: val.currency || "INR",
          timestamp: ts,
          paymentId: val.paymentId || "N/A",
          email: val.email || "N/A",
          userName: val.userName || val.name || "Customer",
        });
      });

      // Sort in memory by timestamp descending
      list.sort((a, b) => b.timestamp - a.timestamp);
      setSales(list);
      setLoading(false);
    }, (err) => {
      console.error("Error loading creator sales ledger:", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentUser?.uid]);

  const totalSalesCount = sales.length;
  
  // Calculate currencies gross
  const grossINR = sales.filter(s => s.currency === "INR").reduce((sum, s) => sum + s.amount, 0);
  const grossUSD = sales.filter(s => s.currency === "USD").reduce((sum, s) => sum + s.amount, 0);

  // Splits: 90% Creator, 10% Platform Commission
  const netCreatorINR = grossINR * 0.9;
  const netCreatorUSD = grossUSD * 0.9;

  return (
    <div className="space-y-6 text-[#ededed]">
      <div>
        <h2 className="text-xl font-medium tracking-[-0.015em] text-[#ededed]">Sales &amp; payouts ledger</h2>
        <p className="text-[#a1a1a6] text-xs mt-1">Review sales commission splits (90% payout / 10% platform fee)</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#19191b] p-5 rounded-xl border border-white/[0.08] flex flex-col justify-between">
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs text-[#85858b] font-medium">Gross sales</span>
            <TrendingUp className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-2xl font-medium text-[#ededed] tabular-nums">{totalSalesCount} sales</p>
            <p className="text-[11px] text-[#85858b] mt-1">Total purchases processed</p>
          </div>
        </div>

        <div className="bg-[#19191b] p-5 rounded-xl border border-white/[0.08] flex flex-col justify-between">
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs text-[#85858b] font-medium">Gross earnings</span>
            <IndianRupee className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-lg font-medium text-[#4cc38a] tabular-nums">₹{grossINR.toLocaleString()} <span className="text-xs text-[#85858b]">Gross</span></p>
            <p className="text-lg font-medium text-[#4cc38a] tabular-nums">${grossUSD.toFixed(2)} <span className="text-xs text-[#85858b]">Gross</span></p>
            <p className="text-[11px] text-[#85858b] mt-1">Total customer payments</p>
          </div>
        </div>

        <div className="bg-[#19191b] p-5 rounded-xl border border-white/[0.08] flex flex-col justify-between">
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs text-[#85858b] font-medium">Your net payout (90%)</span>
            <Wallet className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-lg font-medium text-[#4f8df5] tabular-nums">₹{netCreatorINR.toLocaleString()}</p>
            <p className="text-lg font-medium text-[#4f8df5] tabular-nums">${netCreatorUSD.toFixed(2)}</p>
            <p className="text-[11px] text-[#85858b] mt-1">Net earnings (excluding 10% fee)</p>
          </div>
        </div>
      </div>

      {/* Sales Table */}
      <div className="bg-[#19191b] rounded-xl border border-white/[0.08] overflow-hidden">
        <h3 className="px-5 py-3.5 text-xs font-medium text-[#ededed] border-b border-white/[0.06] bg-[#141415]">Sales record history</h3>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-[#85858b]">
            <div className="w-7 h-7 border-2 border-white/[0.1] border-t-[#4f8df5] rounded-full animate-spin mb-3"></div>
            <p className="text-xs font-medium">Querying ledger records...</p>
          </div>
        ) : sales.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-white/[0.06] text-[#85858b] text-xs bg-[#141415] font-medium">
                  <th className="px-5 py-3">Asset details</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Transaction details</th>
                  <th className="px-5 py-3">Net earned (90%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs text-[#a1a1a6]">
                {sales.map((s) => {
                  const dateStr = new Date(s.timestamp).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  });
                  const timeStr = new Date(s.timestamp).toLocaleTimeString();
                  const creatorNet = s.amount * 0.9;

                  return (
                    <tr key={s.id} className="hover:bg-[#232325]/50 transition-colors">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-[#ededed] leading-tight">{s.itemTitle}</p>
                        <p className="text-[11px] text-[#85858b] font-mono mt-0.5">TXID: {s.id}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-[#ededed] leading-tight">{s.userName}</p>
                        <p className="text-[11px] text-[#85858b] mt-0.5">{s.email}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-[11px] text-[#a1a1a6] font-mono">ID: {s.paymentId}</p>
                        <p className="text-[11px] text-[#85858b] mt-0.5">{dateStr} • {timeStr}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="font-medium text-[#4cc38a] tabular-nums">
                          {s.currency === "USD" ? `$${creatorNet.toFixed(2)}` : `₹${creatorNet}`}
                        </span>
                        <p className="text-[11px] text-[#85858b] mt-0.5 tabular-nums">Gross paid: {s.currency === "USD" ? `$${s.amount}` : `₹${s.amount}`}</p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-20 text-[#85858b]">
            <Receipt className="w-7 h-7 mx-auto mb-2.5 text-[#85858b]" strokeWidth={1.5} />
            <p className="text-xs font-medium">No sales have been processed for your listings yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}
