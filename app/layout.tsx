import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { CampusBackdrop } from "@/components/CampusBackdrop";
import { APP_CONFIG } from "@/lib/config";
import "./globals.css";

const plusJakartaSans = localFont({
  src: [
    {
      path: "../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
      weight: "200 800",
      style: "normal",
    },
    {
      path: "../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-italic.woff2",
      weight: "200 800",
      style: "italic",
    },
  ],
  variable: "--font-jakarta",
  display: "swap",
});

const sourceSerif4 = localFont({
  src: [
    {
      path: "../node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2",
      weight: "200 900",
      style: "normal",
    },
    {
      path: "../node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-italic.woff2",
      weight: "200 900",
      style: "italic",
    },
  ],
  variable: "--font-source-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${APP_CONFIG.brandName} — Anonymous Campus Chat`,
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
  themeColor: "#F7F8F3",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${sourceSerif4.variable} h-full`}
    >
      <body className="relative min-h-full bg-[#F7F8F3] text-[#12241B] antialiased">
        <CampusBackdrop />
        <div className="relative z-10 min-h-dvh flex flex-col">{children}</div>
      </body>
    </html>
  );
}
