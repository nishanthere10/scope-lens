import type { Metadata } from "next";
import { LoginPanel } from "@/components/LoginPanel";

export const metadata: Metadata = {
  title: "Sign in — ScopeLens",
  description: "Sign in to ScopeLens to keep your briefs, projects and version history.",
};

export default function LoginPage() {
  return <LoginPanel />;
}
