"use client";

import {
  ArrowRight,
  Check,
  Lock,
  MessageSquareText,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { APP_CONFIG } from "@/lib/config";
import type { Gender, Preference, SelectableGender } from "@/lib/types";

interface LandingViewProps {
  gender: Gender;
  preference: Preference;
  isOnline: boolean;
  onSelectGender: (gender: Gender) => void;
  onSelectPreference: (preference: Preference) => void;
  onStartChat: () => void;
}

const PREFERENCE_OPTIONS: Array<{ value: Preference; label: string }> = [
  { value: "any", label: "Any" },
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
];

export function LandingView({
  gender,
  preference,
  isOnline,
  onSelectGender,
  onSelectPreference,
  onStartChat,
}: LandingViewProps) {
  const handleToggleGender = (chosen: SelectableGender) => {
    onSelectGender(gender === chosen ? "unspecified" : chosen);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartChat();
  };

  return (
    <main className="min-h-dvh bg-[#0B1020] text-slate-100 flex flex-col justify-between px-4 py-6 sm:py-10">
      {!isOnline && (
        <div
          role="status"
          className="mx-auto mb-4 flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-3.5 py-1.5 text-xs font-medium text-amber-200"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Offline — reconnect to start chatting</span>
        </div>
      )}

      <div className="my-auto mx-auto w-full max-w-md">
        {/* Brand Header */}
        <header className="text-center mb-6">
          <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-400/25 bg-indigo-500/10 text-indigo-300 shadow-lg shadow-indigo-950/40">
            <MessageSquareText className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
            {APP_CONFIG.brandName}
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">{APP_CONFIG.subtitle}</p>
        </header>

        {/* Entry Card */}
        <form
          onSubmit={handleFormSubmit}
          className="rounded-2xl border border-slate-800/90 bg-[#0F172A] p-5 sm:p-6 shadow-2xl shadow-black/40"
        >
          {/* Optional Gender Selection */}
          <fieldset>
            <div className="flex items-center justify-between mb-3">
              <legend className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                I am{" "}
                <span className="ml-1 rounded-md border border-slate-800 bg-[#0B1020] px-1.5 py-0.5 text-[10px] font-medium normal-case tracking-normal text-slate-400">
                  Optional
                </span>
              </legend>

              {gender !== "unspecified" && (
                <button
                  type="button"
                  onClick={() => onSelectGender("unspecified")}
                  className="text-[11px] font-medium text-slate-400 hover:text-slate-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded px-1"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Male Tag Card */}
              <button
                type="button"
                aria-pressed={gender === "male"}
                onClick={() => handleToggleGender("male")}
                className={`group relative flex items-center justify-between rounded-xl border px-4 py-3.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F172A] ${
                  gender === "male"
                    ? "border-sky-400/60 bg-sky-500/15 text-sky-100 shadow-sm shadow-sky-950/50"
                    : "border-slate-800 bg-[#0B1020]/70 text-slate-300 hover:border-slate-700 hover:bg-[#131C31]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`h-2.5 w-2.5 rounded-full transition-colors ${
                      gender === "male"
                        ? "bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]"
                        : "bg-sky-400/50 group-hover:bg-sky-400/80"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold">Male</span>
                </div>
                {gender === "male" && (
                  <Check
                    className="h-4 w-4 text-sky-300 shrink-0"
                    aria-hidden="true"
                  />
                )}
              </button>

              {/* Female Tag Card */}
              <button
                type="button"
                aria-pressed={gender === "female"}
                onClick={() => handleToggleGender("female")}
                className={`group relative flex items-center justify-between rounded-xl border px-4 py-3.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F172A] ${
                  gender === "female"
                    ? "border-rose-400/60 bg-rose-500/15 text-rose-100 shadow-sm shadow-rose-950/50"
                    : "border-slate-800 bg-[#0B1020]/70 text-slate-300 hover:border-slate-700 hover:bg-[#131C31]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`h-2.5 w-2.5 rounded-full transition-colors ${
                      gender === "female"
                        ? "bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.8)]"
                        : "bg-rose-400/50 group-hover:bg-rose-400/80"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold">Female</span>
                </div>
                {gender === "female" && (
                  <Check
                    className="h-4 w-4 text-rose-300 shrink-0"
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>
          </fieldset>

          {/* Compact Secondary Preference Toggle */}
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#0B1020]/60 px-3.5 py-2.5">
            <span
              id="match-with-label"
              className="text-xs font-medium text-slate-400"
            >
              Match with
            </span>

            <div
              role="radiogroup"
              aria-labelledby="match-with-label"
              className="inline-flex rounded-lg bg-[#0F172A] p-0.5 border border-slate-800"
            >
              {PREFERENCE_OPTIONS.map((opt) => {
                const active = preference === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onSelectPreference(opt.value)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                      active
                        ? "bg-slate-800 text-slate-100 shadow-xs"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary CTA (Always Enabled — Zero Required Inputs) */}
          <button
            type="submit"
            className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F172A]"
          >
            <span>Start Chat</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Privacy Guarantee Pill */}
          <div className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-400">
            <Lock
              className="h-3.5 w-3.5 text-emerald-400/90 shrink-0"
              aria-hidden="true"
            />
            <span>{APP_CONFIG.privacyNote}</span>
          </div>
        </form>

        {/* Minimal 18+ & Respectful Behavior Notice */}
        <footer className="mt-4 px-2 text-center">
          <p className="inline-flex items-start justify-center gap-1.5 text-[11px] leading-relaxed text-slate-500">
            <ShieldCheck
              className="h-3.5 w-3.5 mt-0.5 shrink-0 text-slate-500"
              aria-hidden="true"
            />
            <span>{APP_CONFIG.communityNotice}</span>
          </p>
        </footer>
      </div>
    </main>
  );
}
