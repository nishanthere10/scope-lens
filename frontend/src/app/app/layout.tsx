import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Analyzer — ScopeLens",
  description:
    "Paste a vague client request and get a quote-verified brief, a blocker-weighted completeness score, and the questions that unblock the build.",
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return children;
}
