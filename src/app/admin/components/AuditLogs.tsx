"use client";

import React, { useEffect, useState } from "react";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { firestore } from "../../../utils/firebase";

interface LogEntry {
  adminEmail: string;
  action: string;
  collection: string;
  itemName: string;
  timestamp: number;
}

export default function AuditLogs() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  const loadLogs = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(firestore, "auditLogs"),
        orderBy("timestamp", "desc")
      );
      const snap = await getDocs(q);
      const list: LogEntry[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        let ts = data.timestamp;
        if (ts && typeof ts.toMillis === "function") {
          ts = ts.toMillis();
        } else if (ts && typeof ts === "object" && ts.seconds) {
          ts = ts.seconds * 1000;
        } else {
          ts = Number(ts) || Date.now();
        }
        list.push({
          adminEmail: data.adminEmail || data.user || "N/A",
          action: data.action || data.type || "Activity",
          collection: data.collection || "",
          itemName: data.itemName || data.detail || "",
          timestamp: ts,
        });
      });

      setLogs(list);
    } catch (err) {
      console.error("Error loading audit logs:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const filteredLogs = logs.filter(
    (log) =>
      log.action !== "Rated Resource" &&
      (log.adminEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.collection.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.itemName.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const getActionColor = (action: string) => {
    if (action === "Added Item") return "text-[#4cc38a]";
    if (action === "Edited Item") return "text-[#e5a93c]";
    if (action === "Deleted Item") return "text-[#e5484d]";
    return "text-[#4f8df5]";
  };

  return (
    <div className="space-y-6 text-[#ededed]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-medium tracking-[-0.01em]">
            Activity log
          </h2>
          <p className="text-[#a1a1a6] text-xs mt-1">
            Audit trail of administrative changes
          </p>
        </div>
        <input
          type="text"
          placeholder="Search activity"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="!bg-[#19191b] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-xs text-[#ededed] focus:!border-[#4f8df5] w-full md:w-64"
        />
      </div>

      {loading ? (
        <div className="h-64 rounded-xl bg-[#19191b] border border-white/[0.08] skeleton-shimmer" />
      ) : (
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0f0f10] text-[#85858b] text-xs">
                  <th className="px-5 py-3 font-medium">Timestamp</th>
                  <th className="px-5 py-3 font-medium">Admin</th>
                  <th className="px-5 py-3 font-medium">Action</th>
                  <th className="px-5 py-3 font-medium">Collection</th>
                  <th className="px-5 py-3 font-medium">Item</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {filteredLogs.length > 0 ? (
                  filteredLogs.map((log, idx) => (
                    <tr key={idx} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-3.5 font-mono text-[#85858b] tabular-nums whitespace-nowrap">
                        {log.timestamp ? new Date(log.timestamp).toLocaleString() : "N/A"}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-[#ededed]">
                        {log.adminEmail}
                      </td>
                      <td className={`px-5 py-3.5 font-medium ${getActionColor(log.action)}`}>
                        {log.action}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[#a1a1a6]">
                        {log.collection}
                      </td>
                      <td
                        className="px-5 py-3.5 text-[#a1a1a6] truncate max-w-xs"
                        title={log.itemName}
                      >
                        {log.itemName}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-[#85858b]">
                      No activity logs found.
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
