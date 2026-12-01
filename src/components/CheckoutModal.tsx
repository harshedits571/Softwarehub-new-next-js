"use client";

import React, { useState, useEffect } from "react";
import { doc, collection, getDoc, updateDoc, setDoc, addDoc, Timestamp } from "firebase/firestore";
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  updateProfile,
  linkWithCredential,
  EmailAuthProvider,
  updatePassword
} from "firebase/auth";
import { auth, firestore } from "../utils/firebase";
import { useAuth } from "../context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Check,
  Copy,
  Download,
  Rocket,
  LayoutDashboard,
  Layers,
  ShieldCheck,
  KeyRound,
  ChevronDown,
  ArrowRight,
  Lock,
} from "lucide-react";

const COUNTRY_CODES = [
  { code: "+1", name: "US/CA" }, { code: "+7", name: "RU" }, { code: "+20", name: "EG" },
  { code: "+27", name: "ZA" }, { code: "+30", name: "GR" }, { code: "+31", name: "NL" },
  { code: "+32", name: "BE" }, { code: "+33", name: "FR" }, { code: "+34", name: "ES" },
  { code: "+36", name: "HU" }, { code: "+39", name: "IT" }, { code: "+40", name: "RO" },
  { code: "+41", name: "CH" }, { code: "+43", name: "AT" }, { code: "+44", name: "UK" },
  { code: "+45", name: "DK" }, { code: "+46", name: "SE" }, { code: "+47", name: "NO" },
  { code: "+48", name: "PL" }, { code: "+49", name: "DE" }, { code: "+51", name: "PE" },
  { code: "+52", name: "MX" }, { code: "+54", name: "AR" }, { code: "+55", name: "BR" },
  { code: "+56", name: "CL" }, { code: "+57", name: "CO" }, { code: "+58", name: "VE" },
  { code: "+60", name: "MY" }, { code: "+61", name: "AU" }, { code: "+62", name: "ID" },
  { code: "+63", name: "PH" }, { code: "+64", name: "NZ" }, { code: "+65", name: "SG" },
  { code: "+66", name: "TH" }, { code: "+81", name: "JP" }, { code: "+82", name: "KR" },
  { code: "+84", name: "VN" }, { code: "+86", name: "CN" }, { code: "+90", name: "TR" },
  { code: "+91", name: "IN" }, { code: "+92", name: "PK" }, { code: "+94", name: "LK" },
  { code: "+234", name: "NG" }, { code: "+254", name: "KE" }, { code: "+351", name: "PT" },
  { code: "+353", name: "IE" }, { code: "+358", name: "FI" }, { code: "+420", name: "CZ" },
  { code: "+852", name: "HK" }, { code: "+880", name: "BD" }, { code: "+886", name: "TW" },
  { code: "+966", name: "SA" }, { code: "+971", name: "AE" }, { code: "+977", name: "NP" }
].sort((a, b) => a.name.localeCompare(b.name));

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemId: string | null;
  itemTitle: string | null;
  amount: number;
  currency: "INR" | "USD";
  rzpKey: string;
  onSuccess: (paymentId: string) => void;
  onAlert: (msg: string, title: string, type: "error" | "success" | "info") => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  itemId,
  itemTitle,
  amount,
  currency,
  rzpKey,
  onSuccess,
  onAlert,
}) => {
  const { currentUser } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [phone, setPhone] = useState("");
  const [countryCode, setCountryCode] = useState("+91");

  const [vendorId, setVendorId] = useState<string | null>(null);
  const [creatorRzpAccount, setCreatorRzpAccount] = useState<string | null>(null);
  const [desktopDownloadUrl, setDesktopDownloadUrl] = useState("/downloads/PersonalCloud-Pro-Setup.exe");
  const [copiedPaymentId, setCopiedPaymentId] = useState(false);
  const [successData, setSuccessData] = useState<{
    type: "personal_cloud" | "website_pro" | "software_download";
    title: string;
    email: string;
    paymentId: string;
    licenseKey?: string;
    password?: string;
    plan?: string;
    maxMachines?: number;
    downloadUrl?: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  useEffect(() => {
    fetch("/api/config/software_updates")
      .then((r) => r.json())
      .then((data) => {
        if (data && data.success && data.downloadUrl) {
          setDesktopDownloadUrl(data.downloadUrl);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (currentUser) {
      if (!name) setName(currentUser.displayName || "");
      if (!email) setEmail(currentUser.email || "");
    }
  }, [currentUser, isOpen]);

  useEffect(() => {
    if (itemId && isOpen) {
      const getVendorDetails = async () => {
        try {
          const prodSnap = await getDoc(doc(firestore, "products", itemId));
          if (prodSnap.exists()) {
            const pData = prodSnap.data();
            const vId = pData.vendorId || pData.ownerUid;
            if (vId) {
              setVendorId(vId);
              const userSnap = await getDoc(doc(firestore, "users", vId));
              if (userSnap.exists()) {
                const uData = userSnap.data();
                const rzpAcc = uData.creatorDetails?.paymentDetails?.razorpayAccountId;
                if (rzpAcc) {
                  setCreatorRzpAccount(rzpAcc);
                }
              }
            }
          }
        } catch (err) {
          console.error("Failed to load vendor payment details:", err);
        }
      };
      getVendorDetails();
    } else {
      setVendorId(null);
      setCreatorRzpAccount(null);
    }
  }, [itemId, isOpen]);

  // Strict Personal Cloud product determination (ONLY triggers for Personal Cloud items)
  const isPersonalCloud =
    Boolean(itemId && String(itemId).toLowerCase().startsWith("personal-cloud")) ||
    Boolean(itemId && String(itemId).toLowerCase().includes("personal_cloud")) ||
    Boolean(itemTitle && String(itemTitle).toLowerCase().includes("personal cloud"));

  const isProMembership = !isPersonalCloud && (!itemId || itemId === "PRO_BUNDLE" || String(itemTitle).toLowerCase().includes("pro membership"));

  const displayPrice = currency === "USD" ? `$${amount.toFixed(2)}` : `₹${amount}`;

  const handleSubmit = async (e: React.FormEvent) => {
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

    // Only Personal Cloud requires PC App Password and Phone number
    if (isPersonalCloud) {
      if (!password || password.length < 6) {
        onAlert("Please create an App Password with at least 6 characters. You will need this to sign into the Windows PC application.", "Password Required", "error");
        return;
      }

      if (!phone.trim()) {
        onAlert("Please enter your phone number.", "Phone Required", "error");
        return;
      }
    }

    let authenticatedUser = currentUser;
    setAuthLoading(true);

    // 1. Account Creation or Password Binding
    try {
      if (!authenticatedUser) {
        if (isPersonalCloud && password) {
          // Create new account with email & password for Personal Cloud login
          try {
            const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
            authenticatedUser = cred.user;
            if (name.trim()) {
              await updateProfile(authenticatedUser, { displayName: name.trim() });
            }
            await setDoc(doc(firestore, "users", authenticatedUser.uid), {
              name: name.trim(),
              email: cleanEmail,
              phone: countryCode + phone.trim(),
              appPassword: password,
              status: "active",
              role: "customer",
              createdAt: Timestamp.now(),
              joinedAt: new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
            }, { merge: true });
          } catch (signupErr: any) {
            if (signupErr.code === "auth/email-already-in-use") {
              try {
                const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
                authenticatedUser = cred.user;
              } catch (signInErr: any) {
                setAuthLoading(false);
                onAlert("An account with this email already exists. Please verify your password or sign in first.", "Account Exists", "error");
                return;
              }
            } else {
              setAuthLoading(false);
              onAlert(signupErr.message || "Failed to create account.", "Sign Up Error", "error");
              return;
            }
          }
        } else {
          // Unlogged-in user attempting Website Pro or software purchase
          setAuthLoading(false);
          onAlert("Please log in or create an account first so your Lifetime Pro access is permanently tied to your profile.", "Sign In Required", "info");
          window.location.href = "/auth";
          return;
        }
      } else {
        // User is already logged in
        if (isPersonalCloud && password) {
          try {
            if (authenticatedUser.email) {
              try {
                await linkWithCredential(authenticatedUser, EmailAuthProvider.credential(authenticatedUser.email, password));
              } catch (linkErr: any) {
                if (linkErr.code === "auth/provider-already-linked" || linkErr.code === "auth/credential-already-in-use") {
                  await updatePassword(authenticatedUser, password);
                }
              }
            }
          } catch (pwErr) {
            console.warn("Could not link Firebase auth password, stored in Firestore profile instead:", pwErr);
          }

          await setDoc(doc(firestore, "users", authenticatedUser.uid), {
            name: name.trim() || authenticatedUser.displayName || "Customer",
            email: cleanEmail,
            phone: countryCode + phone.trim(),
            appPassword: password,
            updatedAt: Timestamp.now(),
          }, { merge: true });
        } else {
          // Standard Website Pro / Software purchase profile update
          await setDoc(doc(firestore, "users", authenticatedUser.uid), {
            name: name.trim() || authenticatedUser.displayName || "Customer",
            email: cleanEmail,
            updatedAt: Timestamp.now(),
          }, { merge: true });
        }
      }
    } catch (authErr: any) {
      setAuthLoading(false);
      onAlert(authErr.message || "Authentication failed. Please check your credentials.", "Auth Error", "error");
      return;
    }
    setAuthLoading(false);

    // Ensure Razorpay script is loaded
    if (!(window as any).Razorpay) {
      await new Promise<void>((resolve) => {
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => resolve();
        document.body.appendChild(script);
      });
    }
    const Razorpay = (window as any).Razorpay;
    if (!Razorpay) {
      onAlert("Razorpay SDK failed to load. Please refresh and try again.", "Error", "error");
      return;
    }

    const description = itemId ? `Access to: ${itemTitle}` : (isPersonalCloud ? "Personal Cloud Lifetime License" : "Lifetime Website Pro Access Bundle");

    const planType = isPersonalCloud
      ? String(itemId || itemTitle).toLowerCase().includes("family")
        ? "family"
        : String(itemId || itemTitle).toLowerCase().includes("starter")
        ? "starter"
        : "pro"
      : "pro";

    const userEmail = cleanEmail;
    const customerPhone = countryCode + phone.trim();
    const cleanLeadId = userEmail.replace(/[^a-zA-Z0-9]/g, "_") || `lead_${Date.now()}`;
    const leadRef = doc(firestore, "leads", cleanLeadId);

    // Automatically record Lead ONLY for Personal Cloud purchases
    if (isPersonalCloud) {
      try {
        await setDoc(
          leadRef,
          {
            id: cleanLeadId,
            name: name || authenticatedUser?.displayName || "Customer",
            email: userEmail,
            phone: customerPhone,
            plan: planType,
            leadStatus: "Interested",
            paymentStatus: "Pending",
            amountPaid: 0,
            registrationDate: Timestamp.now(),
            source: "Personal Cloud Checkout",
            activityHistory: [
              {
                action: "Clicked Proceed to Pay (Checkout Initiated)",
                status: "Interested",
                plan: planType,
                amount: amount,
                timestamp: new Date().toISOString(),
              },
            ],
          },
          { merge: true }
        );
      } catch (leadInitErr) {
        console.warn("Could not save initial Interested lead state:", leadInitErr);
      }
    }

    try {
      // Create order server-side
      const orderRes = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amount,
          currency: currency,
          productId: itemId || "PRO_BUNDLE",
          productTitle: itemTitle || (isPersonalCloud ? "Personal Cloud Pro" : "Pro Membership"),
          customerEmail: userEmail,
          customerName: name || authenticatedUser?.displayName || "",
          creatorLinkedAccountId: creatorRzpAccount || null,
          platformCommissionPercent: 10,
        }),
      });

      const orderData = await orderRes.json();

      if (!orderData.success || !orderData.id) {
        throw new Error(orderData.error || "Failed to create Razorpay order");
      }

      const options: any = {
        key: rzpKey,
        amount: orderData.amount,
        currency: orderData.currency,
        order_id: orderData.id,
        name: "SoftwareHubs",
        description: description,
        image: "/assets/logo.png",
        handler: async function (response: any) {
          if (response.razorpay_payment_id) {
            try {
              // Verify payment signature & update permissions securely on backend
              const verifyRes = await fetch("/api/verify-payment", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  userId: authenticatedUser?.uid || null,
                  userEmail: userEmail,
                  isProMembership: isProMembership,
                  productId: itemId || (isProMembership ? "PRO_BUNDLE" : "software_item"),
                  productTitle: itemTitle || (isProMembership ? "Pro Membership" : "Software Access"),
                  amount: amount,
                  currency: currency,
                  customerName: name || authenticatedUser?.displayName || "Customer",
                  vendorId: vendorId || "platform",
                  creatorLinkedAccountId: creatorRzpAccount || "",
                }),
              });

              let verifyData: any = null;
              try {
                verifyData = await verifyRes.json();
              } catch (parseErr) {
                console.error("Payment verification response parse error:", parseErr);
              }

              if (!verifyRes.ok || !verifyData?.success) {
                throw new Error(verifyData?.error || `Payment verification failed (Server HTTP ${verifyRes.status}). Please contact support.`);
              }

              const paymentId = response.razorpay_payment_id;
              const orderId = response.razorpay_order_id;

              // === CASE 1: PERSONAL CLOUD PURCHASE (Generates license key & Personal Cloud docs) ===
              if (isPersonalCloud) {
                const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
                const p = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
                const generatedKey = `PCLOUD-${p()}-${p()}-${p()}-${p()}`;
                const maxMac = planType === "family" ? 5 : planType === "pro" ? 3 : 1;

                // Write to licenses collection
                try {
                  const licRef = doc(firestore, "licenses", generatedKey);
                  await setDoc(licRef, {
                    id: generatedKey,
                    key: generatedKey,
                    licenseKey: generatedKey,
                    customerEmail: userEmail,
                    customerName: name || authenticatedUser?.displayName || "Customer",
                    userId: authenticatedUser?.uid || null,
                    plan: planType,
                    maxMachines: maxMac,
                    activatedMachines: 0,
                    amount: amount,
                    currency: currency,
                    paymentId: paymentId,
                    orderId: orderId || null,
                    status: "active",
                    issueDate: Timestamp.now(),
                    createdAt: Timestamp.now(),
                    expiryDate: "Lifetime",
                    devices: [],
                  });

                  if (authenticatedUser) {
                    await setDoc(doc(firestore, "users", authenticatedUser.uid), {
                      personalCloud: {
                        plan: planType,
                        licenseKey: generatedKey,
                        maxMachines: maxMac,
                        appPassword: password, // Store password so desktop app activates 100% reliably
                        activatedAt: Timestamp.now(),
                      },
                      [`licenses.${generatedKey}`]: {
                        licenseKey: generatedKey,
                        plan: planType,
                        createdAt: Date.now(),
                      },
                    }, { merge: true });
                  }
                } catch (licErr) {
                  console.warn("Personal cloud license logging note:", licErr);
                }

                // Update lead status to Verified
                try {
                  const leadSnap = await getDoc(leadRef);
                  const existingHistory = leadSnap.exists() && Array.isArray(leadSnap.data()?.activityHistory)
                    ? leadSnap.data().activityHistory
                    : [];

                  await setDoc(
                    leadRef,
                    {
                      leadStatus: "Verified",
                      paymentStatus: "Paid",
                      status: "Paid",
                      purchaseDate: Timestamp.now(),
                      amountPaid: amount,
                      amount: amount,
                      paymentId: paymentId,
                      orderId: orderId || null,
                      licenseKey: generatedKey,
                      userId: authenticatedUser?.uid || null,
                      activityHistory: [
                        ...existingHistory,
                        {
                          action: "Payment Verified & License Key Issued",
                          status: "Paid",
                          leadStatus: "Verified",
                          paymentId: paymentId,
                          orderId: orderId || null,
                          amount: amount,
                          licenseKey: generatedKey,
                          timestamp: new Date().toISOString(),
                        },
                      ],
                    },
                    { merge: true }
                  );
                } catch (leadUpdateErr) {
                  console.warn("Could not update lead status to Verified:", leadUpdateErr);
                }

                // Write payment record to Personal Cloud payments collection
                try {
                  const invNum = `INV-${paymentId.slice(-8).toUpperCase()}`;
                  await setDoc(doc(firestore, "payments", paymentId), {
                    id: paymentId,
                    paymentId: paymentId,
                    orderId: orderId || null,
                    customerName: name || authenticatedUser?.displayName || "Customer",
                    customerEmail: userEmail,
                    customerPhone: customerPhone,
                    userId: authenticatedUser?.uid || null,
                    planId: planType,
                    planName: `Personal Cloud ${planType.toUpperCase()}`,
                    amount: amount,
                    currency: currency,
                    gateway: "razorpay",
                    gatewayStatus: "captured",
                    transactionDate: Timestamp.now(),
                    invoiceNumber: invNum,
                    refundStatus: "none",
                    licenseKey: generatedKey,
                  });
                } catch (payDocErr) {
                  console.warn("Could not write payment to payments collection:", payDocErr);
                }

                setSuccessData({
                  type: "personal_cloud",
                  title: `Personal Cloud ${planType.toUpperCase()} Activated`,
                  email: userEmail,
                  paymentId: paymentId,
                  licenseKey: generatedKey,
                  password: password,
                  plan: planType,
                  maxMachines: maxMac,
                  downloadUrl: desktopDownloadUrl || "/downloads/PersonalCloud-Pro-Setup.exe",
                });
                onSuccess(paymentId);
                return;
              }

              // === CASE 2: WEBSITE PRO MEMBERSHIP OR SOFTWARE/PLUGIN PURCHASE ===
              if (authenticatedUser) {
                try {
                  const userDocRef = doc(firestore, "users", authenticatedUser.uid);
                  const userProfileSnap = await getDoc(userDocRef);
                  const userProfileData = userProfileSnap.exists() ? userProfileSnap.data() : {};
                  
                  const updatedPurchased = { ...(userProfileData?.purchased || {}) };
                  if (itemId) {
                    updatedPurchased[itemId] = true;
                  } else {
                    updatedPurchased["PRO_BUNDLE"] = true; // Pro Membership Token
                  }

                  await updateDoc(userDocRef, {
                    paymentId: paymentId,
                    paidAt: Timestamp.now(),
                    purchased: updatedPurchased,
                  });
                } catch (userUpErr) {
                  console.warn("Client user permission update note:", userUpErr);
                }
              }

              // Log transaction for platform & creator payouts
              try {
                const platformFee = amount * 0.1;
                const creatorShare = amount * 0.9;
                await addDoc(collection(firestore, "transactions"), {
                  uid: authenticatedUser?.uid || null,
                  email: userEmail,
                  userName: name || authenticatedUser?.displayName || "Customer",
                  amount: amount,
                  currency: currency,
                  itemId: isProMembership ? "PRO_BUNDLE" : (itemId || "software_item"),
                  productId: isProMembership ? "PRO_BUNDLE" : (itemId || "software_item"),
                  itemTitle: itemTitle || (isProMembership ? "Lifetime Pro Access" : "Software Access"),
                  paymentId: paymentId,
                  orderId: orderId || null,
                  type: isProMembership ? "pro_membership" : "individual",
                  vendorId: vendorId || "platform",
                  payoutAccountId: creatorRzpAccount || "",
                  platformCommission: isProMembership ? 0 : platformFee,
                  creatorPayout: isProMembership ? 0 : creatorShare,
                  gateway: "razorpay",
                  status: "captured",
                  timestamp: Timestamp.now(),
                });
              } catch (txErr) {
                console.warn("Transaction log note:", txErr);
              }

              // Log audit entry
              try {
                await addDoc(collection(firestore, "auditLogs"), {
                  type: "Payment",
                  user: userEmail || "Anonymous",
                  detail: `Paid ${currency} ${amount} for ${itemTitle || "Lifetime Pro Access"}.`,
                  timestamp: Timestamp.now(),
                });
              } catch (auditErr) {}

              setSuccessData({
                type: isProMembership ? "website_pro" : "software_download",
                title: isProMembership ? "Website Lifetime Pro Access Unlocked" : (itemTitle || "Software Access Unlocked"),
                email: userEmail,
                paymentId: paymentId,
                downloadUrl: "/",
              });
              onSuccess(paymentId);
            } catch (err: any) {
              console.error("Payment verification or completion error:", err);
              const errMsg = err?.message || "Payment was received, but there was an issue completing the verification.";
              onAlert(errMsg, "Verification Error", "error");
            }
          }
        },
        prefill: {
          name: name || authenticatedUser?.displayName || "",
          email: userEmail,
          contact: customerPhone,
        },
        theme: {
          color: "#4f46e5",
        },
      };

      const rzp = new Razorpay(options);
      rzp.on("payment.failed", function (response: any) {
        onAlert("Payment Failed: " + response.error.description, "Transaction Error", "error");
      });
      rzp.open();
    } catch (err: any) {
      console.error("Checkout initiation failed:", err);
      onAlert(err.message || "Failed to initialize checkout.", "Error", "error");
    }
  };

  if (successData) {
    return (
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[30000] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="bg-[#19191b] border border-white/[0.1] w-full max-w-xl rounded-2xl p-6 sm:p-8 relative shadow-[0_24px_64px_rgba(0,0,0,0.65)] text-center overflow-hidden max-h-[92vh] overflow-y-auto custom-scrollbar"
          >
            <button
              type="button"
              onClick={() => {
                setSuccessData(null);
                onClose();
              }}
              aria-label="Close modal"
              className="absolute top-5 right-5 text-[#85858b] hover:text-[#ededed] transition-colors w-8 h-8 rounded-lg bg-[#232325] hover:bg-white/[0.1] flex items-center justify-center"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>

            {/* Success Check Badge */}
            <div className="w-14 h-14 rounded-2xl bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/25 flex items-center justify-center mx-auto mb-4">
              <Check className="w-6 h-6" strokeWidth={1.5} />
            </div>

            <span className="text-[11px] font-medium uppercase tracking-wider bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/25 px-3 py-1 rounded-md mb-3 inline-block">
              Payment successful • Access activated
            </span>

            <h2 className="text-xl sm:text-2xl font-medium tracking-[-0.015em] text-[#ededed] mb-1.5">
              {successData.title}
            </h2>

            <div className="flex items-center justify-center gap-2 mb-5">
              <span className="text-xs text-[#85858b]">Payment ID:</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(successData.paymentId);
                  setCopiedPaymentId(true);
                  setTimeout(() => setCopiedPaymentId(false), 2000);
                }}
                className="text-xs font-mono text-[#a1a1a6] bg-[#141415] border border-white/[0.08] px-2.5 py-0.5 rounded-md hover:border-white/[0.18] transition-colors flex items-center gap-1.5"
              >
                <span>{successData.paymentId}</span>
                {copiedPaymentId ? (
                  <Check className="w-3 h-3 text-[#4cc38a]" strokeWidth={1.5} />
                ) : (
                  <Copy className="w-3 h-3 text-[#85858b]" strokeWidth={1.5} />
                )}
              </button>
            </div>

            {/* Details Card */}
            {successData.type === "personal_cloud" ? (
              <div className="space-y-4 mb-5">
                <p className="text-xs text-[#a1a1a6] leading-relaxed max-w-md mx-auto">
                  Your Personal Cloud account is active. Sign into the Windows PC software with your email and password below.
                </p>

                <div className="bg-[#141415] border border-white/[0.08] rounded-xl p-4 text-left space-y-2.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-[#85858b]">Login email</span>
                    <span className="text-[#ededed] font-medium">{successData.email}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-[#85858b]">Desktop app password</span>
                    <span className="text-[#4cc38a] font-medium">Your created password</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-[#85858b]">Plan tier</span>
                    <span className="text-[#4cc38a] font-medium uppercase">{successData.plan} (Lifetime)</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-[#85858b]">PC license limit</span>
                    <span className="text-[#4f8df5] font-medium tabular-nums">
                      {successData.maxMachines} Windows PC{successData.maxMachines && successData.maxMachines > 1 ? "s" : ""}
                    </span>
                  </div>

                  {successData.licenseKey && (
                    <div className="pt-3 border-t border-white/[0.06]">
                      <div className="text-[11px] text-[#85858b] font-medium mb-1.5 flex justify-between items-center">
                        <span>Lifetime license key</span>
                        <span className="text-[#4cc38a]">Keep this safe</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 bg-[#19191b] border border-white/[0.08] rounded-lg px-3 py-2">
                        <span className="font-mono text-xs sm:text-sm font-medium text-[#ededed] tracking-wider select-all truncate">
                          {successData.licenseKey}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (successData.licenseKey) {
                              navigator.clipboard.writeText(successData.licenseKey);
                              setCopiedKey(true);
                              setTimeout(() => setCopiedKey(false), 2500);
                            }
                          }}
                          className="bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-[#ededed] px-2.5 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 shrink-0"
                        >
                          {copiedKey ? (
                            <Check className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
                          )}
                          <span>{copiedKey ? "Copied" : "Copy"}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="space-y-2.5">
                  <a
                    href={successData.downloadUrl || desktopDownloadUrl || "/downloads/PersonalCloud-Pro-Setup.exe"}
                    download="PersonalCloud-Pro-Setup.exe"
                    className="w-full h-10 bg-[#ededed] hover:bg-white text-[#141415] font-medium text-[13px] rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" strokeWidth={1.5} />
                    <span>Download desktop installer (.exe)</span>
                  </a>

                  <div className="grid grid-cols-2 gap-2.5">
                    <a
                      href="/cloud"
                      className="h-9 bg-[#4f8df5] hover:bg-[#3d7ce4] text-white font-medium text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Rocket className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>Open Cloud Gateway</span>
                    </a>

                    <a
                      href="/dashboard"
                      className="h-9 bg-[#232325] hover:bg-white/[0.08] text-[#ededed] font-medium text-xs rounded-lg transition-colors border border-white/[0.08] flex items-center justify-center gap-1.5"
                    >
                      <LayoutDashboard className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
                      <span>My Dashboard</span>
                    </a>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4 mb-5">
                <p className="text-xs text-[#a1a1a6] leading-relaxed max-w-md mx-auto">
                  {successData.type === "website_pro"
                    ? "You now have unlimited Lifetime Pro access to download all software, plugins, and editing packs on SoftwareHubs."
                    : "Your purchase is confirmed. You can now access and download this item immediately from your library."}
                </p>

                <div className="bg-[#141415] border border-white/[0.08] rounded-xl p-4 text-left space-y-2.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-[#85858b]">Account email</span>
                    <span className="text-[#ededed] font-medium">{successData.email}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-[#85858b]">Access level</span>
                    <span className="text-[#4cc38a] font-medium">
                      {successData.type === "website_pro" ? "Lifetime Website Pro" : "Single asset license"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-[#85858b]">Download permissions</span>
                    <span className="text-[#4f8df5] font-medium">Unlimited instant downloads</span>
                  </div>
                </div>

                {/* Action Buttons for Website Pro */}
                <div className="space-y-2.5">
                  <a
                    href="/"
                    className="w-full h-10 bg-[#ededed] hover:bg-white text-[#141415] font-medium text-[13px] rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <Layers className="w-4 h-4" strokeWidth={1.5} />
                    <span>Explore software library</span>
                  </a>

                  <a
                    href="/dashboard"
                    className="w-full h-9 bg-[#232325] hover:bg-white/[0.08] text-[#ededed] font-medium text-xs rounded-lg transition-colors border border-white/[0.08] flex items-center justify-center gap-1.5"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
                    <span>Go to My Dashboard</span>
                  </a>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setSuccessData(null);
                onClose();
              }}
              className="w-full h-9 bg-transparent hover:bg-white/[0.04] text-[#85858b] hover:text-[#ededed] text-xs font-medium rounded-lg transition-colors"
            >
              Done &amp; close
            </button>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        className="fixed inset-0 z-[30000] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.98, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: 8 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-4xl overflow-hidden rounded-2xl border border-white/[0.1] shadow-[0_24px_64px_rgba(0,0,0,0.65)] relative bg-[#19191b] flex flex-col md:flex-row max-h-[92vh]"
        >
          {/* Left Side: Product Summary */}
          <div className="md:w-[44%] bg-[#141415] p-6 sm:p-8 border-b md:border-b-0 md:border-r border-white/[0.06] flex flex-col justify-between relative">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="md:hidden absolute top-5 right-5 w-8 h-8 rounded-lg bg-[#232325] text-[#85858b] hover:text-[#ededed] transition-colors flex items-center justify-center"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>

            <div>
              <div className="w-10 h-10 rounded-xl bg-[#4f8df5]/10 text-[#4f8df5] border border-[#4f8df5]/25 flex items-center justify-center mb-6">
                <ShieldCheck className="w-5 h-5" strokeWidth={1.5} />
              </div>

              <p className="text-[11px] text-[#4f8df5] font-medium uppercase tracking-wider mb-1.5">
                Order &amp; account setup
              </p>
              <h2 className="text-xl sm:text-2xl font-medium tracking-[-0.015em] text-[#ededed] leading-tight mb-3">
                {itemTitle || (isPersonalCloud ? "Personal Cloud Pro" : "Pro Membership")}
              </h2>
              <p className="text-[#a1a1a6] text-[13px] leading-relaxed mb-6">
                {isPersonalCloud
                  ? "Fill in your details and create your Personal Cloud App Password. You will use your email and this password to sign into the Windows PC software."
                  : "Unlock unlimited instant lifetime access to download all software, plugins, templates, and video editing packs on SoftwareHubs."}
              </p>

              <div className="space-y-2.5 text-xs text-[#a1a1a6]">
                {isPersonalCloud ? (
                  <>
                    <div className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
                      <span>Lifetime license with zero monthly fees</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
                      <span>Automatic 1-click cloud gateway on softwarehubs.in</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
                      <span>Instant PC login with email &amp; password</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
                      <span>Unlimited instant software &amp; asset downloads</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
                      <span>Commercial &amp; personal usage licenses included</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
                      <span>Lifetime free updates &amp; zero monthly fees</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-white/[0.06]">
              <div className="flex justify-between items-end">
                <div>
                  <p className="text-[11px] text-[#85858b] font-medium mb-1">Total due</p>
                  <div className="text-3xl font-medium text-[#ededed] tabular-nums">{displayPrice}</div>
                </div>
                <span className="inline-flex items-center gap-1 text-[#4cc38a] text-xs font-medium bg-[#4cc38a]/10 px-2.5 py-1 rounded-md border border-[#4cc38a]/25">
                  <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Lifetime
                </span>
              </div>
            </div>
          </div>

          {/* Right Side: Profile Creation & Checkout Form */}
          <div className="md:w-[56%] p-6 sm:p-8 relative bg-[#19191b] overflow-y-auto custom-scrollbar">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="hidden md:flex absolute top-6 right-6 w-8 h-8 rounded-lg bg-[#232325] hover:bg-white/[0.1] text-[#85858b] hover:text-[#ededed] transition-colors items-center justify-center"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>

            <div className="mb-5 pr-8">
              <h3 className="text-lg font-medium text-[#ededed] mb-1">
                {isPersonalCloud ? "Personal Cloud profile setup" : "Account & checkout details"}
              </h3>
              <p className="text-xs text-[#a1a1a6]">
                {isPersonalCloud
                  ? currentUser
                    ? "Verify your info and create your PC desktop password below."
                    : "Enter your details to create your account and desktop login credentials."
                  : "Confirm your details below to unlock instant lifetime access."}
              </p>
            </div>

            {currentUser && (
              <div className="bg-[#4cc38a]/10 border border-[#4cc38a]/25 rounded-lg p-3 mb-5 flex items-center justify-between gap-2 text-xs">
                <span className="text-[#ededed] truncate">
                  Connected account: <span className="font-medium">{currentUser.email}</span>
                </span>
                <span className="text-[11px] bg-[#4cc38a]/15 text-[#4cc38a] font-medium px-2 py-0.5 rounded shrink-0">
                  Verified
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">Full name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg px-3.5 py-2.5 text-[#ededed] placeholder-[#85858b] outline-none text-[13px] transition-colors"
                  placeholder="e.g. Harsh Kumar"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">Registered email address *</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg px-3.5 py-2.5 text-[#ededed] placeholder-[#85858b] outline-none text-[13px] transition-colors"
                  placeholder="yourname@gmail.com"
                />
                <span className="text-[11px] text-[#85858b] mt-1 block">
                  {isPersonalCloud
                    ? "This email will be your login ID in the Windows app."
                    : "Your purchase access & receipt will be linked to this account email."}
                </span>
              </div>

              {/* MANDATORY ONLY FOR PERSONAL CLOUD: Set PC App Password & Phone */}
              {isPersonalCloud && (
                <>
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
                      className="w-full !bg-[#19191b] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg px-3.5 py-2.5 text-[#ededed] placeholder-[#85858b] outline-none text-[13px] transition-colors"
                      placeholder="Set a password for your PC app (min. 6 chars)"
                    />
                    <span className="text-[11px] text-[#85858b] mt-1.5 block leading-relaxed">
                      You will use this password inside the Personal Cloud Pro Windows app to unlock your server.
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">
                      Phone number (updates &amp; invoices) *
                    </label>
                    <div className="flex bg-[#141415] border border-white/[0.08] focus-within:border-[#4f8df5] rounded-lg transition-colors overflow-hidden">
                      <div className="flex items-center bg-[#232325]/60 border-r border-white/[0.08] relative">
                        <select
                          value={countryCode}
                          onChange={(e) => setCountryCode(e.target.value)}
                          className="bg-transparent text-[#a1a1a6] text-xs font-medium outline-none pl-3 pr-6 py-2.5 appearance-none cursor-pointer hover:text-[#ededed] transition-colors z-10 relative"
                        >
                          {COUNTRY_CODES.map((c) => (
                            <option key={c.name + c.code} value={c.code} className="bg-[#19191b] text-[#ededed]">
                              {c.code} {c.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-[#85858b] absolute right-2 pointer-events-none" strokeWidth={1.5} />
                      </div>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                        className="w-full bg-transparent px-3.5 py-2.5 text-[#ededed] placeholder-[#85858b] outline-none text-[13px]"
                        placeholder="98765 43210"
                      />
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full h-10 bg-[#ededed] hover:bg-white text-[#141415] font-medium text-[13px] rounded-lg transition-colors mt-4 flex justify-center items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {authLoading ? (
                  <span>Setting up account...</span>
                ) : (
                  <>
                    <span>Proceed to payment ({displayPrice})</span>
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-white/[0.06] text-center flex flex-wrap items-center justify-center gap-3 text-[#85858b] text-[11px]">
              <span>Visa • Mastercard • UPI / GPay</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 text-[#4cc38a]">
                <Lock className="w-3 h-3" strokeWidth={1.5} />
                SSL 256-bit secure
              </span>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
