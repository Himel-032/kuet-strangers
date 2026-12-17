import type { Metadata, Viewport } from "next";
import { APP_CONFIG } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: `${APP_CONFIG.brandName} — Anonymous Campus Text Chat`,
  description: APP_CONFIG.subtitle,
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
  themeColor: "#0B1020",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full">
      <body className="min-h-full bg-[#0B1020] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
