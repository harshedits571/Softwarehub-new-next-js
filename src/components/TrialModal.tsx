'use client';

import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { auth, firestore } from "../utils/firebase";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from "firebase/auth";
import { doc, setDoc, onSnapshot, Timestamp } from "firebase/firestore";
import { motion, AnimatePresence } from "framer-motion";
import { X, Crown, Clock, Download, KeyRound, ArrowRight, Check } from "lucide-react";

interface TrialModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenUpgrade?: () => void;
  onAlert: (msg: string, title?: string, type?: "success" | "error" | "info") => void;
}

export const TrialModal: React.FC<TrialModalProps> = ({
  isOpen,
  onClose,
  onOpenUpgrade,
  onAlert,
}) => {
  const { currentUser, userProfile } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [downloadConfig, setDownloadConfig] = useState<{ downloadUrl: string; fileName: string }>({
    downloadUrl: "/downloads/PersonalCloud-Pro-Setup.exe",
    fileName: "PersonalCloud-Pro-Setup.exe",
  });
  const [activatedTrial, setActivatedTrial] = useState<{
    key: string;
    email: string;
    password?: string;
    trialEndDate: string;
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
        console.warn("Could not fetch trial download config:", err);
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (currentUser) {
      if (!name) setName(currentUser.displayName || "");
      if (!email) setEmail(currentUser.email || "");
    }
  }, [currentUser, isOpen]);

  if (!isOpen) return null;

  const pCloud = (userProfile as any)?.personalCloud;
  const hasActivePro = pCloud?.plan && pCloud?.plan !== "trial" && pCloud?.activated;
  const alreadyClaimedTrial = (userProfile as any)?.trialClaimed || pCloud?.trialClaimed;

  const handleActivateTrial = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanEmail = (email || currentUser?.email || "").trim().toLowerCase();
    if (!cleanEmail) {
      onAlert("Please enter a valid email address.", "Email Required", "error");
      return;
    }

    if (!name.trim()) {
      onAlert("Please enter your full name.", "Name Required", "error");
      return;
    }

    if (!password || password.length < 6) {
      onAlert("Please create an App Password with at least 6 characters. You will need this to sign into the Windows PC application.", "Password Required", "error");
      return;
    }

    if (!phone.trim()) {
      onAlert("Please enter your phone number.", "Phone Required", "error");
      return;
    }

    setLoading(true);
    let authenticatedUser = currentUser;

    try {
      // 1. Account Creation if not already logged in
      if (!authenticatedUser) {
        try {
          const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
          authenticatedUser = cred.user;
          if (name.trim()) {
            await updateProfile(authenticatedUser, { displayName: name.trim() });
          }
        } catch (authErr: any) {
          if (authErr.code === "auth/email-already-in-use") {
            try {
              const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
              authenticatedUser = cred.user;
            } catch (signInErr: any) {
              setLoading(false);
              onAlert("An account with this email already exists. Please sign in or check your password.", "Account Exists", "error");
              return;
            }
          } else {
            setLoading(false);
            onAlert(authErr.message || "Failed to create account.", "Sign Up Error", "error");
            return;
          }
        }
      }

      if (!authenticatedUser?.uid) {
        setLoading(false);
        onAlert("Authentication required to claim trial.", "Error", "error");
        return;
      }

      // 2. Generate trial license key & dates
      const now = new Date();
      const trialStartDate = now.toISOString();
      const trialEndDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const licenseKey = `PCLOUD-TRIAL-${cleanEmail.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

      const licensePayload = {
        id: licenseKey,
        key: licenseKey,
        customerName: name.trim(),
        customerEmail: cleanEmail,
        plan: "trial",
        status: "active",
        isTrial: true,
        trialDays: 30,
        trialStartDate,
        trialEndDate,
        maxMachines: 1,
        activatedMachines: 0,
        devices: [],
        appPassword: password,
        phone: phone.trim(),
        claimed: true,
        claimedAt: trialStartDate,
        claimedByUid: authenticatedUser.uid,
        createdAt: trialStartDate,
      };

      // 3. Write license document to Firestore
      await setDoc(doc(firestore, "licenses", licenseKey), licensePayload);

      // 4. Update user profile in Firestore
      await setDoc(doc(firestore, "users", authenticatedUser.uid), {
        name: name.trim(),
        email: cleanEmail,
        phone: phone.trim(),
        appPassword: password,
        trialClaimed: true,
        personalCloud: {
          activated: true,
          isTrial: true,
          plan: "trial",
          trialClaimed: true,
          trialStartDate,
          trialEndDate,
          licenseKey: licenseKey,
          maxMachines: 1,
          appPassword: password,
          activatedAt: trialStartDate,
        },
        updatedAt: Timestamp.now(),
      }, { merge: true });

      // 5. Try server route as backup if available
      try {
        await fetch("/api/license/trial-claim", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            email: cleanEmail,
            password: password,
            phone: phone.trim(),
            uid: authenticatedUser.uid,
          }),
        });
      } catch (apiErr) {
        // Non-blocking since client write succeeded
      }

      setActivatedTrial({
        key: licenseKey,
        email: cleanEmail,
        password: password,
        trialEndDate: trialEndDate,
      });
      onAlert("30-Day Free Trial activated! Welcome to Personal Cloud.", "Trial Started", "success");
    } catch (err: any) {
      console.error("Trial activation error:", err);
      onAlert(err.message || "An unexpected error occurred.", "Activation Error", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={onClose}
        className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.98, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: 8 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-lg bg-[#19191b] border border-white/[0.1] rounded-2xl p-6 sm:p-7 shadow-[0_24px_64px_rgba(0,0,0,0.65)] text-[#ededed] overflow-hidden max-h-[92vh] overflow-y-auto custom-scrollbar"
        >
          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-5 right-5 w-8 h-8 rounded-lg bg-[#232325] hover:bg-white/[0.1] text-[#85858b] hover:text-[#ededed] transition-colors flex items-center justify-center"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>

          {hasActivePro ? (
            /* Already Has Pro License */
            <div className="text-center py-4">
              <div className="w-12 h-12 rounded-xl bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/25 flex items-center justify-center mx-auto mb-4">
                <Crown className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h2 className="text-xl font-medium tracking-[-0.015em] text-[#ededed] mb-2">
                You have Lifetime Pro access
              </h2>
              <p className="text-[13px] text-[#a1a1a6] mb-6 leading-relaxed">
                Your account already has an active lifetime license. You do not need a trial.
              </p>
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
                  onClick={onClose}
                  className="w-full h-9 bg-[#232325] hover:bg-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] font-medium text-xs rounded-lg transition-colors border border-white/[0.08]"
                >
                  Close
                </button>
              </div>
            </div>
          ) : alreadyClaimedTrial && !activatedTrial ? (
            /* Already Claimed Trial */
            <div className="text-center py-4">
              <div className="w-12 h-12 rounded-xl bg-[#e5a93c]/10 text-[#e5a93c] border border-[#e5a93c]/25 flex items-center justify-center mx-auto mb-4">
                <Clock className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h2 className="text-xl font-medium tracking-[-0.015em] text-[#ededed] mb-2">
                30-day free trial already claimed
              </h2>
              <p className="text-[13px] text-[#a1a1a6] mb-6 leading-relaxed">
                You have already claimed your 30-day free trial on this account. Upgrade to Lifetime Pro to unlock permanent unlimited access across all your devices.
              </p>
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onOpenUpgrade) onOpenUpgrade();
                  }}
                  className="w-full h-10 bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium text-[13px] rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <Crown className="w-4 h-4" strokeWidth={1.5} />
                  <span>Upgrade to Lifetime Pro access</span>
                </button>
                <a
                  href={downloadConfig.downloadUrl || "/downloads/PersonalCloud-Pro-Setup.exe"}
                  download={downloadConfig.fileName || "PersonalCloud-Pro-Setup.exe"}
                  className="w-full h-9 bg-[#232325] hover:bg-white/[0.08] text-[#ededed] font-medium text-xs rounded-lg transition-colors border border-white/[0.08] flex items-center justify-center gap-2"
                >
                  <Download className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
                  <span>Re-download Windows PC app (.exe)</span>
                </a>
              </div>
            </div>
          ) : !activatedTrial ? (
            /* Trial Form */
            <div>
              <div className="mb-3 pr-8">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#4f8df5]/10 text-[#4f8df5] border border-[#4f8df5]/25">
                  <Clock className="w-3 h-3" strokeWidth={1.5} />
                  <span>30-day Pro trial • ₹0 due</span>
                </span>
              </div>

              <h2 className="text-xl font-medium tracking-[-0.015em] text-[#ededed] mb-1">
                Start your 30-day free trial
              </h2>
              <p className="text-[13px] text-[#a1a1a6] leading-relaxed mb-5">
                Use Personal Cloud Pro on your Windows PC for 30 days at no cost. No card required.
              </p>

              <form onSubmit={handleActivateTrial} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">Full name *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    placeholder="e.g. Harsh Kumar"
                    className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg px-3.5 py-2.5 text-[#ededed] text-[13px] placeholder-[#85858b] outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">Email address *</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={Boolean(currentUser?.email)}
                    placeholder="yourname@gmail.com"
                    className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg px-3.5 py-2.5 text-[#ededed] text-[13px] placeholder-[#85858b] outline-none transition-colors disabled:opacity-65"
                  />
                  <span className="text-[11px] text-[#85858b] mt-1 block">
                    This email will be your login ID in the Windows app.
                  </span>
                </div>

                {/* App Password */}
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
                    Use this email and password inside the Personal Cloud Pro Windows app to unlock your 30-day trial.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">Phone number *</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    placeholder="+91 98765 43210"
                    className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg px-3.5 py-2.5 text-[#ededed] text-[13px] placeholder-[#85858b] outline-none transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-10 bg-[#ededed] hover:bg-white text-[#141415] font-medium text-[13px] rounded-lg transition-colors mt-2 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <span>Activating 30-day free trial...</span>
                  ) : (
                    <>
                      <span>Start 30-day free trial (₹0)</span>
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : (
            /* Trial Activated Success Screen */
            <div className="text-center py-2">
              <div className="w-12 h-12 rounded-xl bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/25 flex items-center justify-center mx-auto mb-4">
                <Check className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h2 className="text-xl font-medium tracking-[-0.015em] text-[#ededed] mb-1">
                30-day free trial activated
              </h2>
              <p className="text-[13px] text-[#a1a1a6] mb-5">
                Valid until{" "}
                <span className="text-[#ededed] font-medium tabular-nums">
                  {new Date(activatedTrial.trialEndDate).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </span>
                . Download the Windows installer below to get started.
              </p>

              <div className="bg-[#141415] border border-white/[0.08] rounded-xl p-4 text-left space-y-2.5 text-xs mb-5">
                <div className="flex justify-between items-center pb-2 border-b border-white/[0.06]">
                  <span className="text-[#85858b]">Desktop login email</span>
                  <span className="font-mono text-[#ededed]">{activatedTrial.email}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-white/[0.06]">
                  <span className="text-[#85858b]">Desktop app password</span>
                  <span className="font-mono text-[#4f8df5]">{activatedTrial.password}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#85858b]">Trial license key</span>
                  <span className="font-mono text-[#4cc38a]">{activatedTrial.key}</span>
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
                  onClick={onClose}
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
};
