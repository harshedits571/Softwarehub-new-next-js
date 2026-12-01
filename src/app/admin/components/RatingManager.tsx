"use client";

import React, { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  doc,
  deleteDoc,
  query,
  orderBy,
} from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { Star } from "lucide-react";
import { useAdminDialog } from "./AdminDialogContext";

interface RatingItem {
  id: string;
  itemId: string;
  versionName: string;
  rating: number;
  userName: string;
  email: string;
  feedback?: string;
  timestamp: number;
  resourceTitle?: string;
  resourceId?: string;
}

export default function RatingManager() {
  const { confirmDialog, alertDialog } = useAdminDialog();
  const [ratings, setRatings] = useState<RatingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  const loadRatings = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(firestore, "ratings"),
        orderBy("timestamp", "desc")
      );
      const snap = await getDocs(q);
      const allRatings: RatingItem[] = [];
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

        allRatings.push({
          id: docSnap.id,
          itemId: data.resourceId || "",
          versionName: data.version || "Direct Download",
          rating: Number(data.rating || data.stars || 5),
          userName: data.userName || "User",
          email: data.email || "",
          feedback: data.feedback || "",
          timestamp: ts,
          resourceTitle: data.resourceTitle || "",
          resourceId: data.resourceId || "",
        });
      });

      setRatings(allRatings);
    } catch (err) {
      console.error("Error loading ratings:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRatings();
  }, []);

  const handleDelete = async (r: RatingItem) => {
    const ok = await confirmDialog({
      title: "Delete rating",
      message: `Delete rating from "${r.userName}"?`,
      confirmLabel: "Delete",
      variant: "danger",
    });
    if (!ok) return;

    try {
      const ratingDocRef = doc(firestore, "ratings", r.id);
      await deleteDoc(ratingDocRef);
      loadRatings();
    } catch (err: any) {
      console.error("Error deleting rating:", err);
      await alertDialog({ title: "Delete failed", message: "Failed to delete rating: " + err.message, variant: "error" });
    }
  };

  const filteredRatings = ratings.filter(
    (r) =>
      r.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.resourceTitle || r.resourceId || "")
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      (r.feedback || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 text-[#ededed]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-medium tracking-[-0.01em]">
            Ratings & feedback
          </h2>
          <p className="text-[#a1a1a6] text-xs mt-1">
            Review user feedback and moderate ratings
          </p>
        </div>
        <input
          type="text"
          placeholder="Search reviews"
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
                  <th className="px-5 py-3 font-medium">Resource</th>
                  <th className="px-5 py-3 font-medium">Version</th>
                  <th className="px-5 py-3 font-medium">User</th>
                  <th className="px-5 py-3 font-medium">Rating</th>
                  <th className="px-5 py-3 font-medium">Feedback</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {filteredRatings.length > 0 ? (
                  filteredRatings.map((r) => (
                    <tr key={r.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-3.5 font-medium text-[#ededed]">
                        {r.resourceTitle || r.resourceId}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="px-2 py-0.5 rounded bg-[#141415] text-[#a1a1a6] border border-white/[0.08] font-mono text-[11px]">
                          {r.versionName}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-col">
                          <span className="font-medium text-[#ededed]">{r.userName}</span>
                          <span className="text-[11px] text-[#85858b]">{r.email}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex text-[#e5a93c] gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className="w-3.5 h-3.5"
                              strokeWidth={1.5}
                              fill={i < r.rating ? "currentColor" : "none"}
                            />
                          ))}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 max-w-xs truncate">
                        {r.feedback ? (
                          <span className="text-[#a1a1a6]">{r.feedback}</span>
                        ) : (
                          <span className="text-[#85858b]">No comment</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[#85858b] tabular-nums">
                        {r.timestamp ? new Date(r.timestamp).toLocaleDateString() : "N/A"}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => handleDelete(r)}
                          className="h-7 px-2.5 bg-[#e5484d]/10 hover:bg-[#e5484d] border border-[#e5484d]/25 text-[#e5484d] hover:text-white rounded-md text-xs font-medium transition-colors"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-[#85858b]">
                      No ratings yet.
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
