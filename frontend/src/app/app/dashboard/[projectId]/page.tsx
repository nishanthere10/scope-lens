import type { Metadata } from "next";
import { ProjectDetailPanel } from "@/components/ProjectDetailPanel";

export const metadata: Metadata = {
  title: "Project — ScopeLens",
  description: "A saved ScopeLens brief and its version history.",
};

export default function ProjectPage({ params }: { params: { projectId: string } }) {
  return <ProjectDetailPanel projectId={params.projectId} />;
}
