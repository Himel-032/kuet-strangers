"use client";

import { RefreshCw } from "lucide-react";
import { APP_CONFIG } from "@/lib/config";

export default function ErrorBoundaryPage({
  reset,
  retry,
}: {
  error: unknown;
  reset: () => void;
  retry?: () => void;
}) {
  const handleRecover = () => {
    if (typeof retry === "function") {
      retry();
    } else {
      reset();
    }
  };

  return (
    <main className="min-h-dvh text-[#12241B] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E1E5DA] bg-white p-7 text-center shadow-[0_6px_28px_rgba(10,62,40,0.06)]">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#9D174D]">
          Unexpected hiccup
        </p>
        <h1 className="mt-1 font-serif text-2xl font-bold text-[#12241B]">
          {APP_CONFIG.brandName} hit a snag
        </h1>
        <p className="mt-2.5 text-xs text-[#52645B] leading-relaxed">
          Active conversations are never saved and have been cleared safely.
          Reload below to start fresh.
        </p>
        <div className="mt-6 flex items-center justify-center">
          <button
            type="button"
            onClick={handleRecover}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C5234] hover:bg-[#083C26] px-4 py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Try again</span>
          </button>
        </div>
      </div>
    </main>
  );
}
