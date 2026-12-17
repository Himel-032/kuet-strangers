"use client";

import { useState } from "react";
import { CheckCircle2, RefreshCw } from "lucide-react";
import { APP_CONFIG } from "@/lib/config";

interface ConfigNoticeProps {
  missingKeys: string[];
}

const ALL_REQUIRED_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
] as const;

export function ConfigNotice({ missingKeys }: ConfigNoticeProps) {
  const [checking, setChecking] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const missingSet = new Set(missingKeys);

  const handleRecheck = async () => {
    setChecking(true);
    setStatusNote(null);
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const data = (await res.json()) as { ok?: boolean; configured?: boolean };
      if (data.configured) {
        window.location.reload();
        return;
      }
      setStatusNote(
        "Still missing one or more keys. After editing .env locally, restart your dev server."
      );
    } catch {
      setStatusNote(
        "Could not reach /api/health. Check that the server is running."
      );
    } finally {
      setChecking(false);
    }
  };

  return (
    <main className="min-h-dvh text-[#12241B] flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[#E1E5DA] bg-white p-6 sm:p-8 shadow-[0_6px_28px_rgba(10,62,40,0.06)]">
        <div className="pb-4 mb-5 border-b border-[#E1E5DA]">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0C5234]">
            First-time setup
          </p>
          <h1 className="mt-1 font-serif text-2xl font-bold text-[#12241B]">
            Connect {APP_CONFIG.brandName} to Supabase
          </h1>
        </div>

        <p className="text-sm text-[#52645B] leading-relaxed mb-5">
          Add your three Supabase keys to{" "}
          <code className="rounded border border-[#E1E5DA] bg-[#F7F8F3] px-1.5 py-0.5 text-xs text-[#12241B] font-mono">
            .env
          </code>{" "}
          (or Vercel Environment Variables) and run{" "}
          <code className="rounded border border-[#E1E5DA] bg-[#F7F8F3] px-1.5 py-0.5 text-xs text-[#12241B] font-mono">
            supabase/schema.sql
          </code>{" "}
          once in the Supabase SQL Editor.
        </p>

        <div className="rounded-xl border border-[#E1E5DA] bg-[#F7F8F3] p-4 mb-5">
          <ul className="space-y-2.5">
            {ALL_REQUIRED_KEYS.map((keyName) => {
              const isMissing =
                missingSet.size === 0 ? true : missingSet.has(keyName);
              return (
                <li
                  key={keyName}
                  className="flex items-center justify-between gap-2 text-xs font-mono"
                >
                  <span className="text-[#12241B] break-all">{keyName}</span>
                  {isMissing ? (
                    <span className="shrink-0 rounded-full border border-[#E6D3A3] bg-[#FBF6E8] px-2.5 py-0.5 text-[11px] font-sans font-medium text-[#8A6816]">
                      Missing
                    </span>
                  ) : (
                    <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#E2F4EA] px-2.5 py-0.5 text-[11px] font-sans font-medium text-[#0B5233]">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      Set
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {statusNote && (
          <p
            role="status"
            className="mb-4 rounded-xl border border-[#E6D3A3] bg-[#FBF6E8] px-3.5 py-2.5 text-xs text-[#7A5B12]"
          >
            {statusNote}
          </p>
        )}

        <button
          type="button"
          onClick={handleRecheck}
          disabled={checking}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0C5234] hover:bg-[#083C26] disabled:opacity-60 px-4 py-3 text-sm font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
        >
          <RefreshCw
            className={`h-4 w-4 ${checking ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          {checking ? "Checking..." : "Re-check configuration"}
        </button>
      </div>
    </main>
  );
}
