"use client";

import React, { useState } from "react";
import { LegalLayout } from "../../components/LegalLayout";
import Link from "next/link";
import { ChevronDown } from "lucide-react";

interface FaqItem {
  q: string;
  a: string;
}

export default function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  const toggle = (idx: number) => {
    setOpenIdx(openIdx === idx ? null : idx);
  };

  const generalFaqs: FaqItem[] = [
    {
      q: "How do I download resources?",
      a: "Simply browse through the sections, find the item you need, and click on it. You will see detailed information and a download button. You need to be logged in to access downloads.",
    },
    {
      q: "What is Pro Access?",
      a: "Pro Access is a lifetime membership that gives you unlimited access to all premium software, plugins, scripts, and assets. One-time payment, lifetime updates!",
    },
    {
      q: "Is it safe to download?",
      a: "Yes! All resources shared on Harsh Edits are verified by our team and used personally by Harsh Edits for creative projects.",
    },
  ];

  const accountFaqs: FaqItem[] = [
    {
      q: "Why do I need to log in?",
      a: "Logging in helps us track your downloads and manage your Pro Access. It also allows you to save your favorite resources for quick access later.",
    },
    {
      q: "What payment methods are accepted?",
      a: "We accept all major UPI apps (GPay, PhonePe, Paytm), Credit/Debit cards, and Net Banking through our secure Razorpay gateway.",
    },
  ];

  return (
    <LegalLayout
      title={
        <>
          Help <span className="text-[#4f8df5]">&amp; FAQ</span>
        </>
      }
      subtitle="Everything you need to know about Harsh Edits."
    >
      <div className="space-y-10">
        {/* General section */}
        <div>
          <h2 className="text-lg font-medium text-[#ededed] mb-4 px-3 border-l-2 border-[#4f8df5]">
            General questions
          </h2>
          <div className="space-y-3">
            {generalFaqs.map((faq, i) => {
              const idx = i;
              const isOpen = openIdx === idx;
              return (
                <div
                  key={idx}
                  className="bg-[#19191b] border border-white/[0.08] rounded-xl cursor-pointer transition-colors hover:border-white/[0.14]"
                  onClick={() => toggle(idx)}
                >
                  <div className="flex items-center justify-between gap-4 p-4">
                    <span className="text-[#ededed] font-medium text-sm">{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#85858b] shrink-0 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                      strokeWidth={1.5}
                    />
                  </div>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-2 border-t border-white/[0.06]">
                      <p className="text-[#a1a1a6] text-xs leading-relaxed">{faq.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Account section */}
        <div>
          <h2 className="text-lg font-medium text-[#ededed] mb-4 px-3 border-l-2 border-[#4f8df5]">
            Account &amp; payment
          </h2>
          <div className="space-y-3">
            {accountFaqs.map((faq, i) => {
              const idx = i + generalFaqs.length;
              const isOpen = openIdx === idx;
              return (
                <div
                  key={idx}
                  className="bg-[#19191b] border border-white/[0.08] rounded-xl cursor-pointer transition-colors hover:border-white/[0.14]"
                  onClick={() => toggle(idx)}
                >
                  <div className="flex items-center justify-between gap-4 p-4">
                    <span className="text-[#ededed] font-medium text-sm">{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#85858b] shrink-0 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                      strokeWidth={1.5}
                    />
                  </div>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-2 border-t border-white/[0.06]">
                      <p className="text-[#a1a1a6] text-xs leading-relaxed">{faq.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Still have questions */}
        <div className="bg-[#19191b] border border-white/[0.08] text-center p-7 md:p-10 rounded-2xl">
          <h2 className="text-xl font-medium text-[#ededed] mb-1.5">Still have questions?</h2>
          <p className="text-[#a1a1a6] text-xs mb-5">
            Can&apos;t find what you&apos;re looking for? Reach out to our support team.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/contact"
              className="h-9 px-5 bg-[#ededed] hover:bg-white text-[#141415] font-medium text-xs rounded-lg transition-colors inline-flex items-center"
            >
              Contact support
            </Link>
            <a
              href="https://discord.gg/harshedits"
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-5 bg-[#232325] border border-white/[0.08] hover:bg-white/[0.08] text-[#ededed] font-medium text-xs rounded-lg transition-colors inline-flex items-center"
            >
              Join Discord
            </a>
          </div>
        </div>
      </div>
    </LegalLayout>
  );
}
