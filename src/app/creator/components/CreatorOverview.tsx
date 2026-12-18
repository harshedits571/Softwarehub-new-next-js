"use client";

import React, { useEffect, useState } from "react";
import { collection, query, where, getDocs, limit, orderBy } from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { CheckCircle2, Clock, TrendingUp, Download, Wallet, Star } from "lucide-react";

interface CreatorOverviewProps {
  currentUser: any;
  setActiveTab: (tab: string) => void;
}

export default function CreatorOverview({ currentUser, setActiveTab }: CreatorOverviewProps) {
  const [stats, setStats] = useState<Record<string, number>>({
    approved: 0,
    pending: 0,
    rejected: 0,
    salesCount: 0,
    revenueINR: 0,
    revenueUSD: 0,
    downloadsCount: 0,
  });
  const [recentSales, setRecentSales] = useState<any[]>([]);
  const [recentDownloads, setRecentDownloads] = useState<any[]>([]);
  const [recentReviews, setRecentReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOverviewData = async () => {
      setLoading(true);
      try {
        // 1. Fetch Listings count
        const listingsQ = query(
          collection(firestore, "products"),
          where("ownerUid", "==", currentUser.uid)
        );
        const lSnap = await getDocs(listingsQ);
        let approved = 0;
        let pending = 0;
        let rejected = 0;
        lSnap.forEach((docSnap) => {
          const status = docSnap.data().status || "pending";
          if (status === "approved") approved++;
          else if (status === "pending") pending++;
          else if (status === "rejected") rejected++;
        });

        // 2. Fetch Sales Ledger stats
        const salesQ = query(
          collection(firestore, "transactions"),
          where("vendorId", "==", currentUser.uid)
        );
        const sSnap = await getDocs(salesQ);
        let salesCount = 0;
        let revenueINR = 0;
        let revenueUSD = 0;
        const salesList: any[] = [];
        
        sSnap.forEach((docSnap) => {
          const tx = docSnap.data();
          const amt = Number(tx.amount) || 0;
          const pid = String(tx.paymentId || "");
          if (amt <= 0 || pid.startsWith("FREE_")) return;
          salesCount++;
          if (tx.currency === "USD") {
            revenueUSD += Number(tx.amount) || 0;
          } else {
            revenueINR += Number(tx.amount) || 0;
          }

          let ts = tx.timestamp;
          if (ts && typeof ts.toMillis === "function") ts = ts.toMillis();
          else if (ts && typeof ts === "object" && ts.seconds) ts = ts.seconds * 1000;
          else ts = Number(ts) || Date.now();

          salesList.push({
            id: docSnap.id,
            itemTitle: tx.itemTitle || "Untitled Asset",
            amount: Number(tx.amount) || 0,
            currency: tx.currency || "INR",
            timestamp: ts,
            userName: tx.userName || tx.name || "Customer",
          });
        });

        // Sort sales by date and select top 5
        const sortedSales = salesList.sort((a, b) => b.timestamp - a.timestamp).slice(0, 5);
        setRecentSales(sortedSales);

        // 3. Fetch Recent Ratings
        const ratingsQ = query(
          collection(firestore, "productReviews"),
          where("ownerUid", "==", currentUser.uid)
        );
        const rSnap = await getDocs(ratingsQ);
        const reviewsList: any[] = [];
        rSnap.forEach((docSnap) => {
          const r = docSnap.data();
          let rts = r.timestamp;
          if (rts && typeof rts.toMillis === "function") rts = rts.toMillis();
          else if (rts && typeof rts === "object" && rts.seconds) rts = rts.seconds * 1000;
          else rts = Number(rts) || Date.now();
          
          reviewsList.push({
            id: docSnap.id,
            userName: r.userName || "Customer",
            rating: Number(r.rating) || 5,
            feedback: r.feedback || "",
            timestamp: rts,
            resourceId: r.resourceId,
          });
        });

        // Sort reviews by date and select top 5
        const sortedReviews = reviewsList.sort((a, b) => b.timestamp - a.timestamp).slice(0, 5);
        setRecentReviews(sortedReviews);

        // 4. Fetch Download Logs
        const dlsQ = query(
          collection(firestore, "downloadLogs"),
          where("ownerUid", "==", currentUser.uid)
        );
        const dlsSnap = await getDocs(dlsQ);
        let downloadsCount = 0;
        const dlsList: any[] = [];
        
        dlsSnap.forEach((docSnap) => {
          const dl = docSnap.data();
          downloadsCount++;
          
          let ts = dl.timestamp;
          if (ts && typeof ts.toMillis === "function") ts = ts.toMillis();
          else if (ts && typeof ts === "object" && ts.seconds) ts = ts.seconds * 1000;
          else ts = Number(ts) || Date.now();

          dlsList.push({
            id: docSnap.id,
            itemTitle: dl.resourceTitle || "Untitled Asset",
            versionName: dl.versionName || "Latest",
            timestamp: ts,
            email: dl.email || "Anonymous",
          });
        });

        const sortedDownloads = dlsList.sort((a, b) => b.timestamp - a.timestamp).slice(0, 5);
        setRecentDownloads(sortedDownloads);

        setStats({
          approved,
          pending,
          rejected,
          salesCount,
          revenueINR,
          revenueUSD,
          downloadsCount,
        });
      } catch (err) {
        console.error("Error loading overview stats:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchOverviewData();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-[#85858b]">
        <div className="w-7 h-7 border-2 border-white/[0.1] border-t-[#4f8df5] rounded-full animate-spin mb-3"></div>
        <p className="text-xs font-medium">Generating storefront analytics...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-[#ededed]">
      {/* Vital stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#19191b] border border-white/[0.08] p-4 rounded-xl flex flex-col justify-between h-32">
          <div className="flex justify-between items-center text-[#85858b]">
            <span className="text-xs font-medium">Active assets</span>
            <CheckCircle2 className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
          </div>
          <div>
            <h4 className="text-2xl font-medium text-[#ededed] tabular-nums">{stats.approved}</h4>
            <p className="text-[11px] text-[#85858b] mt-1">Live storefront listings</p>
          </div>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] p-4 rounded-xl flex flex-col justify-between h-32">
          <div className="flex justify-between items-center text-[#85858b]">
            <span className="text-xs font-medium">Pending review</span>
            <Clock className="w-4 h-4 text-[#e5a93c]" strokeWidth={1.5} />
          </div>
          <div>
            <h4 className="text-2xl font-medium text-[#e5a93c] tabular-nums">{stats.pending}</h4>
            <p className="text-[11px] text-[#85858b] mt-1">Awaiting approvals</p>
          </div>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] p-4 rounded-xl flex flex-col justify-between h-32">
          <div className="flex justify-between items-center text-[#85858b]">
            <span className="text-xs font-medium">Completed sales</span>
            <TrendingUp className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
          </div>
          <div>
            <h4 className="text-2xl font-medium text-[#4cc38a] tabular-nums">{stats.salesCount}</h4>
            <p className="text-[11px] text-[#85858b] mt-1">Lifetime orders</p>
          </div>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] p-4 rounded-xl flex flex-col justify-between h-32">
          <div className="flex justify-between items-center text-[#85858b]">
            <span className="text-xs font-medium">Total downloads</span>
            <Download className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
          </div>
          <div>
            <h4 className="text-2xl font-medium text-[#4f8df5] tabular-nums">{stats.downloadsCount}</h4>
            <p className="text-[11px] text-[#85858b] mt-1">Product acquisitions</p>
          </div>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] p-4 rounded-xl flex flex-col justify-between h-32">
          <div className="flex justify-between items-center text-[#85858b]">
            <span className="text-xs font-medium">Gross earnings</span>
            <Wallet className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
          </div>
          <div>
            <h4 className="text-base font-medium text-[#ededed] tabular-nums">₹{stats.revenueINR.toLocaleString()}</h4>
            <h4 className="text-base font-medium text-[#a1a1a6] tabular-nums">${stats.revenueUSD.toFixed(2)}</h4>
            <p className="text-[11px] text-[#85858b] mt-0.5">Pre-commission splits</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Recent Activity */}
        <div className="bg-[#19191b] border border-white/[0.08] p-5 rounded-xl space-y-4">
          <h3 className="text-sm font-medium text-[#ededed] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
            <span>Recent storefront orders</span>
          </h3>
          <div className="divide-y divide-white/[0.06]">
            {recentSales.length > 0 ? (
              recentSales.map((sale) => (
                <div key={sale.id} className="py-3 flex justify-between items-center gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#ededed] truncate">{sale.itemTitle}</p>
                    <p className="text-[11px] text-[#85858b] mt-0.5">{sale.userName} • {new Date(sale.timestamp).toLocaleDateString()}</p>
                  </div>
                  <span className="text-xs font-medium text-[#4cc38a] shrink-0 tabular-nums">
                    {sale.currency === "USD" ? `$${sale.amount}` : `₹${sale.amount}`}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-xs text-[#85858b] py-10 text-center">No orders registered yet.</p>
            )}
          </div>
        </div>

        {/* Recent Downloads */}
        <div className="bg-[#19191b] border border-white/[0.08] p-5 rounded-xl space-y-4">
          <h3 className="text-sm font-medium text-[#ededed] flex items-center gap-2">
            <Download className="w-4 h-4 text-[#4f8df5]" strokeWidth={1.5} />
            <span>Recent storefront downloads</span>
          </h3>
          <div className="divide-y divide-white/[0.06]">
            {recentDownloads.length > 0 ? (
              recentDownloads.map((dl) => (
                <div key={dl.id} className="py-3 flex justify-between items-center">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#ededed] truncate">{dl.itemTitle}</p>
                    <p className="text-[11px] text-[#85858b] mt-0.5 truncate">{dl.email} • {dl.versionName} • {new Date(dl.timestamp).toLocaleDateString()}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-[#85858b] py-10 text-center">No downloads registered yet.</p>
            )}
          </div>
        </div>

        {/* Recent Reviews */}
        <div className="bg-[#19191b] border border-white/[0.08] p-5 rounded-xl space-y-4">
          <h3 className="text-sm font-medium text-[#ededed] flex items-center gap-2">
            <Star className="w-4 h-4 text-[#e5a93c]" strokeWidth={1.5} />
            <span>Recent customer reviews</span>
          </h3>

          <div className="divide-y divide-white/[0.06]">
            {recentReviews.length > 0 ? (
              recentReviews.map((review) => (
                <div key={review.id} className="py-3 flex flex-col gap-1">
                  <div className="flex justify-between items-center">
                    <p className="text-[11px] text-[#85858b] font-medium">{review.userName}</p>
                    <div className="flex items-center gap-0.5 text-[#e5a93c]">
                      {Array(review.rating).fill(0).map((_, i) => (
                        <Star key={i} className="w-3 h-3 fill-[#e5a93c]" strokeWidth={1.5} />
                      ))}
                      {Array(5 - review.rating).fill(0).map((_, i) => (
                        <Star key={i} className="w-3 h-3 text-[#85858b]/30" strokeWidth={1.5} />
                      ))}
                    </div>
                  </div>
                  {review.feedback ? (
                    <p className="text-xs text-[#a1a1a6] mt-1 leading-relaxed">&ldquo;{review.feedback}&rdquo;</p>
                  ) : (
                    <p className="text-[11px] text-[#85858b] mt-1">No written feedback provided.</p>
                  )}
                  <p className="text-[10px] text-[#85858b] mt-0.5 tabular-nums">{new Date(review.timestamp).toLocaleDateString()}</p>
                </div>
              ))
            ) : (
              <p className="text-xs text-[#85858b] py-10 text-center">No reviews received yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
