import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { APP_CONFIG } from "@/lib/config";

export default function NotFoundPage() {
  return (
    <main className="min-h-dvh bg-[#0B1020] text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0F172A] p-6 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-400/30 bg-indigo-500/10 text-indigo-300">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
          404 · Page Not Found
        </p>
        <h1 className="mt-1 text-lg font-semibold text-slate-50">
          Nothing here on {APP_CONFIG.brandName}
        </h1>
        <p className="mt-2 text-xs text-slate-400 leading-relaxed">
          Chat rooms don&apos;t have shareable URLs — every conversation is
          ephemeral and private to two matched tabs.
        </p>
        <div className="mt-5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to {APP_CONFIG.brandName}</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
