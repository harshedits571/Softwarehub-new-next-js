"use client";

import React, { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  doc,
  deleteDoc,
  updateDoc,
  writeBatch,
  query,
  orderBy,
} from "firebase/firestore";
import { firestore } from "../../../utils/firebase";
import { motion } from "framer-motion";
import { Inbox, MessageSquare, X } from "lucide-react";
import { useAdminDialog } from "./AdminDialogContext";

interface UserMessage {
  id: string;
  name?: string;
  email?: string;
  subject?: string;
  message?: string;
  type?: string;
  timestamp: number;
  read?: boolean;
}

export default function UserMessages() {
  const { confirmDialog, alertDialog } = useAdminDialog();
  const [messages, setMessages] = useState<UserMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "today" | "week">("all");
  const [selectedMsg, setSelectedMsg] = useState<UserMessage | null>(null);

  const loadMessages = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(firestore, "userMessages"),
        orderBy("timestamp", "desc")
      );
      const snap = await getDocs(q);
      const list: UserMessage[] = [];
      snap.forEach((docSnap) => {
        const val = docSnap.data();
        let ts = val.timestamp;
        if (ts && typeof ts.toMillis === "function") {
          ts = ts.toMillis();
        } else if (ts && typeof ts === "object" && ts.seconds) {
          ts = ts.seconds * 1000;
        } else {
          ts = Number(ts) || Date.now();
        }

        list.push({
          id: docSnap.id,
          name: val.name,
          email: val.email,
          subject: val.subject,
          message: val.message,
          type: val.type,
          timestamp: ts,
          read: !!val.read,
        });
      });

      setMessages(list);
    } catch (err) {
      console.error("Error loading user messages:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMessages();
  }, []);

  const handleDelete = async (id: string) => {
    const ok = await confirmDialog({
      title: "Delete message",
      message: "Delete this user message?",
      confirmLabel: "Delete",
      variant: "danger",
    });
    if (!ok) return;

    try {
      const msgDocRef = doc(firestore, "userMessages", id);
      await deleteDoc(msgDocRef);
      if (selectedMsg?.id === id) {
        setSelectedMsg(null);
      }
      loadMessages();
    } catch (err: any) {
      console.error("Error deleting message:", err);
      await alertDialog({ title: "Delete failed", message: "Failed to delete message: " + err.message, variant: "error" });
    }
  };

  const handleDeleteAll = async () => {
    const ok = await confirmDialog({
      title: "Delete all messages",
      message: "Delete ALL user messages? This cannot be undone.",
      confirmLabel: "Delete all",
      variant: "danger",
    });
    if (!ok) return;

    try {
      const snap = await getDocs(collection(firestore, "userMessages"));
      const batch = writeBatch(firestore);
      snap.forEach((docSnap) => {
        batch.delete(doc(firestore, "userMessages", docSnap.id));
      });
      await batch.commit();
      setSelectedMsg(null);
      setMessages([]);
    } catch (err: any) {
      console.error("Error deleting all messages:", err);
      await alertDialog({ title: "Delete failed", message: "Failed to delete all messages: " + err.message, variant: "error" });
    }
  };

  const handleOpenDetail = async (msg: UserMessage) => {
    setSelectedMsg(msg);
    if (!msg.read) {
      try {
        const msgDocRef = doc(firestore, "userMessages", msg.id);
        await updateDoc(msgDocRef, { read: true });
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, read: true } : m))
        );
      } catch (err) {
        console.error("Failed to mark message as read:", err);
      }
    }
  };

  const filteredMessages = messages.filter((msg) => {
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    const oneWeek = 7 * oneDay;
    if (filter === "today") return now - msg.timestamp < oneDay;
    if (filter === "week") return now - msg.timestamp < oneWeek;
    return true;
  });

  return (
    <div className="space-y-6 text-[#ededed]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-medium tracking-[-0.01em]">
            User messages
          </h2>
          <p className="text-[#a1a1a6] text-xs mt-1">
            Contact form and resource request submissions
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="bg-[#19191b] p-1 rounded-lg border border-white/[0.08] flex gap-1">
            {(["all", "today", "week"] as const).map((opt) => (
              <button
                key={opt}
                onClick={() => setFilter(opt)}
                className={`relative px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                  filter === opt
                    ? "text-[#ededed]"
                    : "text-[#85858b] hover:text-[#ededed]"
                }`}
              >
                {filter === opt && (
                  <motion.span
                    layoutId="msg-filter-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 bg-[#232325] border border-white/[0.08] rounded-md -z-0"
                  />
                )}
                <span className="relative z-10">{opt}</span>
              </button>
            ))}
          </div>
          {messages.length > 0 && (
            <button
              onClick={handleDeleteAll}
              className="h-8 px-3 bg-[#e5484d]/10 hover:bg-[#e5484d] text-[#e5484d] hover:text-white border border-[#e5484d]/25 rounded-lg text-xs font-medium transition-colors"
            >
              Delete all
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="h-64 rounded-xl bg-[#19191b] border border-white/[0.08] skeleton-shimmer" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* Messages list */}
          <div className="space-y-2.5 max-h-[70vh] overflow-y-auto pr-1 custom-scrollbar">
            {filteredMessages.length > 0 ? (
              filteredMessages.map((msg) => {
                const isSelected = selectedMsg?.id === msg.id;
                return (
                  <div
                    key={msg.id}
                    onClick={() => handleOpenDetail(msg)}
                    className={`border rounded-xl p-4 cursor-pointer transition-colors ${
                      isSelected
                        ? "border-[#4f8df5]/60 bg-[#232325]"
                        : "border-white/[0.08] bg-[#19191b] hover:border-white/[0.16]"
                    }`}
                  >
                    <div className="flex justify-between items-start gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#ededed] font-medium text-xs shrink-0">
                          {(msg.name || "A")[0].toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {!msg.read && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#4f8df5] shrink-0" />
                            )}
                            <h4 className="font-medium text-[#ededed] text-xs truncate">
                              {msg.name || "Anonymous"}
                            </h4>
                            <span className="font-mono text-[10px] text-[#85858b] bg-[#141415] border border-white/[0.06] px-1.5 py-0.5 rounded shrink-0">
                              {msg.type || "Message"}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-[#85858b] mt-0.5 block tabular-nums">
                            {new Date(msg.timestamp).toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(msg.id);
                        }}
                        aria-label="Delete message"
                        className="text-[#85858b] hover:text-[#e5484d] p-1 rounded-md transition-colors shrink-0"
                      >
                        <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                    <div className="pl-11 mt-2 space-y-1">
                      {msg.subject && (
                        <p className="text-xs text-[#4f8df5] font-medium">
                          {msg.subject}
                        </p>
                      )}
                      <p className="text-[#a1a1a6] text-xs leading-relaxed line-clamp-2">
                        {msg.message || "No message content"}
                      </p>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-16 text-[#85858b] bg-[#19191b] border border-white/[0.08] rounded-xl">
                <Inbox className="w-5 h-5 mx-auto mb-2" strokeWidth={1.5} />
                <p className="text-xs">No messages in this filter.</p>
              </div>
            )}
          </div>

          {/* Details screen */}
          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 min-h-[320px] flex flex-col justify-between">
            {selectedMsg ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#232325] border border-white/[0.08] flex items-center justify-center text-[#ededed] font-medium text-sm">
                      {(selectedMsg.name || "A")[0].toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-medium text-[#ededed] text-sm">
                        {selectedMsg.name || "Anonymous"}
                      </h3>
                      <p className="text-xs text-[#85858b]">
                        {selectedMsg.email}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-[#a1a1a6] bg-[#141415] border border-white/[0.08] px-2 py-0.5 rounded">
                    {selectedMsg.type || "Message"}
                  </span>
                </div>

                <div className="space-y-4">
                  {selectedMsg.subject && (
                    <div>
                      <h5 className="text-xs text-[#85858b] mb-1">Subject</h5>
                      <p className="text-sm text-[#ededed] font-medium">
                        {selectedMsg.subject}
                      </p>
                    </div>
                  )}
                  <div>
                    <h5 className="text-xs text-[#85858b] mb-1">Message</h5>
                    <p className="text-sm text-[#a1a1a6] leading-relaxed whitespace-pre-wrap">
                      {selectedMsg.message}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-[#85858b] flex-grow">
                <MessageSquare className="w-5 h-5 mb-2" strokeWidth={1.5} />
                <p className="text-xs">Select a message to read details.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
