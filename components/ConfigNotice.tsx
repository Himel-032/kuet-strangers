"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw, Terminal } from "lucide-react";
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
        "Still waiting on all 3 environment variables. After editing .env locally, restart your dev server."
      );
    } catch {
      setStatusNote("Could not reach /api/health. Check that the server is running.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <main className="min-h-dvh bg-[#0B1020] text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800/90 bg-[#0F172A] p-6 sm:p-7 shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-300">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-amber-300/90">
              Setup Required
            </p>
            <h1 className="text-lg font-semibold text-slate-50">
              {APP_CONFIG.brandName} Configuration
            </h1>
          </div>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed mb-5">
          The app is running cleanly, but Supabase environment variables have not
          been configured yet. Supply the 3 required keys in{" "}
          <code className="rounded bg-slate-800/90 px-1.5 py-0.5 text-xs text-slate-200 font-mono">
            .env
          </code>{" "}
          (or Vercel Environment Variables) and run{" "}
          <code className="rounded bg-slate-800/90 px-1.5 py-0.5 text-xs text-slate-200 font-mono">
            supabase/schema.sql
          </code>{" "}
          in your Supabase SQL Editor.
        </p>

        <div className="rounded-xl border border-slate-800 bg-[#0B1020]/80 p-4 mb-5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-400 mb-3">
            <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Environment Variable Checklist</span>
          </div>
          <ul className="space-y-2.5">
            {ALL_REQUIRED_KEYS.map((keyName) => {
              const isMissing =
                missingSet.size === 0 ? true : missingSet.has(keyName);
              return (
                <li
                  key={keyName}
                  className="flex items-center justify-between gap-2 text-xs font-mono"
                >
                  <span className="text-slate-200 break-all">{keyName}</span>
                  {isMissing ? (
                    <span className="shrink-0 rounded-full bg-amber-500/15 border border-amber-400/30 px-2.5 py-0.5 text-[11px] font-sans font-medium text-amber-300">
                      Missing
                    </span>
                  ) : (
                    <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-sans font-medium text-emerald-300">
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
            className="mb-4 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200"
          >
            {statusNote}
          </p>
        )}

        <button
          type="button"
          onClick={handleRecheck}
          disabled={checking}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2.5 text-sm font-medium text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F172A] cursor-pointer"
        >
          <RefreshCw
            className={`h-4 w-4 ${checking ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          {checking ? "Checking configuration..." : "Re-check configuration"}
        </button>
      </div>
    </main>
  );
}
