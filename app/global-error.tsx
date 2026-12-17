"use client";

import { APP_CONFIG } from "@/lib/config";

export default function GlobalErrorPage({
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
    <html lang="en" className="dark">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          backgroundColor: "#0B1020",
          color: "#F8FAFC",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "16px",
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        }}
      >
        <title>{`${APP_CONFIG.brandName} — Recovery`}</title>
        <div
          style={{
            width: "100%",
            maxWidth: "420px",
            backgroundColor: "#0F172A",
            border: "1px solid rgba(148, 163, 184, 0.18)",
            borderRadius: "16px",
            padding: "24px",
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: "18px", fontWeight: 600, margin: "0 0 8px" }}>
            {APP_CONFIG.brandName} encountered an error
          </h1>
          <p
            style={{
              fontSize: "13px",
              color: "#94A3B8",
              lineHeight: 1.5,
              margin: "0 0 20px",
            }}
          >
            No conversation history or personal data was stored. Reload to
            start a clean session.
          </p>
          <button
            type="button"
            onClick={handleRecover}
            style={{
              backgroundColor: "#4F46E5",
              color: "#FFFFFF",
              border: "none",
              borderRadius: "12px",
              padding: "10px 18px",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Reload Session
          </button>
        </div>
      </body>
    </html>
  );
}
