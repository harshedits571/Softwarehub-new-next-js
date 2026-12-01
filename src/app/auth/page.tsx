"use client";

import React, { useState } from "react";
import { signInWithPopup, GoogleAuthProvider } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc, Timestamp } from "firebase/firestore";
import { auth, firestore } from "../../utils/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { AlertCircle, ArrowLeft, ShieldCheck } from "lucide-react";

export default function AuthPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);

    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      // Sync with Firestore
      const userDocRef = doc(firestore, "users", user.uid);
      const snapshot = await getDoc(userDocRef);

      if (!snapshot.exists()) {
        // Create user profile
        await setDoc(userDocRef, {
          name: user.displayName || "Google User",
          email: user.email,
          status: "active",
          joinedAt: new Date().toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
          }),
          createdAt: Timestamp.now(),
          lastLogin: Timestamp.now(),
        });
      } else {
        const data = snapshot.data();
        if (data.status === "banned" || data.isBanned) {
          await auth.signOut();
          setError("Your account is currently banned.");
          setLoading(false);
          return;
        }
        // Update last login
        await updateDoc(userDocRef, {
          lastLogin: Timestamp.now(),
        });
      }

      // Determine redirect URL
      const params = new URLSearchParams(window.location.search);
      const redirectTo = params.get("redirect") || "/";

      router.push(redirectTo);
    } catch (err: any) {
      console.error("Google Auth error:", err);
      setError(err.message || "Failed to sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#141415] text-[#ededed]">
      <div className="w-full max-w-[400px]">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[12px] text-[#85858b] hover:text-[#ededed] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Back to catalog</span>
          </Link>
        </div>

        {/* Auth Card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="bg-[#19191b] border border-white/[0.08] rounded-2xl p-7 relative overflow-hidden shadow-2xl"
        >
          {/* Brand Header */}
          <div className="flex items-center gap-2.5 mb-6">
            <span className="w-2 h-2 rounded-full bg-[#4f8df5]" />
            <span className="text-[14px] font-medium tracking-tight text-[#ededed]">HarshEdits</span>
            <span className="text-[11px] text-[#85858b] ml-auto font-mono">softwarehubs.in</span>
          </div>

          <div className="mb-6">
            <h1 className="text-[20px] font-medium tracking-tight text-[#ededed]">Sign in to continue</h1>
            <p className="text-[#85858b] text-[13px] mt-1 leading-relaxed">
              Use your Google account to access downloads, purchases, and your creator or admin workspace.
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-[#e5484d]/10 border border-[#e5484d]/25 text-[#e5484d] px-3.5 py-2.5 rounded-xl mb-5 text-[12px] flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          {/* Google Sign In button */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl font-medium text-[13px] text-[#141415] bg-[#ededed] hover:bg-white transition-colors flex items-center justify-center gap-2.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <img
              src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
              alt="Google"
              className="w-4 h-4"
            />
            <span>{loading ? "Signing in..." : "Continue with Google"}</span>
          </button>

          <div className="mt-5 pt-4 border-t border-white/[0.06] flex items-center justify-center gap-1.5 text-[11px] text-[#85858b]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
            <span>Authenticated via Firebase Security</span>
          </div>

          {/* Loading Overlay */}
          {loading && (
            <div className="absolute inset-0 bg-[#19191b]/90 backdrop-blur-sm flex flex-col items-center justify-center z-50 rounded-2xl">
              <div className="w-7 h-7 border-2 border-white/[0.1] border-t-[#4f8df5] rounded-full animate-spin" />
              <div className="text-[#a1a1a6] font-medium mt-3 text-[12px]">Verifying account...</div>
            </div>
          )}
        </motion.div>

        {/* Footer info */}
        <div className="text-center mt-6 text-[11px] text-[#85858b]">
          &copy; {new Date().getFullYear()} HarshEdits · Resource Catalog
        </div>
      </div>
    </div>
  );
}
