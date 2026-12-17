"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Flag, Loader2, X } from "lucide-react";
import { CHAT_LIMITS } from "@/lib/config";
import type { ReportReason, ReportTranscriptEntry } from "@/lib/types";

interface ReportModalProps {
  isOpen: boolean;
  reporterId: string;
  reportedId: string | null;
  roomId: string | null;
  messages: ReportTranscriptEntry[];
  onClose: () => void;
  onLeaveAfterReport: () => void;
}

const REPORT_REASONS: Array<{ value: ReportReason; label: string }> = [
  { value: "harassment", label: "Harassment or abusive behavior" },
  { value: "explicit", label: "Unwanted explicit content" },
  { value: "doxxing", label: "Sharing personal info (doxxing)" },
  { value: "spam", label: "Spam, bots, or solicitation" },
  { value: "other", label: "Other community violation" },
];

export function ReportModal({
  isOpen,
  reporterId,
  reportedId,
  roomId,
  messages,
  onClose,
  onLeaveAfterReport,
}: ReportModalProps) {
  const [reason, setReason] = useState<ReportReason>("harassment");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        e.preventDefault();
        if (!submitting) {
          onClose();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
    };
  }, [isOpen, onClose, submitting]);

  if (!isOpen) {
    return null;
  }

  const resetAndClose = () => {
    if (submitting) return;
    setReason("harassment");
    setDetails("");
    setSubmitted(false);
    setErrorMsg(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !reporterId) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const response = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reporterId,
          reportedId,
          roomId,
          reason,
          details: details.trim() || null,
          messages: messages.slice(-CHAT_LIMITS.maxReportMessages),
        }),
      });

      if (response.status === 429) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setErrorMsg(
          body.error ??
            `Please wait ${CHAT_LIMITS.reportCooldownSeconds} seconds before submitting another report.`
        );
        return;
      }

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setErrorMsg(
          body.error ?? "Unable to submit report right now. Please try again."
        );
        return;
      }

      setSubmitted(true);
    } catch {
      setErrorMsg("Network error while sending report. Check your connection.");
    } finally {
      setSubmitting(false);
    }
  };

  const includedCount = Math.min(messages.length, CHAT_LIMITS.maxReportMessages);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      onClick={resetAndClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0F172A] p-5 sm:p-6 text-slate-100 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-300">
              <Flag className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2
              id="report-modal-title"
              className="text-base font-semibold text-slate-50"
            >
              Report Stranger
            </h2>
          </div>

          <button
            type="button"
            onClick={resetAndClose}
            disabled={submitting}
            aria-label="Close report dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {submitted ? (
          <div className="py-3 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-semibold text-slate-100">
              Report Submitted
            </h3>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              Thank you for helping keep the campus chat safe. You can leave
              this conversation immediately or return to the screen.
            </p>
            <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => {
                  resetAndClose();
                  onLeaveAfterReport();
                }}
                className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                Find New Stranger
              </button>
              <button
                type="button"
                onClick={resetAndClose}
                className="rounded-xl border border-slate-700 bg-slate-800/70 hover:bg-slate-800 px-4 py-2.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <fieldset className="space-y-2">
              <legend className="text-xs font-medium text-slate-300 mb-2">
                Select a reason
              </legend>
              {REPORT_REASONS.map((item) => {
                const selected = reason === item.value;
                return (
                  <label
                    key={item.value}
                    className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? "border-rose-400/50 bg-rose-500/10 text-rose-100"
                        : "border-slate-800 bg-[#0B1020]/60 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="report-reason"
                      value={item.value}
                      checked={selected}
                      onChange={() => setReason(item.value)}
                      className="accent-rose-500"
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </fieldset>

            <div className="mt-4">
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="report-details"
                  className="text-xs font-medium text-slate-300"
                >
                  Additional context (optional)
                </label>
                <span className="text-[11px] text-slate-500">
                  {details.length}/{CHAT_LIMITS.maxReportDetailsLength}
                </span>
              </div>
              <textarea
                id="report-details"
                rows={2}
                maxLength={CHAT_LIMITS.maxReportDetailsLength}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Briefly describe what happened..."
                className="w-full resize-none rounded-xl border border-slate-800 bg-[#0B1020] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-400/60 focus:outline-none focus:ring-1 focus:ring-indigo-400/60"
              />
            </div>

            <p className="mt-3 text-[11px] text-slate-400 leading-relaxed">
              Submitting includes the last{" "}
              <span className="font-medium text-slate-300">
                {includedCount}{" "}
                {includedCount === 1 ? "message" : "messages"}
              </span>{" "}
              from this active tab in the report for safety moderation. Nothing
              is sent unless you click Submit.
            </p>

            {errorMsg && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
              >
                {errorMsg}
              </div>
            )}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={resetAndClose}
                disabled={submitting}
                className="rounded-xl border border-slate-800 bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
              >
                {submitting && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>{submitting ? "Submitting..." : "Submit Report"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
