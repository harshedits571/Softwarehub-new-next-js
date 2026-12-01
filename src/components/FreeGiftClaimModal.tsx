'use client';

import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { firestore } from "@/utils/firebase";
import { doc, updateDoc, setDoc, onSnapshot } from "firebase/firestore";
import { motion, AnimatePresence } from "framer-motion";
import { Gift, X, AlertTriangle, Check, KeyRound, ArrowRight, Download, Copy } from "lucide-react";

interface GiftGrant {
  key: string;
  customerName: string;
  customerEmail: string;
  plan: string;
  maxMachines: number;
  giftNote?: string;
}

export function FreeGiftClaimModal() {
  const { currentUser } = useAuth();
  const [grant, setGrant] = useState<GiftGrant | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [downloadConfig, setDownloadConfig] = useState<{ downloadUrl: string; fileName: string }>({
    downloadUrl: "/downloads/PersonalCloud-Pro-Setup.exe",
    fileName: "PersonalCloud-Pro-Setup.exe",
  });
  const [claimedData, setClaimedData] = useState<{
    key: string;
    email: string;
    password?: string;
    plan: string;
  } | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(firestore, "config", "personal_cloud_updates"),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data?.downloadUrl) {
            setDownloadConfig({
              downloadUrl: data.downloadUrl,
              fileName: data.fileName || "PersonalCloud-Pro-Setup.exe",
            });
          }
        }
      },
      (err) => {
        console.warn("Could not fetch gift download config:", err);
      }
    );
    return () => unsub();
  }, []);

  // Form fields
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState("");
  const [copiedKey, setCopiedKey] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Check for unclaimed gift when user is logged in
  useEffect(() => {
    if (!currentUser?.email) {
      setGrant(null);
      setIsOpen(false);
      return;
    }

    let isMounted = true;
    const checkGift = async () => {
      try {
        const res = await fetch(`/api/license/gift-check?email=${encodeURIComponent(currentUser.email!)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (isMounted && data.success && data.hasGift && data.grant) {
          setGrant(data.grant);
          setName(currentUser.displayName || data.grant.customerName || "");
          setIsOpen(true);
        }
      } catch (err) {
        console.warn("Error checking for gift grant:", err);
      }
    };

    checkGift();
    return () => {
      isMounted = false;
    };
  }, [currentUser?.email]);

  if (!isOpen || !grant) return null;

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg("Please enter your name.");
      return;
    }

    if (!password || password.length < 6) {
      setErrorMsg("Please create an App Password with at least 6 characters.");
      return;
    }

    if (!phone.trim()) {
      setErrorMsg("Please enter your contact phone number.");
      return;
    }

    setLoading(true);
    const nowIso = new Date().toISOString();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = currentUser?.email || grant.customerEmail;
    const cleanKey = grant.key;

    try {
      // 1. Try server-side API claim
      let apiSuccess = false;
      try {
        const res = await fetch("/api/license/gift-claim", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            key: cleanKey,
            email: cleanEmail,
            name: cleanName,
            password: password,
            phone: cleanPhone,
            uid: currentUser?.uid,
          }),
        });

        const data = await res.json();
        if (res.ok && data.success) {
          apiSuccess = true;
        }
      } catch (apiErr) {
        console.warn("Server API gift-claim attempt warning, attempting client fallback:", apiErr);
      }

      // 2. Client SDK Write (Guaranteed with authenticated user session)
      if (!apiSuccess && currentUser?.uid) {
        const licensePayload = {
          claimStatus: "claimed",
          claimed: true,
          status: "active",
          claimedAt: nowIso,
          claimedByUid: currentUser.uid,
          customerName: cleanName,
          customerEmail: cleanEmail,
          appPassword: password,
          phone: cleanPhone,
        };

        const userUpdate = {
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          appPassword: password,
          personalCloud: {
            activated: true,
            licenseKey: cleanKey,
            plan: grant.plan || "pro",
            maxMachines: grant.maxMachines || 3,
            appPassword: password,
            claimedAt: nowIso,
            isGift: true,
          },
          updatedAt: nowIso,
        };

        try {
          await updateDoc(doc(firestore, "licenses", cleanKey), licensePayload);
        } catch (licErr) {
          console.warn("License doc client update note:", licErr);
        }
        await setDoc(doc(firestore, "users", currentUser.uid), userUpdate, { merge: true });
      }

      setClaimedData({
        key: cleanKey,
        email: cleanEmail || "",
        password: password,
        plan: grant.plan,
      });
    } catch (err: any) {
      setErrorMsg(err.message || "An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setIsOpen(false);
    setGrant(null);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.98, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: 8 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="relative w-full max-w-lg bg-[#19191b] border border-white/[0.1] rounded-2xl p-6 sm:p-7 shadow-[0_24px_64px_rgba(0,0,0,0.65)] text-[#ededed] overflow-hidden max-h-[92vh] overflow-y-auto custom-scrollbar"
        >
          {!claimedData ? (
            <div>
              {/* Top Badge */}
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#e5a93c]/10 text-[#e5a93c] border border-[#e5a93c]/25">
                  <Gift className="w-3 h-3" strokeWidth={1.5} />
                  <span>Complimentary grant • ₹0 due</span>
                </span>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Dismiss"
                  className="w-8 h-8 rounded-lg bg-[#232325] hover:bg-white/[0.1] text-[#85858b] hover:text-[#ededed] transition-colors flex items-center justify-center"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              {/* Title */}
              <h2 className="text-xl font-medium tracking-[-0.015em] text-[#ededed] mb-1">
                Personal Cloud access unlocked
              </h2>
              <p className="text-[13px] text-[#a1a1a6] leading-relaxed mb-5">
                You have been gifted full lifetime access to{" "}
                <span className="text-[#ededed] font-medium">
                  Personal Cloud {(grant.plan || "PRO").toUpperCase()}
                </span>
                . Complete your details below to activate your PC app credentials.
              </p>

              {errorMsg && (
                <div className="bg-[#e5484d]/10 border border-[#e5484d]/25 text-[#e5484d] text-xs rounded-lg p-3 mb-4 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleClaim} className="space-y-4">
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">Full name *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    placeholder="e.g. Alex Smith"
                    className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg px-3.5 py-2.5 text-[#ededed] text-[13px] placeholder-[#85858b] outline-none transition-colors"
                  />
                </div>

                {/* Email Address (Pre-locked to verified account) */}
                <div>
                  <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">Account email</label>
                  <div className="flex items-center justify-between w-full bg-[#141415] border border-white/[0.08] rounded-lg px-3.5 py-2.5 text-[#a1a1a6] text-[13px]">
                    <span className="truncate">{currentUser?.email}</span>
                    <span className="inline-flex items-center gap-1 text-[11px] bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/25 px-2 py-0.5 rounded font-medium shrink-0">
                      <Check className="w-3 h-3" strokeWidth={1.5} />
                      Verified
                    </span>
                  </div>
                </div>

                {/* App Password for Desktop App */}
                <div className="bg-[#141415] border border-white/[0.08] rounded-xl p-3.5">
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-medium text-[#ededed] flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-[#4f8df5]" strokeWidth={1.5} />
                      <span>Create app password (for PC login) *</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-[11px] text-[#4f8df5] hover:text-[#ededed] font-medium transition-colors"
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    placeholder="Minimum 6 characters"
                    className="w-full !bg-[#19191b] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg px-3.5 py-2.5 text-[#ededed] text-[13px] placeholder-[#85858b] outline-none transition-colors"
                  />
                  <span className="text-[11px] text-[#85858b] mt-1.5 block leading-relaxed">
                    Use this password in the Personal Cloud Pro Windows app to unlock your server.
                  </span>
                </div>

                {/* Phone Number */}
                <div>
                  <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">Phone number *</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    placeholder="e.g. +91 9876543210"
                    className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg px-3.5 py-2.5 text-[#ededed] text-[13px] placeholder-[#85858b] outline-none transition-colors"
                  />
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-10 bg-[#ededed] hover:bg-white text-[#141415] font-medium text-[13px] rounded-lg transition-colors mt-2 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <span>Claiming complimentary license...</span>
                  ) : (
                    <>
                      <span>Claim free lifetime access (₹0)</span>
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : (
            /* Success Screen */
            <div className="text-center py-2">
              <div className="w-12 h-12 rounded-xl bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/25 flex items-center justify-center mx-auto mb-4">
                <Check className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h2 className="text-xl font-medium tracking-[-0.015em] text-[#ededed] mb-1">
                Personal Cloud Pro unlocked
              </h2>
              <p className="text-[13px] text-[#a1a1a6] mb-5">
                Your free lifetime license is active. Sign in on the desktop PC app using the credentials below.
              </p>

              <div className="bg-[#141415] border border-white/[0.08] rounded-xl p-4 text-left space-y-2.5 text-xs mb-5">
                <div className="flex justify-between items-center pb-2 border-b border-white/[0.06]">
                  <span className="text-[#85858b]">Desktop login email</span>
                  <span className="font-mono text-[#ededed]">{claimedData.email}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-white/[0.06]">
                  <span className="text-[#85858b]">Desktop app password</span>
                  <span className="font-mono text-[#4f8df5]">{claimedData.password}</span>
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span className="text-[#85858b]">License key</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[#4cc38a]">{claimedData.key}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(claimedData.key);
                        setCopiedKey(true);
                        setTimeout(() => setCopiedKey(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#232325] hover:bg-white/[0.1] text-[#ededed] text-[11px] border border-white/[0.08] transition-colors"
                    >
                      {copiedKey ? <Check className="w-3 h-3 text-[#4cc38a]" strokeWidth={1.5} /> : <Copy className="w-3 h-3" strokeWidth={1.5} />}
                      <span>{copiedKey ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <a
                  href={downloadConfig.downloadUrl || "/downloads/PersonalCloud-Pro-Setup.exe"}
                  download={downloadConfig.fileName || "PersonalCloud-Pro-Setup.exe"}
                  className="w-full h-10 bg-[#ededed] hover:bg-white text-[#141415] font-medium text-[13px] rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" strokeWidth={1.5} />
                  <span>Download Windows PC app (.exe)</span>
                </a>
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full h-9 bg-[#232325] hover:bg-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] font-medium text-xs rounded-lg transition-colors border border-white/[0.08]"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
