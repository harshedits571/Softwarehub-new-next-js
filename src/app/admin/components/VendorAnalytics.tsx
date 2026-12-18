"use client";

import React, { useEffect, useState } from "react";
import { collection, getDocs, query, orderBy, writeBatch } from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { User } from "firebase/auth";

interface VendorAnalyticsProps {
  currentUser: User | null;
  isSubAdmin: boolean;
}

interface TransactionData {
  id: string;
  customerName: string;
  customerEmail: string;
  itemTitle: string;
  amount: number;
  currency: string;
  timestamp: number;
  vendorId: string;
}

export default function VendorAnalytics({
  currentUser,
  isSubAdmin,
}: VendorAnalyticsProps) {
  const [transactions, setTransactions] = useState<TransactionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [cleaning, setCleaning] = useState(false);
  const [cleanupMessage, setCleanupMessage] = useState<string | null>(null);

  const handleCleanupFreeTransactions = async () => {
    if (isSubAdmin || cleaning) return;
    setCleaning(true);
    setCleanupMessage(null);
    try {
      const snap = await getDocs(collection(firestore, "transactions"));
      const freeRefs = snap.docs
        .filter((d) => (Number(d.data().amount) || 0) <= 0)
        .map((d) => d.ref);
      const paidCount = snap.size - freeRefs.length;

      if (freeRefs.length === 0) {
        setCleanupMessage("Firebase is already clean — 0 free (₹0) records found.");
        return;
      }

      const confirmed = window.confirm(
        `Found ${freeRefs.length} free (₹0) records in Firebase.\n` +
          `All ${paidCount} paid transactions will remain untouched.\n\n` +
          `Delete these ${freeRefs.length} free records permanently?`
      );
      if (!confirmed) return;

      for (let i = 0; i < freeRefs.length; i += 400) {
        const batch = writeBatch(firestore);
        freeRefs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
        await batch.commit();
      }

      setCleanupMessage(
        `Deleted ${freeRefs.length} free (₹0) records from Firebase. All ${paidCount} paid transactions were left untouched.`
      );
    } catch (err: any) {
      console.error("Cleanup error:", err);
      setCleanupMessage(err?.message || "Failed to delete free records.");
    } finally {
      setCleaning(false);
    }
  };

  useEffect(() => {
    const fetchSales = async () => {
      setLoading(true);
      try {
        const txQuery = query(
          collection(firestore, "transactions"),
          orderBy("timestamp", "desc")
        );
        const txSnap = await getDocs(txQuery);
        const txList: TransactionData[] = [];

        txSnap.forEach((docSnap) => {
          const tx = docSnap.data();
          const amount = parseFloat(tx.amount as string) || 0;
          const pid = String(tx.paymentId || "");
          if (amount <= 0 || pid.startsWith("FREE_")) {
            return;
          }
          const vendorId = tx.vendorId || tx.ownerUid || tx.creatorUid || tx.uid;

          if (isSubAdmin && currentUser && vendorId !== currentUser.uid) {
            return;
          }

          let ts = tx.timestamp;
          if (ts && typeof ts.toMillis === "function") ts = ts.toMillis();
          else if (ts && typeof ts === "object" && ts.seconds) ts = ts.seconds * 1000;

          txList.push({
            id: docSnap.id,
            customerName: tx.userName || tx.name || "Customer",
            customerEmail: tx.email || "N/A",
            itemTitle: tx.itemTitle || tx.title || "Item",
            amount: parseFloat(tx.amount as string) || 0,
            currency: tx.currency || "INR",
            timestamp: Number(ts) || Date.now(),
            vendorId: vendorId || "platform",
          });
        });

        setTransactions(txList);
      } catch (err) {
        console.error("Error loading vendor sales:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchSales();
  }, [currentUser, isSubAdmin]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-xl bg-[#19191b] border border-white/[0.08] skeleton-shimmer" />
        <div className="h-64 rounded-xl bg-[#19191b] border border-white/[0.08] skeleton-shimmer" />
      </div>
    );
  }

  const totalRevenue = transactions.reduce((sum, tx) => sum + tx.amount, 0);
  const totalSales = transactions.length;

  return (
    <div className="space-y-6 text-[#ededed]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-medium tracking-[-0.01em]">
            Sales & revenue
          </h2>
          <p className="text-[#a1a1a6] text-xs mt-1">
            Breakdown of customer purchases
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isSubAdmin && (
            <button
              type="button"
              disabled={cleaning}
              onClick={handleCleanupFreeTransactions}
              className="px-3.5 py-2.5 rounded-xl bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-xs font-medium text-[#e5a93c] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {cleaning ? "Cleaning Firebase..." : "Delete old ₹0 records"}
            </button>
          )}
          <div className="bg-[#19191b] border border-white/[0.08] px-4 py-2.5 rounded-xl">
            <div className="text-xs text-[#85858b] mb-0.5">Total sales</div>
            <div className="text-xl font-medium text-[#ededed] tabular-nums">
              {totalSales}
            </div>
          </div>
          <div className="bg-[#19191b] border border-white/[0.08] px-4 py-2.5 rounded-xl">
            <div className="text-xs text-[#85858b] mb-0.5">Total revenue</div>
            <div className="text-xl font-medium text-[#4cc38a] tabular-nums">
              ₹{totalRevenue.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {cleanupMessage && (
        <div className="px-4 py-2.5 rounded-xl bg-[#4cc38a]/10 border border-[#4cc38a]/25 text-xs text-[#4cc38a]">
          {cleanupMessage}
        </div>
      )}

      <div className="bg-[#19191b] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#0f0f10] text-xs text-[#85858b]">
                {!isSubAdmin && <th className="px-5 py-3 font-medium">Vendor</th>}
                <th className="px-5 py-3 font-medium">Customer</th>
                <th className="px-5 py-3 font-medium">Item</th>
                <th className="px-5 py-3 font-medium text-right">Amount</th>
                <th className="px-5 py-3 font-medium text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {transactions.length > 0 ? (
                transactions.map((row) => (
                  <tr key={row.id} className="hover:bg-white/[0.02] transition-colors">
                    {!isSubAdmin && (
                      <td className="px-5 py-3.5 font-mono text-[#85858b]">
                        {row.vendorId.substring(0, 8)}
                      </td>
                    )}
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-[#ededed]">{row.customerName}</div>
                      <div className="text-[#85858b] mt-0.5">{row.customerEmail}</div>
                    </td>
                    <td
                      className="px-5 py-3.5 text-[#a1a1a6] max-w-[220px] truncate"
                      title={row.itemTitle}
                    >
                      {row.itemTitle}
                    </td>
                    <td className="px-5 py-3.5 font-mono font-medium text-[#4cc38a] text-right tabular-nums">
                      {row.currency === "USD" ? "$" : "₹"}
                      {row.amount.toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[#85858b] text-right tabular-nums">
                      {new Date(row.timestamp).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={isSubAdmin ? 4 : 5}
                    className="px-5 py-12 text-center text-[#85858b] text-xs"
                  >
                    No customer purchases found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
