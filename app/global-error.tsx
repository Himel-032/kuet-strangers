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
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          backgroundColor: "#F7F8F3",
          color: "#12241B",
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
            backgroundColor: "#FFFFFF",
            border: "1px solid #E1E5DA",
            boxShadow: "0 6px 28px rgba(10, 62, 40, 0.06)",
            borderRadius: "16px",
            padding: "28px",
            textAlign: "center",
          }}
        >
          <h1
            style={{
              fontFamily: 'Georgia, Cambria, "Times New Roman", serif',
              fontSize: "22px",
              fontWeight: 700,
              margin: "0 0 8px",
            }}
          >
            {APP_CONFIG.brandName} ran into an error
          </h1>
          <p
            style={{
              fontSize: "13px",
              color: "#52645B",
              lineHeight: 1.55,
              margin: "0 0 22px",
            }}
          >
            No conversation history or personal data was stored. Reload to
            start a clean session.
          </p>
          <button
            type="button"
            onClick={handleRecover}
            style={{
              backgroundColor: "#0C5234",
              color: "#FFFFFF",
              border: "none",
              borderRadius: "12px",
              padding: "10px 18px",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Reload session
          </button>
        </div>
      </body>
    </html>
  );
}
