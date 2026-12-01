"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface LegalLayoutProps {
  children: React.ReactNode;
  title: React.ReactNode;
  subtitle: string;
}

export const LegalLayout: React.FC<LegalLayoutProps> = ({
  children,
  title,
  subtitle,
}) => {
  return (
    <div className="min-h-screen bg-[#141415] text-[#ededed] flex flex-col justify-between">
      {/* Quiet Top Bar */}
      <header className="sticky top-0 z-50 h-14 bg-[#0f0f10]/90 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-[#ededed] select-none group"
            >
              <span className="w-2 h-2 rounded-full bg-[#4f8df5] transition-transform duration-200 group-hover:scale-125" />
              <span className="text-[16px] font-medium tracking-[-0.01em]">
                HarshEdits
              </span>
            </Link>
            <nav className="hidden md:flex items-center gap-5 text-[13px] text-[#a1a1a6]">
              <Link href="/" className="hover:text-[#ededed] transition-colors">
                Catalog
              </Link>
              <Link href="/creators" className="hover:text-[#ededed] transition-colors">
                Creators
              </Link>
              <Link href="/faq" className="hover:text-[#ededed] transition-colors">
                FAQ
              </Link>
              <Link href="/contact" className="hover:text-[#ededed] transition-colors">
                Contact
              </Link>
            </nav>
          </div>
          <Link
            href="/"
            className="h-8 px-3 rounded-lg bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] text-[#ededed] text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Back to catalog</span>
          </Link>
        </div>
      </header>

      {/* Content */}
      <main className="py-12 md:py-16 px-4 sm:px-6 max-w-5xl mx-auto w-full flex-1">
        <div className="border-b border-white/[0.08] pb-8 mb-10">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-medium text-[#ededed] mb-3 tracking-[-0.02em]">
            {title}
          </h1>
          <p className="text-[#a1a1a6] text-sm md:text-base max-w-2xl">
            {subtitle}
          </p>
        </div>
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] py-8 text-center text-xs text-[#85858b] w-full">
        <p>&copy; {new Date().getFullYear()} Harsh Edits. All rights reserved.</p>
      </footer>
    </div>
  );
};
