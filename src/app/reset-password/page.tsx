"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { applyActionCode, verifyPasswordResetCode, confirmPasswordReset } from "firebase/auth";
import { auth } from "../../utils/firebase";
import { CheckCircle2, XCircle } from "lucide-react";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode");
  const actionCode = searchParams.get("oobCode");

  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"verifying" | "verified" | "resetForm" | "success" | "error">("verifying");
  const [errorMsg, setErrorMsg] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPasswordVal, setConfirmPasswordVal] = useState("");

  useEffect(() => {
    if (!actionCode) {
      setStatus("error");
      setErrorMsg("Invalid or missing action code.");
      return;
    }

    if (mode === "verifyEmail") {
      setLoading(true);
      applyActionCode(auth, actionCode)
        .then(() => {
          setStatus("verified");
          setTimeout(() => {
            router.push("/auth");
          }, 3000);
        })
        .catch((err) => {
          console.error("Verification error:", err);
          setStatus("error");
          setErrorMsg("This link is invalid or has already been used. Please request a new verification link.");
        })
        .finally(() => {
          setLoading(false);
        });
    } else if (mode === "resetPassword") {
      setStatus("resetForm");
    } else {
      setStatus("error");
      setErrorMsg("Unsupported authentication mode.");
    }
  }, [mode, actionCode, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPasswordVal) {
      setStatus("error");
      setErrorMsg("Passwords do not match!");
      return;
    }

    setLoading(true);
    try {
      if (actionCode) {
        await verifyPasswordResetCode(auth, actionCode);
        await confirmPasswordReset(auth, actionCode, newPassword);
        setStatus("success");
        setTimeout(() => {
          router.push("/auth");
        }, 3000);
      }
    } catch (err: any) {
      console.error("Password reset confirmation error:", err);
      setStatus("error");
      setErrorMsg(err.message || "Failed to update password. Link may be expired.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[420px] relative z-10">
      <div className="text-center mb-8">
        <h1 className="text-2xl font-medium text-[#ededed] mb-1.5 tracking-tight inline-flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#4f8df5]" />
          <span>HarshEdits</span>
        </h1>
        <p className="text-[#85858b] text-xs font-medium">
          {mode === "verifyEmail" ? "Account verification" : "Password recovery"}
        </p>
      </div>

      <div className="rounded-2xl p-7 bg-[#19191b] border border-white/[0.08] shadow-[0_24px_64px_rgba(0,0,0,0.45)] relative overflow-hidden">
        {status === "verifying" && (
          <div className="text-center py-6">
            <div className="w-8 h-8 border-2 border-white/[0.1] border-t-[#4f8df5] rounded-full animate-spin mx-auto mb-4"></div>
            <h2 className="text-base font-medium text-[#ededed] mb-1">Verifying email...</h2>
            <p className="text-xs text-[#85858b]">Checking verification code.</p>
          </div>
        )}

        {status === "verified" && (
          <div className="text-center py-6 space-y-3">
            <div className="w-11 h-11 rounded-xl bg-[#4cc38a]/10 border border-[#4cc38a]/25 flex items-center justify-center mx-auto text-[#4cc38a]">
              <CheckCircle2 className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h2 className="text-base font-medium text-[#ededed]">Email verified</h2>
            <p className="text-xs text-[#a1a1a6]">
              Your email has been verified. Redirecting to sign in...
            </p>
          </div>
        )}

        {status === "success" && (
          <div className="text-center py-6 space-y-3">
            <div className="w-11 h-11 rounded-xl bg-[#4cc38a]/10 border border-[#4cc38a]/25 flex items-center justify-center mx-auto text-[#4cc38a]">
              <CheckCircle2 className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h2 className="text-base font-medium text-[#ededed]">Password updated</h2>
            <p className="text-xs text-[#a1a1a6]">
              Your password was changed successfully. Redirecting to sign in...
            </p>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-3 text-center py-4">
            <div className="w-11 h-11 rounded-xl bg-[#e5484d]/10 border border-[#e5484d]/25 flex items-center justify-center mx-auto text-[#e5484d]">
              <XCircle className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h2 className="text-base font-medium text-[#ededed]">Operation failed</h2>
            <p className="text-xs text-[#e5484d] leading-relaxed px-2">{errorMsg}</p>
            <button
              onClick={() => {
                setStatus(mode === "resetPassword" ? "resetForm" : "error");
                setErrorMsg("");
              }}
              className="text-xs font-medium text-[#4f8df5] hover:text-[#ededed] transition-colors pt-2 block mx-auto"
            >
              Try again
            </button>
          </div>
        )}

        {status === "resetForm" && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="text-center mb-5">
              <h2 className="text-lg font-medium text-[#ededed] mb-1">Create new password</h2>
              <p className="text-xs text-[#85858b]">Enter a secure password for your account.</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">
                New password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg p-3 text-[#ededed] placeholder-[#85858b] outline-none transition-colors text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">
                Confirm password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPasswordVal}
                onChange={(e) => setConfirmPasswordVal(e.target.value)}
                placeholder="••••••••"
                className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg p-3 text-[#ededed] placeholder-[#85858b] outline-none transition-colors text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 bg-[#ededed] hover:bg-white text-[#141415] font-medium rounded-lg transition-colors text-xs flex justify-center items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? "Processing..." : "Reset password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative bg-[#141415]">
      <Suspense fallback={<div className="text-center text-[#a1a1a6] text-xs py-12">Loading...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
