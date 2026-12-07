import type { Metadata, Viewport } from "next";
import "./globals.css";
import { FONTS_STYLESHEET_URL } from "@/lib/assets";
import { DevFeedbackToolbar } from "@/components/DevFeedbackToolbar";

export const viewport: Viewport = {
  themeColor: "#1B48E8",
};

export const metadata: Metadata = {
  title: "ScopeLens — Vague requests, verified briefs",
  description:
    "Paste a vague client request. Get back a verified brief, a completeness score, and the exact questions that unblock the build.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://images.higgs.ai" />
        <link rel="preconnect" href="https://d8j0ntlcm91z4.cloudfront.net" />
        <link href={FONTS_STYLESHEET_URL} rel="stylesheet" />
      </head>
      <body>
        <a href="#main" className="skip-link">Skip to main content</a>
        {children}
        <DevFeedbackToolbar />
      </body>
    </html>
  );
}
