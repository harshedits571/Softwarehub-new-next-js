"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { doc, getDoc, collection, addDoc, updateDoc, setDoc, Timestamp } from "firebase/firestore";
import { firestore } from "../../utils/firebase";
import { useAuth } from "../../context/AuthContext";
import { useCurrency } from "../../hooks/useCurrency";
import Link from "next/link";
import { motion } from "framer-motion";
import { AlertTriangle, Lock, ShieldCheck, ArrowLeft } from "lucide-react";

interface Version {
  id?: string;
  Name: string;
  Link: string;
  price?: number;
  priceUSD?: number;
  salePrice?: number;
  inrPrice?: number;
  inrSalePrice?: number;
}

function CheckoutPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const productId = searchParams.get("productId");
  const versionName = searchParams.get("versionName") || "Latest";

  const { currentUser, userProfile } = useAuth();
  const pricing = useCurrency();

  const [product, setProduct] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Checkout fields
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  // Vendor Payout Splits Info
  const [vendorId, setVendorId] = useState<string | null>(null);
  const [creatorRzpAccount, setCreatorRzpAccount] = useState<string | null>(null);

  // Load User details
  useEffect(() => {
    if (currentUser) {
      setCustomerName(currentUser.displayName || "");
      setCustomerEmail(currentUser.email || "");
    }
  }, [currentUser]);

  // Load product details
  useEffect(() => {
    const loadDetails = async () => {
      setLoading(true);
      try {
        if (productId && productId !== "pro") {
          const prodSnap = await getDoc(doc(firestore, "products", productId));
          if (prodSnap.exists()) {
            const pData = prodSnap.data();
            setProduct({ id: prodSnap.id, ...pData });

            // Extract vendor details for payouts splits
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
        }
      } catch (err) {
        console.error("Failed to load checkout details:", err);
      } finally {
        setLoading(false);
      }
    };
    loadDetails();
  }, [productId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#141415] flex flex-col items-center justify-center text-[#ededed]">
        <div className="w-7 h-7 border-2 border-white/[0.1] border-t-[#4f8df5] rounded-full animate-spin mb-3" />
        <p className="text-[12px] text-[#85858b]">Preparing checkout...</p>
      </div>
    );
  }

  // Calculate pricing amount
  const isProMembership = !productId || productId === "pro";
  const itemTitle = isProMembership ? "Lifetime Pro Access Bundle" : product?.Title || "Resource Package";

  let priceVal = isProMembership ? pricing.activePrice : (parseFloat(product?.price) || 0);
  let priceUSDVal = isProMembership ? pricing.activePrice : (parseFloat(product?.priceUSD) || 0);

  // If dynamic versions are available, check if price matches selected version
  if (!isProMembership && product?.Versions) {
    const versionsList = Object.values(product.Versions) as Version[];
    const matchedVer = versionsList.find((v) => v.Name === versionName);
    if (matchedVer) {
      priceVal = matchedVer.inrPrice || matchedVer.price || priceVal;
      priceUSDVal = matchedVer.priceUSD || matchedVer.price || priceUSDVal;
    }
  }

  const amount = pricing.currency === "INR" ? priceVal : priceUSDVal;
  const displayPrice = pricing.currency === "USD" ? `$${amount.toFixed(2)}` : `₹${amount}`;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentError(null);

    if (!currentUser) {
      setPaymentError("You must log in to proceed with checkout.");
      router.push("/auth");
      return;
    }

    const Razorpay = (window as any).Razorpay;
    if (!Razorpay) {
      setPaymentError("Razorpay Gateway failed to initialize. Please refresh.");
      return;
    }

    setProcessing(true);
    setPaymentError(null);

    try {
      const platformFee = amount * 0.1;
      const creatorShare = amount * 0.9;

      // 1. Create order server-side (with Route transfer if creator product)
      const orderRes = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amount,
          currency: pricing.currency,
          productId: isProMembership ? "PRO_BUNDLE" : productId,
          productTitle: itemTitle,
          customerEmail: customerEmail,
          customerName: customerName,
          creatorLinkedAccountId: creatorRzpAccount || null,
          platformCommissionPercent: 10,
        }),
      });

      const orderData = await orderRes.json();

      if (!orderData.success || !orderData.id) {
        throw new Error(orderData.error || "Failed to create Razorpay order");
      }

      const options = {
        key: pricing.rzpKey || "",
        amount: orderData.amount,
        currency: orderData.currency,
        order_id: orderData.id,
        name: "SoftwhereHub",
        description: `Access to: ${itemTitle}`,
        image: "/assets/logo.png",
        handler: async function (response: any) {
          try {
            const paymentId = response.razorpay_payment_id;
            const orderId = response.razorpay_order_id;
            const signature = response.razorpay_signature;

            // 2. Verify payment signature server-side
            const verifyRes = await fetch("/api/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: orderId,
                razorpay_payment_id: paymentId,
                razorpay_signature: signature,
              }),
            });

            let verifyData: any = null;
            try {
              verifyData = await verifyRes.json();
            } catch (parseErr) {
              console.error("Payment verification response parse error:", parseErr);
            }

            if (!verifyRes.ok || !verifyData?.success) {
              throw new Error(verifyData?.error || "Payment verification failed. Please contact support.");
            }

            // 3. Update User purchases / pro state in Firestore
            const userDocRef = doc(firestore, "users", currentUser.uid);
            const userSnap = await getDoc(userDocRef);
            const userData = userSnap.exists() ? userSnap.data() : {};

            const updatedPurchased = { ...(userData?.purchased || {}) };
            if (!isProMembership && productId) {
              updatedPurchased[productId] = true;
            } else if (isProMembership) {
              updatedPurchased["PRO_BUNDLE"] = true; // Pro Membership Token
            }

            await updateDoc(userDocRef, {
              paymentId: paymentId,
              paidAt: Timestamp.now(),
              // isPaid is protected by firestore.rules, so we cannot update it here
              purchased: updatedPurchased,
            });

            // 4. Create customer stats in /customers/{email}
            const custDocRef = doc(firestore, "customers", currentUser.email || "");
            const custSnap = await getDoc(custDocRef);
            const custData = custSnap.exists() ? custSnap.data() : {};
            const spent = (custData?.totalSpent || 0) + amount;
            const orders = (custData?.ordersCount || 0) + 1;

            await setDoc(custDocRef, {
              phone: customerPhone,
              address: "",
              totalSpent: spent,
              ordersCount: orders,
              lastOrderDate: Timestamp.now(),
              firstOrderDate: custData?.firstOrderDate || Timestamp.now(),
            }, { merge: true });

            // 5. Create Transaction node in Firestore
            const txRef = await addDoc(collection(firestore, "transactions"), {
              uid: currentUser.uid,
              email: currentUser.email || "N/A",
              userName: customerName || currentUser.displayName || "N/A",
              amount: amount,
              currency: pricing.currency,
              itemId: isProMembership ? "PRO_BUNDLE" : productId,
              itemTitle: itemTitle,
              paymentId: paymentId,
              orderId: orderId,
              type: isProMembership ? "pro_membership" : "individual",
              vendorId: vendorId || "platform",
              payoutAccountId: creatorRzpAccount || "",
              platformCommission: isProMembership ? 0 : platformFee,
              creatorPayout: isProMembership ? 0 : creatorShare,
              routeTransfer: orderData.hasTransfer || false,
              timestamp: Timestamp.now(),
            });

            // 6. Log audit log
            await addDoc(collection(firestore, "auditLogs"), {
              type: "Payment",
              user: currentUser.email || "N/A",
              detail: `Paid ${pricing.currency} ${amount} for ${itemTitle}. Route transfer: ${orderData.hasTransfer ? "Yes" : "No"}, split: platform ${platformFee}, creator ${creatorShare}`,
              timestamp: Timestamp.now(),
            });

            // 7. Success redirection
            router.push(`/success?tx=${txRef.id}`);
          } catch (err: any) {
            console.error(err);
            setPaymentError(err.message || "Payment successful, but post-payment processing failed. Contact support.");
          } finally {
            setProcessing(false);
          }
        },
        prefill: {
          name: customerName,
          email: customerEmail,
          contact: customerPhone,
        },
        theme: {
          color: "#4f46e5",
        },
      };

      const rzp = new Razorpay(options);
      rzp.on("payment.failed", function (response: any) {
        setPaymentError("Payment Failed: " + response.error.description);
        setProcessing(false);
      });
      rzp.open();
    } catch (e: any) {
      setPaymentError(e.message || "An error occurred during checkout setup.");
      setProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#141415] text-[#a1a1a6] flex flex-col justify-between">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#0f0f10]/90 backdrop-blur-md border-b border-white/[0.06]">
        <div className="px-6 max-w-[1040px] mx-auto h-14 flex justify-between items-center">
          <Link href="/" className="flex items-center gap-2 text-[#ededed] hover:opacity-80 transition-opacity">
            <span className="w-2 h-2 rounded-full bg-[#4f8df5]" />
            <span className="text-[14px] font-medium tracking-tight">HarshEdits</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 bg-[#19191b] hover:bg-[#232325] text-[#ededed] font-medium text-[12px] px-3.5 py-1.5 rounded-lg border border-white/[0.08] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
            <span>Return to catalog</span>
          </Link>
        </div>
      </header>

      {/* Content Viewport */}
      <main className="py-10 px-6 max-w-[1000px] mx-auto w-full flex-1 space-y-6">
        <div>
          <h1 className="text-[24px] font-medium text-[#ededed] tracking-tight">Checkout details</h1>
          <p className="text-[13px] text-[#85858b] mt-0.5">Complete your purchase securely via Razorpay</p>
        </div>

        {paymentError && (
          <div className="bg-[#e5484d]/10 border border-[#e5484d]/25 text-[#e5484d] p-4 rounded-xl text-[12px] font-medium flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>{paymentError}</span>
          </div>
        )}

        <motion.form
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          onSubmit={handleCheckout}
          className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start"
        >
          {/* LEFT: Customer inputs */}
          <div className="md:col-span-7 space-y-5 bg-[#19191b] border border-white/[0.08] p-6 rounded-2xl">
            <h3 className="text-[14px] font-medium text-[#ededed] border-b border-white/[0.06] pb-3">
              Customer details
            </h3>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[12px] text-[#a1a1a6] font-medium block">Display name</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. John Doe"
                  className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg !px-3.5 !py-2.5 text-[13px] outline-none text-[#ededed] focus:!border-[#4f8df5]/50"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[12px] text-[#a1a1a6] font-medium block">Email address</label>
                <input
                  type="email"
                  required
                  disabled
                  value={customerEmail}
                  className="w-full !bg-[#141415]/60 !border !border-white/[0.05] text-[#85858b] !rounded-lg !px-3.5 !py-2.5 text-[13px] outline-none cursor-not-allowed"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[12px] text-[#a1a1a6] font-medium block">
                  Phone / contact number <span className="text-[#e5484d]">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. +91 9876543210"
                  className="w-full !bg-[#141415] !border !border-white/[0.08] !rounded-lg !px-3.5 !py-2.5 text-[13px] outline-none text-[#ededed] focus:!border-[#4f8df5]/50"
                />
              </div>
            </div>
          </div>

          {/* RIGHT: Cart Details Summary */}
          <div className="md:col-span-5 space-y-5 bg-[#19191b] border border-white/[0.08] p-6 rounded-2xl">
            <h3 className="text-[14px] font-medium text-[#ededed] border-b border-white/[0.06] pb-3">
              Order summary
            </h3>

            <div className="space-y-4">
              <div className="flex justify-between items-start gap-4">
                <div>
                  <span className="text-[#ededed] text-[14px] font-medium block">{itemTitle}</span>
                  {!isProMembership && <span className="text-[12px] text-[#85858b] block mt-0.5">Version: {versionName}</span>}
                </div>
                <span className="text-[#ededed] text-[14px] font-medium shrink-0 tabular-nums">{displayPrice}</span>
              </div>

              <div className="border-t border-white/[0.06] pt-4 space-y-2">
                <div className="flex justify-between text-[12px] text-[#85858b]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{displayPrice}</span>
                </div>
                <div className="flex justify-between text-[12px] text-[#85858b]">
                  <span>Taxes / platform fees</span>
                  <span>Included</span>
                </div>
                <div className="flex justify-between text-[15px] font-medium text-[#ededed] pt-3 border-t border-white/[0.06]">
                  <span>Amount due</span>
                  <span className="text-[#4cc38a] tabular-nums">{displayPrice}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={processing}
                className="w-full bg-[#ededed] hover:bg-white text-[#141415] font-medium py-3 rounded-xl flex justify-center items-center gap-2 transition-colors disabled:opacity-50 text-[13px] cursor-pointer"
              >
                {processing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-[#141415]/20 border-t-[#141415] rounded-full animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span className="tabular-nums">Pay {displayPrice}</span>
                  </>
                )}
              </button>

              <p className="text-[11px] text-[#85858b] text-center flex items-center justify-center gap-1.5 pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                <span>Verified secure checkout</span>
              </p>
            </div>
          </div>
        </motion.form>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] py-6 text-center text-[12px] text-[#85858b] w-full">
        <p>&copy; {new Date().getFullYear()} HarshEdits. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#141415] flex flex-col items-center justify-center text-[#ededed]">
          <div className="w-7 h-7 border-2 border-white/[0.1] border-t-[#4f8df5] rounded-full animate-spin mb-3" />
          <p className="text-[12px] text-[#85858b]">Preparing checkout...</p>
        </div>
      }
    >
      <CheckoutPageInner />
    </Suspense>
  );
}
