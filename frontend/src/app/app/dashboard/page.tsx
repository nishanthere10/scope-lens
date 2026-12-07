import type { Metadata } from "next";
import { DashboardPanel } from "@/components/DashboardPanel";

export const metadata: Metadata = {
  title: "Your workspace — ScopeLens",
  description: "Your ScopeLens projects, briefs and version history.",
};

export default function DashboardPage() {
  return <DashboardPanel />;
}
