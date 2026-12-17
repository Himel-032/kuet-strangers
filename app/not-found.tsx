import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { APP_CONFIG } from "@/lib/config";

export default function NotFoundPage() {
  return (
    <main className="min-h-dvh text-[#12241B] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E1E5DA] bg-white p-7 text-center shadow-[0_6px_28px_rgba(10,62,40,0.06)]">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#C49A32]">
          404 · Wrong turn
        </p>
        <h1 className="mt-1 font-serif text-2xl font-bold text-[#12241B]">
          Page not found
        </h1>
        <p className="mt-2.5 text-xs text-[#52645B] leading-relaxed">
          Chats on {APP_CONFIG.brandName} don&apos;t have permanent links —
          every room exists only while two tabs are talking.
        </p>
        <div className="mt-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C5234] hover:bg-[#083C26] px-4 py-2.5 text-xs font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5234]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to lobby</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
