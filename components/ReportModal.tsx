"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, X } from "lucide-react";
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
  { value: "harassment", label: "Harassment or abusive language" },
  { value: "explicit", label: "Unwanted explicit content" },
  { value: "doxxing", label: "Sharing personal details (doxxing)" },
  { value: "spam", label: "Spam, bots, or promotion" },
  { value: "other", label: "Something else" },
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
            `Please wait ${CHAT_LIMITS.reportCooldownSeconds} seconds before sending another report.`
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#12241B]/35 backdrop-blur-xs p-4"
      onClick={resetAndClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[#E1E5DA] bg-white p-6 text-[#12241B] shadow-[0_12px_40px_rgba(10,62,40,0.14)]"
      >
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2
            id="report-modal-title"
            className="font-serif text-xl font-semibold text-[#12241B]"
          >
            Report this chat
          </h2>

          <button
            type="button"
            onClick={resetAndClose}
            disabled={submitting}
            aria-label="Close report dialog"
            className="rounded-lg p-1.5 text-[#52645B] hover:bg-[#F2F4EE] hover:text-[#12241B] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {submitted ? (
          <div className="py-2 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#E2F4EA] text-[#0C5234]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="font-serif text-lg font-semibold text-[#12241B]">
              Thanks for letting us know
            </h3>
            <p className="mt-1.5 text-xs text-[#52645B] leading-relaxed">
              Your report has been logged. You can jump straight into a new
              conversation or close this window.
            </p>
            <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => {
                  resetAndClose();
                  onLeaveAfterReport();
                }}
                className="flex-1 rounded-xl bg-[#0C5234] hover:bg-[#083C26] px-4 py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234]"
              >
                Find someone new
              </button>
              <button
                type="button"
                onClick={resetAndClose}
                className="rounded-xl border border-[#E1E5DA] bg-[#F7F8F3] hover:bg-[#EFEFE8] px-4 py-2.5 text-xs font-medium text-[#12241B] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234]"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <fieldset className="space-y-2">
              <legend className="text-xs font-medium text-[#52645B] mb-2">
                What went wrong?
              </legend>
              {REPORT_REASONS.map((item) => {
                const selected = reason === item.value;
                return (
                  <label
                    key={item.value}
                    className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? "border-[#0C5234] bg-[#F2F8F4] text-[#0C5234]"
                        : "border-[#E1E5DA] bg-white text-[#12241B] hover:bg-[#FAFAF6]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="report-reason"
                      value={item.value}
                      checked={selected}
                      onChange={() => setReason(item.value)}
                      className="accent-[#0C5234]"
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
                  className="text-xs font-medium text-[#12241B]"
                >
                  Short note (optional)
                </label>
                <span className="text-[11px] text-[#52645B]">
                  {details.length}/{CHAT_LIMITS.maxReportDetailsLength}
                </span>
              </div>
              <textarea
                id="report-details"
                rows={2}
                maxLength={CHAT_LIMITS.maxReportDetailsLength}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Anything helpful to add..."
                className="w-full resize-none rounded-xl border border-[#E1E5DA] bg-[#F7F8F3] focus:bg-white px-3 py-2 text-xs text-[#12241B] placeholder:text-[#52645B]/70 focus:border-[#0C5234] focus:outline-none focus:ring-1 focus:ring-[#0C5234]"
              />
            </div>

            <p className="mt-3 text-[11px] text-[#52645B] leading-relaxed">
              Includes the last{" "}
              <span className="font-semibold text-[#12241B]">
                {includedCount} {includedCount === 1 ? "message" : "messages"}
              </span>{" "}
              from this tab for review. Nothing is sent unless you submit.
            </p>

            {errorMsg && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-[#F3CBD6] bg-[#FDF0F3] px-3 py-2 text-xs text-[#9D174D]"
              >
                {errorMsg}
              </div>
            )}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={resetAndClose}
                disabled={submitting}
                className="rounded-xl border border-[#E1E5DA] bg-white hover:bg-[#F2F4EE] px-3.5 py-2 text-xs font-medium text-[#12241B] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#9D174D] hover:bg-[#831340] disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9D174D]"
              >
                {submitting && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>{submitting ? "Sending..." : "Submit report"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
