"use client";

import React, { useEffect, useState } from "react";
import { collection, getDocs, query, where, Timestamp } from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { HardDrive, Network, CloudUpload, CloudDownload, BarChart3 } from "lucide-react";

interface StorageAudit {
  ownerUid: string;
  size: number;
  path: string;
  uploadedAt: any;
}

interface DownloadLog {
  uid: string;
  resourceId: string;
  timestamp: any;
}

export default function FirebaseTelemetry() {
  const [audits, setAudits] = useState<StorageAudit[]>([]);
  const [downloads, setDownloads] = useState<DownloadLog[]>([]);
  const [usersMap, setUsersMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTelemetry = async () => {
      setLoading(true);
      try {
        // 0. Fetch Users to map UIDs to Names
        const usersSnap = await getDocs(collection(firestore, "users"));
        const uMap: Record<string, string> = {};
        usersSnap.forEach((docSnap) => {
          const data = docSnap.data();
          uMap[docSnap.id] = data.displayName || data.name || docSnap.id;
        });
        setUsersMap(uMap);

        // 1. Fetch Storage Audits (Uploads)
        const snap = await getDocs(collection(firestore, "storageAudits"));
        const auditList: StorageAudit[] = [];
        snap.forEach((docSnap) => {
          auditList.push(docSnap.data() as StorageAudit);
        });
        setAudits(auditList);

        // 2. Fetch Download Logs (last 30 days for monthly billing estimate)
        const thirtyDaysAgo = Timestamp.fromMillis(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const dlQuery = query(collection(firestore, "downloadLogs"), where("timestamp", ">=", thirtyDaysAgo));
        const dlSnap = await getDocs(dlQuery);
        const dlList: DownloadLog[] = [];
        dlSnap.forEach((docSnap) => {
          dlList.push(docSnap.data() as DownloadLog);
        });
        setDownloads(dlList);
      } catch (err) {
        console.error("Error loading telemetry logs:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchTelemetry();
  }, []);

  // Compute Upload Stats
  const totalSizeBytes = audits.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
  const totalSizeGB = totalSizeBytes / (1024 * 1024 * 1024);
  const totalUploadOps = audits.length;
  
  // Compute Download Stats (Bandwidth)
  const totalDownloadOps = downloads.length;
  
  // Create a map of resourceId to its size in GB (to estimate download bandwidth)
  const resourceSizeMap: Record<string, number> = {};
  audits.forEach(item => {
    // We try to match path to resourceId if possible, or we just average it. 
    // Since storage path usually contains the product ID or we don't have perfect mapping,
    // we'll use an average size of uploaded files for external links that aren't mapped.
  });
  
  const avgFileSizeBytes = audits.length > 0 ? (totalSizeBytes / audits.length) : (50 * 1024 * 1024); // 50MB default
  let totalDownloadedBytes = 0;
  downloads.forEach(dl => {
    totalDownloadedBytes += avgFileSizeBytes; // Estimate since external links don't cost Firebase Bandwidth anyway, but gives user an idea
  });
  const totalDownloadedGB = totalDownloadedBytes / (1024 * 1024 * 1024);

  // --- Pricing Calculations (Accounting for FREE TIER) ---
  // 1. Storage: First 5GB free. Excess is $0.026/GB
  const billableStorageGB = Math.max(0, totalSizeGB - 5);
  const storageCostUSD = billableStorageGB * 0.026;

  // 2. Download Bandwidth: First 1GB/day free (approx 30GB/month). Excess is $0.12/GB
  const billableBandwidthGB = Math.max(0, totalDownloadedGB - 30);
  const bandwidthCostUSD = billableBandwidthGB * 0.12;

  // 3. Operations: 
  // Uploads: 20k/day free (approx 600k/month). Excess $0.05 per 10k
  const billableUploadOps = Math.max(0, totalUploadOps - 600000);
  const uploadOpsCostUSD = (billableUploadOps / 10000) * 0.05;

  // Downloads: 50k/day free (approx 1.5M/month). Excess $0.004 per 10k
  const billableDownloadOps = Math.max(0, totalDownloadOps - 1500000);
  const downloadOpsCostUSD = (billableDownloadOps / 10000) * 0.004;

  const totalCostUSD = storageCostUSD + bandwidthCostUSD + uploadOpsCostUSD + downloadOpsCostUSD;
  const totalCostINR = totalCostUSD * 83; // approx exchange rate

  // Group by Creator
  const creatorUsage: Record<string, { size: number; count: number }> = {};
  audits.forEach((item) => {
    const uid = item.ownerUid || "System / Admin";
    if (!creatorUsage[uid]) {
      creatorUsage[uid] = { size: 0, count: 0 };
    }
    creatorUsage[uid].size += Number(item.size) || 0;
    creatorUsage[uid].count += 1;
  });

  return (
    <div className="space-y-6 text-[#ededed]">
      <div>
        <h2 className="text-xl font-medium tracking-[-0.01em]">Firebase telemetry</h2>
        <p className="text-[#a1a1a6] text-xs mt-1">Infrastructure usage and monthly cost estimation</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#19191b] p-5 rounded-xl border border-white/[0.08] flex flex-col justify-between gap-3">
          <div className="flex justify-between items-center">
            <span className="text-xs text-[#a1a1a6]">Total storage</span>
            <HardDrive className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-2xl font-medium text-[#ededed] tabular-nums">
              {totalSizeGB.toFixed(3)} <span className="text-xs text-[#85858b] font-mono">GB</span>
            </p>
            <p className="font-mono text-[11px] text-[#85858b] mt-1">Free quota: 5.00 GB</p>
          </div>
        </div>

        <div className="bg-[#19191b] p-5 rounded-xl border border-white/[0.08] flex flex-col justify-between gap-3">
          <div className="flex justify-between items-center">
            <span className="text-xs text-[#a1a1a6]">Est. bandwidth (30d)</span>
            <Network className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-2xl font-medium text-[#ededed] tabular-nums">
              {totalDownloadedGB.toFixed(3)} <span className="text-xs text-[#85858b] font-mono">GB</span>
            </p>
            <p className="font-mono text-[11px] text-[#85858b] mt-1">Free quota: 30.00 GB/mo</p>
          </div>
        </div>

        <div className="bg-[#19191b] p-5 rounded-xl border border-white/[0.08] flex flex-col justify-between gap-3">
          <div className="flex justify-between items-center">
            <span className="text-xs text-[#a1a1a6]">Upload operations</span>
            <CloudUpload className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-2xl font-medium text-[#ededed] tabular-nums">{totalUploadOps.toLocaleString()}</p>
            <p className="font-mono text-[11px] text-[#85858b] mt-1">Free quota: 600k/mo</p>
          </div>
        </div>

        <div className="bg-[#19191b] p-5 rounded-xl border border-white/[0.08] flex flex-col justify-between gap-3">
          <div className="flex justify-between items-center">
            <span className="text-xs text-[#a1a1a6]">Download operations (30d)</span>
            <CloudDownload className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-2xl font-medium text-[#ededed] tabular-nums">{totalDownloadOps.toLocaleString()}</p>
            <p className="font-mono text-[11px] text-[#85858b] mt-1">Free quota: 1.5M/mo</p>
          </div>
        </div>
      </div>

      {/* Pricing Banner */}
      <div
        className={`bg-[#19191b] p-5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          totalCostUSD > 0 ? "border-[#e5484d]/30" : "border-[#4cc38a]/25"
        }`}
      >
        <div>
          <h3 className="text-sm font-medium text-[#ededed] mb-1">
            {totalCostUSD > 0 ? "Free tier quota exceeded" : "Within free tier limits"}
          </h3>
          <p className="text-xs text-[#a1a1a6]">
            {totalCostUSD > 0
              ? "Usage has exceeded the 5 GB storage or daily operation limits."
              : "Storage, bandwidth, and operations are covered by Firebase's no-cost quota."}
          </p>
        </div>
        <div className="sm:text-right shrink-0">
          <p className={`text-2xl font-medium font-mono tabular-nums ${totalCostUSD > 0 ? "text-[#e5484d]" : "text-[#4cc38a]"}`}>
            ₹{totalCostINR.toFixed(2)}
          </p>
          <p className="font-mono text-[11px] text-[#85858b] mt-0.5 tabular-nums">Est. monthly (${totalCostUSD.toFixed(3)} USD)</p>
        </div>
      </div>

      {/* Creator Storage Breakdown */}
      <div className="bg-[#19191b] rounded-xl border border-white/[0.08] overflow-hidden">
        <h3 className="px-5 py-3.5 text-sm font-medium text-[#ededed] border-b border-white/[0.08]">
          Storage allocation by creator
        </h3>

        {loading ? (
          <div className="p-10 text-center text-xs text-[#85858b]">Loading storage telemetry...</div>
        ) : Object.keys(creatorUsage).length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-[#85858b] text-xs bg-[#0f0f10]">
                  <th className="px-5 py-3 font-medium">Creator</th>
                  <th className="px-5 py-3 font-medium">Files</th>
                  <th className="px-5 py-3 font-medium">Space used</th>
                  <th className="px-5 py-3 font-medium text-right">Est. cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {Object.entries(creatorUsage).map(([uid, data]) => {
                  const sizeMB = data.size / (1024 * 1024);
                  const sizeGB = data.size / (1024 * 1024 * 1024);
                  const rawCostUSD = sizeGB > 5 ? (sizeGB - 5) * 0.026 : 0;
                  const costINR = rawCostUSD * 83;
                  const creatorName = usersMap[uid] || uid;

                  return (
                    <tr key={uid} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-3.5 font-mono text-[#ededed]">{creatorName}</td>
                      <td className="px-5 py-3.5 font-mono text-[#a1a1a6] tabular-nums">{data.count}</td>
                      <td className="px-5 py-3.5 font-mono tabular-nums">
                        <p className="text-[#ededed]">{sizeMB.toFixed(2)} MB</p>
                        <p className="text-[11px] text-[#85858b] mt-0.5">{sizeGB.toFixed(6)} GB</p>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums">
                        <span className={costINR > 0 ? "text-[#e5484d]" : "text-[#4cc38a]"}>
                          ₹{costINR.toFixed(2)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-16 text-[#85858b]">
            <BarChart3 className="w-5 h-5 mx-auto mb-2" strokeWidth={1.5} />
            <p className="text-xs">No storage audit records registered.</p>
          </div>
        )}
      </div>
    </div>
  );
}

