import type { Metadata } from "next";
import { DashboardView } from "@/components/app/dashboard-view";

// Rendered on the client behind the session check, so navigation here may block briefly
export const instant = false;

export const metadata: Metadata = { title: "Your jobs on Leap" };

export default function DashboardPage() {
  return <DashboardView />;
}
