"use client";

import React, { useState } from "react";
import { LegalLayout } from "../../components/LegalLayout";
import { collection, addDoc, Timestamp } from "firebase/firestore";
import { signInAnonymously } from "firebase/auth";
import { auth, firestore } from "../../utils/firebase";
import { Mail, MessageSquare, AtSign } from "lucide-react";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("General Inquiry");
  const [message, setMessage] = useState("");

  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"success" | "error" | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !message.trim()) {
      setStatus("error");
      setErrorMsg("Please fill in your name and message.");
      return;
    }

    setLoading(true);
    setStatus(null);

    try {
      if (!auth.currentUser) {
        try {
          await signInAnonymously(auth);
        } catch (err) {
          console.warn("Anon sign-in failed:", err);
        }
      }

      await addDoc(collection(firestore, "userMessages"), {
        name,
        email,
        subject,
        message,
        type: "Contact/Problem",
        timestamp: Timestamp.now(),
        status: "pending",
        userId: auth.currentUser ? auth.currentUser.uid : "guest",
      });

      setStatus("success");
      setName("");
      setEmail("");
      setSubject("General Inquiry");
      setMessage("");
    } catch (err) {
      console.error("Contact Form Error:", err);
      setStatus("error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <LegalLayout
      title={
        <>
          Get in <span className="text-[#4f8df5]">touch</span>
        </>
      }
      subtitle="Have a question or feedback? We'd love to hear from you."
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Contact Info */}
        <div className="lg:col-span-1 space-y-5">
          <div className="bg-[#19191b] p-6 rounded-2xl border border-white/[0.08] space-y-5">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 bg-[#4f8df5]/10 border border-[#4f8df5]/25 rounded-lg flex items-center justify-center text-[#4f8df5]">
                <Mail className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <div>
                <h3 className="text-[#ededed] font-medium text-sm">Email us</h3>
                <p className="text-[#a1a1a6] text-xs mt-0.5">harshedits57@gmail.com</p>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 bg-[#4f8df5]/10 border border-[#4f8df5]/25 rounded-lg flex items-center justify-center text-[#4f8df5]">
                <MessageSquare className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <div>
                <h3 className="text-[#ededed] font-medium text-sm">Discord</h3>
                <p className="text-[#a1a1a6] text-xs mt-0.5">Join our community</p>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 bg-[#4f8df5]/10 border border-[#4f8df5]/25 rounded-lg flex items-center justify-center text-[#4f8df5]">
                <AtSign className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <div>
                <h3 className="text-[#ededed] font-medium text-sm">Instagram</h3>
                <p className="text-[#a1a1a6] text-xs mt-0.5">@harsh_edits_57</p>
              </div>
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="lg:col-span-2">
          <div className="bg-[#19191b] p-6 md:p-8 rounded-2xl border border-white/[0.08]">
            {status === "success" && (
              <p className="bg-[#4cc38a]/10 border border-[#4cc38a]/25 text-[#4cc38a] px-4 py-3 rounded-lg mb-5 text-xs">
                Thank you for your message. We will get back to you soon.
              </p>
            )}
            {status === "error" && (
              <p className="bg-[#e5484d]/10 border border-[#e5484d]/25 text-[#e5484d] px-4 py-3 rounded-lg mb-5 text-xs">
                {errorMsg || "Failed to send message. Please try again."}
              </p>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[#a1a1a6] text-xs font-medium">Your name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="John Doe"
                    className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg px-3.5 py-2.5 text-[#ededed] placeholder-[#85858b] text-xs outline-none transition-colors"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[#a1a1a6] text-xs font-medium">Email address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="john@example.com"
                    className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg px-3.5 py-2.5 text-[#ededed] placeholder-[#85858b] text-xs outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[#a1a1a6] text-xs font-medium">Subject</label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg px-3.5 py-2.5 text-[#ededed] text-xs outline-none cursor-pointer"
                >
                  <option>General Inquiry</option>
                  <option>Pro Access Issue</option>
                  <option>Resource Request</option>
                  <option>Bug Report</option>
                  <option>Other</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[#a1a1a6] text-xs font-medium">Message</label>
                <textarea
                  rows={5}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can we help you?"
                  className="w-full !bg-[#141415] !border !border-white/[0.08] focus:!border-[#4f8df5] !rounded-lg px-3.5 py-2.5 text-[#ededed] placeholder-[#85858b] text-xs outline-none resize-none transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 bg-[#ededed] hover:bg-white text-[#141415] font-medium rounded-lg transition-colors text-xs disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Sending..." : "Send message"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </LegalLayout>
  );
}
