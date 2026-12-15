"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  signInWithPopup,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  Timestamp,
} from "firebase/firestore";
import { auth, firestore } from "../../utils/firebase";
import { useAuth } from "../../context/AuthContext";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import { OtpKey } from "../../components/otp-key";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Lock,
  Mail,
  MailCheck,
  ShieldCheck,
  Sparkles,
  User,
  Cloud,
  Puzzle,
  Terminal,
} from "lucide-react";

type AuthMode = "login" | "signup";
type SignupStep = "details" | "verify";

const PANEL_SPRING = {
  type: "spring" as const,
  stiffness: 280,
  damping: 30,
  mass: 0.9,
};

const FLOATING_CARDS = [
  {
    title: "After Effects 2027",
    tag: "Adobe Software",
    stat: "Tested",
    icon: Layers,
    rotate: -5,
  },
  {
    title: "Personal Cloud Pro",
    tag: "4K P2P Server",
    stat: "Zero Fees",
    icon: Cloud,
    rotate: 4,
  },
  {
    title: "DeepGlow & Plugins",
    tag: "VFX Suite",
    stat: "Instant",
    icon: Puzzle,
    rotate: -3,
  },
  {
    title: "Workflow Scripts",
    tag: "Automation",
    stat: "Verified",
    icon: Terminal,
    rotate: 5,
  },
];

