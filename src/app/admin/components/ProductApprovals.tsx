"use client";

import React, { useEffect, useState } from "react";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  Timestamp,
  addDoc,
} from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { motion } from "framer-motion";
import { Inbox, ExternalLink } from "lucide-react";
import { useAdminDialog } from "./AdminDialogContext";

interface ProductApprovalsProps {
  currentUser: any;
}

interface ProductItem {
  id: string;
  Title: string;
  Description?: string;
  ImageURL?: string;
  DownloadLink?: string;
  price?: number;
  priceUSD?: number;
  Category?: string;
  status: string;
  ownerUid?: string;
  adminReviewNote?: string;
}

export default function ProductApprovals({
  currentUser,
}: ProductApprovalsProps) {
  const { alertDialog } = useAdminDialog();
  const [items, setItems] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedItem, setSelectedItem] = useState<ProductItem | null>(null);
  const [feedbackNote, setFeedbackNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadPendingItems = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(firestore, "products"),
        where("status", "in", ["pending", "change-requested"])
      );
      const snap = await getDocs(q);
      const list: ProductItem[] = [];
      snap.forEach((docSnap) => {
        list.push({
          id: docSnap.id,
          ...(docSnap.data() as Omit<ProductItem, "id">),
        });
      });
      setItems(list);
    } catch (err) {
      console.error("Error loading pending submissions:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPendingItems();
  }, []);

  const handleReviewAction = async (
    status: "approved" | "rejected" | "change-requested"
  ) => {
    if (!selectedItem) return;
    setSubmitting(true);

    try {
      const docRef = doc(firestore, "products", selectedItem.id);

      const updatePayload: Record<string, any> = { status };
      if (status === "change-requested") {
        updatePayload.adminReviewNote = feedbackNote;
      }

      await updateDoc(docRef, updatePayload);

      await addDoc(collection(firestore, "auditLogs"), {
        adminEmail: currentUser.email || "Admin",
        action: `Submissions Review: Marked as ${status}`,
        collection: selectedItem.Category || "products",
        itemName: selectedItem.Title,
        timestamp: Timestamp.now(),
      });

      await alertDialog({ title: "Review saved", message: `Submission marked as ${status}.`, variant: "success" });
      setSelectedItem(null);
      setFeedbackNote("");
      loadPendingItems();
    } catch (err: any) {
      await alertDialog({ title: "Review failed", message: "Failed to save review: " + err.message, variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 text-[#ededed]">
      <div>
        <h2 className="text-xl font-medium tracking-[-0.01em]">
          Submission approvals
        </h2>
        <p className="text-[#a1a1a6] text-xs mt-1">
          Review, approve, or request changes for creator uploads
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Side: Pending List */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium text-[#a1a1a6]">Queue</h3>
            <span className="font-mono text-xs text-[#85858b] tabular-nums">
              {items.length} pending
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-16 rounded-xl bg-[#19191b] border border-white/[0.08] skeleton-shimmer"
                />
              ))}
            </div>
          ) : items.length > 0 ? (
            <div className="space-y-2.5">
              {items.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className={`w-full text-left p-4 rounded-xl border flex items-center justify-between gap-4 transition-colors ${
                      isSelected
                        ? "bg-[#232325] border-[#4f8df5]/60"
                        : "bg-[#19191b] border-white/[0.08] hover:border-white/[0.16]"
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <img
                        src={item.ImageURL || "/assets/SM.png"}
                        className="w-14 h-9 object-cover rounded-md border border-white/[0.08] bg-[#141415] shrink-0"
                        alt=""
                      />
                      <div className="min-w-0">
                        <h4 className="text-sm font-medium text-[#ededed] truncate">
                          {item.Title}
                        </h4>
                        <p className="font-mono text-[11px] text-[#85858b] mt-0.5 truncate">
                          {item.Category} · {item.ownerUid}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`font-mono text-[11px] px-2 py-0.5 rounded border shrink-0 ${
                        item.status === "change-requested"
                          ? "bg-[#4f8df5]/10 border-[#4f8df5]/30 text-[#4f8df5]"
                          : "bg-[#e5a93c]/10 border-[#e5a93c]/30 text-[#e5a93c]"
                      }`}
                    >
                      {item.status}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-16 text-[#85858b] bg-[#19191b] border border-white/[0.08] rounded-xl">
              <Inbox className="w-5 h-5 mx-auto mb-2 text-[#85858b]" strokeWidth={1.5} />
              <p className="text-xs">Submissions queue is empty.</p>
            </div>
          )}
        </div>

        {/* Right Side: Details & Actions */}
        <div className="lg:col-span-5 bg-[#19191b] border border-white/[0.08] p-5 rounded-xl space-y-5 lg:sticky lg:top-6">
          <h3 className="text-sm font-medium text-[#ededed] border-b border-white/[0.08] pb-3">
            Moderator review
          </h3>

          {selectedItem ? (
            <div className="space-y-4">
              <div className="space-y-3">
                <div className="rounded-lg overflow-hidden border border-white/[0.08] bg-[#141415] aspect-video">
                  <img
                    src={selectedItem.ImageURL || "/assets/SM.png"}
                    className="w-full h-full object-cover"
                    alt=""
                  />
                </div>
                <div>
                  <h4 className="text-base font-medium text-[#ededed]">
                    {selectedItem.Title}
                  </h4>
                  <p className="text-xs text-[#a1a1a6] mt-1.5 leading-relaxed">
                    {selectedItem.Description}
                  </p>
                </div>
                <div className="flex justify-between text-xs py-2.5 border-y border-white/[0.06]">
                  <span className="text-[#85858b]">Proposed price</span>
                  <span className="font-mono font-medium text-[#4cc38a] tabular-nums">
                    ₹{selectedItem.price || 0} / ${selectedItem.priceUSD || 0}
                  </span>
                </div>
                <div className="text-xs">
                  <span className="text-[#85858b] block mb-1">Download link</span>
                  <a
                    href={selectedItem.DownloadLink}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#4f8df5] hover:underline break-all font-mono inline-flex items-center gap-1"
                  >
                    <span>{selectedItem.DownloadLink}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" strokeWidth={1.5} />
                  </a>
                </div>
              </div>

              {selectedItem.status === "change-requested" &&
                selectedItem.adminReviewNote && (
                  <div className="p-3 bg-[#141415] rounded-lg border border-white/[0.08] text-xs">
                    <p className="text-[#4f8df5] font-medium mb-1">
                      Previous review note
                    </p>
                    <p className="text-[#a1a1a6] leading-relaxed">
                      {selectedItem.adminReviewNote}
                    </p>
                  </div>
                )}

              <div className="space-y-1.5">
                <label className="text-xs text-[#a1a1a6] font-medium block">
                  Review note
                </label>
                <textarea
                  rows={3}
                  value={feedbackNote}
                  onChange={(e) => setFeedbackNote(e.target.value)}
                  placeholder="Describe any required fixes before approval"
                  className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg p-3 text-xs focus:!border-[#4f8df5] resize-none text-[#ededed]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={() => handleReviewAction("approved")}
                  disabled={submitting}
                  className="h-9 bg-[#4cc38a] hover:bg-[#3eb57d] disabled:opacity-50 text-[#141415] font-medium text-xs rounded-lg transition-colors"
                >
                  Approve
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={() => handleReviewAction("change-requested")}
                  disabled={submitting || !feedbackNote}
                  className="h-9 bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] disabled:opacity-50 text-[#ededed] font-medium text-xs rounded-lg transition-colors"
                >
                  Changes
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={() => handleReviewAction("rejected")}
                  disabled={submitting}
                  className="h-9 bg-[#e5484d]/15 hover:bg-[#e5484d] border border-[#e5484d]/30 disabled:opacity-50 text-[#e5484d] hover:text-white font-medium text-xs rounded-lg transition-colors"
                >
                  Reject
                </motion.button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#85858b] py-12 text-center">
              Select a submission from the queue to inspect and review.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
