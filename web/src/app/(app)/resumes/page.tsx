import type { Metadata } from "next";
import { ResumesView } from "@/components/app/resumes-view";

// Rendered on the client behind the session check, so navigation here may block briefly
export const instant = false;

export const metadata: Metadata = { title: "Your resumes on Leap" };

export default function ResumesPage() {
  return <ResumesView />;
}
