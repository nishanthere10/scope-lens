import type { Metadata } from "next";
import { ProjectList } from "@/components/ProjectList";

export const metadata: Metadata = {
  title: "Your workspace — ScopeLens",
  description: "Your ScopeLens projects, briefs and version history.",
};

export default function DashboardPage() {
  return <ProjectList />;
}
