"use client";

import React, { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  doc,
  deleteDoc,
  updateDoc,
  query,
  orderBy,
} from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { useAdminDialog } from "./AdminDialogContext";

interface BrokenLinkReport {
  id: string;
  resourceName?: string;
  category?: string;
  userName?: string;
  details?: string;
  status: "pending" | "fixed";
  timestamp: number;
}

export default function BrokenLinks() {
  const { confirmDialog, alertDialog } = useAdminDialog();
  const [reports, setReports] = useState<BrokenLinkReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "fixed">(
    "all"
  );
  const [selectedReport, setSelectedReport] = useState<BrokenLinkReport | null>(
    null
  );

  const loadReports = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(firestore, "brokenLinkReports"),
        orderBy("timestamp", "desc")
      );
      const snap = await getDocs(q);
      const list: BrokenLinkReport[] = [];
      snap.forEach((docSnap) => {
        const val = docSnap.data();
        let status = (val.status || "pending").toLowerCase();
        if (status !== "fixed") status = "pending";

        let ts = val.timestamp;
        if (ts && typeof ts.toMillis === "function") {
          ts = ts.toMillis();
        } else if (ts && typeof ts === "object" && ts.seconds) {
          ts = ts.seconds * 1000;
        } else {
          ts = Number(ts) || Date.now();
        }

        list.push({
          id: docSnap.id,
          resourceName: val.resourceName,
          category: val.category,
          userName: val.userName,
          details: val.details,
          status: status as "pending" | "fixed",
          timestamp: ts,
        });
      });

      setReports(list);
    } catch (err) {
      console.error("Error loading broken links:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleMarkFixed = async (id: string) => {
    const ok = await confirmDialog({
      title: "Mark as fixed",
      message: "Mark this broken link report as fixed?",
      confirmLabel: "Mark fixed",
    });
    if (!ok) return;

    try {
      const reportDocRef = doc(firestore, "brokenLinkReports", id);
      await updateDoc(reportDocRef, {
        status: "fixed",
        fixedAt: Date.now(),
      });
      loadReports();
    } catch (err: any) {
      console.error("Error marking fixed:", err);
      await alertDialog({ title: "Update failed", message: "Failed to update status: " + err.message, variant: "error" });
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirmDialog({
      title: "Delete report",
      message: "Delete this broken link report?",
      confirmLabel: "Delete",
      variant: "danger",
    });
    if (!ok) return;

    try {
      const reportDocRef = doc(firestore, "brokenLinkReports", id);
      await deleteDoc(reportDocRef);
      if (selectedReport?.id === id) {
        setSelectedReport(null);
      }
      loadReports();
    } catch (err: any) {
      console.error("Error deleting report:", err);
      await alertDialog({ title: "Delete failed", message: "Failed to delete report: " + err.message, variant: "error" });
    }
  };

  const filteredReports = reports.filter((r) => {
    const matchSearch =
      (r.resourceName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.category || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.details || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.userName || "").toLowerCase().includes(searchTerm.toLowerCase());

    const matchStatus = statusFilter === "all" || r.status === statusFilter;

    return matchSearch && matchStatus;
  });

  const totalCount = reports.length;
  const pendingCount = reports.filter((r) => r.status === "pending").length;
  const fixedCount = reports.filter((r) => r.status === "fixed").length;

  return (
    <div className="space-y-6 text-[#ededed]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-medium tracking-[-0.01em]">
            Broken link reports
          </h2>
          <p className="text-[#a1a1a6] text-xs mt-1">
            Review and resolve user-reported download issues
          </p>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="text"
            placeholder="Search reports"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="!bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed] focus:!border-[#4f8df5] w-48 md:w-64"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="!bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed] focus:!border-[#4f8df5] cursor-pointer"
          >
            <option value="all">All status</option>
            <option value="pending">Pending</option>
            <option value="fixed">Fixed</option>
          </select>
        </div>
      </div>

      {/* Counters Grid */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-[#19191b] border border-white/[0.08] p-4 rounded-xl">
          <div className="text-xs text-[#85858b] mb-1">Total reports</div>
          <div className="text-2xl font-medium text-[#ededed] tabular-nums">
            {totalCount}
          </div>
        </div>
        <div className="bg-[#19191b] border border-white/[0.08] p-4 rounded-xl">
          <div className="text-xs text-[#85858b] mb-1">Pending</div>
          <div className="text-2xl font-medium text-[#e5a93c] tabular-nums">
            {pendingCount}
          </div>
        </div>
        <div className="bg-[#19191b] border border-white/[0.08] p-4 rounded-xl">
          <div className="text-xs text-[#85858b] mb-1">Fixed</div>
          <div className="text-2xl font-medium text-[#4cc38a] tabular-nums">
            {fixedCount}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="h-64 rounded-xl bg-[#19191b] border border-white/[0.08] skeleton-shimmer" />
      ) : (
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0f0f10] text-[#85858b] text-xs">
                  <th className="px-5 py-3 font-medium">Resource</th>
                  <th className="px-5 py-3 font-medium">Category</th>
                  <th className="px-5 py-3 font-medium">Reporter</th>
                  <th className="px-5 py-3 font-medium">Details</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {filteredReports.length > 0 ? (
                  filteredReports.map((row) => (
                    <tr key={row.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-3.5 font-medium text-[#ededed]">
                        {row.resourceName || "Unknown"}
                      </td>
                      <td className="px-5 py-3.5 text-[#a1a1a6]">{row.category}</td>
                      <td className="px-5 py-3.5 text-[#a1a1a6]">
                        {row.userName || "Anonymous"}
                      </td>
                      <td className="px-5 py-3.5 max-w-xs truncate text-[#a1a1a6]" title={row.details}>
                        {row.details || "No details"}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[11px] border ${
                            row.status === "fixed"
                              ? "bg-[#4cc38a]/10 border-[#4cc38a]/25 text-[#4cc38a]"
                              : "bg-[#e5a93c]/10 border-[#e5a93c]/25 text-[#e5a93c]"
                          }`}
                        >
                          {row.status === "fixed" ? "Fixed" : "Pending"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[#85858b] tabular-nums">
                        {row.timestamp ? new Date(row.timestamp).toLocaleDateString() : "N/A"}
                      </td>
                      <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                        {row.status === "pending" && (
                          <button
                            onClick={() => handleMarkFixed(row.id)}
                            className="h-7 px-2.5 bg-[#4cc38a]/15 hover:bg-[#4cc38a] hover:text-[#141415] border border-[#4cc38a]/30 text-[#4cc38a] rounded-md text-xs font-medium transition-colors"
                          >
                            Mark fixed
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(row.id)}
                          className="h-7 px-2.5 bg-[#e5484d]/10 hover:bg-[#e5484d] hover:text-white border border-[#e5484d]/25 text-[#e5484d] rounded-md text-xs font-medium transition-colors"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-[#85858b]">
                      No broken link reports found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
