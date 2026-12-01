"use client";

import React, { useState } from "react";
import { collection, addDoc, Timestamp } from "firebase/firestore";
import { firestore } from "../utils/firebase";
import { motion, AnimatePresence } from "framer-motion";
import { Flag, X } from "lucide-react";

interface BrokenLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  resourceName: string;
  category: string;
  onToast: (msg: string, type: "success" | "error" | "info") => void;
}

export const BrokenLinkModal: React.FC<BrokenLinkModalProps> = ({
  isOpen,
  onClose,
  resourceName,
  category,
  onToast,
}) => {
  const [userName, setUserName] = useState("");
  const [details, setDetails] = useState("");
  const [error, setError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!details.trim()) {
      setError(true);
      return;
    }

    const reportData = {
      userName: userName.trim() || "Anonymous",
      resourceName,
      category,
      details: details.trim(),
      timestamp: Timestamp.now(),
      status: "pending",
    };

    try {
      await addDoc(collection(firestore, "brokenLinkReports"), reportData);
      onToast("Report submitted", "success");
      setDetails("");
      setUserName("");
      setError(false);
      onClose();
    } catch (err) {
      console.error("Error submitting report:", err);
      onToast("Failed to submit report", "error");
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
            className="w-full max-w-[440px] bg-[#19191b] border border-white/[0.08] rounded-2xl p-6 text-left shadow-[0_24px_48px_rgba(0,0,0,0.6)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#232325] flex items-center justify-center border border-white/[0.08] text-[#e5484d]">
                  <Flag className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <h3 className="text-base font-medium text-[#ededed]">
                  Report broken link
                </h3>
              </div>
              <button
                onClick={onClose}
                aria-label="Close modal"
                className="text-[#85858b] hover:text-[#ededed] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#a1a1a6] mb-1">
                  Your name (optional)
                </label>
                <input
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg px-3 py-2 text-[#ededed] focus:!border-[#4f8df5] placeholder-[#85858b] text-xs"
                  placeholder="Name"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#a1a1a6] mb-1">
                    Resource
                  </label>
                  <input
                    type="text"
                    value={resourceName}
                    readOnly
                    className="w-full !bg-[#141415]/60 !border !border-white/[0.06] !rounded-lg px-3 py-2 text-[#85858b] cursor-not-allowed text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#a1a1a6] mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={category}
                    readOnly
                    className="w-full !bg-[#141415]/60 !border !border-white/[0.06] !rounded-lg px-3 py-2 text-[#85858b] cursor-not-allowed text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#a1a1a6] mb-1">
                  Issue details
                </label>
                <textarea
                  value={details}
                  onChange={(e) => {
                    setDetails(e.target.value);
                    if (e.target.value.trim()) setError(false);
                  }}
                  rows={3}
                  className={`w-full !bg-[#141415] !border ${
                    error ? "!border-[#e5484d]" : "!border-white/[0.08] focus:!border-[#4f8df5]"
                  } !rounded-lg px-3 py-2 text-[#ededed] placeholder-[#85858b] text-xs resize-none`}
                  placeholder="Describe what happened"
                />
                {error && (
                  <p className="text-[#e5484d] text-xs mt-1">
                    Please provide issue details before submitting.
                  </p>
                )}
              </div>
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                className="w-full h-10 mt-2 bg-[#ededed] hover:bg-white text-[#141415] font-medium rounded-lg transition-colors text-xs flex items-center justify-center"
              >
                Submit report
              </motion.button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
