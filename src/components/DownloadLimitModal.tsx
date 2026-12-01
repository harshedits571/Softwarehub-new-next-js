"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ArrowRight, Layers } from "lucide-react";

interface DownloadLimitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpgrade: () => void;
}

export default function DownloadLimitModal({
  isOpen,
  onClose,
  onUpgrade,
}: DownloadLimitModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md bg-[#19191b] border border-white/[0.08] rounded-2xl p-6 sm:p-8 shadow-[0_24px_48px_rgba(0,0,0,0.6)]"
          >
            <button
              onClick={onClose}
              aria-label="Close modal"
              className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-lg text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>

            <div className="text-center">
              <div className="w-12 h-12 rounded-xl bg-[#232325] border border-white/[0.08] flex items-center justify-center mx-auto mb-5 text-[#4f8df5]">
                <Layers className="w-5 h-5" strokeWidth={1.5} />
              </div>

              <h3 className="text-xl font-medium text-[#ededed] mb-2 tracking-[-0.01em]">
                Free download limit reached
              </h3>

              <p className="text-[#a1a1a6] text-sm mb-6 leading-relaxed">
                You have used the{" "}
                <span className="text-[#ededed] font-medium">two free downloads</span>{" "}
                allowance. Upgrade to Pro for full lifetime access to all packages and updates.
              </p>

              <div className="space-y-2.5">
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    onClose();
                    onUpgrade();
                  }}
                  className="w-full h-11 bg-[#ededed] hover:bg-white text-[#141415] font-medium px-5 rounded-lg transition-colors flex items-center justify-center gap-2 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                >
                  <span>Upgrade to Pro</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </motion.button>
                <button
                  onClick={onClose}
                  className="w-full h-10 bg-[#232325] hover:bg-[#2c2c30] text-[#a1a1a6] hover:text-[#ededed] font-medium rounded-lg transition-colors text-xs border border-white/[0.08]"
                >
                  Not now
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
