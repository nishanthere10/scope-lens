import type { Metadata } from "next";
import { AuthCallbackPanel } from "@/components/AuthCallbackPanel";

export const metadata: Metadata = {
  title: "Signing in — ScopeLens",
  description: "Completing your ScopeLens sign-in.",
};

export default function AuthCallbackPage() {
  return <AuthCallbackPanel />;
}
