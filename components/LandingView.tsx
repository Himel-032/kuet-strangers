"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Shuffle, WifiOff } from "lucide-react";
import { APP_CONFIG } from "@/lib/config";
import { pickRandomKuetQuestion } from "@/lib/kuetQuiz";
import type { Gender, Preference, SelectableGender } from "@/lib/types";

interface LandingViewProps {
  clientId: string;
  gender: Gender;
  preference: Preference;
  campusVerified: boolean;
  isOnline: boolean;
  onSelectGender: (gender: Gender) => void;
  onSelectPreference: (preference: Preference) => void;
  onMarkCampusVerified: () => void;
  onStartChat: () => void;
}

const PREFERENCE_OPTIONS: Array<{ value: Preference; label: string }> = [
  { value: "any", label: "Anyone" },
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
];

const WRONG_ANSWER_COOLDOWN_SECONDS = 5;

export function LandingView({
  clientId,
  gender,
  preference,
  campusVerified,
  isOnline,
  onSelectGender,
  onSelectPreference,
  onMarkCampusVerified,
  onStartChat,
}: LandingViewProps) {
  const [attemptIndex, setAttemptIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);

  const currentQuestion = useMemo(() => {
    if (!clientId) {
      return null;
    }
    return pickRandomKuetQuestion(clientId, attemptIndex);
  }, [clientId, attemptIndex]);

  // Countdown tick after a wrong choice, then automatically deals a fresh random question
  useEffect(() => {
    if (cooldownLeft <= 0) {
      return;
    }

    const timer = setTimeout(() => {
      const next = cooldownLeft - 1;
      setCooldownLeft(next);
      if (next === 0) {
        setAttemptIndex((prev) => prev + 1);
        setSelectedOption(null);
        setQuizFeedback(null);
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [cooldownLeft]);

  const handleToggleGender = (chosen: SelectableGender) => {
    onSelectGender(gender === chosen ? "unspecified" : chosen);
  };

  const handleShuffleQuestion = () => {
    if (cooldownLeft > 0) return;
    setAttemptIndex((prev) => prev + 1);
    setSelectedOption(null);
    setQuizFeedback(null);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (campusVerified) {
      onStartChat();
      return;
    }

    if (cooldownLeft > 0 || !currentQuestion) {
      return;
    }

    if (!selectedOption) {
      setQuizFeedback("Select one option above to enter the chat.");
      return;
    }

    if (selectedOption !== currentQuestion.correctOption) {
      setCooldownLeft(WRONG_ANSWER_COOLDOWN_SECONDS);
      setQuizFeedback("Not quite right — loading another campus question...");
      return;
    }

    setQuizFeedback(null);
    onMarkCampusVerified();
    onStartChat();
  };

  return (
    <main className="min-h-dvh flex flex-col justify-between px-4 sm:px-6 py-6 sm:py-10 text-[#12241B]">
      <div className="mx-auto w-full max-w-4xl my-auto">
        {/* Editorial Campus Masthead */}
        <header className="mb-6 sm:mb-8">
          <div className="flex flex-wrap items-baseline justify-between gap-y-2 gap-x-4 pb-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center rounded-md bg-[#0C5234] px-2.5 py-1 text-xs font-semibold tracking-wider text-white">
                {APP_CONFIG.brandShort}
              </span>
              <span
                className="hidden sm:inline-block h-5 w-px bg-[#C49A32]"
                aria-hidden="true"
              />
              <h1 className="font-serif text-2xl sm:text-[28px] font-bold tracking-tight text-[#12241B]">
                {APP_CONFIG.brandName}
              </h1>
              <p className="w-full sm:w-auto sm:ml-1 font-serif italic text-sm sm:text-base text-[#0C5234]">
                {APP_CONFIG.subtitle}
              </p>
            </div>

            {!isOnline ? (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900"
              >
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                Offline
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E2F4EA] px-2.5 py-0.5 text-xs font-medium text-[#0B5233]">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[#0C5234]"
                  aria-hidden="true"
                />
                {campusVerified ? "KUETian verified" : "Campus lobby"}
              </span>
            )}
          </div>

          {/* Signature Double Rule: thin warm gold over hairline emerald */}
          <div aria-hidden="true">
            <div className="h-[1.5px] w-full bg-[#C49A32]/75" />
            <div className="mt-[2px] h-px w-full bg-[#0C5234]/30" />
          </div>
        </header>

        {/* Two-Column Split Card */}
        <div className="overflow-hidden rounded-2xl border border-[#E1E5DA] bg-white shadow-[0_6px_28px_rgba(10,62,40,0.06)] grid grid-cols-1 lg:grid-cols-12">
          {/* Left Panel: 1-Question KUETian Check + Optional Preferences */}
          <form
            onSubmit={handleFormSubmit}
            className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between"
          >
            <div>
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#12241B] tracking-tight">
                Start a random chat
              </h2>
              <p className="mt-1 text-sm text-[#52645B]">
                {campusVerified
                  ? "You're verified for this tab — jump right back in."
                  : "Answer one quick campus question, then jump right in."}
              </p>

              {/* Single Random Multiple-Choice KUETian Check */}
              {!campusVerified ? (
                <fieldset className="mt-5 rounded-xl border border-[#E1E5DA] bg-[#F7F8F3]/85 p-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0C5234]">
                      KUETian Check
                      {currentQuestion ? ` · ${currentQuestion.topic}` : ""}
                    </span>

                    <button
                      type="button"
                      onClick={handleShuffleQuestion}
                      disabled={cooldownLeft > 0 || !currentQuestion}
                      title="Try a different random question"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#52645B] hover:text-[#12241B] disabled:opacity-45 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234] rounded px-1"
                    >
                      <Shuffle className="h-3 w-3" aria-hidden="true" />
                      <span>Another question</span>
                    </button>
                  </div>

                  {currentQuestion ? (
                    <>
                      <legend className="font-serif text-[15px] sm:text-base font-semibold text-[#12241B] leading-snug mb-3">
                        {currentQuestion.prompt}
                      </legend>

                      <div
                        role="radiogroup"
                        aria-label={currentQuestion.prompt}
                        className="space-y-2"
                      >
                        {currentQuestion.options.map((option) => {
                          const isSelected = selectedOption === option;
                          return (
                            <button
                              key={option}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              disabled={cooldownLeft > 0}
                              onClick={() => {
                                setSelectedOption(option);
                                if (quizFeedback) {
                                  setQuizFeedback(null);
                                }
                              }}
                              className={`w-full flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left text-xs sm:text-[13px] transition-all cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234] ${
                                isSelected
                                  ? "border-[#0C5234] bg-[#F2F8F4] text-[#0C5234] font-semibold"
                                  : "border-[#E1E5DA] bg-white text-[#12241B] hover:border-[#C5CCC0]"
                              }`}
                            >
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                  isSelected
                                    ? "border-[#0C5234] bg-[#0C5234]"
                                    : "border-[#9AA89F] bg-white"
                                }`}
                                aria-hidden="true"
                              >
                                {isSelected && (
                                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                                )}
                              </span>
                              <span className="leading-snug">{option}</span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <div className="h-32 animate-pulse rounded-lg bg-[#EAEDE4]/70" />
                  )}

                  {(quizFeedback || cooldownLeft > 0) && (
                    <p
                      role="alert"
                      className="mt-3 rounded-lg border border-[#E6D3A3] bg-[#FBF6E8] px-3 py-2 text-xs font-medium text-[#7A5B12]"
                    >
                      {cooldownLeft > 0
                        ? `Not quite — next random question in ${cooldownLeft}s...`
                        : quizFeedback}
                    </p>
                  )}
                </fieldset>
              ) : (
                <div className="mt-5 flex items-center gap-2 rounded-xl border border-[#C7E5D4] bg-[#F2F8F4] px-3.5 py-2.5 text-xs font-medium text-[#0B5233]">
                  <Check className="h-4 w-4 shrink-0 text-[#0C5234]" aria-hidden="true" />
                  <span>KUET campus check passed for this session.</span>
                </div>
              )}

              {/* Optional Gender Cards */}
              <fieldset className="mt-5">
                <div className="flex items-center justify-between mb-2">
                  <legend className="text-xs font-semibold text-[#12241B]">
                    Your tag{" "}
                    <span className="ml-1 font-normal text-[#52645B]">
                      (optional)
                    </span>
                  </legend>

                  {gender !== "unspecified" && (
                    <button
                      type="button"
                      onClick={() => onSelectGender("unspecified")}
                      className="text-xs font-medium text-[#52645B] hover:text-[#12241B] underline underline-offset-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234] rounded"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {/* Male Card */}
                  <button
                    type="button"
                    aria-pressed={gender === "male"}
                    onClick={() => handleToggleGender("male")}
                    className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155E75] ${
                      gender === "male"
                        ? "border-[#BDD9E8] bg-[#E7F2F8] text-[#155E75] ring-1 ring-[#155E75]/20"
                        : "border-[#E1E5DA] bg-white text-[#12241B] hover:border-[#C5CCC0] hover:bg-[#FAFAF6]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          gender === "male"
                            ? "bg-[#155E75]"
                            : "border border-[#94A39B] bg-transparent"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold">Male</span>
                    </span>
                    {gender === "male" && (
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  {/* Female Card */}
                  <button
                    type="button"
                    aria-pressed={gender === "female"}
                    onClick={() => handleToggleGender("female")}
                    className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9D174D] ${
                      gender === "female"
                        ? "border-[#F3CBD6] bg-[#FDF0F3] text-[#9D174D] ring-1 ring-[#9D174D]/20"
                        : "border-[#E1E5DA] bg-white text-[#12241B] hover:border-[#C5CCC0] hover:bg-[#FAFAF6]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          gender === "female"
                            ? "bg-[#9D174D]"
                            : "border border-[#94A39B] bg-transparent"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold">Female</span>
                    </span>
                    {gender === "female" && (
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </fieldset>

              {/* Secondary Preference Toggle */}
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E1E5DA] bg-[#F7F8F3]/80 px-3.5 py-2">
                <span
                  id="looking-for-label"
                  className="text-xs font-medium text-[#52645B]"
                >
                  Looking for
                </span>

                <div
                  role="radiogroup"
                  aria-labelledby="looking-for-label"
                  className="inline-flex rounded-lg border border-[#E1E5DA] bg-[#EFEFE8] p-0.5"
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
                        className={`rounded-md px-3 py-1 text-xs font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234] ${
                          active
                            ? "bg-white text-[#12241B] shadow-2xs"
                            : "text-[#52645B] hover:text-[#12241B]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Primary CTA */}
            <div className="mt-5">
              <button
                type="submit"
                disabled={cooldownLeft > 0}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0C5234] hover:bg-[#083C26] active:bg-[#062E1D] disabled:bg-[#9BB0A5] disabled:cursor-not-allowed px-5 py-3.5 text-sm font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
              >
                <span>
                  {cooldownLeft > 0
                    ? `Wait ${cooldownLeft}s...`
                    : "Start Chat"}
                </span>
                {cooldownLeft === 0 && (
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <p className="mt-3 text-center text-xs text-[#52645B]">
                {APP_CONFIG.privacyNote}
              </p>
            </div>
          </form>

          {/* Right Panel: Warm Deep-Emerald Campus Postcard Note */}
          <aside className="lg:col-span-5 relative bg-gradient-to-br from-[#063220] via-[#0B4F32] to-[#0E5E3B] p-6 sm:p-8 text-white flex flex-col justify-between border-t lg:border-t-0 lg:border-l border-[#0C5234]/20">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute top-3 right-3 h-20 w-20 opacity-20"
              viewBox="0 0 80 80"
            >
              <defs>
                <pattern
                  id="corner-dots"
                  x="0"
                  y="0"
                  width="10"
                  height="10"
                  patternUnits="userSpaceOnUse"
                >
                  <circle cx="2" cy="2" r="1.1" fill="#E2BC5B" />
                </pattern>
              </defs>
              <rect width="80" height="80" fill="url(#corner-dots)" />
            </svg>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#E2BC5B]">
                Fulbarigate · Campus Tea Break
              </p>
              <h3 className="mt-2 font-serif text-2xl font-bold leading-snug text-white">
                Five minutes between labs.
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-emerald-50/85">
                Whether you&apos;re waiting on an assignment build or unwinding
                in the halls, say hello to a random student on campus. Nothing
                you write touches a database.
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-white/15 space-y-1.5 text-xs text-emerald-100/85">
              <p>· 1 quick choice check keeps the lobby for KUETians</p>
              <p>· Press Esc twice anytime to skip to someone new</p>
              <p>· Zero login, zero cookies, zero chat logs</p>
            </div>
          </aside>
        </div>

        {/* Quiet Footer Note */}
        <footer className="mt-4 px-1 flex flex-wrap items-center justify-between gap-2 text-xs text-[#52645B]">
          <p>{APP_CONFIG.communityNotice}</p>
        </footer>
      </div>
    </main>
  );
}
