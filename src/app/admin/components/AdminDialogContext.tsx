"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, HelpCircle, Info, X } from "lucide-react";

type ConfirmVariant = "default" | "danger" | "warning";
type AlertVariant = "info" | "success" | "error" | "warning";

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
}

export interface AlertOptions {
  title?: string;
  message: string;
  okLabel?: string;
  variant?: AlertVariant;
}

export interface PromptOptions {
  title?: string;
  message: string;
  placeholder?: string;
  defaultValue?: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

interface ActiveDialog {
  kind: "confirm" | "alert" | "prompt";
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  variant: ConfirmVariant | AlertVariant;
  placeholder?: string;
}

interface AdminDialogContextValue {
  confirmDialog: (opts: string | ConfirmOptions) => Promise<boolean>;
  alertDialog: (opts: string | AlertOptions) => Promise<void>;
  promptDialog: (opts: string | PromptOptions) => Promise<string | null>;
}

const AdminDialogContext = createContext<AdminDialogContextValue | null>(null);

export function AdminDialogProvider({ children }: { children: React.ReactNode }) {
  const [dialog, setDialog] = useState<ActiveDialog | null>(null);
  const [promptValue, setPromptValue] = useState("");
  const resolverRef = useRef<((value: any) => void) | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const closeWith = useCallback((result: any) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setDialog(null);
    if (resolve) resolve(result);
  }, []);

  const confirmDialog = useCallback((opts: string | ConfirmOptions): Promise<boolean> => {
    const normalized: ConfirmOptions = typeof opts === "string" ? { message: opts } : opts;
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setDialog({
        kind: "confirm",
        title: normalized.title || "Confirm action",
        message: normalized.message,
        confirmLabel: normalized.confirmLabel || "Confirm",
        cancelLabel: normalized.cancelLabel || "Cancel",
        variant: normalized.variant || "default",
      });
    });
  }, []);

  const alertDialog = useCallback((opts: string | AlertOptions): Promise<void> => {
    const normalized: AlertOptions = typeof opts === "string" ? { message: opts } : opts;
    return new Promise((resolve) => {
      resolverRef.current = () => resolve();
      setDialog({
        kind: "alert",
        title: normalized.title || "Notice",
        message: normalized.message,
        confirmLabel: normalized.okLabel || "OK",
        cancelLabel: "Close",
        variant: normalized.variant || "info",
      });
    });
  }, []);

  const promptDialog = useCallback((opts: string | PromptOptions): Promise<string | null> => {
    const normalized: PromptOptions = typeof opts === "string" ? { message: opts } : opts;
    setPromptValue(normalized.defaultValue || "");
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setDialog({
        kind: "prompt",
        title: normalized.title || "Enter value",
        message: normalized.message,
        confirmLabel: normalized.confirmLabel || "Apply",
        cancelLabel: normalized.cancelLabel || "Cancel",
        variant: "default",
        placeholder: normalized.placeholder || "",
      });
    });
  }, []);

  useEffect(() => {
    if (!dialog) return;
    if (dialog.kind === "prompt") {
      const t = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(t);
    }
  }, [dialog]);

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeWith(dialog.kind === "confirm" ? false : dialog.kind === "prompt" ? null : undefined);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dialog, closeWith]);

  return (
    <AdminDialogContext.Provider value={{ confirmDialog, alertDialog, promptDialog }}>
      {children}

      <AnimatePresence>
        {dialog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() =>
              closeWith(dialog.kind === "confirm" ? false : dialog.kind === "prompt" ? null : undefined)
            }
            className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#19191b] border border-white/[0.1] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl"
            >
              <div className="p-5 flex items-start gap-3.5">
                <div
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                    dialog.variant === "danger" || dialog.variant === "error"
                      ? "bg-[#e5484d]/10 border-[#e5484d]/25 text-[#e5484d]"
                      : dialog.variant === "warning"
                      ? "bg-[#e5a93c]/10 border-[#e5a93c]/25 text-[#e5a93c]"
                      : dialog.variant === "success"
                      ? "bg-[#4cc38a]/10 border-[#4cc38a]/25 text-[#4cc38a]"
                      : "bg-[#4f8df5]/10 border-[#4f8df5]/25 text-[#4f8df5]"
                  }`}
                >
                  {dialog.variant === "danger" || dialog.variant === "error" || dialog.variant === "warning" ? (
                    <AlertTriangle className="w-4 h-4" strokeWidth={1.5} />
                  ) : dialog.variant === "success" ? (
                    <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                  ) : dialog.kind === "confirm" ? (
                    <HelpCircle className="w-4 h-4" strokeWidth={1.5} />
                  ) : (
                    <Info className="w-4 h-4" strokeWidth={1.5} />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[15px] font-medium text-[#ededed] leading-snug">{dialog.title}</h3>
                    <button
                      type="button"
                      onClick={() =>
                        closeWith(dialog.kind === "confirm" ? false : dialog.kind === "prompt" ? null : undefined)
                      }
                      className="text-[#85858b] hover:text-[#ededed] p-1 rounded-md hover:bg-[#232325] transition-colors -mt-1 -mr-1"
                      aria-label="Close dialog"
                    >
                      <X className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </div>
                  <p className="text-[13px] text-[#a1a1a6] mt-1.5 leading-relaxed whitespace-pre-line">
                    {dialog.message}
                  </p>

                  {dialog.kind === "prompt" && (
                    <input
                      ref={inputRef}
                      type="text"
                      value={promptValue}
                      onChange={(e) => setPromptValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          closeWith(promptValue);
                        }
                      }}
                      placeholder={dialog.placeholder}
                      className="mt-3 w-full !bg-[#141415] !border !border-white/[0.1] !rounded-lg px-3 py-2 text-[12px] text-[#ededed] focus:outline-none focus:!border-[#4f8df5]"
                    />
                  )}
                </div>
              </div>

              <div className="px-5 py-3.5 bg-[#141415]/60 border-t border-white/[0.06] flex items-center justify-end gap-2">
                {dialog.kind !== "alert" && (
                  <button
                    type="button"
                    onClick={() => closeWith(dialog.kind === "confirm" ? false : null)}
                    className="h-8 px-3.5 rounded-lg bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[12px] font-medium text-[#a1a1a6] hover:text-[#ededed] transition-colors"
                  >
                    {dialog.cancelLabel}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    closeWith(dialog.kind === "confirm" ? true : dialog.kind === "prompt" ? promptValue : undefined)
                  }
                  className={`h-8 px-4 rounded-lg text-[12px] font-medium transition-colors ${
                    dialog.variant === "danger" || dialog.variant === "error"
                      ? "bg-[#e5484d] hover:bg-[#d63b40] text-white"
                      : "bg-[#ededed] hover:bg-white text-[#141415]"
                  }`}
                >
                  {dialog.confirmLabel}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AdminDialogContext.Provider>
  );
}

export function useAdminDialog(): AdminDialogContextValue {
  const ctx = useContext(AdminDialogContext);
  if (!ctx) {
    return {
      confirmDialog: async (opts) => window.confirm(typeof opts === "string" ? opts : opts.message),
      alertDialog: async (opts) => window.alert(typeof opts === "string" ? opts : opts.message),
      promptDialog: async (opts) =>
        window.prompt(typeof opts === "string" ? opts : opts.message, typeof opts === "string" ? "" : opts.defaultValue),
    };
  }
  return ctx;
}
