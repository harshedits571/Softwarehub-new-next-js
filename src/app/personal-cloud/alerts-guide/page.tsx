"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Send,
  MessageSquare,
  Copy,
  Check,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Settings,
  Webhook,
  Bot,
  Hash,
} from "lucide-react";

function CopyChip({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#232325] hover:bg-[#2a2a2d] border border-white/[0.08] font-mono text-xs text-[#ededed] transition-colors"
    >
      <span>{text}</span>
      {copied ? (
        <Check className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
      ) : (
        <Copy className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
      )}
    </button>
  );
}

export default function AlertsSetupGuidePage() {
  return (
    <div className="min-h-screen bg-[#141415] text-[#ededed] font-sans antialiased">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0f0f10]/95 backdrop-blur border-b border-white/[0.08]">
        <div className="max-w-4xl mx-auto px-5 h-14 flex items-center justify-between">
          <Link
            href="/personal-cloud"
            className="inline-flex items-center gap-2 text-sm text-[#a1a1a6] hover:text-[#ededed] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            <span>Back to Personal Cloud Pro</span>
          </Link>
          <div className="flex items-center gap-2">
            <a
              href="#telegram"
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#19191b] border border-white/[0.08] text-[#ededed] hover:bg-[#232325] transition-colors"
            >
              Telegram Guide
            </a>
            <a
              href="#discord"
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#19191b] border border-white/[0.08] text-[#ededed] hover:bg-[#232325] transition-colors"
            >
              Discord Guide
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-5 py-10 space-y-12">
        {/* Hero */}
        <section className="space-y-3">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-[#19191b] border border-white/[0.08] text-xs text-[#a1a1a6]">
            <span>Personal Cloud Pro</span>
            <span className="text-[#85858b]">•</span>
            <span>Beginner Setup Guide</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#ededed]">
            Receive your live PC link on Telegram &amp; Discord
          </h1>
          <p className="text-sm sm:text-base text-[#a1a1a6] leading-relaxed max-w-2xl">
            Every time your PC turns on or restarts, Cloudflare creates a fresh secure HTTPS link.
            Follow either guide below (takes about 2 minutes) to get that link sent straight to your
            phone automatically.
          </p>
        </section>

        {/* ============================================================
            PART 1: TELEGRAM BOT GUIDE
           ============================================================ */}
        <section id="telegram" className="scroll-mt-20 space-y-6">
          <div className="flex items-center gap-3 pb-3 border-b border-white/[0.08]">
            <div className="w-9 h-9 rounded-lg bg-[#19191b] border border-white/[0.08] flex items-center justify-center text-[#4f8df5]">
              <Send className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-lg font-medium text-[#ededed]">
                Part 1: Link Telegram Bot Notification
              </h2>
              <p className="text-xs text-[#85858b]">
                Free, instant messages directly to your Telegram app
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Step 1 */}
            <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-md bg-[#232325] border border-white/[0.08] text-xs font-mono flex items-center justify-center text-[#ededed]">
                  1
                </span>
                <h3 className="text-[15px] font-medium text-[#ededed]">
                  Open Telegram and search for @BotFather
                </h3>
              </div>
              <p className="text-sm text-[#a1a1a6] leading-relaxed">
                Open Telegram on your phone or PC, tap the search bar, and search for{" "}
                <CopyChip text="@BotFather" /> (it has the official blue verified checkmark). Tap{" "}
                <strong className="text-[#ededed] font-medium">Start</strong> at the bottom.
              </p>
              <a
                href="https://t.me/BotFather"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-[#4f8df5] hover:underline"
              >
                <span>Open @BotFather in Telegram</span>
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
              </a>
            </div>

            {/* Step 2 */}
            <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-md bg-[#232325] border border-white/[0.08] text-xs font-mono flex items-center justify-center text-[#ededed]">
                  2
                </span>
                <h3 className="text-[15px] font-medium text-[#ededed]">
                  Create your bot and copy the Bot Token
                </h3>
              </div>
              <ol className="text-sm text-[#a1a1a6] space-y-2 list-decimal list-inside">
                <li>
                  Send <CopyChip text="/newbot" /> to @BotFather.
                </li>
                <li>
                  Type any display name you want (for example:{" "}
                  <code className="font-mono text-xs text-[#ededed] bg-[#232325] px-1.5 py-0.5 rounded">
                    My Home PC Cloud
                  </code>
                  ).
                </li>
                <li>
                  Type a unique username ending with{" "}
                  <code className="font-mono text-xs text-[#ededed] bg-[#232325] px-1.5 py-0.5 rounded">
                    bot
                  </code>{" "}
                  (for example:{" "}
                  <code className="font-mono text-xs text-[#ededed] bg-[#232325] px-1.5 py-0.5 rounded">
                    my_home_pc_cloud_bot
                  </code>
                  ).
                </li>
                <li>
                  BotFather will reply with your{" "}
                  <strong className="text-[#ededed] font-medium">HTTP API Token</strong>. Copy
                  that entire token.
                </li>
              </ol>

              {/* Visual Mockup of BotFather Reply */}
              <div className="bg-[#141415] border border-white/[0.08] rounded-lg p-4 space-y-2 font-mono text-xs">
                <div className="flex items-center gap-2 text-[#85858b]">
                  <Bot className="w-3.5 h-3.5 text-[#4f8df5]" strokeWidth={1.5} />
                  <span>BotFather</span>
                </div>
                <p className="text-[#a1a1a6] leading-relaxed">
                  Done! Congratulations on your new bot. Use this token to access the HTTP API:
                </p>
                <div className="px-3 py-2 rounded bg-[#19191b] border border-[#4f8df5]/30 text-[#4f8df5] select-all">
                  1234567890:ABCdefGHIjklMNOpqrsTUVwxyz123456789
                </div>
                <p className="text-[11px] text-[#85858b]">
                  Paste this into the &ldquo;Bot Token (from @BotFather)&rdquo; field in Personal
                  Cloud Pro.
                </p>
              </div>
            </div>

            {/* Step 3 */}
            <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-md bg-[#232325] border border-white/[0.08] text-xs font-mono flex items-center justify-center text-[#ededed]">
                  3
                </span>
                <h3 className="text-[15px] font-medium text-[#ededed]">
                  Important: Open your new bot and tap Start
                </h3>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#e5a00d]/10 border border-[#e5a00d]/25 text-xs text-[#ededed]">
                <AlertCircle className="w-4 h-4 text-[#e5a00d] shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>
                  Telegram bots cannot message you until you open the chat with your new bot and
                  tap <strong>Start</strong> once. Tap the{" "}
                  <span className="font-mono text-[#4f8df5]">t.me/your_bot_name</span>{" "}link in
                  BotFather&apos;s message and press <strong>Start</strong>.
                </span>
              </div>
            </div>

            {/* Step 4 */}
            <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-md bg-[#232325] border border-white/[0.08] text-xs font-mono flex items-center justify-center text-[#ededed]">
                  4
                </span>
                <h3 className="text-[15px] font-medium text-[#ededed]">
                  Get your numeric Chat ID
                </h3>
              </div>
              <p className="text-sm text-[#a1a1a6] leading-relaxed">
                Search for <CopyChip text="@userinfobot" /> in Telegram and tap{" "}
                <strong className="text-[#ededed] font-medium">Start</strong>. It will immediately
                reply with your numeric <strong className="text-[#ededed] font-medium">Id</strong>.
              </p>

              {/* Visual Mockup of userinfobot */}
              <div className="bg-[#141415] border border-white/[0.08] rounded-lg p-4 space-y-1.5 font-mono text-xs">
                <div className="flex items-center gap-2 text-[#85858b]">
                  <Hash className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                  <span>userinfobot</span>
                </div>
                <div className="text-[#a1a1a6]">
                  Id: <span className="text-[#4cc38a] font-medium">987654321</span>
                </div>
                <div className="text-[#85858b]">First: Your Name</div>
              </div>
            </div>

            {/* Step 5 */}
            <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-md bg-[#232325] border border-white/[0.08] text-xs font-mono flex items-center justify-center text-[#ededed]">
                  5
                </span>
                <h3 className="text-[15px] font-medium text-[#ededed]">
                  Save and click Test Alert
                </h3>
              </div>
              <p className="text-sm text-[#a1a1a6] leading-relaxed">
                Paste your <strong className="text-[#ededed] font-medium">Bot Token</strong> and{" "}
                <strong className="text-[#ededed] font-medium">Chat ID</strong> into the Personal
                Cloud Pro Control Panel, click{" "}
                <strong className="text-[#ededed] font-medium">Save Configuration</strong>, then
                click <strong className="text-[#ededed] font-medium">Test Alert</strong>. You will
                receive a confirmation message in Telegram within 2 seconds.
              </p>
            </div>
          </div>
        </section>

        {/* ============================================================
            PART 2: DISCORD WEBHOOK GUIDE
           ============================================================ */}
        <section id="discord" className="scroll-mt-20 space-y-6">
          <div className="flex items-center gap-3 pb-3 border-b border-white/[0.08]">
            <div className="w-9 h-9 rounded-lg bg-[#19191b] border border-white/[0.08] flex items-center justify-center text-[#4f8df5]">
              <MessageSquare className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-lg font-medium text-[#ededed]">
                Part 2: Link Discord Webhook Alert
              </h2>
              <p className="text-xs text-[#85858b]">
                Send your PC&apos;s live URL to a private Discord channel
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Step 1 */}
            <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-md bg-[#232325] border border-white/[0.08] text-xs font-mono flex items-center justify-center text-[#ededed]">
                  1
                </span>
                <h3 className="text-[15px] font-medium text-[#ededed]">
                  Create or open a private Discord server
                </h3>
              </div>
              <p className="text-sm text-[#a1a1a6] leading-relaxed">
                Open Discord and select a private server where only you can read the channel (for
                example, tap the <strong className="text-[#ededed] font-medium">+</strong> button on
                the left sidebar → <strong className="text-[#ededed] font-medium">Create My Own</strong>{" "}
                → <strong className="text-[#ededed] font-medium">For me and my friends</strong>).
              </p>
            </div>

            {/* Step 2 */}
            <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-md bg-[#232325] border border-white/[0.08] text-xs font-mono flex items-center justify-center text-[#ededed]">
                  2
                </span>
                <h3 className="text-[15px] font-medium text-[#ededed]">
                  Open Channel Settings → Integrations → Webhooks
                </h3>
              </div>
              <ol className="text-sm text-[#a1a1a6] space-y-2 list-decimal list-inside">
                <li>
                  Hover over a text channel (e.g.{" "}
                  <code className="font-mono text-xs text-[#ededed] bg-[#232325] px-1.5 py-0.5 rounded">
                    #general
                  </code>
                  ) and click the <strong className="text-[#ededed] font-medium">Gear icon</strong>{" "}
                  (Edit Channel).
                </li>
                <li>
                  In the left menu, click{" "}
                  <strong className="text-[#ededed] font-medium">Integrations</strong>.
                </li>
                <li>
                  Click <strong className="text-[#ededed] font-medium">Webhooks</strong> →{" "}
                  <strong className="text-[#ededed] font-medium">New Webhook</strong>.
                </li>
                <li>
                  Click{" "}
                  <strong className="text-[#ededed] font-medium">Copy Webhook URL</strong>.
                </li>
              </ol>

              {/* Visual Mockup of Discord Settings */}
              <div className="bg-[#141415] border border-white/[0.08] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-[#19191b] border border-white/[0.06] rounded p-3 space-y-1.5">
                  <div className="text-[11px] text-[#85858b] font-medium mb-2">Channel Menu</div>
                  <div className="flex items-center gap-2 text-[#85858b] px-2 py-1">
                    <Settings className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Overview</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#ededed] bg-[#232325] px-2 py-1 rounded">
                    <Webhook className="w-3.5 h-3.5 text-[#4f8df5]" strokeWidth={1.5} />
                    <span>Integrations</span>
                  </div>
                </div>
                <div className="sm:col-span-2 bg-[#19191b] border border-white/[0.06] rounded p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#ededed]">Personal Cloud Bot</span>
                    <span className="px-2 py-0.5 rounded bg-[#232325] border border-white/[0.08] text-[11px] text-[#4f8df5]">
                      Copy Webhook URL
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-[#85858b] bg-[#141415] p-2 rounded border border-white/[0.06] truncate">
                    https://discord.com/api/webhooks/1234567890/AbCdEfGhIjKlMnOp...
                  </div>
                </div>
              </div>
            </div>

            {/* Step 3 */}
            <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-md bg-[#232325] border border-white/[0.08] text-xs font-mono flex items-center justify-center text-[#ededed]">
                  3
                </span>
                <h3 className="text-[15px] font-medium text-[#ededed]">
                  Paste in Personal Cloud Pro and test
                </h3>
              </div>
              <p className="text-sm text-[#a1a1a6] leading-relaxed">
                Paste the Webhook URL into the{" "}
                <strong className="text-[#ededed] font-medium">Discord Channel Webhook URL</strong>{" "}
                field, save your configuration, and click{" "}
                <strong className="text-[#ededed] font-medium">Test Alert</strong>.
              </p>
              <div className="flex items-center gap-2 text-xs text-[#4cc38a]">
                <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                <span>Done. Your live tunnel URL will now arrive automatically on boot.</span>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
