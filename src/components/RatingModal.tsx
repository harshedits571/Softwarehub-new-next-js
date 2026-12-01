"use client";

import React, { useState } from "react";
import { collection, addDoc, Timestamp } from "firebase/firestore";
import { firestore } from "../utils/firebase";
import { useAuth } from "../context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import { Star, X } from "lucide-react";

interface RatingModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemId: string;
  itemTitle: string;
  versionName: string;
  ownerUid?: string;
  onToast: (msg: string, type: "success" | "error" | "info") => void;
}

export const RatingModal: React.FC<RatingModalProps> = ({
  isOpen,
  onClose,
  itemId,
  itemTitle,
  versionName,
  ownerUid,
  onToast,
}) => {
  const { currentUser, userProfile } = useAuth();
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (rating === 0) {
      setError(true);
      return;
    }

    if (!currentUser) {
      onToast("You must be logged in to submit a rating", "error");
      return;
    }

    setSubmitting(true);

    try {
      const ratingData = {
        uid: currentUser.uid,
        userName: userProfile?.username || currentUser.displayName || "User",
        email: currentUser.email || "",
        rating: rating,
        feedback: feedback.trim(),
        timestamp: Timestamp.now(),
        resourceId: itemId,
        version: versionName,
        ownerUid: ownerUid || null,
      };

      const ratingsCol = collection(firestore, "productReviews");
      await addDoc(ratingsCol, ratingData);

      onToast("Rating submitted", "success");
      setRating(0);
      setFeedback("");
      setError(false);
      onClose();
    } catch (err) {
      console.error("Rating submission failed:", err);
      onToast("Failed to save rating", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[30000] flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] relative text-center bg-[#19191b] border border-white/[0.08] rounded-2xl p-6 sm:p-8 shadow-[0_24px_48px_rgba(0,0,0,0.6)]"
          >
            <button
              onClick={onClose}
              aria-label="Close modal"
              className="absolute top-4 right-4 text-[#85858b] hover:text-[#ededed] transition-colors"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>

            <div className="w-12 h-12 bg-[#232325] border border-white/[0.08] rounded-xl flex items-center justify-center mx-auto mb-5 text-[#e5a93c]">
              <Star className="w-5 h-5" strokeWidth={1.5} fill="currentColor" />
            </div>

            <h3 className="text-lg font-medium text-[#ededed] mb-1.5 tracking-[-0.01em]">
              Rate your download
            </h3>
            <p className="text-[#a1a1a6] text-xs mb-6 leading-relaxed px-2">
              Share your experience with{" "}
              <span className="text-[#ededed] font-medium">{itemTitle}</span>.
            </p>

            {/* Star Rating buttons */}
            <div className="flex items-center justify-center gap-2.5 mb-5">
              {[1, 2, 3, 4, 5].map((star) => (
                <motion.button
                  key={star}
                  type="button"
                  whileTap={{ scale: 0.88 }}
                  onClick={() => {
                    setRating(star);
                    setError(false);
                  }}
                  className="p-1"
                  aria-label={`Rate ${star} stars`}
                >
                  <Star
                    className={`w-7 h-7 transition-colors ${
                      star <= rating
                        ? "text-[#e5a93c]"
                        : "text-[#2c2c30] hover:text-[#e5a93c]/60"
                    }`}
                    strokeWidth={1.5}
                    fill={star <= rating ? "currentColor" : "none"}
                  />
                </motion.button>
              ))}
            </div>

            {error && (
              <p className="text-[#e5484d] text-xs mb-4">
                Select a star rating to continue.
              </p>
            )}

            <div className="mb-5">
              <textarea
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Write a short review (optional)"
                className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg p-3 text-[#ededed] text-xs focus:!border-[#4f8df5] resize-none h-20 placeholder-[#85858b]"
              />
            </div>

            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full h-10 bg-[#ededed] hover:bg-white text-[#141415] font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-xs"
            >
              {submitting ? "Submitting..." : "Submit rating"}
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
