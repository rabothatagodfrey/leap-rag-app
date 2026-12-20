import type { Metadata } from "next";
import { Dashboard } from "@/components/dashboard/dashboard";

export const metadata: Metadata = { title: "Your jobs on Leap" };

export default function DashboardPage() {
  return <Dashboard />;
}
