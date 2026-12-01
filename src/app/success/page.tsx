"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { firestore } from "../../utils/firebase";
import Link from "next/link";
import { RatingModal } from "../../components/RatingModal";
import { Check, Download, Star, CheckCircle2 } from "lucide-react";

function SuccessContent() {
  const searchParams = useSearchParams();
  const txId = searchParams.get("tx");
  const router = useRouter();

  const [tx, setTx] = useState<any>(null);
  const [thankYouMsg, setThankYouMsg] = useState("");
  const [creatorName, setCreatorName] = useState("");
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  
  const [isRatingOpen, setIsRatingOpen] = useState(false);

  useEffect(() => {
    if (!txId) {
      setLoading(false);
      return;
    }

    const fetchSuccessData = async () => {
      try {
        const txSnap = await getDoc(doc(firestore, "transactions", txId));
        if (txSnap.exists()) {
          const t = txSnap.data();
          setTx(t);
          
          if (t.vendorId && t.vendorId !== "platform") {
            const vendorSnap = await getDoc(doc(firestore, "users", t.vendorId));
            if (vendorSnap.exists()) {
              const vendorData = vendorSnap.data();
              setCreatorName(vendorData.creatorDetails?.displayName || "Creator");
              setThankYouMsg(vendorData.storefront?.thankYouMessage || "Thank you for your purchase!");
            }
          } else {
            setThankYouMsg("Thank you for choosing SoftwhereHub! Your product is ready for download.");
          }
        }
      } catch (err) {
        console.error("Error fetching tx:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchSuccessData();
  }, [txId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#141415] flex items-center justify-center text-[#ededed]">
        <div className="w-7 h-7 border-2 border-white/[0.1] border-t-[#4cc38a] rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!tx) {
    return (
      <div className="min-h-screen bg-[#141415] flex flex-col items-center justify-center text-[#ededed] p-6">
        <h2 className="text-lg font-medium mb-4">Invalid order</h2>
        <Link href="/dashboard" className="bg-[#19191b] border border-white/[0.08] px-5 py-2.5 rounded-lg text-xs font-medium hover:bg-[#232325] transition-colors">
          Go to library
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#141415] flex flex-col items-center justify-center text-[#ededed] p-6 relative">
      <div className="z-10 bg-[#19191b] border border-white/[0.08] rounded-2xl p-6 sm:p-10 max-w-2xl w-full shadow-[0_24px_64px_rgba(0,0,0,0.45)] text-center space-y-6">
        <div className="w-16 h-16 bg-[#4cc38a]/10 text-[#4cc38a] rounded-2xl flex items-center justify-center mx-auto border border-[#4cc38a]/25">
          <Check className="w-7 h-7" strokeWidth={1.5} />
        </div>

        <div>
          <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.015em] text-[#ededed] mb-1.5">Payment successful</h1>
          <p className="text-[#a1a1a6] text-xs sm:text-sm">Your order #{tx.orderId || txId} has been confirmed.</p>
        </div>

        <div className="bg-[#141415] rounded-xl p-5 border border-white/[0.08] text-left space-y-4">
          <div className="flex justify-between items-center pb-4 border-b border-white/[0.06] gap-4">
            <div>
              <p className="text-[11px] text-[#85858b] font-medium">Purchased asset</p>
              <p className="font-medium text-[#ededed] mt-1 text-sm">{tx.itemTitle}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] text-[#85858b] font-medium">Amount paid</p>
              <p className="font-medium text-[#4cc38a] mt-1 text-lg tabular-nums">
                {tx.currency === "USD" ? "$" : "₹"}{tx.amount}
              </p>
            </div>
          </div>

          {(creatorName || thankYouMsg) && (
            <div className="pt-1">
              <p className="text-[11px] text-[#85858b] font-medium mb-1.5">Message from {creatorName || "HarshEdits"}</p>
              <p className="text-xs sm:text-sm text-[#a1a1a6] leading-relaxed whitespace-pre-wrap">&ldquo;{thankYouMsg}&rdquo;</p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Link
            href={`/dashboard`}
            className="h-10 bg-[#ededed] hover:bg-white text-[#141415] font-medium rounded-lg text-xs transition-colors flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" strokeWidth={1.5} />
            <span>Access download</span>
          </Link>

          <button
            onClick={() => setIsRatingOpen(true)}
            className="h-10 bg-[#232325] border border-white/[0.08] hover:bg-white/[0.08] text-[#ededed] font-medium rounded-lg text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Star className="w-4 h-4 text-[#e5a93c]" strokeWidth={1.5} />
            <span>Rate this asset</span>
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl border border-[#4cc38a]/30 bg-[#19191b]/95 text-[#4cc38a] text-xs font-medium shadow-2xl flex items-center gap-2 backdrop-blur-md">
          <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          <span>{toastMsg}</span>
        </div>
      )}

      <RatingModal
        isOpen={isRatingOpen}
        onClose={() => setIsRatingOpen(false)}
        itemId={tx.itemId}
        itemTitle={tx.itemTitle}
        versionName="Latest"
        ownerUid={tx.vendorId}
        onToast={(msg) => {
          setToastMsg(msg);
          setTimeout(() => setToastMsg(null), 3500);
        }}
      />
    </div>
  );
}

export default function SuccessPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#141415] flex items-center justify-center">
        <div className="w-7 h-7 border-2 border-white/[0.1] border-t-[#4cc38a] rounded-full animate-spin"></div>
      </div>
    }>
      <SuccessContent />
    </Suspense>
  );
}