export default function AuthPage() {
  const router = useRouter();
  const { currentUser, userProfile, loading: authLoading, logout } = useAuth();
  const [mounted, setMounted] = useState(false);

  const [mode, setMode] = useState<AuthMode>("login");

  useEffect(() => {
    setMounted(true);
  }, []);
  const [signupStep, setSignupStep] = useState<SignupStep>("details");
  const [forgotMode, setForgotMode] = useState(false);

  // Login state
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [keepLoggedIn, setKeepLoggedIn] = useState(true);

  // Signup state
  const [fullName, setFullName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [username, setUsername] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<
    "idle" | "checking" | "available" | "taken" | "invalid"
  >("idle");

  // Email OTP state
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [otpToken, setOtpToken] = useState("");
  const [otpVerifiedAnim, setOtpVerifiedAnim] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Google one-time onboarding state (for Google Sign-In users who haven't claimed a @username yet)
  const [googleOnboardingUser, setGoogleOnboardingUser] = useState<{
    user: any;
    isPro: boolean;
    purchasesCount: number;
    avatarUrl: string;
  } | null>(null);

  // Completion takeover state
  const [completedUser, setCompletedUser] = useState<{
    name: string;
    username: string;
    email: string;
    avatarUrl?: string;
    redirectTo: string;
    isLogin?: boolean;
    isPro?: boolean;
    purchasesCount?: number;
  } | null>(null);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  useEffect(() => {
    if (authLoading || !currentUser || completedUser || googleOnboardingUser) return;
    const isComplete = Boolean(
      userProfile?.username && (userProfile?.onboardingDone || userProfile?.isVerified)
    );
    if (!isComplete) {
      const isPro = Boolean(
        userProfile?.isPaid ||
          userProfile?.purchased?.PRO_BUNDLE ||
          userProfile?.role === "admin" ||
          userProfile?.role === "sub-admin"
      );
      const purchasesCount = userProfile?.purchased
        ? Object.values(userProfile.purchased).filter(Boolean).length
        : 0;
      const avatarUrl =
        userProfile?.avatarUrl ||
        userProfile?.creatorDetails?.avatarUrl ||
        currentUser.photoURL ||
        "";
      const name =
        userProfile?.name || userProfile?.username || currentUser.displayName || "Member";
      const email = (userProfile?.email || currentUser.email || "").toLowerCase();

      setGoogleOnboardingUser({
        user: currentUser,
        isPro,
        purchasesCount,
        avatarUrl,
      });
      setFullName(name);
      setSignupEmail(email);
      setUsername("");
      setSignupPassword("");
      setUsernameStatus("idle");
      setForgotMode(false);
      setMode("signup");
      setSignupStep("details");
      setNotice(
        "Action required: create your @username and verify your email to access the website."
      );
    }
  }, [authLoading, currentUser, userProfile, completedUser, googleOnboardingUser]);

  // Reset password state
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);

  // Shared UI state
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const getRedirectUrl = () => {
    if (typeof window === "undefined") return "/";
    const params = new URLSearchParams(window.location.search);
    return params.get("redirect") || "/";
  };

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  // Live username availability check while typing in Signup mode
  useEffect(() => {
    if (mode !== "signup" || signupStep !== "details") return;
    const raw = username.trim().toLowerCase().replace(/^@/, "");
    if (!raw) {
      setUsernameStatus("idle");
      return;
    }
    if (!/^[a-z0-9_.]{3,20}$/.test(raw)) {
      setUsernameStatus("invalid");
      return;
    }

    setUsernameStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const snap = await getDoc(doc(firestore, "usernames", raw));
        setUsernameStatus(snap.exists() ? "taken" : "available");
      } catch {
        setUsernameStatus("idle");
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [username, mode, signupStep]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setSignupStep("details");
    setForgotMode(false);
    setResetSent(false);
    setOtpDigits(["", "", "", "", "", ""]);
    setOtpVerifiedAnim(false);
    setError(null);
    setNotice(null);
  };

  const syncUserProfile = async (
    user: any,
    extraProfile?: {
      name?: string;
      username?: string;
      emailVerified?: boolean;
      onboardingDone?: boolean;
    }
  ) => {
    const userDocRef = doc(firestore, "users", user.uid);
    const snapshot = await getDoc(userDocRef);

    if (!snapshot.exists()) {
      const displayName = extraProfile?.name || user.displayName || "Creator Member";
      const photoUrl = user.photoURL || "";
      await setDoc(userDocRef, {
        name: displayName,
        ...(extraProfile?.username ? { username: extraProfile.username } : {}),
        ...(extraProfile?.emailVerified ? { isVerified: true } : {}),
        ...(extraProfile?.onboardingDone !== undefined
          ? { onboardingDone: extraProfile.onboardingDone }
          : {}),
        ...(photoUrl ? { avatarUrl: photoUrl } : {}),
        email: (user.email || "").toLowerCase(),
        status: "active",
        joinedAt: new Date().toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
        }),
        createdAt: Timestamp.now(),
        lastLogin: Timestamp.now(),
      });
      return {
        name: displayName,
        username: extraProfile?.username || "",
        email: (user.email || "").toLowerCase(),
        avatarUrl: photoUrl,
        isPro: false,
        purchasesCount: 0,
        onboardingDone: Boolean(extraProfile?.onboardingDone),
      };
    } else {
      const data = snapshot.data();
      if (data.status === "banned" || data.isBanned) {
        await auth.signOut();
        throw new Error("Your account is currently banned.");
      }
      const photoUrl =
        data.avatarUrl || data.creatorDetails?.avatarUrl || user.photoURL || "";
      await updateDoc(userDocRef, {
        lastLogin: Timestamp.now(),
        ...(extraProfile?.name ? { name: extraProfile.name } : {}),
        ...(extraProfile?.username && !data.username
          ? { username: extraProfile.username }
          : {}),
        ...(extraProfile?.emailVerified ? { isVerified: true } : {}),
        ...(extraProfile?.onboardingDone !== undefined
          ? { onboardingDone: extraProfile.onboardingDone }
          : {}),
        ...(!data.avatarUrl && user.photoURL ? { avatarUrl: user.photoURL } : {}),
      });

      const isPro = Boolean(
        data.isPaid ||
          data.purchased?.PRO_BUNDLE ||
          data.role === "admin" ||
          data.role === "sub-admin"
      );
      const purchasesCount = data.purchased
        ? Object.values(data.purchased).filter(Boolean).length
        : 0;

      return {
        name: data.name || data.username || user.displayName || "Member",
        username: data.username || extraProfile?.username || "",
        email: (data.email || user.email || "").toLowerCase(),
        avatarUrl: photoUrl,
        isPro,
        purchasesCount,
        onboardingDone: Boolean(data.onboardingDone || extraProfile?.onboardingDone),
      };
    }
  };

  const triggerCompletionTakeover = (payload: {
    name: string;
    username: string;
    email: string;
    avatarUrl?: string;
    isLogin?: boolean;
    isPro?: boolean;
    purchasesCount?: number;
  }) => {
    const redirectTo = getRedirectUrl();
    setAvatarLoadError(false);
    setCompletedUser({ ...payload, redirectTo });

    // Confetti for new signups and Pro members logging in
    if (!payload.isLogin || payload.isPro) {
      setTimeout(() => {
        try {
          confetti({
            particleCount: payload.isPro ? 85 : 65,
            spread: 65,
            origin: { y: 0.55 },
            colors: payload.isPro
              ? ["#e5a93c", "#4f8df5", "#ededed"]
              : ["#4f8df5", "#4cc38a", "#ededed"],
          });
        } catch {}
      }, 280);
    }

    setTimeout(() => {
      router.push(redirectTo);
    }, 2600);
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      await setPersistence(
        auth,
        keepLoggedIn ? browserLocalPersistence : browserSessionPersistence
      );
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const profileInfo = await syncUserProfile(result.user, { emailVerified: true });
      if (!profileInfo.onboardingDone && !profileInfo.username) {
        setGoogleOnboardingUser({
          user: result.user,
          isPro: profileInfo.isPro,
          purchasesCount: profileInfo.purchasesCount,
          avatarUrl: profileInfo.avatarUrl,
        });
        setFullName(profileInfo.name);
        setSignupEmail(profileInfo.email);
        setUsername("");
        setSignupPassword("");
        setUsernameStatus("idle");
        setForgotMode(false);
        setMode("signup");
        setSignupStep("details");
        setNotice("One-time setup: claim your @username & verify to unlock your profile card!");
        return;
      }

      triggerCompletionTakeover({
        ...profileInfo,
        isLogin: true,
      });
    } catch (err: any) {
      console.error("Google Auth error:", err);
      setError(err.message || "Failed to sign in with Google. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleEmailOrUsernameLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const rawIdentifier = loginIdentifier.trim();
    if (!rawIdentifier || !loginPassword) {
      setError("Please enter your email or username and password.");
      return;
    }

    setLoading(true);
    try {
      await setPersistence(
        auth,
        keepLoggedIn ? browserLocalPersistence : browserSessionPersistence
      );

      let resolvedEmail = rawIdentifier.toLowerCase();
      if (!resolvedEmail.includes("@")) {
        const cleanUsername = resolvedEmail.replace(/^@/, "");
        const snap = await getDoc(doc(firestore, "usernames", cleanUsername));
        if (!snap.exists()) {
          throw new Error("No account found with that username. Try signing in with your email.");
        }
        const matchedEmail = snap.data()?.email;
        if (!matchedEmail) {
          throw new Error("This username does not have a linked email address.");
        }
        resolvedEmail = String(matchedEmail).toLowerCase();
      }

      const cred = await signInWithEmailAndPassword(auth, resolvedEmail, loginPassword);
      const profileInfo = await syncUserProfile(cred.user);
      triggerCompletionTakeover({
        ...profileInfo,
        isLogin: true,
      });
    } catch (err: any) {
      console.error("Credentials login error:", err);
      if (
        err?.code === "auth/invalid-credential" ||
        err?.code === "auth/wrong-password" ||
        err?.code === "auth/user-not-found"
      ) {
        setError("Incorrect email/username or password.");
      } else if (err?.code === "auth/too-many-requests") {
        setError("Too many failed attempts. Please wait a moment or reset your password.");
      } else {
        setError(err.message || "Unable to sign in. Please check your credentials.");
      }
    } finally {
      setLoading(false);
    }
  };

  const sendOtpCode = async (email: string, name: string) => {
    const res = await fetch("/api/auth/send-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, name }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || "Could not send verification code.");
    }
    setOtpToken(data.token);
    setResendCooldown(30);
  };

  // Step 1 of Signup: validate details + send 6-digit OTP to email
  const handleSignupDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanName = fullName.trim();
    const cleanEmail = signupEmail.trim().toLowerCase();
    const cleanUsername = username.trim().toLowerCase().replace(/^@/, "");

    if (!cleanName) {
      setError("Please enter your full name.");
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!/^[a-z0-9_.]{3,20}$/.test(cleanUsername)) {
      setError("Username must be 3–20 characters (letters, numbers, dots, underscores).");
      return;
    }
    if (usernameStatus === "taken") {
      setError("That username is already taken. Please choose another.");
      return;
    }
    if (!googleOnboardingUser && signupPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      // Double-check username uniqueness
      try {
        const uSnap = await getDoc(doc(firestore, "usernames", cleanUsername));
        if (uSnap.exists()) {
          setUsernameStatus("taken");
          setLoading(false);
          setError("That username is already taken. Please choose another.");
          return;
        }
      } catch {
        // Ignore if usernames rule isn't published yet
      }

      await sendOtpCode(cleanEmail, cleanName);
      setOtpDigits(["", "", "", "", "", ""]);
      setOtpVerifiedAnim(false);
      setSignupStep("verify");
      setNotice(`We sent a 6-digit verification code to ${cleanEmail}.`);
      setTimeout(() => otpRefs.current[0]?.focus(), 180);
    } catch (err: any) {
      setError(err.message || "Failed to send verification code.");
    } finally {
      setLoading(false);
    }
  };

  // Step 2 of Signup: verify 6-digit OTP -> create Firebase user -> completion animation
  const handleVerifyOtpAndCreateAccount = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setNotice(null);

    const code = otpDigits.join("");
    if (code.length !== 6) {
      setError("Please enter all 6 digits from your email.");
      return;
    }

    const cleanName = fullName.trim();
    const cleanEmail = signupEmail.trim().toLowerCase();
    const cleanUsername = username.trim().toLowerCase().replace(/^@/, "");

    setLoading(true);
    try {
      const verifyRes = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          otp: code,
          token: otpToken,
        }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.success) {
        throw new Error(verifyData.error || "Invalid verification code.");
      }

      setOtpVerifiedAnim(true);

      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, signupPassword);
      await updateProfile(cred.user, { displayName: cleanName });
      await setDoc(doc(firestore, "usernames", cleanUsername), {
        uid: cred.user.uid,
        email: cleanEmail,
        createdAt: Timestamp.now(),
      }).catch(() => {});

      await syncUserProfile(cred.user, {
        name: cleanName,
        username: cleanUsername,
        emailVerified: true,
      });

      // Brief pause so the green OTP check boxes are visible before takeover
      setTimeout(() => {
        triggerCompletionTakeover({
          name: cleanName,
          username: cleanUsername,
          email: cleanEmail,
        });
      }, 450);
    } catch (err: any) {
      setOtpVerifiedAnim(false);
      console.error("Verify & Signup error:", err);
      if (err?.code === "auth/email-already-in-use") {
        setError("An account with this email already exists. Switch to Log in.");
      } else {
        setError(err.message || "Could not verify and create account.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (idx: number, val: string) => {
    const clean = val.replace(/\D/g, "");
    if (!clean) {
      const next = [...otpDigits];
      next[idx] = "";
      setOtpDigits(next);
      return;
    }

    // Handle paste of multiple digits
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      chars.forEach((c, i) => {
        next[i] = c;
      });
      setOtpDigits(next);
      const focusIdx = Math.min(chars.length, 5);
      otpRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[idx] = clean[0];
    setOtpDigits(next);
    if (idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otpDigits[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const targetEmail = resetEmail.trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes("@")) {
      setError("Please enter the email address for your account.");
      return;
    }

    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      setResetSent(true);
      setNotice(`Password reset link sent to ${targetEmail}. Check your inbox.`);
    } catch (err: any) {
      setError(err.message || "Failed to send password reset email.");
    } finally {
      setLoading(false);
    }
  };

  const previewName = fullName.trim() || "Your Name";
  const previewHandle = username.trim().replace(/^@/, "").toLowerCase() || "username";
  const previewInitials =
    previewName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "HE";

  const isSignup = mode === "signup";

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#141415] text-[#ededed]">
        <div className="w-6 h-6 border-2 border-white/[0.12] border-t-[#4f8df5] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-4 sm:p-6 bg-[#141415] text-[#ededed]">
      <div className="w-full max-w-[1040px]">
        {/* Top Back Navigation */}
        <div className="mb-4 flex items-center justify-between">
          {googleOnboardingUser ? (
            <button
              type="button"
              onClick={async () => {
                await logout();
                setGoogleOnboardingUser(null);
                setMode("login");
                setSignupStep("details");
                setNotice(null);
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 text-[12px] text-[#85858b] hover:text-[#ededed] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Sign out &amp; switch account</span>
            </button>
          ) : (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-[12px] text-[#85858b] hover:text-[#ededed] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Back to catalog</span>
            </Link>
          )}
          <Link
            href="/faq"
            className="text-[12px] text-[#85858b] hover:text-[#ededed] transition-colors"
          >
            Need help?
          </Link>
        </div>

        {/* Main Split-Screen Container with Persistent Morphing Stage */}
        <motion.div
          layout
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="bg-[#19191b] border border-white/[0.08] rounded-3xl shadow-[0_24px_64px_rgba(0,0,0,0.55)] overflow-hidden min-h-[620px] relative grid grid-cols-1 lg:grid-cols-12"
        >
          {/* PERSISTENT SHOWCASE / LIVE PREVIEW / COMPLETION STAGE PANEL (smoothly morphs width & position!) */}
          <motion.div
            layout
            layoutId="auth-stage-panel"
            transition={PANEL_SPRING}
            className={`bg-[#0f0f10] p-7 sm:p-10 flex flex-col justify-between relative overflow-hidden border-white/[0.06] ${
              completedUser
                ? "lg:col-span-12 min-h-[620px]"
                : isSignup
                ? "lg:col-span-6 lg:order-2 lg:border-l border-t lg:border-t-0"
                : "lg:col-span-6 lg:order-1 lg:border-r border-b lg:border-b-0"
            }`}
          >
            <div
              className="absolute inset-0 pointer-events-none opacity-[0.06]"
              style={{
                backgroundImage:
                  "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
                backgroundSize: "32px 32px",
              }}
            />

            {/* Top Pill */}
            <div className="relative z-10 flex items-center justify-between">
              {completedUser ? (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.12, duration: 0.25 }}
                  className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border mx-auto ${
                    completedUser.isPro
                      ? "bg-[#e5a93c]/10 border-[#e5a93c]/30 text-[#e5a93c]"
                      : "bg-[#4cc38a]/10 border-[#4cc38a]/25 text-[#4cc38a]"
                  }`}
                >
                  {completedUser.isPro ? (
                    <Crown className="w-3.5 h-3.5" strokeWidth={1.5} />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  )}
                  <span>
                    {completedUser.isPro
                      ? "Pro Member • Unlimited Access"
                      : completedUser.isLogin
                      ? "Signed in successfully"
                      : "Email verified & account ready"}
                  </span>
                </motion.div>
              ) : (
                <>
                  <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#19191b] border border-white/[0.08] text-[11px] font-medium text-[#a1a1a6]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
                    <span>{isSignup ? "Live profile preview" : "Featured on HarshEdits"}</span>
                  </span>
                  <span className="text-[11px] font-mono text-[#85858b]">softwarehubs.in</span>
                </>
              )}
            </div>

            {/* Center Morphing Content */}
            <div className="relative z-10 my-6 flex-1 flex flex-col items-center justify-center">
              <AnimatePresence mode="popLayout">
                {completedUser ? (
                  <motion.div
                    key="completion-card-wrap"
                    initial={{ opacity: 0, scale: 0.9, y: 16 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 24, delay: 0.08 }}
                    className="w-full flex flex-col items-center text-center"
                  >
                    <motion.div
                      layoutId="profile-preview-card"
                      transition={PANEL_SPRING}
                      className={`w-full max-w-[360px] bg-[#19191b] rounded-2xl overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.65)] text-left mb-7 border ${
                        completedUser.isPro ? "border-[#e5a93c]/40" : "border-white/[0.12]"
                      }`}
                    >
                      <div className="h-20 bg-[#141415] border-b border-white/[0.06] px-4 pt-3 flex justify-between items-start">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#ededed]">
                          <span className="w-2 h-2 rounded-full bg-[#4f8df5]" />
                          HarshEdits
                        </span>
                        {completedUser.isPro ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#e5a93c]/15 border border-[#e5a93c]/30 text-[#e5a93c] text-[10px] font-medium">
                            <Crown className="w-3 h-3" strokeWidth={1.75} />
                            Pro Lifetime
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#4cc38a]/15 border border-[#4cc38a]/30 text-[#4cc38a] text-[10px] font-medium">
                            <Check className="w-3 h-3" strokeWidth={2} />
                            Verified
                          </span>
                        )}
                      </div>

                      <div className="px-5 pb-5 -mt-8">
                        <div
                          className={`w-16 h-16 rounded-2xl bg-[#232325] border-2 shadow-lg flex items-center justify-center text-lg font-medium text-[#ededed] mb-3 overflow-hidden ${
                            completedUser.isPro ? "border-[#e5a93c]/50" : "border-[#19191b]"
                          }`}
                        >
                          {completedUser.avatarUrl && !avatarLoadError ? (
                            <img
                              src={completedUser.avatarUrl}
                              alt={completedUser.name}
                              referrerPolicy="no-referrer"
                              onError={() => setAvatarLoadError(true)}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            completedUser.name
                              .split(/\s+/)
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((w) => w[0]?.toUpperCase())
                              .join("") || "HE"
                          )}
                        </div>

                        <h3 className="text-base font-medium text-[#ededed] truncate">
                          {completedUser.name}
                        </h3>
                        {completedUser.username ? (
                          <p className="text-xs font-mono text-[#4f8df5] mt-0.5 truncate">
                            @{completedUser.username}
                          </p>
                        ) : null}
                        <p className="text-[11px] text-[#85858b] mt-1 truncate">
                          {completedUser.email}
                        </p>

                        {completedUser.isPro && (
                          <div className="mt-3.5 px-3 py-2 rounded-lg bg-[#e5a93c]/10 border border-[#e5a93c]/20 text-[11px] text-[#e5a93c] flex items-center justify-between">
                            <span>Pro Perks Active</span>
                            <span className="font-medium">Unlimited Downloads</span>
                          </div>
                        )}

                        <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-white/[0.06] text-center">
                          <div>
                            <p className="text-sm font-medium text-[#ededed] tabular-nums">
                              {completedUser.isPro ? "∞" : "Active"}
                            </p>
                            <p className="text-[10px] text-[#85858b]">
                              {completedUser.isPro ? "Downloads" : "Account"}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-[#ededed] tabular-nums">
                              {completedUser.purchasesCount ?? 0}
                            </p>
                            <p className="text-[10px] text-[#85858b]">Purchases</p>
                          </div>
                          <div>
                            <p
                              className={`text-sm font-medium ${
                                completedUser.isPro ? "text-[#e5a93c]" : "text-[#4cc38a]"
                              }`}
                            >
                              {completedUser.isPro ? "Pro" : "Standard"}
                            </p>
                            <p className="text-[10px] text-[#85858b]">Plan</p>
                          </div>
                        </div>
                      </div>
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.22, duration: 0.28 }}
                      className="space-y-3"
                    >
                      <h2 className="text-2xl font-medium tracking-[-0.02em] text-[#ededed]">
                        {completedUser.isLogin
                          ? `Welcome back, ${completedUser.name.split(" ")[0]}`
                          : `Welcome to HarshEdits, ${completedUser.name.split(" ")[0]}`}
                      </h2>
                      <p className="text-xs text-[#85858b]">
                        {completedUser.isPro
                          ? "Your Pro membership and downloads are ready."
                          : "Taking you into your workspace..."}
                      </p>
                      <button
                        type="button"
                        onClick={() => router.push(completedUser.redirectTo)}
                        className="h-10 px-6 rounded-xl bg-[#ededed] hover:bg-white text-[#141415] font-medium text-xs transition-colors inline-flex items-center gap-2 cursor-pointer"
                      >
                        <span>Continue now</span>
                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </motion.div>
                  </motion.div>
                ) : !isSignup ? (
                  <motion.div
                    key="login-stage"
                    initial={{ opacity: 0, scale: 0.96, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.92, y: -10 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="grid grid-cols-2 gap-3.5 w-full max-w-[380px]"
                  >
                    {FLOATING_CARDS.map((card, idx) => {
                      const Icon = card.icon;
                      return (
                        <motion.div
                          key={card.title}
                          initial={{ opacity: 0, y: 14, rotate: card.rotate * 1.4 }}
                          animate={{ opacity: 1, y: 0, rotate: card.rotate }}
                          transition={{
                            delay: 0.04 * idx,
                            duration: 0.32,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          whileHover={{ y: -4, rotate: 0, transition: { duration: 0.16 } }}
                          className="bg-[#19191b] border border-white/[0.08] hover:border-[#4f8df5]/40 rounded-2xl p-4 shadow-lg transition-colors"
                        >
                          <div className="w-9 h-9 rounded-xl bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#4f8df5] mb-3">
                            <Icon className="w-4 h-4" strokeWidth={1.5} />
                          </div>
                          <p className="text-[13px] font-medium text-[#ededed] leading-snug">
                            {card.title}
                          </p>
                          <div className="flex items-center justify-between mt-2 text-[11px]">
                            <span className="text-[#85858b]">{card.tag}</span>
                            <span className="text-[#4cc38a] font-medium">{card.stat}</span>
                          </div>
                        </motion.div>
                      );
                    })}
                  </motion.div>
                ) : (
                  <motion.div
                    key="signup-preview"
                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -10 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="w-full max-w-[350px]"
                  >
                    <motion.div
                      layoutId="profile-preview-card"
                      transition={PANEL_SPRING}
                      className="bg-[#19191b] border border-white/[0.1] rounded-2xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.45)]"
                    >
                      <div className="h-20 bg-[#141415] border-b border-white/[0.06] px-4 pt-3 flex justify-end items-start">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#4f8df5]/10 border border-[#4f8df5]/25 text-[#4f8df5] text-[10px] font-medium">
                          <Sparkles className="w-3 h-3" strokeWidth={1.5} />
                          <span>{signupStep === "verify" ? "Verifying email" : "Preview"}</span>
                        </span>
                      </div>

                      <div className="px-5 pb-5 -mt-8">
                        {googleOnboardingUser?.avatarUrl && !avatarLoadError ? (
                          <img
                            src={googleOnboardingUser.avatarUrl}
                            alt={previewName}
                            referrerPolicy="no-referrer"
                            onError={() => setAvatarLoadError(true)}
                            className="w-16 h-16 rounded-2xl object-cover border-2 border-[#19191b] shadow-lg mb-3 bg-[#232325]"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-2xl bg-[#232325] border-2 border-[#19191b] shadow-lg flex items-center justify-center text-lg font-medium text-[#ededed] mb-3">
                            {previewInitials}
                          </div>
                        )}

                        <h3 className="text-base font-medium text-[#ededed] truncate">
                          {previewName}
                        </h3>
                        <p className="text-xs font-mono text-[#4f8df5] mt-0.5 truncate">
                          @{previewHandle}
                        </p>
                        <p className="text-[11px] text-[#85858b] mt-1 truncate">
                          {signupEmail.trim() || "yourname@email.com"}
                        </p>

                        <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-white/[0.06] text-center">
                          <div>
                            <p className="text-sm font-medium text-[#ededed] tabular-nums">0</p>
                            <p className="text-[10px] text-[#85858b]">Downloads</p>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-[#ededed] tabular-nums">0</p>
                            <p className="text-[10px] text-[#85858b]">Purchases</p>
                          </div>
                          <div>
                            <p
                              className={`text-sm font-medium ${
                                otpVerifiedAnim ? "text-[#4cc38a]" : "text-[#e5a93c]"
                              }`}
                            >
                              {otpVerifiedAnim ? "Verified" : "Pending"}
                            </p>
                            <p className="text-[10px] text-[#85858b]">Status</p>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                    <p className="text-center text-[11px] text-[#85858b] mt-3">
                      Your HarshEdits profile updates as you type.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Bottom Headline (hidden in completion takeover) */}
            {!completedUser && (
              <div className="relative z-10">
                <h2 className="text-xl sm:text-2xl font-medium tracking-[-0.02em] text-[#ededed] leading-snug">
                  {isSignup
                    ? "One account for downloads, cloud & creators."
                    : "Where editors & creators build faster."}
                </h2>
                <div className="flex flex-wrap items-center gap-6 mt-4 pt-4 border-t border-white/[0.06] text-xs">
                  <div>
                    <span className="text-[#ededed] font-medium block tabular-nums">100+</span>
                    <span className="text-[#85858b] text-[11px]">Tested tools</span>
                  </div>
                  <div>
                    <span className="text-[#ededed] font-medium block">Personal Cloud</span>
                    <span className="text-[#85858b] text-[11px]">30-day free trial</span>
                  </div>
                  <div>
                    <span className="text-[#4cc38a] font-medium block">OTP Verified</span>
                    <span className="text-[#85858b] text-[11px]">Fake-account protection</span>
                  </div>
                </div>
              </div>
            )}
          </motion.div>

          {/* FORM PANEL (smoothly exits when completedUser triggers stage takeover) */}
          {!completedUser && (
            <motion.div
              layout
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={PANEL_SPRING}
              className={`lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center bg-[#19191b] ${
                isSignup ? "lg:order-1" : "lg:order-2"
              }`}
            >
                  {/* Brand Header */}
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#4f8df5]" />
                      <span className="text-[15px] font-medium tracking-tight text-[#ededed]">
                        HarshEdits
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-[#85858b]">
                      {isSignup
                        ? `Step ${signupStep === "details" ? "1" : "2"} of 2`
                        : "Member sign in"}
                    </span>
                  </div>

                  {/* Animated Heading */}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={forgotMode ? "forgot" : isSignup ? `signup-${signupStep}` : "login"}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                      className="mb-5"
                    >
                      <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#ededed]">
                        {forgotMode
                          ? "Reset your password"
                          : isSignup
                          ? signupStep === "verify"
                            ? "Verify your email"
                            : googleOnboardingUser
                            ? "Claim your @username"
                            : "Create your account"
                          : "Welcome back"}
                      </h1>
                      <p className="text-[#a1a1a6] text-[13px] mt-1">
                        {forgotMode
                          ? "Enter your account email and we will send a password reset link."
                          : isSignup
                          ? signupStep === "verify"
                            ? `Enter the 6-digit code sent to ${signupEmail.trim().toLowerCase()}`
                            : googleOnboardingUser
                            ? "One-time setup for your Google account — pick your handle and verify."
                            : "Sign up with your username & email or continue with Google."
                          : "Log in with your email, username, or Google account."}
                      </p>
                    </motion.div>
                  </AnimatePresence>

                  {/* Segmented Mode Switch (Log in / Sign up) */}
                  {!forgotMode && !googleOnboardingUser && (
                    <div className="grid grid-cols-2 p-1 rounded-xl bg-[#141415] border border-white/[0.08] mb-4 relative">
                      {(["login", "signup"] as const).map((tab) => {
                        const active = mode === tab;
                        return (
                          <button
                            key={tab}
                            type="button"
                            onClick={() => switchMode(tab)}
                            className={`relative z-10 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                              active ? "text-[#ededed]" : "text-[#85858b] hover:text-[#a1a1a6]"
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="auth-mode-pill"
                                transition={{ type: "spring", stiffness: 360, damping: 30 }}
                                className="absolute inset-0 bg-[#232325] border border-white/[0.1] rounded-lg -z-10"
                              />
                            )}
                            {tab === "login" ? "Log in" : "Sign up"}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Signup 2-Step Progress Bar */}
                  {!forgotMode && isSignup && (
                    <div className="grid grid-cols-2 gap-2 mb-4">
                      <div>
                        <div className="h-1 rounded-full bg-[#4f8df5]" />
                        <span className="text-[11px] font-medium text-[#ededed] mt-1 block">
                          1. Details
                        </span>
                      </div>
                      <div>
                        <div
                          className={`h-1 rounded-full transition-colors ${
                            signupStep === "verify" ? "bg-[#4f8df5]" : "bg-white/[0.08]"
                          }`}
                        />
                        <span
                          className={`text-[11px] font-medium mt-1 block ${
                            signupStep === "verify" ? "text-[#ededed]" : "text-[#85858b]"
                          }`}
                        >
                          2. Verify email
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Alerts */}
                  {error && (
                    <div className="bg-[#e5484d]/10 border border-[#e5484d]/25 text-[#e5484d] px-3.5 py-2.5 rounded-xl mb-4 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                      <span>{error}</span>
                    </div>
                  )}
                  {notice && (
                    <div className="bg-[#4cc38a]/10 border border-[#4cc38a]/25 text-[#4cc38a] px-3.5 py-2.5 rounded-xl mb-4 text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                      <span>{notice}</span>
                    </div>
                  )}

                  {/* Forms */}
                  <AnimatePresence mode="wait">
                    {forgotMode ? (
                      <motion.form
                        key="forgot-form"
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.18 }}
                        onSubmit={handlePasswordReset}
                        className="space-y-4"
                      >
                        <div>
                          <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">
                            Account email
                          </label>
                          <div className="relative">
                            <Mail
                              className="w-4 h-4 text-[#85858b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                              strokeWidth={1.5}
                            />
                            <input
                              type="email"
                              required
                              value={resetEmail}
                              onChange={(e) => setResetEmail(e.target.value)}
                              placeholder="yourname@gmail.com"
                              className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-xl !pl-10 !pr-3.5 py-2.5 text-[13px] text-[#ededed] placeholder-[#85858b] outline-none transition-colors"
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={loading || resetSent}
                          className="w-full h-10 rounded-xl bg-[#ededed] hover:bg-white text-[#141415] font-medium text-[13px] transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                        >
                          <span>
                            {loading ? "Sending link..." : resetSent ? "Reset link sent" : "Send reset link"}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setForgotMode(false);
                            setResetSent(false);
                            setError(null);
                            setNotice(null);
                          }}
                          className="w-full text-xs text-[#85858b] hover:text-[#ededed] transition-colors py-1"
                        >
                          Back to Log in
                        </button>
                      </motion.form>
                    ) : mode === "login" ? (
                      <motion.form
                        key="login-form"
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 10 }}
                        transition={{ duration: 0.18 }}
                        onSubmit={handleEmailOrUsernameLogin}
                        className="space-y-3.5"
                      >
                        <div>
                          <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">
                            Email or username
                          </label>
                          <div className="relative">
                            <User
                              className="w-4 h-4 text-[#85858b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                              strokeWidth={1.5}
                            />
                            <input
                              type="text"
                              required
                              autoComplete="username"
                              value={loginIdentifier}
                              onChange={(e) => setLoginIdentifier(e.target.value)}
                              placeholder="you@gmail.com or @username"
                              className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-xl !pl-10 !pr-3.5 py-2.5 text-[13px] text-[#ededed] placeholder-[#85858b] outline-none transition-colors"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">
                            Password
                          </label>
                          <div className="relative">
                            <Lock
                              className="w-4 h-4 text-[#85858b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                              strokeWidth={1.5}
                            />
                            <input
                              type={showPassword ? "text" : "password"}
                              required
                              autoComplete="current-password"
                              value={loginPassword}
                              onChange={(e) => setLoginPassword(e.target.value)}
                              placeholder="Enter your password"
                              className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-xl !pl-10 !pr-10 py-2.5 text-[13px] text-[#ededed] placeholder-[#85858b] outline-none transition-colors"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((p) => !p)}
                              aria-label={showPassword ? "Hide password" : "Show password"}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#85858b] hover:text-[#ededed] transition-colors p-0.5"
                            >
                              <AnimatePresence mode="popLayout" initial={false}>
                                <motion.span
                                  key={showPassword ? "off" : "on"}
                                  initial={{ scale: 0.7, opacity: 0 }}
                                  animate={{ scale: 1, opacity: 1 }}
                                  exit={{ scale: 0.7, opacity: 0 }}
                                  transition={{ duration: 0.12 }}
                                  className="flex"
                                >
                                  {showPassword ? (
                                    <EyeOff className="w-4 h-4" strokeWidth={1.5} />
                                  ) : (
                                    <Eye className="w-4 h-4" strokeWidth={1.5} />
                                  )}
                                </motion.span>
                              </AnimatePresence>
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs pt-0.5">
                          <label className="inline-flex items-center gap-2 text-[#a1a1a6] cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={keepLoggedIn}
                              onChange={(e) => setKeepLoggedIn(e.target.checked)}
                              className="w-3.5 h-3.5 rounded accent-[#4f8df5] cursor-pointer"
                            />
                            <span>Keep me logged in</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setResetEmail(
                                loginIdentifier.includes("@") ? loginIdentifier.trim() : ""
                              );
                              setForgotMode(true);
                              setError(null);
                              setNotice(null);
                            }}
                            className="text-[#4f8df5] hover:text-[#ededed] transition-colors font-medium"
                          >
                            Forgot password?
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={loading}
                          className="w-full h-10 rounded-xl bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium text-[13px] transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer mt-1"
                        >
                          <span>{loading ? "Signing in..." : "Log in"}</span>
                          {!loading && <ArrowRight className="w-4 h-4" strokeWidth={1.5} />}
                        </button>
                      </motion.form>
                    ) : signupStep === "details" ? (
                      <motion.form
                        key="signup-details-form"
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.18 }}
                        onSubmit={handleSignupDetailsSubmit}
                        className="space-y-3"
                      >
                        <div>
                          <label className="block text-xs font-medium text-[#a1a1a6] mb-1">
                            Full name
                          </label>
                          <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="e.g. Harsh Kumar"
                            className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-xl px-3.5 py-2.5 text-[13px] text-[#ededed] placeholder-[#85858b] outline-none transition-colors"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#a1a1a6] mb-1">
                            Email address
                          </label>
                          <input
                            type="email"
                            required
                            readOnly={Boolean(googleOnboardingUser)}
                            autoComplete="email"
                            value={signupEmail}
                            onChange={(e) => setSignupEmail(e.target.value)}
                            placeholder="yourname@gmail.com"
                            className={`w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-xl px-3.5 py-2.5 text-[13px] text-[#ededed] placeholder-[#85858b] outline-none transition-colors ${
                              googleOnboardingUser ? "opacity-75 cursor-not-allowed" : ""
                            }`}
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-medium text-[#a1a1a6]">Username</label>
                            {usernameStatus === "checking" && (
                              <span className="text-[11px] text-[#85858b]">Checking...</span>
                            )}
                            {usernameStatus === "available" && (
                              <span className="text-[11px] text-[#4cc38a] inline-flex items-center gap-1">
                                <Check className="w-3 h-3" strokeWidth={1.5} /> Available
                              </span>
                            )}
                            {usernameStatus === "taken" && (
                              <span className="text-[11px] text-[#e5484d]">Already taken</span>
                            )}
                            {usernameStatus === "invalid" && (
                              <span className="text-[11px] text-[#e5a93c]">
                                3–20 chars (a–z, 0–9, ., _)
                              </span>
                            )}
                          </div>
                          <div className="relative">
                            <span className="text-[#85858b] text-[13px] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none font-mono">
                              @
                            </span>
                            <input
                              type="text"
                              required
                              value={username}
                              onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ""))}
                              placeholder="username"
                              className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-xl !pl-8 !pr-3.5 py-2.5 text-[13px] text-[#ededed] placeholder-[#85858b] outline-none transition-colors font-mono"
                            />
                          </div>
                        </div>

                        {!googleOnboardingUser && (
                          <div>
                            <label className="block text-xs font-medium text-[#a1a1a6] mb-1">
                              Password
                            </label>
                            <div className="relative">
                              <KeyRound
                                className="w-4 h-4 text-[#85858b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                strokeWidth={1.5}
                              />
                              <input
                                type={showPassword ? "text" : "password"}
                                required
                                minLength={6}
                                autoComplete="new-password"
                                value={signupPassword}
                                onChange={(e) => setSignupPassword(e.target.value)}
                                placeholder="Minimum 6 characters"
                                className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-xl !pl-10 !pr-10 py-2.5 text-[13px] text-[#ededed] placeholder-[#85858b] outline-none transition-colors"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword((p) => !p)}
                                aria-label={showPassword ? "Hide password" : "Show password"}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#85858b] hover:text-[#ededed] transition-colors p-0.5"
                              >
                                {showPassword ? (
                                  <EyeOff className="w-4 h-4" strokeWidth={1.5} />
                                ) : (
                                  <Eye className="w-4 h-4" strokeWidth={1.5} />
                                )}
                              </button>
                            </div>
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={loading}
                          className="w-full h-10 rounded-xl bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium text-[13px] transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer mt-1"
                        >
                          <span>{loading ? "Sending code..." : "Continue"}</span>
                          {!loading && <ArrowRight className="w-4 h-4" strokeWidth={1.5} />}
                        </button>
                        <p className="text-[11px] text-[#85858b] text-center">
                          We&apos;ll email you a 6-digit OTP to verify your account.
                        </p>
                      </motion.form>
                    ) : (
                      /* Step 2: Mechanical Key & Padlock 6-digit Email OTP Verification */
                      <motion.div
                        key="signup-verify-form"
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -16 }}
                        transition={{ duration: 0.2 }}
                        className="w-full"
                      >
                        <OtpKey
                          email={signupEmail.trim().toLowerCase()}
                          accent="#4f8df5"
                          theme="dark"
                          resendCooldown={resendCooldown}
                          onVerify={async (code) => {
                            setError(null);
                            setNotice(null);
                            const cleanEmail = signupEmail.trim().toLowerCase();
                            const verifyRes = await fetch("/api/auth/verify-otp", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                email: cleanEmail,
                                otp: code,
                                token: otpToken,
                              }),
                            });
                            const verifyData = await verifyRes.json();
                            if (!verifyRes.ok || !verifyData.success) {
                              return {
                                ok: false,
                                error: verifyData.error || "Wrong code · check your email",
                              };
                            }
                            setOtpVerifiedAnim(true);
                            return { ok: true };
                          }}
                          onVerified={async () => {
                            const cleanName = fullName.trim();
                            const cleanEmail = signupEmail.trim().toLowerCase();
                            const cleanUsername = username.trim().toLowerCase().replace(/^@/, "");
                            setLoading(true);
                            try {
                              if (googleOnboardingUser) {
                                const activeUser = googleOnboardingUser.user;
                                await setDoc(doc(firestore, "usernames", cleanUsername), {
                                  uid: activeUser.uid,
                                  email: cleanEmail,
                                  createdAt: Timestamp.now(),
                                }).catch(() => {});

                                const profileInfo = await syncUserProfile(activeUser, {
                                  name: cleanName,
                                  username: cleanUsername,
                                  emailVerified: true,
                                  onboardingDone: true,
                                });

                                setGoogleOnboardingUser(null);
                                triggerCompletionTakeover({
                                  ...profileInfo,
                                  name: cleanName,
                                  username: cleanUsername,
                                  email: cleanEmail,
                                  isLogin: false,
                                });
                              } else {
                                const cred = await createUserWithEmailAndPassword(
                                  auth,
                                  cleanEmail,
                                  signupPassword
                                );
                                await updateProfile(cred.user, { displayName: cleanName });
                                await setDoc(doc(firestore, "usernames", cleanUsername), {
                                  uid: cred.user.uid,
                                  email: cleanEmail,
                                  createdAt: Timestamp.now(),
                                }).catch(() => {});

                                const profileInfo = await syncUserProfile(cred.user, {
                                  name: cleanName,
                                  username: cleanUsername,
                                  emailVerified: true,
                                  onboardingDone: true,
                                });

                                triggerCompletionTakeover({
                                  ...profileInfo,
                                  name: cleanName,
                                  username: cleanUsername,
                                  email: cleanEmail,
                                  isLogin: false,
                                });
                              }
                            } catch (err: any) {
                              setOtpVerifiedAnim(false);
                              if (err?.code === "auth/email-already-in-use") {
                                setError(
                                  "An account with this email already exists. Switch to Log in."
                                );
                              } else {
                                setError(
                                  err.message || "Could not verify and create account."
                                );
                              }
                            } finally {
                              setLoading(false);
                            }
                          }}
                          onBack={() => {
                            setSignupStep("details");
                            setError(null);
                            setNotice(null);
                          }}
                          onResend={async () => {
                            setError(null);
                            setNotice(null);
                            try {
                              await sendOtpCode(
                                signupEmail.trim().toLowerCase(),
                                fullName.trim()
                              );
                              setNotice("A new 6-digit OTP has been sent.");
                            } catch (err: any) {
                              setError(err.message || "Failed to resend code.");
                            }
                          }}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Divider & Continue with Google (shown on Login & Signup Step 1) */}
                  {!forgotMode && !googleOnboardingUser && (!isSignup || signupStep === "details") && (
                    <>
                      <div className="flex items-center gap-3 my-4">
                        <div className="flex-1 h-px bg-white/[0.08]" />
                        <span className="text-[11px] text-[#85858b]">or</span>
                        <div className="flex-1 h-px bg-white/[0.08]" />
                      </div>

                      <button
                        type="button"
                        onClick={handleGoogleLogin}
                        disabled={loading}
                        className="w-full h-10 px-4 rounded-xl font-medium text-[13px] text-[#141415] bg-[#ededed] hover:bg-white transition-colors flex items-center justify-center gap-2.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <img
                          src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                          className="w-4 h-4"
                          alt="Google"
                        />
                        <span>Continue with Google</span>
                      </button>
                    </>
                  )}

                  <div className="mt-5 pt-4 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#85858b]">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                      <span>Secured by Firebase Auth</span>
                    </span>
                    <span>© {new Date().getFullYear()} HarshEdits</span>
                  </div>
                </motion.div>
              )}
        </motion.div>
      </div>
    </div>
  );
}
